export interface ServerEnv {
  Test_secret_key?: string;
  TEST_SECRET_KEY?: string;
  PAYSTACK_SECRET_KEY?: string;
  PAYSTACK_TEST_SECRET_KEY?: string;
  Webhook_signing_secret?: string;
  WEBHOOK_SIGNING_SECRET?: string;
  PAYSTACK_WEBHOOK_SECRET?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_SECRET_KEY?: string;
  SERVICE_ROLE_KEY?: string;
  SUPABASE_URL?: string;
  VITE_SUPABASE_URL?: string;
  PUBLIC_SUPABASE_URL?: string;
  APP_URL?: string;
}

interface WishlistRequestBody {
  wishlist_id?: unknown;
  product_id?: unknown;
  saved?: unknown;
  email?: unknown;
  instagram?: unknown;
  amount_ngn?: unknown;
}

export interface SafeOrderItem {
  product_id: string;
  slug: string;
  name: string;
  price_naira: number;
  condition: string;
  image_url: string;
}

export interface SafeOrderStatusResponse {
  order_reference: string;
  status: string;
  amount_ngn: number;
  items: SafeOrderItem[];
  paid_at: string | null;
  reserved_until: string | null;
  resolution_required: boolean;
}

interface SupabaseProductRecord {
  id: string;
  slug: string;
  name: string;
  price_naira: number | string;
  condition: string | null;
  status?: string | null;
  is_sold?: boolean | null;
  stock_count?: number | string | null;
  reserved_until?: string | null;
  image_url?: string | null;
}

interface SupabaseOrderRecord {
  id?: string;
  order_reference: string;
  status: string;
  amount_ngn: number | string;
  wishlist_bid_id?: string | null;
  items?: unknown;
  paid_at?: string | null;
  reserved_until?: string | null;
  resolution_required?: boolean | null;
}

const DELIVERY_ZONE_ALLOWLIST = new Map<string, string>([
  ['lagos_island', 'Lagos Island'],
  ['lagos island', 'Lagos Island'],
  ['lagos_mainland', 'Lagos Mainland'],
  ['lagos mainland', 'Lagos Mainland'],
  ['nationwide', 'Outside Lagos (Nationwide)'],
  ['outside lagos (nationwide)', 'Outside Lagos (Nationwide)'],
  ['outside_lagos', 'Outside Lagos (Nationwide)'],
]);

const HOLD_WINDOW_MINUTES = 15;
const MAX_CHECKOUT_ITEMS = 25;

export function nairaToKobo(amountNgn: number): number {
  if (!Number.isFinite(amountNgn)) return 0;
  return Math.round(amountNgn * 100);
}

export function koboToNaira(amountKobo: number): number {
  if (!Number.isFinite(amountKobo)) return 0;
  return Math.round(amountKobo / 100);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

async function parseWishlistBody(
  request: Request,
): Promise<
  | { ok: true; wishlistId: string; productId: string; body: WishlistRequestBody }
  | { ok: false; response: Response }
> {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    return {
      ok: false,
      response: jsonResponse({ error: 'Invalid JSON request body.' }, 400),
    };
  }

  if (!isRecord(value)) {
    return {
      ok: false,
      response: jsonResponse({ error: 'A JSON object is required.' }, 400),
    };
  }
  const body = value as WishlistRequestBody;
  const wishlistId =
    typeof body.wishlist_id === 'string' ? body.wishlist_id.trim() : '';
  const productId =
    typeof body.product_id === 'string' ? body.product_id.trim() : '';
  if (!UUID_PATTERN.test(wishlistId) || !UUID_PATTERN.test(productId)) {
    return {
      ok: false,
      response: jsonResponse(
        { error: 'wishlist_id and product_id must be valid UUIDs.' },
        400,
      ),
    };
  }
  return { ok: true, wishlistId, productId, body };
}

function getWishlistSupabaseConfig(env: ServerEnv) {
  const config = getSupabaseConfig(env);
  return config
    ? { ok: true as const, config }
    : {
        ok: false as const,
        response: jsonResponse(
          {
            error:
              'Wishlist API configuration is incomplete. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.',
          },
          500,
        ),
      };
}

async function handleWishlistItem(
  request: Request,
  env: ServerEnv,
): Promise<Response> {
  const parsed = await parseWishlistBody(request);
  if (!parsed.ok) return parsed.response;
  if (typeof parsed.body.saved !== 'boolean') {
    return jsonResponse({ error: 'saved must be a boolean.' }, 400);
  }

  const configResult = getWishlistSupabaseConfig(env);
  if (!configResult.ok) return configResult.response;
  const { config } = configResult;
  const query = `wishlist_items?wishlist_id=eq.${parsed.wishlistId}&product_id=eq.${parsed.productId}`;
  const result = parsed.body.saved
    ? await supabaseRestFetch(
        config,
        'wishlist_items?on_conflict=wishlist_id,product_id',
        {
          method: 'POST',
          headers: {
            Prefer: 'resolution=ignore-duplicates,return=minimal',
          },
          body: JSON.stringify({
            wishlist_id: parsed.wishlistId,
            product_id: parsed.productId,
          }),
        },
      )
    : await supabaseRestFetch(config, query, { method: 'DELETE' });

  if (!result.ok) {
    return jsonResponse({ error: 'Could not update wishlist membership.' }, 502);
  }
  return jsonResponse({
    wishlist_id: parsed.wishlistId,
    product_id: parsed.productId,
    saved: parsed.body.saved,
  });
}

async function handleWishlistAlert(
  request: Request,
  env: ServerEnv,
): Promise<Response> {
  const parsed = await parseWishlistBody(request);
  if (!parsed.ok) return parsed.response;

  const email =
    typeof parsed.body.email === 'string'
      ? parsed.body.email.trim().toLowerCase()
      : '';
  const rawInstagram =
    typeof parsed.body.instagram === 'string'
      ? parsed.body.instagram.trim().replace(/^@/, '')
      : '';
  const instagram = rawInstagram.toLowerCase();
  if (!email && !instagram) {
    return jsonResponse(
      { error: 'Provide an email address, an Instagram handle, or both.' },
      400,
    );
  }
  if (
    (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) ||
    (instagram && !/^[a-z0-9._]{1,30}$/.test(instagram))
  ) {
    return jsonResponse(
      { error: 'Provide a valid email address and/or Instagram handle.' },
      400,
    );
  }

  const configResult = getWishlistSupabaseConfig(env);
  if (!configResult.ok) return configResult.response;
  const result = await supabaseRestFetch(
    configResult.config,
    'rpc/register_wishlist_alert',
    {
      method: 'POST',
      body: JSON.stringify({
        p_wishlist_id: parsed.wishlistId,
        p_product_id: parsed.productId,
        p_email: email || null,
        p_instagram: instagram || null,
      }),
    },
  );
  if (!result.ok) {
    const text = (await result.text()).toLowerCase();
    if (text.includes('not wishlisted')) {
      return jsonResponse(
        { error: 'Save this garment to your wishlist before registering an alert.' },
        409,
      );
    }
    return jsonResponse({ error: 'Could not register wishlist alert.' }, 502);
  }
  return jsonResponse({
    wishlist_id: parsed.wishlistId,
    product_id: parsed.productId,
    email: email || null,
    instagram: instagram || null,
    registered: true,
  });
}

async function handleWishlistContest(
  request: Request,
  env: ServerEnv,
): Promise<Response> {
  const parsed = await parseWishlistBody(request);
  if (!parsed.ok) return parsed.response;
  const configResult = getWishlistSupabaseConfig(env);
  if (!configResult.ok) return configResult.response;
  const result = await supabaseRestFetch(
    configResult.config,
    'rpc/start_wishlist_contest',
    {
      method: 'POST',
      body: JSON.stringify({
        p_wishlist_id: parsed.wishlistId,
        p_product_id: parsed.productId,
      }),
    },
  );
  if (!result.ok) {
    const text = (await result.text()).toLowerCase();
    if (text.includes('not wishlisted')) {
      return jsonResponse(
        { error: 'You can only contest a garment saved to your wishlist.' },
        409,
      );
    }
    if (text.includes('sold')) {
      return jsonResponse({ error: 'This garment has already been sold.' }, 409);
    }
    return jsonResponse({ error: 'Could not start the garment contest.' }, 502);
  }
  return jsonResponse({ contest: await result.json() });
}

async function handleWishlistBid(
  request: Request,
  env: ServerEnv,
): Promise<Response> {
  const parsed = await parseWishlistBody(request);
  if (!parsed.ok) return parsed.response;
  const amountNgn = parsed.body.amount_ngn;
  if (
    typeof amountNgn !== 'number' ||
    !Number.isSafeInteger(amountNgn) ||
    amountNgn <= 0
  ) {
    return jsonResponse({ error: 'amount_ngn must be a positive whole Naira amount.' }, 400);
  }

  const configResult = getWishlistSupabaseConfig(env);
  if (!configResult.ok) return configResult.response;
  const result = await supabaseRestFetch(
    configResult.config,
    'rpc/place_wishlist_bid',
    {
      method: 'POST',
      body: JSON.stringify({
        p_wishlist_id: parsed.wishlistId,
        p_product_id: parsed.productId,
        p_amount_ngn: amountNgn,
      }),
    },
  );
  if (!result.ok) {
    const text = (await result.text()).toLowerCase();
    if (text.includes('not wishlisted')) {
      return jsonResponse({ error: 'Save this garment to your wishlist before bidding.' }, 409);
    }
    if (text.includes('alert contact')) {
      return jsonResponse({ error: 'Save an email or Instagram alert for this garment before bidding.' }, 409);
    }
    if (text.includes('minimum') || text.includes('at least')) {
      return jsonResponse({ error: 'Your bid is below the current minimum. Refresh the lot and try again.' }, 409);
    }
    if (text.includes('closed') || text.includes('sold')) {
      return jsonResponse({ error: 'This bidding lot is closed or the garment has sold.' }, 409);
    }
    return jsonResponse({ error: 'Could not place your bid.' }, 502);
  }
  return jsonResponse({ bid: await result.json() });
}

async function handleWishlistBidLot(
  request: Request,
  env: ServerEnv,
): Promise<Response> {
  const url = new URL(request.url);
  const wishlistId = url.searchParams.get('wishlist_id')?.trim() ?? '';
  const productId = url.searchParams.get('product_id')?.trim() ?? '';
  if (!UUID_PATTERN.test(wishlistId) || !UUID_PATTERN.test(productId)) {
    return jsonResponse(
      { error: 'wishlist_id and product_id must be valid UUIDs.' },
      400,
    );
  }
  const configResult = getWishlistSupabaseConfig(env);
  if (!configResult.ok) return configResult.response;
  const result = await supabaseRestFetch(configResult.config, 'rpc/get_wishlist_bid_lot', {
    method: 'POST',
    body: JSON.stringify({
      p_wishlist_id: wishlistId,
      p_product_id: productId,
    }),
  });
  if (!result.ok) {
    return jsonResponse({ error: 'Could not retrieve bidding lot status.' }, 502);
  }
  return jsonResponse({ lot: await result.json() });
}

async function handleWishlistNotifications(
  request: Request,
  env: ServerEnv,
): Promise<Response> {
  const wishlistId =
    new URL(request.url).searchParams.get('wishlist_id')?.trim() ?? '';
  if (!UUID_PATTERN.test(wishlistId)) {
    return jsonResponse({ error: 'wishlist_id must be a valid UUID.' }, 400);
  }
  const configResult = getWishlistSupabaseConfig(env);
  if (!configResult.ok) return configResult.response;
  const result = await supabaseRestFetch(
    configResult.config,
    `wishlist_notifications?select=id,product_id,event_type,message,created_at,seen_at&wishlist_id=eq.${wishlistId}&order=created_at.desc&limit=100`,
    { method: 'GET' },
  );
  if (!result.ok) {
    return jsonResponse({ error: 'Could not retrieve wishlist notifications.' }, 502);
  }
  return jsonResponse({ notifications: await result.json() });
}

function getSupabaseConfig(env: ServerEnv): {
  supabaseUrl: string;
  serviceRoleKey: string;
} | null {
  const supabaseUrl = (
    env.SUPABASE_URL ||
    env.VITE_SUPABASE_URL ||
    env.PUBLIC_SUPABASE_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  const serviceRoleKey = (
    env.SUPABASE_SERVICE_ROLE_KEY ||
    env.SUPABASE_SECRET_KEY ||
    env.SERVICE_ROLE_KEY ||
    ''
  ).trim();
  if (!supabaseUrl || !serviceRoleKey) {
    return null;
  }
  return { supabaseUrl, serviceRoleKey };
}

function getPaystackSecretKey(env: ServerEnv): string | null {
  const key = (
    env.Test_secret_key ||
    env.TEST_SECRET_KEY ||
    env.PAYSTACK_SECRET_KEY ||
    env.PAYSTACK_TEST_SECRET_KEY ||
    ''
  ).trim();
  return key.length > 0 ? key : null;
}

function getWebhookSigningSecret(env: ServerEnv): string | null {
  const secret = (
    env.Webhook_signing_secret ||
    env.WEBHOOK_SIGNING_SECRET ||
    env.PAYSTACK_WEBHOOK_SECRET ||
    getPaystackSecretKey(env) ||
    ''
  ).trim();
  return secret.length > 0 ? secret : null;
}

function getMissingCheckoutEnvVars(env: ServerEnv): string[] {
  const missing: string[] = [];
  const hasUrl = Boolean(
    (env.SUPABASE_URL || env.VITE_SUPABASE_URL || env.PUBLIC_SUPABASE_URL || '').trim(),
  );
  const hasServiceRole = Boolean(
    (
      env.SUPABASE_SERVICE_ROLE_KEY ||
      env.SUPABASE_SECRET_KEY ||
      env.SERVICE_ROLE_KEY ||
      ''
    ).trim(),
  );
  const hasPaystackKey = Boolean(getPaystackSecretKey(env));

  if (!hasServiceRole) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!hasUrl) missing.push('SUPABASE_URL');
  if (!hasPaystackKey) missing.push('Test_secret_key');
  return missing;
}

function generateOrderReference(): string {
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  const randomHex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  const timePart = Date.now().toString(36).toUpperCase();
  return `HB-${timePart}-${randomHex}`;
}

function resolveCallbackOrigin(request: Request, env: ServerEnv): string {
  const appUrl = (env.APP_URL || '').trim();
  if (appUrl) {
    try {
      const parsed = new URL(appUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fall through to request URL origin
    }
  }
  return new URL(request.url).origin;
}

async function supabaseRestFetch(
  config: { supabaseUrl: string; serviceRoleKey: string },
  pathAndQuery: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('apikey', config.serviceRoleKey);
  headers.set('Authorization', `Bearer ${config.serviceRoleKey}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(`${config.supabaseUrl}/rest/v1/${pathAndQuery}`, {
    ...init,
    headers,
  });
}

function extractItemProductIds(itemsField: unknown): string[] {
  if (!Array.isArray(itemsField)) return [];
  const ids: string[] = [];
  for (const entry of itemsField) {
    if (typeof entry === 'string' && entry.trim()) {
      ids.push(entry.trim());
    } else if (entry && typeof entry === 'object') {
      const record = entry as Record<string, unknown>;
      const candidate =
        record.product_id ?? record.productId ?? record.id ?? null;
      if (typeof candidate === 'string' && candidate.trim()) {
        ids.push(candidate.trim());
      }
    }
  }
  return ids;
}

function normalizeSafeOrderItems(itemsField: unknown): SafeOrderItem[] {
  if (!Array.isArray(itemsField)) return [];
  const list: SafeOrderItem[] = [];
  for (const entry of itemsField) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const productId = String(
      row.product_id ?? row.productId ?? row.id ?? '',
    ).trim();
    const slug = String(row.slug ?? '').trim();
    const name = String(row.name ?? 'Archive piece').trim();
    const priceNaira = Math.max(
      0,
      Math.round(Number(row.price_naira ?? row.priceNaira ?? 0) || 0),
    );
    const condition = String(row.condition ?? 'Gently Worn').trim();
    const imageUrl = String(row.image_url ?? row.imageUrl ?? '').trim();
    list.push({
      product_id: productId,
      slug,
      name,
      price_naira: priceNaira,
      condition,
      image_url: imageUrl,
    });
  }
  return list;
}

function isProductRowSold(row: SupabaseProductRecord): boolean {
  if (row.is_sold === true) return true;
  if (row.stock_count !== null && row.stock_count !== undefined) {
    const count = Number(row.stock_count);
    if (Number.isFinite(count) && count <= 0) return true;
  }
  return String(row.status ?? '').trim().toLowerCase() === 'sold';
}

function isProductRowReserved(row: SupabaseProductRecord): boolean {
  if (String(row.status ?? '').trim().toLowerCase() === 'reserved') {
    return true;
  }
  if (typeof row.reserved_until === 'string' && row.reserved_until.trim()) {
    const expires = Date.parse(row.reserved_until);
    if (Number.isFinite(expires) && expires > Date.now()) {
      return true;
    }
  }
  return false;
}

async function getActiveWishlistBidProductIds(
  config: { supabaseUrl: string; serviceRoleKey: string },
  productIds: string[],
): Promise<Set<string>> {
  const inClause = productIds.map((id) => `"${id}"`).join(',');
  const response = await supabaseRestFetch(
    config,
    `wishlist_contests?select=*&product_id=in.(${encodeURIComponent(inClause)})&status=eq.active`,
    { method: 'GET' },
  );
  // Bidding is optional for standard checkout; an unavailable bidding table
  // must not prevent checkout, but any open lot returned here still does.
  if (!response.ok) return new Set();

  const contests = (await response.json()) as Array<{
    product_id?: unknown;
    status?: unknown;
    ends_at?: unknown;
    expires_at?: unknown;
  }>;
  const now = Date.now();
  return new Set(
    contests.flatMap((contest) => {
      if (
        typeof contest.product_id !== 'string' ||
        contest.status !== 'active'
      ) {
        return [];
      }
      const expiry = contest.ends_at ?? contest.expires_at;
      if (typeof expiry === 'string') {
        const expiresAt = Date.parse(expiry);
        if (Number.isFinite(expiresAt) && expiresAt <= now) return [];
      }
      return [contest.product_id];
    }),
  );
}

function parseMissingColumnFromPostgrestError(
  message: string,
): string | null {
  const match = /Could not find the '([^']+)' column/i.exec(message);
  return match?.[1] ?? null;
}

async function insertPendingOrderResilient(
  config: { supabaseUrl: string; serviceRoleKey: string },
  payload: Record<string, unknown>,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const workingPayload = { ...payload };
  const coreKeys = new Set([
    'order_reference',
    'status',
    'amount_ngn',
    'reserved_until',
    'items',
    'provider',
    'wishlist_bid_id',
  ]);
  const columnFallbackMap: Record<string, string> = {
    buyer_name: 'customer_name',
    buyer_email: 'customer_email',
    buyer_phone: 'customer_phone',
    delivery_address: 'shipping_address',
  };

  for (let attempt = 0; attempt < 12; attempt += 1) {
    const res = await supabaseRestFetch(config, 'orders', {
      method: 'POST',
      headers: {
        Prefer: 'return=representation',
      },
      body: JSON.stringify(workingPayload),
    });

    if (res.ok) {
      return { ok: true };
    }

    const errText = await res.text();
    const missingColumn = parseMissingColumnFromPostgrestError(errText);
    if (missingColumn && !coreKeys.has(missingColumn)) {
      const value = workingPayload[missingColumn];
      delete workingPayload[missingColumn];
      const fallbackColumn = columnFallbackMap[missingColumn];
      if (fallbackColumn && value !== undefined && !(fallbackColumn in workingPayload)) {
        workingPayload[fallbackColumn] = value;
      }
      continue;
    }

    return {
      ok: false,
      message: errText || `Supabase insert failed (${res.status}).`,
    };
  }

  return { ok: false, message: 'Failed to create pending order record.' };
}

async function cancelPendingOrder(
  config: { supabaseUrl: string; serviceRoleKey: string },
  orderReference: string,
): Promise<void> {
  await supabaseRestFetch(
    config,
    `orders?order_reference=eq.${encodeURIComponent(orderReference)}&status=eq.pending`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status: 'cancelled' }),
    },
  );
}

async function flagOrderResolutionRequired(
  config: { supabaseUrl: string; serviceRoleKey: string },
  orderReference: string,
): Promise<void> {
  await supabaseRestFetch(
    config,
    `orders?order_reference=eq.${encodeURIComponent(orderReference)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ resolution_required: true }),
    },
  );
}

async function markOrderPaidAndProductsSold(
  config: { supabaseUrl: string; serviceRoleKey: string },
  order: SupabaseOrderRecord,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const productIds = Array.from(new Set(extractItemProductIds(order.items)));
  if (productIds.length === 0) {
    return { ok: false, message: 'Order does not contain product IDs.' };
  }

  const paidAt = order.paid_at || new Date().toISOString();
  const orderRes = await supabaseRestFetch(
    config,
    `orders?order_reference=eq.${encodeURIComponent(order.order_reference)}&status=in.(pending,paid,confirmed)`,
    {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        status: 'paid',
        paid_at: paidAt,
        reserved_until: null,
      }),
    },
  );
  if (!orderRes.ok) {
    return { ok: false, message: 'Could not persist paid order status.' };
  }

  const updatedOrders = (await orderRes.json().catch(() => null)) as
    | Array<{ order_reference?: string; status?: string; paid_at?: string | null }>
    | null;
  if (
    !Array.isArray(updatedOrders) ||
    !updatedOrders.some(
      (row) =>
        row.order_reference === order.order_reference &&
        row.status === 'paid' &&
        Boolean(row.paid_at),
    )
  ) {
    return { ok: false, message: 'Paid order state was not confirmed.' };
  }

  const productFilter = encodeURIComponent(`("${productIds.join('","')}")`);
  const productsRes = await supabaseRestFetch(
    config,
    `products?id=in.${productFilter}`,
    {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        status: 'Sold',
        is_sold: true,
        stock_count: 0,
        reserved_until: null,
      }),
    },
  );
  if (!productsRes.ok) {
    return { ok: false, message: 'Could not persist sold product state.' };
  }

  const updatedProducts = (await productsRes.json().catch(() => null)) as
    | Array<{
        id?: string;
        status?: string;
        is_sold?: boolean;
        stock_count?: number | string | null;
        reserved_until?: string | null;
      }>
    | null;
  const soldProductIds = new Set(
    Array.isArray(updatedProducts)
      ? updatedProducts
          .filter(
            (row) =>
              row.status === 'Sold' &&
              row.is_sold === true &&
              Number(row.stock_count) === 0 &&
              row.reserved_until === null,
          )
          .map((row) => row.id)
          .filter((id): id is string => typeof id === 'string')
      : [],
  );
  if (!productIds.every((id) => soldProductIds.has(id))) {
    return { ok: false, message: 'Sold product state was not confirmed.' };
  }

  return { ok: true };
}

function parseHexBytes(hex: string): Uint8Array | null {
  const clean = hex.trim();
  if (!/^[0-9a-fA-F]{128}$/.test(clean)) {
    return null;
  }
  const bytes = new Uint8Array(64);
  for (let i = 0; i < 64; i += 1) {
    bytes[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

async function verifyHmacSha512Signature(
  secret: string,
  rawBytes: Uint8Array,
  signatureHex: string,
): Promise<boolean> {
  const signatureBytes = parseHexBytes(signatureHex);
  if (!signatureBytes) {
    return false;
  }

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['verify'],
  );

  const payloadCopy = new Uint8Array(rawBytes.byteLength);
  payloadCopy.set(rawBytes);

  const sigCopy = new Uint8Array(signatureBytes.byteLength);
  sigCopy.set(signatureBytes);

  return crypto.subtle.verify('HMAC', key, sigCopy, payloadCopy);
}

function validateBuyerInput(rawBody: unknown):
  | {
      ok: true;
      productIds: string[];
      wishlistId: string | null;
      bidId: string | null;
      buyer: {
        name: string;
        email: string;
        phone: string;
        deliveryZone: string;
        deliveryAddress: string;
      };
    }
  | { ok: false; error: string } {
  if (!rawBody || typeof rawBody !== 'object') {
    return { ok: false, error: 'Invalid checkout request body.' };
  }

  const body = rawBody as Record<string, unknown>;
  const wishlistId =
    typeof body.wishlist_id === 'string' ? body.wishlist_id.trim() : '';
  const bidId = typeof body.bid_id === 'string' ? body.bid_id.trim() : '';
  if (
    (wishlistId && !UUID_PATTERN.test(wishlistId)) ||
    (bidId && !UUID_PATTERN.test(bidId))
  ) {
    return { ok: false, error: 'wishlist_id and bid_id must be valid UUIDs.' };
  }
  const rawItems = Array.isArray(body.items)
    ? body.items
    : Array.isArray(body.productIds)
      ? body.productIds
      : [];

  const extractedIds: string[] = [];
  for (const item of rawItems) {
    if (typeof item === 'string' && item.trim()) {
      extractedIds.push(item.trim());
    } else if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const id = rec.productId ?? rec.product_id ?? rec.id;
      if (typeof id === 'string' && id.trim()) {
        extractedIds.push(id.trim());
      }
    }
  }

  const productIds = Array.from(new Set(extractedIds));
  if (productIds.length === 0) {
    return {
      ok: false,
      error: 'Select at least one available garment before checking out.',
    };
  }
  if (productIds.length > MAX_CHECKOUT_ITEMS) {
    return {
      ok: false,
      error: `Checkout supports up to ${MAX_CHECKOUT_ITEMS} garments per order.`,
    };
  }
  if (bidId && productIds.length !== 1) {
    return { ok: false, error: 'A winning bid must be checked out by itself.' };
  }
  for (const id of productIds) {
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) {
      return { ok: false, error: 'Invalid garment identifier in bag.' };
    }
  }

  const buyerSource =
    body.buyer && typeof body.buyer === 'object'
      ? (body.buyer as Record<string, unknown>)
      : body;

  const name = String(buyerSource.name ?? '').trim();
  const email = String(buyerSource.email ?? '').trim().toLowerCase();
  const phone = String(buyerSource.phone ?? '').trim();
  const rawZone = String(buyerSource.deliveryZone ?? '')
    .trim()
    .toLowerCase();
  const deliveryAddress = String(buyerSource.deliveryAddress ?? '').trim();

  if (name.length < 2 || name.length > 120) {
    return { ok: false, error: 'Enter your full name (2–120 characters).' };
  }

  if (
    email.length > 160 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)
  ) {
    return { ok: false, error: 'Enter a valid email address for your receipt.' };
  }

  if (phone.length < 7 || phone.length > 25 || !/^[+\d\s()-]+$/.test(phone)) {
    return { ok: false, error: 'Enter a valid phone number for delivery.' };
  }

  const deliveryZone = DELIVERY_ZONE_ALLOWLIST.get(rawZone);
  if (!deliveryZone) {
    return {
      ok: false,
      error: 'Choose a valid delivery zone (Lagos or Nationwide).',
    };
  }

  if (deliveryAddress.length < 5 || deliveryAddress.length > 400) {
    return {
      ok: false,
      error: 'Enter a complete delivery street address and landmark.',
    };
  }

  return {
    ok: true,
    productIds,
    wishlistId: wishlistId || null,
    bidId: bidId || null,
    buyer: {
      name,
      email,
      phone,
      deliveryZone,
      deliveryAddress,
    },
  };
}

async function handleCheckoutInit(
  request: Request,
  env: ServerEnv,
): Promise<Response> {
  const supabaseConfig = getSupabaseConfig(env);
  const paystackSecretKey = getPaystackSecretKey(env);
  if (!supabaseConfig || !paystackSecretKey) {
    const missing = getMissingCheckoutEnvVars(env);
    return jsonResponse(
      {
        error: `Server checkout configuration is incomplete. Missing server variable(s): ${missing.join(', ')}.`,
      },
      500,
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const validation = validateBuyerInput(parsedBody);
  if (!validation.ok) {
    return jsonResponse({ error: validation.error }, 400);
  }

  const { productIds, wishlistId, bidId, buyer } = validation;
  if (bidId && !wishlistId) {
    return jsonResponse({ error: 'wishlist_id is required to pay a winning bid.' }, 400);
  }
  const inClause = productIds.map((id) => `"${id}"`).join(',');

  const productsRes = await supabaseRestFetch(
    supabaseConfig,
    `products?select=*&id=in.(${encodeURIComponent(inClause)})`,
    { method: 'GET' },
  );

  if (!productsRes.ok) {
    return jsonResponse(
      { error: 'Could not verify garments with inventory database.' },
      502,
    );
  }

  const productRows = (await productsRes.json()) as SupabaseProductRecord[];
  const productById = new Map(productRows.map((row) => [row.id, row]));

  const missingIds = productIds.filter((id) => !productById.has(id));
  if (missingIds.length > 0) {
    return jsonResponse(
      {
        error: 'One or more garments in your bag could not be found.',
        unavailableItems: missingIds.map((id) => ({
          id,
          name: 'Archive garment',
          reason: 'missing',
        })),
      },
      404,
    );
  }

  const authorizationById = new Map<
    string,
    {
      allowed?: boolean;
      reason?: string;
      price_ngn?: number;
      mode?: string;
      bid_id?: string;
    }
  >();
  if (bidId) {
    const response = await supabaseRestFetch(
      supabaseConfig,
      'rpc/authorize_wishlist_checkout',
      {
        method: 'POST',
        body: JSON.stringify({
          p_wishlist_id: wishlistId,
          p_product_id: productIds[0],
          p_bid_id: bidId,
        }),
      },
    );
    if (!response.ok) {
      return jsonResponse(
        { error: 'Could not verify bidding eligibility.' },
        502,
      );
    }
    const authorization = (await response.json()) as {
      allowed?: boolean;
      reason?: string;
      price_ngn?: number;
      mode?: string;
      bid_id?: string;
    };
    authorizationById.set(productIds[0], authorization);
    if (!authorization.allowed) {
      return jsonResponse(
        {
          error:
            authorization.reason === 'bidding_open'
              ? 'Bidding is open for this garment. Place a bid before checkout.'
              : 'This garment can only be checked out by the contest starter or current winning bidder.',
          unavailableItems: [
            {
              id: productIds[0],
              name: productById.get(productIds[0])?.name ?? 'Archive garment',
              reason: 'bidding',
            },
          ],
        },
        409,
      );
    }
  } else {
    const openBidProductIds = await getActiveWishlistBidProductIds(
      supabaseConfig,
      productIds,
    );
    const productsWithOpenBids = productIds.filter((id) =>
      openBidProductIds.has(id),
    );
    if (productsWithOpenBids.length > 0) {
      return jsonResponse(
        {
          error: 'Bidding is open for this garment. Place a bid before checkout.',
          unavailableItems: productsWithOpenBids.map((id) => ({
            id,
            name: productById.get(id)?.name ?? 'Archive garment',
            reason: 'bidding',
          })),
        },
        409,
      );
    }
  }

  const nowIso = new Date().toISOString();
  const activeOrdersRes = await supabaseRestFetch(
    supabaseConfig,
    `orders?select=order_reference,status,reserved_until,items&status=eq.pending&reserved_until=gt.${encodeURIComponent(nowIso)}`,
    { method: 'GET' },
  );

  if (!activeOrdersRes.ok) {
    return jsonResponse(
      { error: 'Could not verify active garment holds.' },
      502,
    );
  }

  const activeOrders = (await activeOrdersRes.json()) as SupabaseOrderRecord[];
  const heldProductIds = new Set<string>();
  for (const order of activeOrders) {
    for (const heldId of extractItemProductIds(order.items)) {
      heldProductIds.add(heldId);
    }
  }

  const unavailableItems: Array<{
    id: string;
    name: string;
    reason: 'sold' | 'reserved';
  }> = [];

  for (const id of productIds) {
    const product = productById.get(id)!;
    if (isProductRowSold(product)) {
      unavailableItems.push({
        id: product.id,
        name: product.name,
        reason: 'sold',
      });
    } else if (isProductRowReserved(product) || heldProductIds.has(id)) {
      unavailableItems.push({
        id: product.id,
        name: product.name,
        reason: 'reserved',
      });
    }
  }

  if (unavailableItems.length > 0) {
    return jsonResponse(
      {
        error:
          'One or more one-of-one garments are already sold or held in another active checkout.',
        unavailableItems,
      },
      409,
    );
  }

  const orderedProducts = productIds.map((id) => productById.get(id)!);
  let amountNgn = 0;
  const orderItems: SafeOrderItem[] = [];

  for (const product of orderedProducts) {
    const authorizedPrice = Number(
      authorizationById.get(product.id)?.price_ngn,
    );
    const unitPriceNaira = Math.round(
      Number.isFinite(authorizedPrice) && authorizedPrice > 0
        ? authorizedPrice
        : Number(product.price_naira),
    );
    if (!Number.isFinite(unitPriceNaira) || unitPriceNaira <= 0) {
      return jsonResponse(
        { error: `Invalid price configured for ${product.name}.` },
        500,
      );
    }
    amountNgn += unitPriceNaira;
    orderItems.push({
      product_id: product.id,
      slug: product.slug,
      name: product.name,
      price_naira: unitPriceNaira,
      condition: product.condition ?? 'Gently Worn',
      image_url: product.image_url ?? '',
    });
  }

  const orderReference = generateOrderReference();
  const reservedUntil = new Date(
    Date.now() + HOLD_WINDOW_MINUTES * 60 * 1000,
  ).toISOString();

  const insertResult = await insertPendingOrderResilient(supabaseConfig, {
    order_reference: orderReference,
    status: 'pending',
    provider: 'paystack',
    amount_ngn: amountNgn,
    reserved_until: reservedUntil,
    items: orderItems,
    buyer_name: buyer.name,
    buyer_email: buyer.email,
    buyer_phone: buyer.phone,
    delivery_zone: buyer.deliveryZone,
    delivery_address: buyer.deliveryAddress,
    ...(bidId ? { wishlist_bid_id: bidId } : {}),
  });

  if (!insertResult.ok) {
    return jsonResponse(
      { error: 'Unable to reserve garments right now. Please try again.' },
      502,
    );
  }

  if (bidId && wishlistId) {
    const reserveBidRes = await supabaseRestFetch(
      supabaseConfig,
      'rpc/reserve_wishlist_bid_payment',
      {
        method: 'POST',
        body: JSON.stringify({
          p_bid_id: bidId,
          p_wishlist_id: wishlistId,
          p_order_reference: orderReference,
        }),
      },
    );
    const reserved = reserveBidRes.ok
      ? await reserveBidRes.json().catch(() => false)
      : false;
    if (reserved !== true) {
      await cancelPendingOrder(supabaseConfig, orderReference);
      return jsonResponse(
        { error: 'The winning-bid payment window has closed. Refresh the garment status.' },
        409,
      );
    }
  }

  const origin = resolveCallbackOrigin(request, env);
  const callbackUrl = `${origin}/checkout?reference=${encodeURIComponent(orderReference)}`;

  let paystackRes: Response;
  try {
    paystackRes = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${paystackSecretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: buyer.email,
        amount: nairaToKobo(amountNgn),
        currency: 'NGN',
        reference: orderReference,
        callback_url: callbackUrl,
        metadata: {
          order_reference: orderReference,
          buyer_name: buyer.name,
          buyer_phone: buyer.phone,
          delivery_zone: buyer.deliveryZone,
          delivery_address: buyer.deliveryAddress,
          shipping_note: 'Confirmed with studio',
          items: orderItems,
        },
      }),
    });
  } catch {
    await cancelPendingOrder(supabaseConfig, orderReference);
    return jsonResponse(
      { error: 'Could not reach Paystack to initialize checkout.' },
      502,
    );
  }

  const paystackPayload = (await paystackRes.json().catch(() => null)) as {
    status?: boolean;
    message?: string;
    data?: {
      authorization_url?: string;
      access_code?: string;
      reference?: string;
    };
  } | null;

  if (
    !paystackRes.ok ||
    !paystackPayload?.status ||
    !paystackPayload.data?.authorization_url
  ) {
    await cancelPendingOrder(supabaseConfig, orderReference);
    return jsonResponse(
      {
        error:
          paystackPayload?.message ||
          'Paystack could not initialize this transaction.',
      },
      502,
    );
  }

  return jsonResponse(
    {
      authorization_url: paystackPayload.data.authorization_url,
      order_reference: orderReference,
      amount_ngn: amountNgn,
      reserved_until: reservedUntil,
    },
    200,
  );
}

async function handlePaystackWebhook(
  request: Request,
  env: ServerEnv,
): Promise<Response> {
  const webhookSecret = getWebhookSigningSecret(env);
  const paystackSecretKey = getPaystackSecretKey(env);
  const supabaseConfig = getSupabaseConfig(env);

  if (!webhookSecret || !paystackSecretKey || !supabaseConfig) {
    return jsonResponse(
      { error: 'Server webhook configuration is incomplete.' },
      500,
    );
  }

  const signatureHeader = request.headers.get('x-paystack-signature') || '';
  if (!signatureHeader.trim()) {
    return jsonResponse({ error: 'Missing webhook signature.' }, 401);
  }

  const rawBytes = new Uint8Array(await request.arrayBuffer());
  const isValidSignature = await verifyHmacSha512Signature(
    webhookSecret,
    rawBytes,
    signatureHeader,
  );
  if (!isValidSignature) {
    return jsonResponse({ error: 'Invalid webhook signature.' }, 401);
  }

  let eventPayload: {
    event?: string;
    data?: { reference?: string };
  };
  try {
    const rawText = new TextDecoder().decode(rawBytes);
    eventPayload = JSON.parse(rawText) as {
      event?: string;
      data?: { reference?: string };
    };
  } catch {
    return jsonResponse({ error: 'Malformed webhook JSON payload.' }, 400);
  }

  if (eventPayload.event !== 'charge.success') {
    return jsonResponse({ received: true, ignored: true }, 200);
  }

  const reference = String(eventPayload.data?.reference ?? '').trim();
  if (!reference || !/^[A-Za-z0-9_-]{4,80}$/.test(reference)) {
    return jsonResponse({ error: 'Invalid transaction reference.' }, 400);
  }

  let verifyRes: Response;
  try {
    verifyRes = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${paystackSecretKey}`,
        },
      },
    );
  } catch {
    return jsonResponse(
      { error: 'Could not reach Paystack verification endpoint.' },
      502,
    );
  }

  const verifyPayload = (await verifyRes.json().catch(() => null)) as {
    status?: boolean;
    data?: {
      id?: number | string;
      status?: string;
      currency?: string;
      reference?: string;
      amount?: number;
    };
  } | null;

  const tx = verifyPayload?.data;
  if (!verifyRes.ok || !verifyPayload?.status || !tx) {
    return jsonResponse(
      { error: 'Paystack verification check failed.' },
      502,
    );
  }

  const txCurrency = String(tx.currency ?? '').trim().toUpperCase();
  if (
    tx.status !== 'success' ||
    txCurrency !== 'NGN' ||
    tx.reference !== reference
  ) {
    return jsonResponse({ received: true, verified: false }, 200);
  }

  const orderRes = await supabaseRestFetch(
    supabaseConfig,
    `orders?select=*&order_reference=eq.${encodeURIComponent(reference)}&limit=1`,
    { method: 'GET' },
  );

  if (!orderRes.ok) {
    return jsonResponse({ error: 'Failed to look up order.' }, 502);
  }

  const orders = (await orderRes.json()) as SupabaseOrderRecord[];
  const order = orders[0];
  if (!order) {
    return jsonResponse({ received: true, order_found: false }, 200);
  }

  const normalizedOrderStatus = String(order.status ?? '').trim().toLowerCase();
  if (
    normalizedOrderStatus === 'cancelled' ||
    normalizedOrderStatus === 'failed' ||
    normalizedOrderStatus === 'refunded'
  ) {
    await flagOrderResolutionRequired(supabaseConfig, order.order_reference);
    return jsonResponse({ received: true, resolution_required: true }, 200);
  }

  const isAlreadyConfirmed =
    normalizedOrderStatus === 'paid' || normalizedOrderStatus === 'confirmed';
  const orderAmountNgn = Number(order.amount_ngn);
  const expectedKobo =
    Number.isSafeInteger(orderAmountNgn) && orderAmountNgn > 0
      ? nairaToKobo(orderAmountNgn)
      : Number.NaN;
  const rawPaidAmount = Number(tx.amount);
  const paidKobo = rawPaidAmount;
  if (
    !Number.isSafeInteger(expectedKobo) ||
    !Number.isSafeInteger(rawPaidAmount) ||
    paidKobo <= 0 ||
    paidKobo !== expectedKobo
  ) {
    await flagOrderResolutionRequired(supabaseConfig, order.order_reference);
    return jsonResponse({ received: true, resolution_required: true }, 200);
  }

  if (order.wishlist_bid_id && !isAlreadyConfirmed) {
    const settleRes = await supabaseRestFetch(
      supabaseConfig,
      'rpc/settle_wishlist_bid_payment',
      {
        method: 'POST',
        body: JSON.stringify({
          p_bid_id: order.wishlist_bid_id,
          p_order_reference: order.order_reference,
        }),
      },
    );
    if (!settleRes.ok) {
      return jsonResponse({ error: 'Could not confirm winning-bid payment.' }, 500);
    }
    const settlePayload = (await settleRes.json().catch(() => null)) as
      | { confirmed?: boolean }
      | null;
    if (!settlePayload?.confirmed) {
      await flagOrderResolutionRequired(supabaseConfig, order.order_reference);
      return jsonResponse({ received: true, resolution_required: true }, 200);
    }
    return jsonResponse({ received: true, confirmed: true }, 200);
  }

  if (isAlreadyConfirmed) {
    const syncResult = await markOrderPaidAndProductsSold(
      supabaseConfig,
      order,
    );
    if (!syncResult.ok) {
      return jsonResponse({ error: syncResult.message }, 500);
    }
    return jsonResponse({ received: true, already_confirmed: true }, 200);
  }

  const rpcRes = await supabaseRestFetch(
    supabaseConfig,
    'rpc/confirm_order_and_lock_stock',
    {
      method: 'POST',
      body: JSON.stringify({
        p_order_reference: order.order_reference,
        p_provider_tx_id: String(tx.id ?? tx.reference),
        p_paid_amount_ngn: koboToNaira(paidKobo),
      }),
    },
  );

  if (!rpcRes.ok) {
    const rpcErrText = await rpcRes.text();
    const lowerErr = rpcErrText.toLowerCase();
    const stockConflict =
      rpcRes.status === 409 ||
      lowerErr.includes('sold') ||
      lowerErr.includes('stock') ||
      lowerErr.includes('conflict') ||
      lowerErr.includes('unavailable');
    if (stockConflict) {
      const latestOrderRes = await supabaseRestFetch(
        supabaseConfig,
        `orders?select=*&order_reference=eq.${encodeURIComponent(order.order_reference)}&limit=1`,
        { method: 'GET' },
      );
      if (!latestOrderRes.ok) {
        return jsonResponse(
          { error: 'Could not confirm order retry state.' },
          502,
        );
      }

      const latestOrders = (await latestOrderRes.json().catch(() => null)) as
        | SupabaseOrderRecord[]
        | null;
      const latestOrder = latestOrders?.[0];
      const latestStatus = String(latestOrder?.status ?? '')
        .trim()
        .toLowerCase();
      if (
        latestOrder &&
        (latestStatus === 'paid' || latestStatus === 'confirmed')
      ) {
        const syncResult = await markOrderPaidAndProductsSold(
          supabaseConfig,
          latestOrder,
        );
        if (!syncResult.ok) {
          return jsonResponse({ error: syncResult.message }, 500);
        }
        return jsonResponse({ received: true, already_confirmed: true }, 200);
      }

      await flagOrderResolutionRequired(supabaseConfig, order.order_reference);
      return jsonResponse({ received: true, resolution_required: true }, 200);
    }

    return jsonResponse(
      { error: 'Database confirmation failed.' },
      500,
    );
  }

  const rpcPayload = (await rpcRes.json().catch(() => null)) as
    | Record<string, unknown>
    | boolean
    | null;
  if (rpcPayload && typeof rpcPayload === 'object') {
    const rpcStatus = String(rpcPayload.status ?? '').trim().toLowerCase();
    const needsResolution =
      rpcPayload.resolution_required === true ||
      rpcStatus === 'resolution_required' ||
      rpcPayload.conflict === true ||
      (rpcPayload.confirmed === false && rpcPayload.already_confirmed !== true) ||
      (rpcPayload.ok === false && rpcPayload.already_confirmed !== true);
    if (needsResolution) {
      await flagOrderResolutionRequired(supabaseConfig, order.order_reference);
      return jsonResponse({ received: true, resolution_required: true }, 200);
    }
  } else if (rpcPayload === false) {
    await flagOrderResolutionRequired(supabaseConfig, order.order_reference);
    return jsonResponse({ received: true, resolution_required: true }, 200);
  }

  const syncResult = await markOrderPaidAndProductsSold(supabaseConfig, order);
  if (!syncResult.ok) {
    return jsonResponse({ error: syncResult.message }, 500);
  }

  return jsonResponse({ received: true, confirmed: true }, 200);
}

async function handleGetOrderByReference(
  reference: string,
  env: ServerEnv,
): Promise<Response> {
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(reference)) {
    return jsonResponse({ error: 'Invalid order reference format.' }, 400);
  }

  const supabaseConfig = getSupabaseConfig(env);
  if (!supabaseConfig) {
    return jsonResponse(
      { error: 'Server order lookup configuration is incomplete.' },
      500,
    );
  }

  const orderRes = await supabaseRestFetch(
    supabaseConfig,
    `orders?select=*&order_reference=eq.${encodeURIComponent(reference)}&limit=1`,
    { method: 'GET' },
  );

  if (!orderRes.ok) {
    return jsonResponse({ error: 'Could not retrieve order status.' }, 502);
  }

  const orders = (await orderRes.json()) as SupabaseOrderRecord[];
  const row = orders[0];
  if (!row) {
    return jsonResponse({ error: 'Order not found.' }, 404);
  }

  const safeResponse: SafeOrderStatusResponse = {
    order_reference: row.order_reference,
    status: row.status,
    amount_ngn: Math.max(0, Math.round(Number(row.amount_ngn) || 0)),
    items: normalizeSafeOrderItems(row.items),
    paid_at: row.paid_at ?? null,
    reserved_until: row.reserved_until ?? null,
    resolution_required: Boolean(row.resolution_required),
  };

  return jsonResponse(safeResponse, 200);
}

export async function handleApiRequest(
  request: Request,
  env: ServerEnv,
): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  if (method === 'POST' && pathname === '/api/checkout/init') {
    return handleCheckoutInit(request, env);
  }

  if (method === 'POST' && pathname === '/api/wishlist/items') {
    return handleWishlistItem(request, env);
  }

  if (method === 'POST' && pathname === '/api/wishlist/alerts') {
    return handleWishlistAlert(request, env);
  }

  if (method === 'POST' && pathname === '/api/wishlist/contests') {
    return handleWishlistContest(request, env);
  }

  if (method === 'POST' && pathname === '/api/wishlist/bids') {
    return handleWishlistBid(request, env);
  }

  if (method === 'GET' && pathname === '/api/wishlist/lots') {
    return handleWishlistBidLot(request, env);
  }

  if (method === 'GET' && pathname === '/api/wishlist/notifications') {
    return handleWishlistNotifications(request, env);
  }

  if (
    method === 'POST' &&
    (pathname === '/api/webhooks/paystack' ||
      pathname === '/api/webhooks/payment')
  ) {
    return handlePaystackWebhook(request, env);
  }

  if (method === 'GET' && pathname.startsWith('/api/orders/')) {
    const reference = decodeURIComponent(
      pathname.slice('/api/orders/'.length),
    ).trim();
    return handleGetOrderByReference(reference, env);
  }

  return jsonResponse({ error: 'API route not found.' }, 404);
}
