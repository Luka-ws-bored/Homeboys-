import lookbookLagosCargoImg from '../assets/images/lookbook_lagos_cargo_1796573323682.jpg';
import lookbookLagosLinenImg from '../assets/images/lookbook_lagos_linen_1796573322510.jpg';
import lookbookLagosWorkwearImg from '../assets/images/lookbook_lagos_workwear_1796573322100.jpg';
import newArrivalsLagosImg from '../assets/images/new_arrivals_lagos_editorial_1796573322220.jpg';
import pleatedWoolTrousersImg from '../assets/images/product_pleated_wool_trousers_1796573324195.jpg';
import vintageIndigoJacketImg from '../assets/images/product_vintage_indigo_jacket_1796573322393.jpg';
import {
  ANNOUNCEMENT_COPY,
  FREE_DELIVERY_THRESHOLD_KOBO,
} from '../lib/constants';
import type {
  Condition,
  LookbookEntry,
  NewLookbookEntryInput,
  NewProductInput,
  Product,
  ProductFilters,
  SiteSettings,
} from '../types';
import type { StoreRepository } from './repository';

const PRODUCTS_STORAGE_KEY = 'homeboys_admin_products_v1';
const PRODUCT_EDITS_KEY = 'homeboys_product_edits_v1';
const LOOKS_STORAGE_KEY = 'homeboys_admin_looks_v1';
const HIDDEN_PRODUCTS_KEY = 'homeboys_hidden_product_ids_v1';
const HIDDEN_LOOKS_KEY = 'homeboys_hidden_look_ids_v1';
const HOME_OVERRIDES_KEY = 'homeboys_home_overrides_v1';

// Seeded studio products
const SEED_PRODUCTS: Product[] = [
  {
    id: 'prod-01',
    slug: 'washed-indigo-chore-jacket',
    name: 'Washed Indigo Chore Jacket',
    description:
      'One-of-one boxy workwear chore jacket with honest wear along the elbows and four-button placket.',
    priceNaira: 48000,
    condition: 'Gently Worn',
    audience: 'Guys',
    category: 'Outerwear',
    status: 'Available',
    imageUrl: vintageIndigoJacketImg,
    images: [vintageIndigoJacketImg],
    size: 'L',
    fabric: '100% Heavyweight Cotton Twill',
    measurements: 'Chest 60cm, Length 72cm, Shoulder 50cm',
    details: [
      'Three patch utility pockets with copper-tone rivets',
      'Natural sun-faded patina along sleeves and seams',
      'Single-needle topstitching throughout',
    ],
    care: 'Cold hand wash or gentle cycle inside out. Line dry in shade.',
    isUnisex: true,
    isNew: true,
    createdAt: '2026-12-01T10:00:00Z',
  },
  {
    id: 'prod-02',
    slug: 'charcoal-pleated-wool-trousers',
    name: 'Double-Pleated Wool Trousers',
    description:
      'Tailored charcoal flannel trousers discovered in crisp condition with an easy wide silhouette.',
    priceNaira: 36000,
    condition: 'Mint',
    audience: 'Guys',
    category: 'Pants / Bottoms',
    status: 'Available',
    imageUrl: pleatedWoolTrousersImg,
    images: [pleatedWoolTrousersImg],
    size: 'M (32" Waist)',
    fabric: '95% Virgin Wool, 5% Polyamide',
    measurements: 'Waist 81cm, Inseam 77cm, Hem 23cm',
    details: [
      'Deep double front pleats for wide-leg drape',
      'Horn button waist tab and half-lined knee',
      'Side slash pockets with rear welt closures',
    ],
    care: 'Dry clean only. Steam lightly to press pleats.',
    isNew: true,
    createdAt: '2026-11-30T10:00:00Z',
  },
  {
    id: 'prod-03',
    slug: 'sand-boxy-linen-blazer',
    name: 'Sand Boxy Linen Blazer',
    description:
      'Relaxed sand-toned linen blazer with clean architectural lapels and soft drape.',
    priceNaira: 42000,
    condition: 'Mint',
    audience: 'Babes',
    category: 'Outerwear',
    status: 'Available',
    imageUrl: '/placeholders/garment-blazer.svg',
    images: ['/placeholders/garment-blazer.svg', lookbookLagosLinenImg],
    size: 'M',
    fabric: '100% Breathable Linen',
    measurements: 'Chest 54cm, Length 71cm, Shoulder 45cm',
    details: [
      'Unstructured shoulder construction for relaxed layering',
      'Two-button front with dual flap pockets',
      'Breathable open-weave texture suited to Lagos heat',
    ],
    care: 'Gentle cold wash or dry clean. Press while damp.',
    isNew: true,
    createdAt: '2026-11-29T10:00:00Z',
  },
  {
    id: 'prod-04',
    slug: 'charcoal-archive-graphic-tee',
    name: 'Washed Charcoal Graphic Tee',
    description:
      'Softened heavyweight jersey tee with a sun-faded charcoal wash and tonal print.',
    priceNaira: 16500,
    condition: 'Gently Worn',
    audience: 'Babes',
    category: 'Tops',
    status: 'Available',
    imageUrl: '/placeholders/garment-tee.svg',
    images: ['/placeholders/garment-tee.svg'],
    size: 'S',
    fabric: '100% Combed Cotton Jersey',
    measurements: 'Chest 50cm, Length 66cm, Shoulder 46cm',
    details: [
      'Sun-washed charcoal dye with cracked chest print',
      'Tubular knit body with no side seams',
      'Ribbed crew neckline holds structure',
    ],
    care: 'Machine wash cold with like colours. Hang dry.',
    isNew: true,
    createdAt: '2026-11-28T10:00:00Z',
  },
  {
    id: 'prod-05',
    slug: 'raw-denim-split-midi-skirt',
    name: 'Raw Indigo Split Midi Skirt',
    description:
      'Structured indigo denim midi skirt with an asymmetric seam and clean raw-edge finish.',
    priceNaira: 29000,
    condition: 'Gently Worn',
    audience: 'Babes',
    category: 'Pants / Bottoms',
    status: 'Available',
    imageUrl: '/placeholders/garment-skirt.svg',
    images: ['/placeholders/garment-skirt.svg'],
    size: 'S (27" Waist)',
    fabric: '100% Rigid Indigo Denim',
    measurements: 'Waist 69cm, Length 82cm, Hip 94cm',
    details: [
      'Centre-front walking slit with subtle frayed hem',
      'High-rise waist with five-pocket hardware',
      'Mid-weight non-stretch denim',
    ],
    care: 'Wash infrequently in cold water. Air dry.',
    isNew: false,
    createdAt: '2026-11-26T10:00:00Z',
  },
  {
    id: 'prod-06',
    slug: 'woven-leather-crossbody-bag',
    name: 'Woven Leather Crossbody',
    description:
      'Compact woven black leather crossbody with clean architectural lines.',
    priceNaira: 39000,
    condition: 'Mint',
    audience: 'Babes',
    category: 'Accessories',
    status: 'Reserved',
    imageUrl: '/placeholders/garment-bag.svg',
    images: ['/placeholders/garment-bag.svg'],
    size: 'One Size',
    fabric: '100% Full-Grain Calf Leather',
    measurements: 'Width 24cm, Height 17cm, Strap Drop 52cm',
    details: [
      'Hand-plaited basketweave exterior',
      'Adjustable crossbody strap with matte brass buckle',
      'Suede-lined interior slip pocket',
    ],
    care: 'Wipe clean with a dry cloth. Condition leather seasonally.',
    isUnisex: true,
    isNew: true,
    createdAt: '2026-11-25T10:00:00Z',
  },
  {
    id: 'prod-07',
    slug: 'heavyweight-ecru-studio-tee',
    name: 'Heavyweight Ecru Studio Tee',
    description:
      'Boxy staple tee in heavyweight ecru cotton, built to anchor layered silhouettes.',
    priceNaira: 15000,
    condition: 'Mint',
    audience: 'Guys',
    category: 'Tops',
    status: 'Available',
    imageUrl: '/placeholders/garment-tee-ecru.svg',
    images: ['/placeholders/garment-tee-ecru.svg'],
    size: 'L',
    fabric: '100% Loopwheel Cotton',
    measurements: 'Chest 58cm, Length 71cm, Shoulder 52cm',
    details: [
      'Dry-hand 280gsm cotton knit',
      'Dropped shoulder with thick bound collar',
      'Clean unbleached ecru tone',
    ],
    care: 'Machine wash cold. Lay flat to dry.',
    isNew: false,
    createdAt: '2026-11-22T10:00:00Z',
  },
  {
    id: 'prod-08',
    slug: 'distressed-olive-field-jacket',
    name: 'Distressed Olive Field Jacket',
    description:
      'Character-rich military field jacket with natural distress at the sleeves and pockets.',
    priceNaira: 52000,
    condition: 'Distressed',
    audience: 'Guys',
    category: 'Outerwear',
    status: 'Available',
    imageUrl: '/placeholders/garment-field-jacket.svg',
    images: ['/placeholders/garment-field-jacket.svg', lookbookLagosCargoImg],
    size: 'L',
    fabric: '100% Waxed Cotton Sateen',
    measurements: 'Chest 61cm, Length 76cm, Shoulder 51cm',
    details: [
      'Four bellows cargo pockets with concealed snaps',
      'Authentic cuff abrasion and mellowed olive fade',
      'Internal waist drawcord for adjustable fit',
    ],
    care: 'Spot clean with damp sponge. Do not dry clean.',
    isNew: true,
    createdAt: '2026-11-21T10:00:00Z',
  },
  {
    id: 'prod-09',
    slug: 'oatmeal-ribbed-knit-vest',
    name: 'Oatmeal Ribbed Knit Vest',
    description:
      'Textural oatmeal sleeveless knit vest ideal over crisp tees or under field coats.',
    priceNaira: 24000,
    condition: 'Gently Worn',
    audience: 'Guys',
    category: 'Tops',
    status: 'Available',
    imageUrl: '/placeholders/garment-vest.svg',
    images: ['/placeholders/garment-vest.svg'],
    size: 'M',
    fabric: '80% Cotton, 20% Linen Knit',
    measurements: 'Chest 53cm, Length 63cm, Shoulder 43cm',
    details: [
      'Chunky fisherman rib texture with V-neckline',
      'Wide ribbed hem sits neatly at the waist',
      'Lightweight enough for year-round layering',
    ],
    care: 'Hand wash cold. Reshape and dry flat.',
    isUnisex: true,
    isNew: false,
    createdAt: '2026-11-19T10:00:00Z',
  },
  {
    id: 'prod-10',
    slug: 'obsidian-utility-cargo-trousers',
    name: 'Obsidian Utility Cargo Pants',
    description:
      'Straight-leg matte black ripstop cargo trousers with understated utilitarian hardware.',
    priceNaira: 34000,
    condition: 'Gently Worn',
    audience: 'Guys',
    category: 'Pants / Bottoms',
    status: 'Sold',
    imageUrl: '/placeholders/garment-cargo.svg',
    images: ['/placeholders/garment-cargo.svg'],
    size: 'L (34" Waist)',
    fabric: '100% Cotton Ripstop',
    measurements: 'Waist 86cm, Inseam 76cm, Hem 22cm',
    details: [
      'Gusseted side cargo pockets',
      'Articulated knee darts for relaxed movement',
      'Drawcord hem toggles',
    ],
    care: 'Machine wash cold. Tumble dry low.',
    isNew: false,
    createdAt: '2026-11-17T10:00:00Z',
  },
  {
    id: 'prod-11',
    slug: 'ochre-printed-camp-shirt',
    name: 'Ochre Geometric Camp Shirt',
    description:
      'Fluid short-sleeve camp-collar shirt in warm ochre geometric print.',
    priceNaira: 27500,
    condition: 'Mint',
    audience: 'Guys',
    category: 'Tops',
    status: 'Available',
    imageUrl: '/placeholders/garment-shirt.svg',
    images: ['/placeholders/garment-shirt.svg'],
    size: 'M',
    fabric: '100% Cupro Silk Blend',
    measurements: 'Chest 57cm, Length 70cm, Shoulder 48cm',
    details: [
      'Open revere camp collar with mother-of-pearl buttons',
      'Warm ochre and espresso geometric motif',
      'Fluid, cool-touch drape',
    ],
    care: 'Hand wash cold. Hang dry.',
    isUnisex: true,
    isNew: true,
    createdAt: '2026-11-15T10:00:00Z',
  },
  {
    id: 'prod-12',
    slug: 'washed-black-canvas-work-coat',
    name: 'Washed Black Canvas Work Coat',
    description:
      'Oversized sun-faded black duck canvas coat with broken-in softness.',
    priceNaira: 56000,
    condition: 'Gently Worn',
    audience: 'Guys',
    category: 'Outerwear',
    status: 'Sold',
    imageUrl: '/placeholders/garment-coat.svg',
    images: ['/placeholders/garment-coat.svg'],
    size: 'XL',
    fabric: '100% Duck Canvas',
    measurements: 'Chest 64cm, Length 78cm, Shoulder 53cm',
    details: [
      'Contrast corduroy collar',
      'Heavy-duty brass zip under storm flap',
      'Generous boxy cut for oversized layering',
    ],
    care: 'Spot clean or cold gentle wash.',
    isNew: false,
    createdAt: '2026-11-10T10:00:00Z',
  },
];

// Seeded lookbook entries
const SEED_LOOKS: LookbookEntry[] = [
  {
    id: 'look-01',
    title: 'Studio Workwear',
    caption: 'Indigo chore layering with tailored wool drape.',
    lookImageUrl: lookbookLagosWorkwearImg,
    taggedProductIds: ['prod-01', 'prod-07', 'prod-02'],
    pins: [
      { productId: 'prod-01', xPercent: 38, yPercent: 46 },
      { productId: 'prod-07', xPercent: 52, yPercent: 31 },
      { productId: 'prod-02', xPercent: 52, yPercent: 69 },
    ],
  },
  {
    id: 'look-02',
    title: 'Courtyard Linen',
    caption: 'Structured sand tailoring paired with raw denim.',
    lookImageUrl: lookbookLagosLinenImg,
    taggedProductIds: ['prod-03', 'prod-04', 'prod-06', 'prod-05'],
    pins: [
      { productId: 'prod-03', xPercent: 61, yPercent: 48 },
      { productId: 'prod-04', xPercent: 50, yPercent: 34 },
      { productId: 'prod-06', xPercent: 41, yPercent: 53 },
      { productId: 'prod-05', xPercent: 52, yPercent: 71 },
    ],
  },
  {
    id: 'look-03',
    title: 'Concrete Field',
    caption: 'Distressed olive canvas over textured knitwear.',
    lookImageUrl: lookbookLagosCargoImg,
    taggedProductIds: ['prod-08', 'prod-09', 'prod-10'],
    pins: [
      { productId: 'prod-08', xPercent: 36, yPercent: 47 },
      { productId: 'prod-09', xPercent: 52, yPercent: 31 },
      { productId: 'prod-10', xPercent: 55, yPercent: 66 },
    ],
  },
  {
    id: 'look-04',
    title: 'Lagos Late Light',
    caption: 'Printed camp shirts layered under heavy canvas.',
    lookImageUrl: newArrivalsLagosImg,
    taggedProductIds: ['prod-01', 'prod-11', 'prod-12'],
    pins: [
      { productId: 'prod-01', xPercent: 36, yPercent: 42 },
      { productId: 'prod-11', xPercent: 58, yPercent: 36 },
      { productId: 'prod-12', xPercent: 68, yPercent: 52 },
    ],
  },
];

const SAMPLE_SITE_SETTINGS: SiteSettings = {
  announcementText: ANNOUNCEMENT_COPY,
  freeDeliveryThresholdKobo: FREE_DELIVERY_THRESHOLD_KOBO,
};

const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function readStoredArray<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeStoredArray<T>(key: string, items: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    throw new Error(
      'Local browser storage is full. Use smaller images or reset test items.',
    );
  }
}

function readHomeOverrides(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(HOME_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, boolean>)
      : {};
  } catch {
    return {};
  }
}

function writeHomeOverrides(overrides: Record<string, boolean>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HOME_OVERRIDES_KEY, JSON.stringify(overrides));
  } catch {
    throw new Error(
      'Local browser storage is full. Use smaller images or reset test items.',
    );
  }
}

function readProductEdits(): Record<string, Partial<Product>> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PRODUCT_EDITS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, Partial<Product>>)
      : {};
  } catch {
    return {};
  }
}

function writeProductEdits(edits: Record<string, Partial<Product>>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PRODUCT_EDITS_KEY, JSON.stringify(edits));
  } catch {
    throw new Error(
      'Local browser storage is full. Use smaller images or reset test items.',
    );
  }
}

function cleanOptionalText(value?: string): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function cleanOptionalDetails(details?: string[]): string[] | undefined {
  if (!details || details.length === 0) return undefined;
  const cleaned = details.map((d) => d.trim()).filter((d) => d.length > 0);
  return cleaned.length > 0 ? cleaned : undefined;
}

function normalizeConditionValue(raw: string): Condition {
  const lower = raw.trim().toLowerCase();
  if (lower === 'mint') return 'Mint';
  if (lower === 'gently_worn' || lower === 'gently worn') return 'Gently Worn';
  if (lower === 'distressed') return 'Distressed';
  return 'Gently Worn';
}

function getAllProducts(): Product[] {
  const custom = readStoredArray<Product>(PRODUCTS_STORAGE_KEY);
  const hiddenIds = new Set(readStoredArray<string>(HIDDEN_PRODUCTS_KEY));
  const homeOverrides = readHomeOverrides();
  const productEdits = readProductEdits();

  return [...custom, ...SEED_PRODUCTS]
    .filter((item) => !hiddenIds.has(item.id))
    .map((item) => {
      const merged =
        item.id in productEdits ? { ...item, ...productEdits[item.id] } : item;
      return {
        ...merged,
        condition: normalizeConditionValue(merged.condition),
        featuredOnHome:
          merged.id in homeOverrides
            ? homeOverrides[merged.id]
            : (merged.featuredOnHome ?? Boolean(merged.isNew)),
      };
    });
}

function getAllLooks(): LookbookEntry[] {
  const custom = readStoredArray<LookbookEntry>(LOOKS_STORAGE_KEY);
  const hiddenLookIds = new Set(readStoredArray<string>(HIDDEN_LOOKS_KEY));
  const hiddenProductIds = new Set(
    readStoredArray<string>(HIDDEN_PRODUCTS_KEY),
  );

  return [...custom, ...SEED_LOOKS]
    .filter((look) => !hiddenLookIds.has(look.id))
    .map((look) => ({
      ...look,
      taggedProductIds: look.taggedProductIds.filter(
        (id) => !hiddenProductIds.has(id),
      ),
      pins: (look.pins ?? []).filter(
        (pin) => !hiddenProductIds.has(pin.productId),
      ),
    }));
}

function slugifyName(name: string, existingSlugs: Set<string>): string {
  const base = name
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

export const mockRepository: StoreRepository = {
  async listProducts(filters?: ProductFilters): Promise<Product[]> {
    let items = getAllProducts();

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
        items = items.filter(
          (item) => item.category.toLowerCase() === 'tops',
        );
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
    }

    if (filters?.onlyNew) {
      items = items.filter((item) => item.isNew);
    }

    if (filters?.search && filters.search.trim().length > 0) {
      const q = filters.search.trim().toLowerCase();
      items = items.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.audience.toLowerCase().includes(q) ||
          item.condition.toLowerCase().includes(q) ||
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
  },

  async getProductBySlug(slug: string): Promise<Product | null> {
    return getAllProducts().find((item) => item.slug === slug) ?? null;
  },

  async getProductById(id: string): Promise<Product | null> {
    return getAllProducts().find((item) => item.id === id) ?? null;
  },

  async getRelatedProducts(id: string, limit = 4): Promise<Product[]> {
    const all = getAllProducts();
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
    const existing = getAllProducts();
    const existingSlugs = new Set(existing.map((item) => item.slug));
    const now = new Date().toISOString();
    const featured = input.featuredOnHome ?? true;

    const newProduct: Product = {
      id: `prod-${Date.now()}`,
      slug: slugifyName(input.name, existingSlugs),
      name: input.name.trim(),
      description: input.description.trim(),
      priceNaira: Math.max(0, Math.round(input.priceNaira)),
      condition: input.condition,
      audience: input.audience,
      category: input.category,
      status: input.status,
      imageUrl: input.imageUrl,
      images: [input.imageUrl],
      size: 'One of one',
      measurements: cleanOptionalText(input.measurements),
      details: cleanOptionalDetails(input.details),
      fabric: cleanOptionalText(input.fabric),
      care: cleanOptionalText(input.care),
      fabricCare: cleanOptionalText(input.fabricCare),
      isNew: true,
      featuredOnHome: featured,
      createdAt: now,
    };

    const custom = readStoredArray<Product>(PRODUCTS_STORAGE_KEY);
    writeStoredArray(PRODUCTS_STORAGE_KEY, [newProduct, ...custom]);
    notifyListeners();
    return newProduct;
  },

  async updateProduct(id: string, input: NewProductInput): Promise<Product> {
    const custom = readStoredArray<Product>(PRODUCTS_STORAGE_KEY);
    const customIndex = custom.findIndex((item) => item.id === id);
    const measurements = cleanOptionalText(input.measurements);
    const details = cleanOptionalDetails(input.details);
    const fabricCare = cleanOptionalText(input.fabricCare);
    const fabric = cleanOptionalText(input.fabric);
    const care = cleanOptionalText(input.care);

    const patch: Partial<Product> = {
      name: input.name.trim(),
      description: input.description.trim(),
      priceNaira: Math.max(0, Math.round(input.priceNaira)),
      condition: input.condition,
      audience: input.audience,
      category: input.category,
      status: input.status,
      imageUrl: input.imageUrl,
      featuredOnHome: input.featuredOnHome ?? true,
      measurements,
      details,
      fabricCare,
      fabric,
      care,
    };

    if (customIndex >= 0) {
      const existingCustom = custom[customIndex];
      const nextImages =
        existingCustom.imageUrl === input.imageUrl
          ? existingCustom.images
          : [input.imageUrl];
      const updatedCustom: Product = {
        ...existingCustom,
        ...patch,
        images: nextImages,
      };
      const nextCustomList = [...custom];
      nextCustomList[customIndex] = updatedCustom;
      writeStoredArray(PRODUCTS_STORAGE_KEY, nextCustomList);

      const overrides = readHomeOverrides();
      if (id in overrides) {
        delete overrides[id];
        writeHomeOverrides(overrides);
      }

      notifyListeners();
      return updatedCustom;
    }

    const seedItem = SEED_PRODUCTS.find((item) => item.id === id);
    if (!seedItem) {
      throw new Error('Product not found.');
    }

    const edits = readProductEdits();
    const nextImages =
      seedItem.imageUrl === input.imageUrl ? seedItem.images : [input.imageUrl];
    edits[id] = {
      ...patch,
      images: nextImages,
    };
    writeProductEdits(edits);

    const overrides = readHomeOverrides();
    if (id in overrides) {
      delete overrides[id];
      writeHomeOverrides(overrides);
    }

    notifyListeners();
    const updated = getAllProducts().find((item) => item.id === id);
    if (!updated) {
      throw new Error('Product not found.');
    }
    return updated;
  },

  async deleteProduct(id: string): Promise<void> {
    const custom = readStoredArray<Product>(PRODUCTS_STORAGE_KEY);
    const isCustom = custom.some((item) => item.id === id);

    if (isCustom) {
      writeStoredArray(
        PRODUCTS_STORAGE_KEY,
        custom.filter((item) => item.id !== id),
      );
    } else {
      const hidden = readStoredArray<string>(HIDDEN_PRODUCTS_KEY);
      if (!hidden.includes(id)) {
        writeStoredArray(HIDDEN_PRODUCTS_KEY, [...hidden, id]);
      }
    }

    // Clean up references in custom looks
    const customLooks = readStoredArray<LookbookEntry>(LOOKS_STORAGE_KEY);
    if (customLooks.length > 0) {
      const updatedLooks = customLooks.map((look) => ({
        ...look,
        taggedProductIds: look.taggedProductIds.filter((pid) => pid !== id),
        pins: (look.pins ?? []).filter((pin) => pin.productId !== id),
      }));
      writeStoredArray(LOOKS_STORAGE_KEY, updatedLooks);
    }

    const overrides = readHomeOverrides();
    if (id in overrides) {
      delete overrides[id];
      writeHomeOverrides(overrides);
    }

    const edits = readProductEdits();
    if (id in edits) {
      delete edits[id];
      writeProductEdits(edits);
    }

    notifyListeners();
  },

  async toggleProductHomepage(id: string): Promise<void> {
    const current = getAllProducts().find((item) => item.id === id);
    if (!current) return;
    const overrides = readHomeOverrides();
    overrides[id] = !current.featuredOnHome;
    writeHomeOverrides(overrides);
    notifyListeners();
  },

  async listLooks(): Promise<LookbookEntry[]> {
    return getAllLooks();
  },

  async addLook(input: NewLookbookEntryInput): Promise<LookbookEntry> {
    const cleanPins = (input.pins ?? []).map((pin) => ({
      productId: pin.productId,
      xPercent: Math.max(4, Math.min(96, Math.round(pin.xPercent))),
      yPercent: Math.max(4, Math.min(96, Math.round(pin.yPercent))),
    }));
    const mergedIds = Array.from(
      new Set([
        ...input.taggedProductIds,
        ...cleanPins.map((pin) => pin.productId),
      ]),
    );

    const newLook: LookbookEntry = {
      id: `look-${Date.now()}`,
      title: input.title.trim(),
      lookImageUrl: input.lookImageUrl,
      taggedProductIds: mergedIds,
      pins: cleanPins,
    };

    const custom = readStoredArray<LookbookEntry>(LOOKS_STORAGE_KEY);
    writeStoredArray(LOOKS_STORAGE_KEY, [newLook, ...custom]);
    notifyListeners();
    return newLook;
  },

  async deleteLook(id: string): Promise<void> {
    const custom = readStoredArray<LookbookEntry>(LOOKS_STORAGE_KEY);
    const isCustom = custom.some((look) => look.id === id);

    if (isCustom) {
      writeStoredArray(
        LOOKS_STORAGE_KEY,
        custom.filter((look) => look.id !== id),
      );
    } else {
      const hidden = readStoredArray<string>(HIDDEN_LOOKS_KEY);
      if (!hidden.includes(id)) {
        writeStoredArray(HIDDEN_LOOKS_KEY, [...hidden, id]);
      }
    }

    notifyListeners();
  },

  async resetLocalData(): Promise<void> {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(PRODUCTS_STORAGE_KEY);
      window.localStorage.removeItem(PRODUCT_EDITS_KEY);
      window.localStorage.removeItem(LOOKS_STORAGE_KEY);
      window.localStorage.removeItem(HIDDEN_PRODUCTS_KEY);
      window.localStorage.removeItem(HIDDEN_LOOKS_KEY);
      window.localStorage.removeItem(HOME_OVERRIDES_KEY);
    }
    notifyListeners();
  },

  getCustomCounts(): { products: number; looks: number } {
    const customProducts = readStoredArray<Product>(PRODUCTS_STORAGE_KEY).length;
    const editsCount = Object.keys(readProductEdits()).length;
    const hiddenProducts = readStoredArray<string>(HIDDEN_PRODUCTS_KEY).length;
    const overridesCount = Object.keys(readHomeOverrides()).length;
    const customLooks = readStoredArray<LookbookEntry>(LOOKS_STORAGE_KEY).length;
    const hiddenLooks = readStoredArray<string>(HIDDEN_LOOKS_KEY).length;
    return {
      products: customProducts + editsCount + hiddenProducts + overridesCount,
      looks: customLooks + hiddenLooks,
    };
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
