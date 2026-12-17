import type { SupabaseClient } from '@supabase/supabase-js';
import {
  ANNOUNCEMENT_COPY,
  FREE_DELIVERY_THRESHOLD_KOBO,
  SEED_STUDIO_VIDEO_URL,
} from '../lib/constants';
import { uploadMediaFile } from '../lib/imageUpload';
import { requireSupabase, supabase } from '../lib/supabase';
import type {
  Audience,
  Condition,
  LookbookEntry,
  NewLookbookEntryInput,
  NewProductInput,
  NewStudioVideoInput,
  Pin,
  Product,
  ProductCategory,
  ProductFilters,
  ProductStatus,
  SiteSettings,
  StudioVideo,
} from '../types';
import type { StoreRepository } from './repository';

interface SupabaseProductRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price_naira: number | string;
  condition: string;
  audience: string;
  category: string;
  status: string;
  show_on_homepage: boolean | null;
  image_url: string | null;
  fit_and_measurements: string | null;
  details: string[] | string | null;
  fabric_and_care: string | null;
  is_sold?: boolean | null;
  stock_count?: number | string | null;
  reserved_until?: string | null;
  created_at: string | null;
}

interface SupabaseLookRow {
  id: string;
  title: string;
  look_image_url: string | null;
  sort_order: number | null;
  created_at: string | null;
}

interface SupabaseLookTagRow {
  id: string;
  look_id: string;
  product_id: string;
  x_percent: number | string | null;
  y_percent: number | string | null;
  created_at: string | null;
}

interface SupabaseStudioVideoRow {
  id: string;
  title: string;
  caption: string | null;
  video_url: string | null;
  sort_order: number | null;
  is_active: boolean | null;
  created_at: string | null;
}

export const DEFAULT_SEED_STUDIO_VIDEO: StudioVideo = {
  id: 'seed-studio-reel-1',
  title: 'Lagos Studio Reel 01',
  caption: 'One-of-one archive in motion.',
  videoUrl: SEED_STUDIO_VIDEO_URL,
  sortOrder: 1,
  isActive: true,
  isSeedFallback: true,
};

const SAMPLE_SITE_SETTINGS: SiteSettings = {
  announcementText: ANNOUNCEMENT_COPY,
  freeDeliveryThresholdKobo: FREE_DELIVERY_THRESHOLD_KOBO,
};

const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function cleanOptionalText(value?: string | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function cleanOptionalDetails(details?: string[]): string[] | undefined {
  if (!details || details.length === 0) return undefined;
  const cleaned = details.map((d) => d.trim()).filter((d) => d.length > 0);
  return cleaned.length > 0 ? cleaned : undefined;
}

function parseDetailsColumn(raw: string[] | string | null | undefined): string[] | undefined {
  if (!raw) return undefined;
  if (Array.isArray(raw)) {
    return cleanOptionalDetails(raw.map((entry) => String(entry)));
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return cleanOptionalDetails(parsed.map((entry) => String(entry)));
        }
      } catch {
        // Fall back to newline parsing
      }
    }
    return cleanOptionalDetails(trimmed.split(/\r?\n/));
  }
  return undefined;
}

function sanitizeImageUrl(url?: string | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return '';
}

function isMissingStudioVideosTableError(error: {
  code?: string;
  message?: string;
}): boolean {
  const code = (error.code ?? '').toUpperCase();
  const msg = (error.message ?? '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('could not find the table') ||
    (msg.includes('studio_videos') && msg.includes('does not exist'))
  );
}

function formatStudioVideoDbError(
  error: { code?: string; message?: string } | null | undefined,
  action: string,
): string {
  const rawMessage = error?.message?.trim() || 'Unknown Supabase error.';
  const code = (error?.code ?? '').toUpperCase();
  const lower = rawMessage.toLowerCase();

  if (error && isMissingStudioVideosTableError(error)) {
    return (
      'Supabase table "public.studio_videos" is missing. Run ' +
      'supabase/migrations/20261216000000_studio_videos.sql in the Supabase SQL Editor (Project: mehqynzxxuwtdfviybgs), then reload /admin.'
    );
  }

  if (
    code === '42501' ||
    lower.includes('row-level security') ||
    lower.includes('permission denied')
  ) {
    return (
      `Database RLS blocked ${action} on "public.studio_videos". Confirm you are signed in to /admin and run the RLS policies in ` +
      `supabase/migrations/20261216000000_studio_videos.sql. (${rawMessage})`
    );
  }

  if (lower.includes('jwt') || lower.includes('not authenticated')) {
    return `Admin session expired while attempting to ${action}. Sign out and sign back in to /admin. (${rawMessage})`;
  }

  return `Could not ${action}: ${rawMessage}`;
}

async function assertStudioVideosReady(client: SupabaseClient): Promise<void> {
  const { error } = await client.from('studio_videos').select('id').limit(1);
  if (error) {
    throw new Error(formatStudioVideoDbError(error, 'access studio videos'));
  }
}

function mapStudioVideoRow(row: SupabaseStudioVideoRow): StudioVideo {
  return {
    id: row.id,
    title: row.title,
    caption: cleanOptionalText(row.caption),
    videoUrl: sanitizeImageUrl(row.video_url),
    sortOrder:
      typeof row.sort_order === 'number' && Number.isFinite(row.sort_order)
        ? row.sort_order
        : 1,
    isActive: row.is_active !== false,
    createdAt: row.created_at ?? undefined,
  };
}

function normalizeConditionValue(raw: string): Condition {
  const normalized = raw.trim().toLowerCase().replace(/[_-]+/g, ' ');
  if (normalized === 'mint') return 'Mint';
  if (normalized === 'gently worn') return 'Gently Worn';
  if (normalized === 'distressed') return 'Distressed';
  return 'Gently Worn';
}

function normalizeAudienceValue(raw: string): Audience {
  const lower = raw.trim().toLowerCase();
  if (lower === 'babes' || lower === 'woman' || lower === 'women') {
    return 'Babes';
  }
  return 'Guys';
}

function normalizeCategoryValue(raw: string): ProductCategory {
  const lower = raw.trim().toLowerCase();
  if (lower === 'outerwear') return 'Outerwear';
  if (lower === 'tops') return 'Tops';
  if (
    lower === 'pants / bottoms' ||
    lower === 'pants/bottoms' ||
    lower === 'bottoms'
  ) {
    return 'Pants / Bottoms';
  }
  if (lower === 'accessories') return 'Accessories';
  return 'Outerwear';
}

function normalizeStatusValue(raw: string): ProductStatus {
  const lower = raw.trim().toLowerCase();
  if (lower === 'reserved') return 'Reserved';
  if (lower === 'sold') return 'Sold';
  return 'Available';
}

function mapProductRow(row: SupabaseProductRow): Product {
  const imageUrl = sanitizeImageUrl(row.image_url);
  const showOnHome = Boolean(row.show_on_homepage);
  const stockCount =
    row.stock_count !== null && row.stock_count !== undefined
      ? Math.max(0, Math.round(Number(row.stock_count) || 0))
      : undefined;
  const isSold =
    row.is_sold === true ||
    (stockCount !== undefined && stockCount <= 0) ||
    normalizeStatusValue(row.status ?? '') === 'Sold';
  const hasActiveHold =
    typeof row.reserved_until === 'string' &&
    row.reserved_until.trim().length > 0 &&
    Number.isFinite(Date.parse(row.reserved_until)) &&
    Date.parse(row.reserved_until) > Date.now();
  const status: ProductStatus = isSold
    ? 'Sold'
    : hasActiveHold || normalizeStatusValue(row.status ?? '') === 'Reserved'
      ? 'Reserved'
      : 'Available';

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description ?? '',
    priceNaira: Math.max(0, Math.round(Number(row.price_naira) || 0)),
    condition: normalizeConditionValue(row.condition ?? ''),
    audience: normalizeAudienceValue(row.audience ?? ''),
    category: normalizeCategoryValue(row.category ?? ''),
    status,
    imageUrl,
    images: imageUrl ? [imageUrl] : [],
    size: 'One of one',
    measurements: cleanOptionalText(row.fit_and_measurements),
    details: parseDetailsColumn(row.details),
    fabricCare: cleanOptionalText(row.fabric_and_care),
    featuredOnHome: showOnHome,
    isNew: showOnHome,
    isSold,
    stockCount,
    reservedUntil: row.reserved_until ?? undefined,
    createdAt: row.created_at ?? undefined,
  };
}

function slugifyName(name: string, existingSlugs: Set<string>): string {
  const base =
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'archive-piece';

  if (!existingSlugs.has(base)) return base;
  let counter = 2;
  while (existingSlugs.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

async function requireAuthenticatedAdmin(): Promise<SupabaseClient> {
  const client = requireSupabase();
  const { data, error } = await client.auth.getSession();
  if (error || !data.session) {
    throw new Error('Sign in as a studio admin before making changes.');
  }
  return client;
}

async function fetchAllProducts(): Promise<Product[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('products')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to load products: ${error.message}`);
  }

  return ((data ?? []) as SupabaseProductRow[]).map(mapProductRow);
}

function filterAndSortProducts(
  source: Product[],
  filters?: ProductFilters,
): Product[] {
  let items = [...source];

  if (filters?.audience) {
    items = items.filter(
      (item) => item.audience === filters.audience || item.isUnisex,
    );
  } else if (filters?.gender) {
    if (filters.gender === 'man') {
      items = items.filter(
        (item) => item.audience === 'Guys' || item.isUnisex,
      );
    } else if (filters.gender === 'woman') {
      items = items.filter(
        (item) => item.audience === 'Babes' || item.isUnisex,
      );
    }
  }

  if (filters?.category && filters.category !== 'all') {
    const normalized = filters.category.trim().toLowerCase();
    if (normalized === 'tops') {
      items = items.filter((item) => item.category.toLowerCase() === 'tops');
    } else if (
      normalized === 'bottoms' ||
      normalized === 'pants/bottoms' ||
      normalized === 'pants / bottoms'
    ) {
      items = items.filter(
        (item) => item.category.toLowerCase() === 'pants / bottoms',
      );
    } else {
      items = items.filter(
        (item) => item.category.toLowerCase() === normalized,
      );
    }
  }

  if (filters?.condition) {
    const targetCond = normalizeConditionValue(filters.condition);
    items = items.filter(
      (item) => normalizeConditionValue(item.condition) === targetCond,
    );
  }

  if (filters?.size) {
    items = items.filter((item) =>
      (item.size ?? '').toLowerCase().startsWith(filters.size!.toLowerCase()),
    );
  }

  if (filters?.availability === 'available') {
    items = items.filter((item) => item.status === 'Available');
  } else if (filters?.availability === 'sold') {
    items = items.filter((item) => item.status === 'Sold' || item.isSold);
  }

  if (filters?.onlyNew) {
    items = items.filter((item) => item.featuredOnHome || item.isNew);
  }

  if (filters?.search && filters.search.trim().length > 0) {
    const q = filters.search.trim().toLowerCase();
    items = items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.audience.toLowerCase().includes(q) ||
        item.condition.toLowerCase().includes(q) ||
        (item.fabricCare ?? '').toLowerCase().includes(q) ||
        (item.fabric ?? '').toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q),
    );
  }

  const sort = filters?.sort ?? 'newest';
  items.sort((a, b) => {
    if (sort === 'price_asc') return a.priceNaira - b.priceNaira;
    if (sort === 'price_desc') return b.priceNaira - a.priceNaira;
    const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return bTime - aTime;
  });

  return items;
}

function buildCombinedFabricCare(input: NewProductInput): string | null {
  const direct = cleanOptionalText(input.fabricCare);
  if (direct) return direct;
  const legacyParts = [
    input.fabric?.trim() ? `Fabric: ${input.fabric.trim()}` : '',
    input.care?.trim() ? `Care: ${input.care.trim()}` : '',
  ].filter(Boolean);
  return legacyParts.length > 0 ? legacyParts.join('\n') : null;
}

export const supabaseRepository: StoreRepository = {
  async listProducts(filters?: ProductFilters): Promise<Product[]> {
    const all = await fetchAllProducts();
    return filterAndSortProducts(all, filters);
  },

  async getProductBySlug(slug: string): Promise<Product | null> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('products')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to load product: ${error.message}`);
    }
    if (!data) return null;
    return mapProductRow(data as SupabaseProductRow);
  },

  async getProductById(id: string): Promise<Product | null> {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to load product: ${error.message}`);
    }
    if (!data) return null;
    return mapProductRow(data as SupabaseProductRow);
  },

  async getRelatedProducts(id: string, limit = 4): Promise<Product[]> {
    const all = await fetchAllProducts();
    const current = all.find((item) => item.id === id);
    const others = all.filter((item) => item.id !== id);
    if (!current) return others.slice(0, limit);

    const sameCategory = others.filter(
      (item) =>
        item.category === current.category || item.audience === current.audience,
    );
    const rest = others.filter((item) => !sameCategory.includes(item));
    return [...sameCategory, ...rest].slice(0, limit);
  },

  async addProduct(input: NewProductInput): Promise<Product> {
    const client = await requireAuthenticatedAdmin();

    const finalImageUrl = input.imageFile
      ? await uploadMediaFile(input.imageFile, 'products')
      : sanitizeImageUrl(input.imageUrl);

    if (!finalImageUrl) {
      throw new Error('Upload a valid garment photo before saving.');
    }

    const { data: slugRows, error: slugErr } = await client
      .from('products')
      .select('slug');
    if (slugErr) {
      throw new Error(`Could not check existing products: ${slugErr.message}`);
    }

    const existingSlugs = new Set(
      ((slugRows ?? []) as Array<{ slug: string }>).map((r) => r.slug),
    );
    const slug = slugifyName(input.name, existingSlugs);
    const cleanedDetails = cleanOptionalDetails(input.details);

    const basePayload: Record<string, unknown> = {
      slug,
      name: input.name.trim(),
      description: input.description.trim(),
      price_naira: Math.max(0, Math.round(input.priceNaira)),
      condition: input.condition,
      audience: input.audience,
      category: input.category,
      status: input.status,
      show_on_homepage: input.featuredOnHome ?? true,
      image_url: finalImageUrl,
      fit_and_measurements: cleanOptionalText(input.measurements) ?? null,
      fabric_and_care: buildCombinedFabricCare(input),
      is_sold: input.status === 'Sold',
      stock_count: input.status === 'Sold' ? 0 : 1,
    };

    const insertPayload: Record<string, unknown> = {
      ...basePayload,
      details: cleanedDetails ?? null,
    };

    let data: unknown = null;
    let error: { code?: string; message: string } | null = null;

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const res = await client
        .from('products')
        .insert(insertPayload)
        .select('*')
        .single();
      data = res.data;
      error = res.error;
      if (!error) break;

      if (
        cleanedDetails &&
        (error.code === '22P02' || error.code === '42804') &&
        Array.isArray(insertPayload.details)
      ) {
        insertPayload.details = cleanedDetails.join('\n');
        continue;
      }

      const missingColMatch = /Could not find the '([^']+)' column/i.exec(
        error.message,
      );
      if (
        missingColMatch?.[1] &&
        (missingColMatch[1] === 'is_sold' || missingColMatch[1] === 'stock_count')
      ) {
        delete insertPayload[missingColMatch[1]];
        continue;
      }
      break;
    }

    if (error || !data) {
      throw new Error(error?.message ?? 'Could not save product.');
    }

    notifyListeners();
    return mapProductRow(data as SupabaseProductRow);
  },

  async updateProduct(id: string, input: NewProductInput): Promise<Product> {
    const client = await requireAuthenticatedAdmin();

    const finalImageUrl = input.imageFile
      ? await uploadMediaFile(input.imageFile, 'products')
      : sanitizeImageUrl(input.imageUrl);

    if (!finalImageUrl) {
      throw new Error('Provide or upload a valid garment photo.');
    }

    const cleanedDetails = cleanOptionalDetails(input.details);
    const updatePayload: Record<string, unknown> = {
      name: input.name.trim(),
      description: input.description.trim(),
      price_naira: Math.max(0, Math.round(input.priceNaira)),
      condition: input.condition,
      audience: input.audience,
      category: input.category,
      status: input.status,
      show_on_homepage: input.featuredOnHome ?? true,
      image_url: finalImageUrl,
      fit_and_measurements: cleanOptionalText(input.measurements) ?? null,
      fabric_and_care: buildCombinedFabricCare(input),
      details: cleanedDetails ?? null,
      is_sold: input.status === 'Sold',
      stock_count: input.status === 'Sold' ? 0 : 1,
    };

    let data: unknown = null;
    let error: { code?: string; message: string } | null = null;

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const res = await client
        .from('products')
        .update(updatePayload)
        .eq('id', id)
        .select('*')
        .single();
      data = res.data;
      error = res.error;
      if (!error) break;

      if (
        cleanedDetails &&
        (error.code === '22P02' || error.code === '42804') &&
        Array.isArray(updatePayload.details)
      ) {
        updatePayload.details = cleanedDetails.join('\n');
        continue;
      }

      const missingColMatch = /Could not find the '([^']+)' column/i.exec(
        error.message,
      );
      if (
        missingColMatch?.[1] &&
        (missingColMatch[1] === 'is_sold' || missingColMatch[1] === 'stock_count')
      ) {
        delete updatePayload[missingColMatch[1]];
        continue;
      }
      break;
    }

    if (error || !data) {
      throw new Error(error?.message ?? 'Could not update product.');
    }

    notifyListeners();
    return mapProductRow(data as SupabaseProductRow);
  },

  async deleteProduct(id: string): Promise<void> {
    const client = await requireAuthenticatedAdmin();

    const { error: tagDeleteErr } = await client
      .from('look_tags')
      .delete()
      .eq('product_id', id);
    if (tagDeleteErr) {
      throw new Error(
        `Could not remove lookbook tags for product: ${tagDeleteErr.message}`,
      );
    }

    const { error: productDeleteErr } = await client
      .from('products')
      .delete()
      .eq('id', id);
    if (productDeleteErr) {
      throw new Error(`Could not delete product: ${productDeleteErr.message}`);
    }

    notifyListeners();
  },

  async toggleProductHomepage(id: string): Promise<void> {
    const client = await requireAuthenticatedAdmin();

    const { data: current, error: fetchErr } = await client
      .from('products')
      .select('show_on_homepage')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr || !current) {
      throw new Error(fetchErr?.message ?? 'Product not found.');
    }

    const nextValue = !Boolean(
      (current as { show_on_homepage: boolean | null }).show_on_homepage,
    );

    const { error: updateErr } = await client
      .from('products')
      .update({ show_on_homepage: nextValue })
      .eq('id', id);

    if (updateErr) {
      throw new Error(
        `Could not update homepage placement: ${updateErr.message}`,
      );
    }

    notifyListeners();
  },

  async listLooks(): Promise<LookbookEntry[]> {
    const client = requireSupabase();

    const [{ data: lookRows, error: lookErr }, { data: tagRows, error: tagErr }] =
      await Promise.all([
        client
          .from('looks')
          .select('id, title, look_image_url, sort_order, created_at')
          .order('sort_order', { ascending: true, nullsFirst: false })
          .order('created_at', { ascending: true }),
        client
          .from('look_tags')
          .select('id, look_id, product_id, x_percent, y_percent, created_at')
          .order('created_at', { ascending: true }),
      ]);

    if (lookErr) {
      throw new Error(`Failed to load looks: ${lookErr.message}`);
    }
    if (tagErr) {
      throw new Error(`Failed to load look tags: ${tagErr.message}`);
    }

    const tagsByLook = new Map<string, SupabaseLookTagRow[]>();
    ((tagRows ?? []) as SupabaseLookTagRow[]).forEach((tag) => {
      const existing = tagsByLook.get(tag.look_id) ?? [];
      existing.push(tag);
      tagsByLook.set(tag.look_id, existing);
    });

    return ((lookRows ?? []) as SupabaseLookRow[]).map((look) => {
      const rows = tagsByLook.get(look.id) ?? [];
      const taggedProductIds = Array.from(
        new Set(rows.map((r) => r.product_id).filter(Boolean)),
      );
      const pins: Pin[] = rows
        .filter((r) => {
          if (r.x_percent === null || r.y_percent === null) return false;
          const x = Number(r.x_percent);
          const y = Number(r.y_percent);
          return Number.isFinite(x) && Number.isFinite(y);
        })
        .map((r) => ({
          productId: r.product_id,
          xPercent: Number(r.x_percent),
          yPercent: Number(r.y_percent),
        }));

      return {
        id: look.id,
        title: look.title,
        lookImageUrl: sanitizeImageUrl(look.look_image_url),
        taggedProductIds,
        pins,
      };
    });
  },

  async addLook(input: NewLookbookEntryInput): Promise<LookbookEntry> {
    const client = await requireAuthenticatedAdmin();

    const finalLookImageUrl = input.lookImageFile
      ? await uploadMediaFile(input.lookImageFile, 'looks')
      : sanitizeImageUrl(input.lookImageUrl);

    if (!finalLookImageUrl) {
      throw new Error('Upload a valid lookbook photo before saving.');
    }

    const { data: maxOrderRows, error: orderErr } = await client
      .from('looks')
      .select('sort_order')
      .order('sort_order', { ascending: false, nullsFirst: false })
      .limit(1);

    if (orderErr) {
      throw new Error(`Could not determine look order: ${orderErr.message}`);
    }

    const maxOrder = Number(
      (maxOrderRows?.[0] as { sort_order?: number | null } | undefined)
        ?.sort_order ?? 0,
    );
    const nextSortOrder = Number.isFinite(maxOrder) ? maxOrder + 1 : 1;

    const { data: createdLook, error: insertLookErr } = await client
      .from('looks')
      .insert({
        title: input.title.trim(),
        look_image_url: finalLookImageUrl,
        sort_order: nextSortOrder,
      })
      .select('id, title, look_image_url, sort_order, created_at')
      .single();

    if (insertLookErr || !createdLook) {
      throw new Error(
        insertLookErr?.message ?? 'Could not save lookbook entry.',
      );
    }

    const lookRow = createdLook as SupabaseLookRow;
    const cleanPins = (input.pins ?? []).map((pin) => ({
      productId: pin.productId,
      xPercent: Math.max(4, Math.min(96, Math.round(pin.xPercent))),
      yPercent: Math.max(4, Math.min(96, Math.round(pin.yPercent))),
    }));

    const pinnedProductIds = new Set(cleanPins.map((pin) => pin.productId));
    const unpinnedProductIds = Array.from(
      new Set(input.taggedProductIds),
    ).filter((pid) => !pinnedProductIds.has(pid));

    const tagPayload = [
      ...cleanPins.map((pin) => ({
        look_id: lookRow.id,
        product_id: pin.productId,
        x_percent: pin.xPercent,
        y_percent: pin.yPercent,
      })),
      ...unpinnedProductIds.map((pid) => ({
        look_id: lookRow.id,
        product_id: pid,
        x_percent: null as number | null,
        y_percent: null as number | null,
      })),
    ];

    if (tagPayload.length > 0) {
      let { error: tagInsertErr } = await client
        .from('look_tags')
        .insert(tagPayload);

      if (tagInsertErr && tagInsertErr.code === '23502') {
        const fallbackPayload = tagPayload.map((row) => ({
          ...row,
          x_percent: row.x_percent ?? 50,
          y_percent: row.y_percent ?? 50,
        }));
        const retry = await client.from('look_tags').insert(fallbackPayload);
        tagInsertErr = retry.error;
      }

      if (tagInsertErr) {
        await client.from('looks').delete().eq('id', lookRow.id);
        throw new Error(`Could not save look tags: ${tagInsertErr.message}`);
      }
    }

    notifyListeners();
    return {
      id: lookRow.id,
      title: lookRow.title,
      lookImageUrl: sanitizeImageUrl(lookRow.look_image_url),
      taggedProductIds: Array.from(
        new Set([...input.taggedProductIds, ...cleanPins.map((p) => p.productId)]),
      ),
      pins: cleanPins,
    };
  },

  async updateLook(
    id: string,
    input: NewLookbookEntryInput,
  ): Promise<LookbookEntry> {
    const client = await requireAuthenticatedAdmin();

    const finalLookImageUrl = input.lookImageFile
      ? await uploadMediaFile(input.lookImageFile, 'looks')
      : sanitizeImageUrl(input.lookImageUrl);

    if (!finalLookImageUrl) {
      throw new Error('Provide or upload a valid lookbook photo.');
    }

    const { data: updatedLook, error: updateLookErr } = await client
      .from('looks')
      .update({
        title: input.title.trim(),
        look_image_url: finalLookImageUrl,
      })
      .eq('id', id)
      .select('id, title, look_image_url, sort_order, created_at')
      .single();

    if (updateLookErr || !updatedLook) {
      throw new Error(
        updateLookErr?.message ?? 'Could not update lookbook entry.',
      );
    }

    const lookRow = updatedLook as SupabaseLookRow;
    const cleanPins = (input.pins ?? []).map((pin) => ({
      productId: pin.productId,
      xPercent: Math.max(4, Math.min(96, Math.round(pin.xPercent))),
      yPercent: Math.max(4, Math.min(96, Math.round(pin.yPercent))),
    }));

    const pinnedProductIds = new Set(cleanPins.map((pin) => pin.productId));
    const unpinnedProductIds = Array.from(
      new Set(input.taggedProductIds),
    ).filter((pid) => !pinnedProductIds.has(pid));

    const tagPayload = [
      ...cleanPins.map((pin) => ({
        look_id: lookRow.id,
        product_id: pin.productId,
        x_percent: pin.xPercent,
        y_percent: pin.yPercent,
      })),
      ...unpinnedProductIds.map((pid) => ({
        look_id: lookRow.id,
        product_id: pid,
        x_percent: null as number | null,
        y_percent: null as number | null,
      })),
    ];

    const { error: tagDeleteErr } = await client
      .from('look_tags')
      .delete()
      .eq('look_id', id);
    if (tagDeleteErr) {
      throw new Error(`Could not update look tags: ${tagDeleteErr.message}`);
    }

    if (tagPayload.length > 0) {
      let { error: tagInsertErr } = await client
        .from('look_tags')
        .insert(tagPayload);

      if (tagInsertErr && tagInsertErr.code === '23502') {
        const fallbackPayload = tagPayload.map((row) => ({
          ...row,
          x_percent: row.x_percent ?? 50,
          y_percent: row.y_percent ?? 50,
        }));
        const retry = await client.from('look_tags').insert(fallbackPayload);
        tagInsertErr = retry.error;
      }

      if (tagInsertErr) {
        throw new Error(`Could not save look tags: ${tagInsertErr.message}`);
      }
    }

    notifyListeners();
    return {
      id: lookRow.id,
      title: lookRow.title,
      lookImageUrl: sanitizeImageUrl(lookRow.look_image_url),
      taggedProductIds: Array.from(
        new Set([...input.taggedProductIds, ...cleanPins.map((p) => p.productId)]),
      ),
      pins: cleanPins,
    };
  },

  async deleteLook(id: string): Promise<void> {
    const client = await requireAuthenticatedAdmin();

    const { error: tagDeleteErr } = await client
      .from('look_tags')
      .delete()
      .eq('look_id', id);
    if (tagDeleteErr) {
      throw new Error(`Could not delete look tags: ${tagDeleteErr.message}`);
    }

    const { error: lookDeleteErr } = await client
      .from('looks')
      .delete()
      .eq('id', id);
    if (lookDeleteErr) {
      throw new Error(`Could not delete look: ${lookDeleteErr.message}`);
    }

    notifyListeners();
  },

  async listStudioVideos(): Promise<StudioVideo[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('studio_videos')
      .select('id, title, caption, video_url, sort_order, is_active, created_at')
      .order('sort_order', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: true });

    if (error) {
      if (isMissingStudioVideosTableError(error)) {
        return [DEFAULT_SEED_STUDIO_VIDEO];
      }
      throw new Error(`Failed to load studio videos: ${error.message}`);
    }

    const mapped = ((data ?? []) as SupabaseStudioVideoRow[])
      .map(mapStudioVideoRow)
      .filter((video) => Boolean(video.videoUrl));

    if (mapped.length === 0) {
      return [DEFAULT_SEED_STUDIO_VIDEO];
    }

    return mapped;
  },

  async checkStudioVideosSetup(): Promise<string | null> {
    if (!supabase) return null;
    const { error } = await supabase.from('studio_videos').select('id').limit(1);
    if (!error) return null;
    return formatStudioVideoDbError(error, 'load studio videos');
  },

  async addStudioVideo(input: NewStudioVideoInput): Promise<StudioVideo> {
    const client = await requireAuthenticatedAdmin();
    await assertStudioVideosReady(client);

    const finalVideoUrl = input.videoFile
      ? await uploadMediaFile(input.videoFile, 'videos')
      : sanitizeImageUrl(input.videoUrl);

    if (!finalVideoUrl) {
      throw new Error('Upload a valid studio video before saving.');
    }

    let nextSortOrder =
      typeof input.sortOrder === 'number' && Number.isFinite(input.sortOrder)
        ? Math.max(1, Math.round(input.sortOrder))
        : 0;

    if (!nextSortOrder) {
      const { data: maxOrderRows, error: orderErr } = await client
        .from('studio_videos')
        .select('sort_order')
        .order('sort_order', { ascending: false, nullsFirst: false })
        .limit(1);

      if (orderErr) {
        throw new Error(
          formatStudioVideoDbError(orderErr, 'determine studio video order'),
        );
      }

      const maxOrder = Number(
        (maxOrderRows?.[0] as { sort_order?: number | null } | undefined)
          ?.sort_order ?? 0,
      );
      nextSortOrder = Number.isFinite(maxOrder) ? maxOrder + 1 : 1;
    }

    const { data: createdVideo, error: insertErr } = await client
      .from('studio_videos')
      .insert({
        title: input.title.trim(),
        caption: cleanOptionalText(input.caption) ?? null,
        video_url: finalVideoUrl,
        sort_order: nextSortOrder,
        is_active: input.isActive ?? true,
      })
      .select('id, title, caption, video_url, sort_order, is_active, created_at')
      .single();

    if (insertErr || !createdVideo) {
      throw new Error(
        formatStudioVideoDbError(insertErr, 'save studio video'),
      );
    }

    notifyListeners();
    return mapStudioVideoRow(createdVideo as SupabaseStudioVideoRow);
  },

  async updateStudioVideo(
    id: string,
    input: NewStudioVideoInput,
  ): Promise<StudioVideo> {
    if (id === DEFAULT_SEED_STUDIO_VIDEO.id) {
      return this.addStudioVideo(input);
    }

    const client = await requireAuthenticatedAdmin();
    await assertStudioVideosReady(client);

    const finalVideoUrl = input.videoFile
      ? await uploadMediaFile(input.videoFile, 'videos')
      : sanitizeImageUrl(input.videoUrl);

    if (!finalVideoUrl) {
      throw new Error('Provide or upload a valid studio video.');
    }

    const updatePayload: Record<string, unknown> = {
      title: input.title.trim(),
      caption: cleanOptionalText(input.caption) ?? null,
      video_url: finalVideoUrl,
      is_active: input.isActive ?? true,
      updated_at: new Date().toISOString(),
    };

    if (
      typeof input.sortOrder === 'number' &&
      Number.isFinite(input.sortOrder) &&
      input.sortOrder > 0
    ) {
      updatePayload.sort_order = Math.round(input.sortOrder);
    }

    const { data: updatedVideo, error: updateErr } = await client
      .from('studio_videos')
      .update(updatePayload)
      .eq('id', id)
      .select('id, title, caption, video_url, sort_order, is_active, created_at')
      .single();

    if (updateErr || !updatedVideo) {
      throw new Error(
        formatStudioVideoDbError(updateErr, 'update studio video'),
      );
    }

    notifyListeners();
    return mapStudioVideoRow(updatedVideo as SupabaseStudioVideoRow);
  },

  async toggleStudioVideoActive(id: string): Promise<void> {
    if (id === DEFAULT_SEED_STUDIO_VIDEO.id) {
      await this.addStudioVideo({
        title: DEFAULT_SEED_STUDIO_VIDEO.title,
        caption: DEFAULT_SEED_STUDIO_VIDEO.caption,
        videoUrl: DEFAULT_SEED_STUDIO_VIDEO.videoUrl,
        sortOrder: DEFAULT_SEED_STUDIO_VIDEO.sortOrder,
        isActive: !DEFAULT_SEED_STUDIO_VIDEO.isActive,
      });
      return;
    }

    const client = await requireAuthenticatedAdmin();

    const { data: current, error: fetchErr } = await client
      .from('studio_videos')
      .select('is_active')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr || !current) {
      throw new Error(
        formatStudioVideoDbError(fetchErr, 'load studio video status'),
      );
    }

    const nextActive = !(current as { is_active: boolean | null }).is_active;

    const { error: updateErr } = await client
      .from('studio_videos')
      .update({
        is_active: nextActive,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (updateErr) {
      throw new Error(
        formatStudioVideoDbError(updateErr, 'update studio video visibility'),
      );
    }

    notifyListeners();
  },

  async reorderStudioVideos(orderedIds: string[]): Promise<void> {
    const cleanIds = orderedIds.filter(
      (id) => id !== DEFAULT_SEED_STUDIO_VIDEO.id,
    );
    if (cleanIds.length === 0) return;

    const client = await requireAuthenticatedAdmin();
    const nowIso = new Date().toISOString();

    for (let index = 0; index < cleanIds.length; index += 1) {
      const id = cleanIds[index];
      const { error } = await client
        .from('studio_videos')
        .update({ sort_order: index + 1, updated_at: nowIso })
        .eq('id', id);
      if (error) {
        throw new Error(
          formatStudioVideoDbError(error, 'reorder studio videos'),
        );
      }
    }

    notifyListeners();
  },

  async deleteStudioVideo(id: string): Promise<void> {
    if (id === DEFAULT_SEED_STUDIO_VIDEO.id) {
      return;
    }

    const client = await requireAuthenticatedAdmin();

    const { error: deleteErr } = await client
      .from('studio_videos')
      .delete()
      .eq('id', id);
    if (deleteErr) {
      throw new Error(
        formatStudioVideoDbError(deleteErr, 'delete studio video'),
      );
    }

    notifyListeners();
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  async getSiteSettings(): Promise<SiteSettings> {
    return SAMPLE_SITE_SETTINGS;
  },
};
