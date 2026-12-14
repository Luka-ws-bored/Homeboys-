import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { repository } from '../data/repository';
import { isSupabaseConfigured } from '../lib/supabase';
import type {
  Product,
  ProductStatus,
  WishlistAlertContact,
  WishlistBidLot,
  WishlistBidStatus,
  WishlistContest,
  WishlistLotStatus,
  WishlistNotification,
} from '../types';
import { useStore } from './StoreContext';

const STORAGE_KEY = 'homeboys_wishlist_product_ids_v1';
const SNAPSHOT_STORAGE_KEY = 'homeboys_wishlist_items_snapshot_v1';
const WISHLIST_UUID_KEY = 'homeboys_wishlist_uuid_v1';
const CONTACT_STORAGE_KEY = 'homeboys_wishlist_contact_v1';
const ALERTS_STORAGE_KEY = 'homeboys_wishlist_alerts_v1';
const CONTESTS_STORAGE_KEY = 'homeboys_wishlist_contests_v1';
const SEEN_NOTIFS_STORAGE_KEY = 'homeboys_wishlist_seen_notifications_v1';

const CONTEST_WINDOW_MS = 30 * 60 * 1000;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type ProductContestState =
  | { kind: 'none' }
  | { kind: 'sold'; message?: string }
  | {
      kind: 'contested_by_self' | 'contested_by_other';
      startedAt: string;
      expiresAt: string;
      remainingMs: number;
      message?: string;
    };

export interface RegisterAlertInput {
  email?: string;
  instagram?: string;
}

export type RegisterAlertResult =
  | { ok: true; contact: WishlistAlertContact }
  | { ok: false; error: string };

export type StartContestResult =
  | { ok: true; contest: WishlistContest }
  | { ok: false; error: string };

export type PlaceBidResult =
  | { ok: true; lot: WishlistBidLot | null }
  | { ok: false; error: string };

interface WishlistContextValue {
  wishlistId: string;
  itemIds: string[];
  items: Product[];
  isLoadingItems: boolean;
  isWishlistOpen: boolean;
  savedContact: { email: string; instagram: string };
  alertsByProductId: Record<string, WishlistAlertContact>;
  bidLotsByProductId: Record<string, WishlistBidLot | null>;
  notifications: WishlistNotification[];
  unreadNotifications: WishlistNotification[];
  nowMs: number;
  openWishlist: () => void;
  closeWishlist: () => void;
  addItem: (product: Product) => void;
  removeItem: (productId: string) => void;
  toggleItem: (product: Product) => boolean;
  clearWishlist: () => void;
  hasItem: (productId: string) => boolean;
  registerAlert: (
    productId: string,
    input: RegisterAlertInput,
  ) => Promise<RegisterAlertResult>;
  startContest: (product: Product) => Promise<StartContestResult>;
  placeBid: (productId: string, amountNgn: number) => Promise<PlaceBidResult>;
  refreshBidLot: (productId: string) => Promise<WishlistBidLot | null>;
  refreshWishlistedBidLots: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markAllNotificationsSeen: () => void;
  getContestState: (
    productId: string,
    productStatus?: ProductStatus,
  ) => ProductContestState;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function getOrCreateWishlistUuid(): string {
  try {
    const existing = window.localStorage.getItem(WISHLIST_UUID_KEY)?.trim() ?? '';
    if (UUID_PATTERN.test(existing)) {
      return existing;
    }
    const created = generateUuidV4();
    window.localStorage.setItem(WISHLIST_UUID_KEY, created);
    return created;
  } catch {
    return generateUuidV4();
  }
}

function readStoredIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(
        parsed.filter((entry): entry is string => typeof entry === 'string'),
      ),
    );
  } catch {
    return [];
  }
}

function readStoredSnapshots(): Record<string, Product> {
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const clean: Record<string, Product> = {};
    for (const [id, entry] of Object.entries(
      parsed as Record<string, unknown>,
    )) {
      if (
        entry &&
        typeof entry === 'object' &&
        typeof (entry as Product).id === 'string' &&
        typeof (entry as Product).name === 'string' &&
        typeof (entry as Product).priceNaira === 'number'
      ) {
        clean[id] = entry as Product;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function readStoredContact(): { email: string; instagram: string } {
  try {
    const raw = window.localStorage.getItem(CONTACT_STORAGE_KEY);
    if (!raw) return { email: '', instagram: '' };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      email: typeof parsed?.email === 'string' ? parsed.email : '',
      instagram: typeof parsed?.instagram === 'string' ? parsed.instagram : '',
    };
  } catch {
    return { email: '', instagram: '' };
  }
}

function readStoredAlerts(): Record<string, WishlistAlertContact> {
  try {
    const raw = window.localStorage.getItem(ALERTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const clean: Record<string, WishlistAlertContact> = {};
    for (const [productId, entry] of Object.entries(
      parsed as Record<string, unknown>,
    )) {
      if (entry && typeof entry === 'object') {
        const rec = entry as Record<string, unknown>;
        clean[productId] = {
          email: typeof rec.email === 'string' ? rec.email : null,
          instagram: typeof rec.instagram === 'string' ? rec.instagram : null,
          registered: Boolean(rec.registered),
          updatedAt:
            typeof rec.updatedAt === 'string' ? rec.updatedAt : undefined,
        };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function readStoredContests(): Record<string, WishlistContest> {
  try {
    const raw = window.localStorage.getItem(CONTESTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const clean: Record<string, WishlistContest> = {};
    const now = Date.now();
    for (const [productId, entry] of Object.entries(
      parsed as Record<string, unknown>,
    )) {
      if (!entry || typeof entry !== 'object') continue;
      const rec = entry as Record<string, unknown>;
      const expiresAt = typeof rec.expiresAt === 'string' ? rec.expiresAt : '';
      if (
        typeof rec.id === 'string' &&
        typeof rec.startedAt === 'string' &&
        expiresAt &&
        Date.parse(expiresAt) > now
      ) {
        clean[productId] = {
          id: rec.id,
          productId,
          startedAt: rec.startedAt,
          expiresAt,
          windowMinutes:
            typeof rec.windowMinutes === 'number' ? rec.windowMinutes : 30,
          alreadyActive: Boolean(rec.alreadyActive),
          startedBySelf: Boolean(rec.startedBySelf),
        };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function readSeenNotificationIds(): string[] {
  try {
    const raw = window.localStorage.getItem(SEEN_NOTIFS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string');
  } catch {
    return [];
  }
}

export function formatContestCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface RawBidLotPayload {
  id?: unknown;
  product_id?: unknown;
  started_at?: unknown;
  ends_at?: unknown;
  status?: unknown;
  starting_price_ngn?: unknown;
  min_increment_ngn?: unknown;
  current_highest_bid_ngn?: unknown;
  winner_payment_due_at?: unknown;
  started_by_self?: unknown;
  checkout_allowed?: unknown;
  own_bid_id?: unknown;
  own_bid_amount_ngn?: unknown;
  own_bid_status?: unknown;
  own_payment_due_at?: unknown;
}

function mapRawBidLot(raw: RawBidLotPayload | null | undefined): WishlistBidLot | null {
  if (!raw || typeof raw.id !== 'string' || typeof raw.product_id !== 'string') {
    return null;
  }
  const statusStr = String(raw.status ?? 'active');
  const status: WishlistLotStatus =
    statusStr === 'expired' || statusStr === 'closed' ? statusStr : 'active';
  const ownStatusStr = typeof raw.own_bid_status === 'string' ? raw.own_bid_status : null;
  const ownBidStatus: WishlistBidStatus | null =
    ownStatusStr === 'active' ||
    ownStatusStr === 'outbid' ||
    ownStatusStr === 'won_pending_payment' ||
    ownStatusStr === 'paid' ||
    ownStatusStr === 'defaulted'
      ? ownStatusStr
      : null;

  return {
    id: raw.id,
    productId: raw.product_id,
    startedAt: typeof raw.started_at === 'string' ? raw.started_at : '',
    endsAt: typeof raw.ends_at === 'string' ? raw.ends_at : '',
    status,
    startingPriceNgn: Math.max(0, Math.round(Number(raw.starting_price_ngn) || 0)),
    minIncrementNgn: Math.max(1, Math.round(Number(raw.min_increment_ngn) || 1000)),
    currentHighestBidNgn:
      raw.current_highest_bid_ngn === null || raw.current_highest_bid_ngn === undefined
        ? null
        : Math.max(0, Math.round(Number(raw.current_highest_bid_ngn) || 0)),
    winnerPaymentDueAt:
      typeof raw.winner_payment_due_at === 'string' ? raw.winner_payment_due_at : null,
    startedBySelf: Boolean(raw.started_by_self),
    checkoutAllowed: Boolean(raw.checkout_allowed),
    ownBidId: typeof raw.own_bid_id === 'string' ? raw.own_bid_id : null,
    ownBidAmountNgn:
      raw.own_bid_amount_ngn === null || raw.own_bid_amount_ngn === undefined
        ? null
        : Math.max(0, Math.round(Number(raw.own_bid_amount_ngn) || 0)),
    ownBidStatus,
    ownPaymentDueAt:
      typeof raw.own_payment_due_at === 'string' ? raw.own_payment_due_at : null,
  };
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { products: storeProducts } = useStore();
  const [wishlistId] = useState<string>(() => getOrCreateWishlistUuid());
  const [itemIds, setItemIds] = useState<string[]>(() => readStoredIds());
  const [snapshotById, setSnapshotById] = useState<Record<string, Product>>(
    () => readStoredSnapshots(),
  );
  const [liveById, setLiveById] = useState<Record<string, Product>>({});
  const [isLoadingItems, setIsLoadingItems] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [repoVersion, setRepoVersion] = useState(0);

  const [savedContact, setSavedContact] = useState<{
    email: string;
    instagram: string;
  }>(() => readStoredContact());
  const [alertsByProductId, setAlertsByProductId] = useState<
    Record<string, WishlistAlertContact>
  >(() => readStoredAlerts());
  const [contestsByProductId, setContestsByProductId] = useState<
    Record<string, WishlistContest>
  >(() => readStoredContests());
  const [bidLotsByProductId, setBidLotsByProductId] = useState<
    Record<string, WishlistBidLot | null>
  >({});
  const [notifications, setNotifications] = useState<WishlistNotification[]>(
    [],
  );
  const [seenNotificationIds, setSeenNotificationIds] = useState<string[]>(
    () => readSeenNotificationIds(),
  );
  const [nowMs, setNowMs] = useState(() => Date.now());

  const syncedItemsRef = useRef<Set<string>>(new Set());
  const inFlightSyncRef = useRef<Map<string, Promise<boolean>>>(new Map());
  const inFlightLotRef = useRef<Map<string, Promise<WishlistBidLot | null>>>(new Map());

  useEffect(() => {
    return repository.subscribe(() => {
      setRepoVersion((v) => v + 1);
    });
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(itemIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [itemIds]);

  useEffect(() => {
    try {
      const prunedSnapshots: Record<string, Product> = {};
      for (const id of itemIds) {
        if (snapshotById[id]) {
          prunedSnapshots[id] = snapshotById[id];
        }
      }
      window.localStorage.setItem(
        SNAPSHOT_STORAGE_KEY,
        JSON.stringify(prunedSnapshots),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [itemIds, snapshotById]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CONTACT_STORAGE_KEY,
        JSON.stringify(savedContact),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [savedContact]);

  useEffect(() => {
    try {
      const idSet = new Set(itemIds);
      const pruned: Record<string, WishlistAlertContact> = {};
      for (const [id, alert] of Object.entries(alertsByProductId)) {
        if (idSet.has(id)) pruned[id] = alert;
      }
      window.localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(pruned));
    } catch {
      // Ignore storage quota errors
    }
  }, [itemIds, alertsByProductId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CONTESTS_STORAGE_KEY,
        JSON.stringify(contestsByProductId),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [contestsByProductId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SEEN_NOTIFS_STORAGE_KEY,
        JSON.stringify(seenNotificationIds.slice(-150)),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [seenNotificationIds]);

  const syncWishlistMembership = useCallback(
    async (productId: string, saved: boolean): Promise<boolean> => {
      if (!UUID_PATTERN.test(wishlistId) || !UUID_PATTERN.test(productId)) {
        return false;
      }

      if (saved && syncedItemsRef.current.has(productId)) {
        return true;
      }

      const existingFlight = inFlightSyncRef.current.get(
        `${productId}:${saved ? '1' : '0'}`,
      );
      if (existingFlight) return existingFlight;

      const req = (async () => {
        try {
          const res = await fetch('/api/wishlist/items', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              wishlist_id: wishlistId,
              product_id: productId,
              saved,
            }),
          });
          if (!res.ok) return false;
          if (saved) {
            syncedItemsRef.current.add(productId);
          } else {
            syncedItemsRef.current.delete(productId);
          }
          return true;
        } catch {
          return false;
        } finally {
          inFlightSyncRef.current.delete(`${productId}:${saved ? '1' : '0'}`);
        }
      })();

      inFlightSyncRef.current.set(`${productId}:${saved ? '1' : '0'}`, req);
      return req;
    },
    [wishlistId],
  );

  // Register any locally persisted wishlist items with the server on startup
  useEffect(() => {
    if (itemIds.length === 0) return;
    for (const id of itemIds) {
      if (!syncedItemsRef.current.has(id) && UUID_PATTERN.test(id)) {
        void syncWishlistMembership(id, true);
      }
    }
  }, [itemIds, syncWishlistMembership]);

  const refreshNotifications = useCallback(async () => {
    if (!UUID_PATTERN.test(wishlistId)) return;
    try {
      const res = await fetch(
        `/api/wishlist/notifications?wishlist_id=${encodeURIComponent(wishlistId)}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        },
      );
      if (!res.ok) return;
      const payload = (await res.json().catch(() => null)) as {
        notifications?: Array<{
          id?: string;
          product_id?: string;
          event_type?: string;
          message?: string;
          created_at?: string;
          seen_at?: string | null;
        }>;
      } | null;

      if (!Array.isArray(payload?.notifications)) return;
      const mapped: WishlistNotification[] = payload.notifications
        .filter(
          (row): row is Required<Pick<typeof row, 'id' | 'product_id' | 'event_type' | 'message' | 'created_at'>> & typeof row =>
            typeof row?.id === 'string' &&
            typeof row?.product_id === 'string' &&
            (row?.event_type === 'contest_started' || row?.event_type === 'sold') &&
            typeof row?.message === 'string' &&
            typeof row?.created_at === 'string',
        )
        .map((row) => ({
          id: row.id,
          productId: row.product_id,
          eventType: row.event_type as 'contest_started' | 'sold',
          message: row.message,
          createdAt: row.created_at,
          seenAt: row.seen_at ?? null,
        }));

      setNotifications(mapped);
    } catch {
      // Ignore transient offline/server errors while browsing
    }
  }, [wishlistId]);

  const refreshBidLot = useCallback(
    async (productId: string): Promise<WishlistBidLot | null> => {
      if (!UUID_PATTERN.test(wishlistId) || !UUID_PATTERN.test(productId)) {
        return null;
      }

      const existingFlight = inFlightLotRef.current.get(productId);
      if (existingFlight) return existingFlight;

      const req = (async () => {
        try {
          const params = new URLSearchParams({
            wishlist_id: wishlistId,
            product_id: productId,
          });
          const res = await fetch(`/api/wishlist/lots?${params}`, {
            method: 'GET',
            headers: { Accept: 'application/json' },
            cache: 'no-store',
          });
          if (!res.ok) return null;
          const payload = (await res.json().catch(() => null)) as {
            lot?: RawBidLotPayload | null;
          } | null;
          const mapped = mapRawBidLot(payload?.lot ?? null);
          setBidLotsByProductId((prev) => ({
            ...prev,
            [productId]: mapped,
          }));
          return mapped;
        } catch {
          return null;
        } finally {
          inFlightLotRef.current.delete(productId);
        }
      })();

      inFlightLotRef.current.set(productId, req);
      return req;
    },
    [wishlistId],
  );

  const refreshWishlistedBidLots = useCallback(async () => {
    const validIds = itemIds.filter((id) => UUID_PATTERN.test(id));
    if (validIds.length === 0) return;
    await Promise.allSettled(validIds.map((id) => refreshBidLot(id)));
  }, [itemIds, refreshBidLot]);

  // Fetch notifications and bid lots on mount, when drawer opens, and periodically while browsing wishlisted items
  useEffect(() => {
    void refreshNotifications();
    void refreshWishlistedBidLots();
  }, [refreshNotifications, refreshWishlistedBidLots, repoVersion]);

  useEffect(() => {
    if (isWishlistOpen) {
      void refreshNotifications();
      void refreshWishlistedBidLots();
    }
  }, [isWishlistOpen, refreshNotifications, refreshWishlistedBidLots]);

  useEffect(() => {
    if (itemIds.length === 0) return;
    const notifInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshNotifications();
      }
    }, 25000);
    const lotInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshWishlistedBidLots();
      }
    }, 10000);
    return () => {
      window.clearInterval(notifInterval);
      window.clearInterval(lotInterval);
    };
  }, [itemIds.length, refreshNotifications, refreshWishlistedBidLots]);

  const storeById = useMemo(() => {
    const map: Record<string, Product> = {};
    for (const product of storeProducts) {
      map[product.id] = product;
    }
    return map;
  }, [storeProducts]);

  // Keep local snapshots synced with latest StoreContext catalog products
  useEffect(() => {
    if (itemIds.length === 0 || storeProducts.length === 0) return;
    setSnapshotById((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const id of itemIds) {
        const fresh = storeById[id];
        if (fresh && next[id] !== fresh) {
          next[id] = fresh;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [itemIds, storeProducts.length, storeById]);

  useEffect(() => {
    let active = true;
    if (itemIds.length === 0) {
      setLiveById({});
      setIsLoadingItems(false);
      return;
    }

    if (!isSupabaseConfigured) {
      setIsLoadingItems(false);
      return;
    }

    const idsToFetch = [...itemIds];
    setIsLoadingItems(true);

    Promise.allSettled(idsToFetch.map((id) => repository.getProductById(id)))
      .then((results) => {
        if (!active) return;

        const missingConfirmedIds = new Set<string>();
        const freshEntries: Record<string, Product> = {};

        results.forEach((result, index) => {
          const id = idsToFetch[index];
          if (result.status === 'fulfilled') {
            if (result.value) {
              freshEntries[id] = result.value;
            } else {
              missingConfirmedIds.add(id);
            }
          }
        });

        if (Object.keys(freshEntries).length > 0) {
          setLiveById((prev) => ({ ...prev, ...freshEntries }));
          setSnapshotById((prev) => ({ ...prev, ...freshEntries }));
        }

        if (missingConfirmedIds.size > 0) {
          setItemIds((prev) =>
            prev.filter((id) => !missingConfirmedIds.has(id)),
          );
        }
      })
      .finally(() => {
        if (active) setIsLoadingItems(false);
      });

    return () => {
      active = false;
    };
  }, [itemIds, repoVersion]);

  const items = useMemo(() => {
    const resolvedList: Product[] = [];
    for (const id of itemIds) {
      const resolved = liveById[id] ?? storeById[id] ?? snapshotById[id];
      if (resolved) {
        resolvedList.push(resolved);
      }
    }
    return resolvedList;
  }, [itemIds, liveById, storeById, snapshotById]);

  // Keep a 1-second clock running whenever at least one active contest or payment window exists
  const hasAnyActiveContest = useMemo(() => {
    const current = Date.now();
    for (const contest of Object.values(contestsByProductId)) {
      if (Date.parse(contest.expiresAt) > current) return true;
    }
    for (const lot of Object.values(bidLotsByProductId)) {
      if (!lot) continue;
      if (lot.status === 'active' && Date.parse(lot.endsAt) > current) {
        return true;
      }
      if (
        lot.ownBidStatus === 'won_pending_payment' &&
        lot.ownPaymentDueAt &&
        Date.parse(lot.ownPaymentDueAt) > current
      ) {
        return true;
      }
      if (lot.winnerPaymentDueAt && Date.parse(lot.winnerPaymentDueAt) > current) {
        return true;
      }
    }
    for (const notif of notifications) {
      if (notif.eventType === 'contest_started') {
        const started = Date.parse(notif.createdAt);
        if (Number.isFinite(started) && started + CONTEST_WINDOW_MS > current) {
          return true;
        }
      }
    }
    return false;
  }, [contestsByProductId, bidLotsByProductId, notifications]);

  useEffect(() => {
    if (!hasAnyActiveContest) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasAnyActiveContest]);

  const openWishlist = useCallback(() => setIsWishlistOpen(true), []);
  const closeWishlist = useCallback(() => setIsWishlistOpen(false), []);

  const addItem = useCallback(
    (product: Product) => {
      setSnapshotById((prev) => ({ ...prev, [product.id]: product }));
      setLiveById((prev) => ({ ...prev, [product.id]: product }));
      setItemIds((prev) =>
        prev.includes(product.id) ? prev : [...prev, product.id],
      );
      void syncWishlistMembership(product.id, true);
    },
    [syncWishlistMembership],
  );

  const removeItem = useCallback(
    (productId: string) => {
      setItemIds((prev) => prev.filter((id) => id !== productId));
      setLiveById((prev) => {
        if (!(productId in prev)) return prev;
        const next = { ...prev };
        delete next[productId];
        return next;
      });
      setSnapshotById((prev) => {
        if (!(productId in prev)) return prev;
        const next = { ...prev };
        delete next[productId];
        return next;
      });
      setAlertsByProductId((prev) => {
        if (!(productId in prev)) return prev;
        const next = { ...prev };
        delete next[productId];
        return next;
      });
      void syncWishlistMembership(productId, false);
    },
    [syncWishlistMembership],
  );

  const toggleItem = useCallback(
    (product: Product): boolean => {
      const exists = itemIds.includes(product.id);
      if (exists) {
        removeItem(product.id);
        return false;
      }
      addItem(product);
      return true;
    },
    [itemIds, addItem, removeItem],
  );

  const clearWishlist = useCallback(() => {
    const previousIds = [...itemIds];
    setItemIds([]);
    setLiveById({});
    setSnapshotById({});
    setAlertsByProductId({});
    for (const id of previousIds) {
      void syncWishlistMembership(id, false);
    }
  }, [itemIds, syncWishlistMembership]);

  const hasItem = useCallback(
    (productId: string) => itemIds.includes(productId),
    [itemIds],
  );

  const registerAlert = useCallback(
    async (
      productId: string,
      input: RegisterAlertInput,
    ): Promise<RegisterAlertResult> => {
      if (!itemIds.includes(productId)) {
        return {
          ok: false,
          error: 'Save this piece to your wishlist before registering an alert.',
        };
      }

      const cleanEmail = (input.email ?? '').trim().toLowerCase();
      const cleanInstagram = (input.instagram ?? '')
        .trim()
        .replace(/^@/, '')
        .toLowerCase();

      if (!cleanEmail && !cleanInstagram) {
        return {
          ok: false,
          error: 'Enter an email address or an Instagram handle.',
        };
      }

      if (
        cleanEmail &&
        (cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail))
      ) {
        return {
          ok: false,
          error: 'Enter a valid email address.',
        };
      }

      if (cleanInstagram && !/^[a-z0-9._]{1,30}$/.test(cleanInstagram)) {
        return {
          ok: false,
          error: 'Enter a valid Instagram handle (letters, numbers, . or _).',
        };
      }

      const synced = await syncWishlistMembership(productId, true);
      if (!synced) {
        return {
          ok: false,
          error:
            'Could not register this wishlist item with the server. Check your connection and try again.',
        };
      }

      try {
        const res = await fetch('/api/wishlist/alerts', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            wishlist_id: wishlistId,
            product_id: productId,
            email: cleanEmail || undefined,
            instagram: cleanInstagram || undefined,
          }),
        });

        const payload = (await res.json().catch(() => null)) as {
          email?: string | null;
          instagram?: string | null;
          registered?: boolean;
          error?: string;
        } | null;

        if (!res.ok || !payload?.registered) {
          return {
            ok: false,
            error: payload?.error ?? 'Could not save alert contact details.',
          };
        }

        const contact: WishlistAlertContact = {
          email: payload.email ?? null,
          instagram: payload.instagram ?? null,
          registered: true,
          updatedAt: new Date().toISOString(),
        };

        setAlertsByProductId((prev) => ({
          ...prev,
          [productId]: contact,
        }));
        setSavedContact({
          email: contact.email ?? savedContact.email,
          instagram: contact.instagram ?? savedContact.instagram,
        });

        return { ok: true, contact };
      } catch {
        return {
          ok: false,
          error: 'Network error while saving alert details. Please try again.',
        };
      }
    },
    [itemIds, wishlistId, savedContact.email, savedContact.instagram, syncWishlistMembership],
  );

  const startContest = useCallback(
    async (product: Product): Promise<StartContestResult> => {
      if (!itemIds.includes(product.id)) {
        return {
          ok: false,
          error: 'You can only contest a garment saved to your wishlist.',
        };
      }

      if (product.status === 'Sold') {
        return {
          ok: false,
          error: 'This garment has already been sold.',
        };
      }

      const synced = await syncWishlistMembership(product.id, true);
      if (!synced) {
        return {
          ok: false,
          error:
            'Could not verify wishlist membership with the server. Please try again.',
        };
      }

      try {
        const res = await fetch('/api/wishlist/contests', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            wishlist_id: wishlistId,
            product_id: product.id,
          }),
        });

        const payload = (await res.json().catch(() => null)) as {
          contest?: {
            id?: string;
            product_id?: string;
            started_at?: string;
            expires_at?: string;
            window_minutes?: number;
            already_active?: boolean;
          };
          error?: string;
        } | null;

        if (!res.ok || !payload?.contest?.id || !payload.contest.expires_at) {
          return {
            ok: false,
            error: payload?.error ?? 'Could not start a contest on this garment.',
          };
        }

        const c = payload.contest;
        const mapped: WishlistContest = {
          id: c.id!,
          productId: c.product_id ?? product.id,
          startedAt: c.started_at ?? new Date().toISOString(),
          expiresAt: c.expires_at!,
          windowMinutes: c.window_minutes ?? 30,
          alreadyActive: Boolean(c.already_active),
          startedBySelf: !c.already_active,
        };

        setContestsByProductId((prev) => ({
          ...prev,
          [product.id]: mapped,
        }));
        setNowMs(Date.now());
        await refreshBidLot(product.id);
        void refreshNotifications();

        return { ok: true, contest: mapped };
      } catch {
        return {
          ok: false,
          error: 'Network error starting contest. Please try again.',
        };
      }
    },
    [
      itemIds,
      wishlistId,
      syncWishlistMembership,
      refreshBidLot,
      refreshNotifications,
    ],
  );

  const placeBid = useCallback(
    async (productId: string, amountNgn: number): Promise<PlaceBidResult> => {
      if (!itemIds.includes(productId)) {
        return {
          ok: false,
          error: 'Save this garment to your wishlist before bidding.',
        };
      }

      if (!alertsByProductId[productId]?.registered) {
        return {
          ok: false,
          error:
            'Save an email or Instagram alert contact for this garment before bidding.',
        };
      }

      if (!Number.isSafeInteger(amountNgn) || amountNgn <= 0) {
        return {
          ok: false,
          error: 'Enter a whole Naira bid amount.',
        };
      }

      const synced = await syncWishlistMembership(productId, true);
      if (!synced) {
        return {
          ok: false,
          error:
            'Could not verify wishlist membership with the server. Please try again.',
        };
      }

      try {
        const res = await fetch('/api/wishlist/bids', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            wishlist_id: wishlistId,
            product_id: productId,
            amount_ngn: amountNgn,
          }),
        });

        const payload = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;

        if (!res.ok) {
          await refreshBidLot(productId);
          return {
            ok: false,
            error: payload?.error ?? 'Could not place your bid.',
          };
        }

        const updatedLot = await refreshBidLot(productId);
        setNowMs(Date.now());
        void refreshNotifications();
        return { ok: true, lot: updatedLot };
      } catch {
        return {
          ok: false,
          error: 'Network error while placing your bid. Please try again.',
        };
      }
    },
    [
      itemIds,
      alertsByProductId,
      wishlistId,
      syncWishlistMembership,
      refreshBidLot,
      refreshNotifications,
    ],
  );

  const markAllNotificationsSeen = useCallback(() => {
    setSeenNotificationIds((prev) => {
      const merged = new Set(prev);
      for (const notif of notifications) {
        merged.add(notif.id);
      }
      return Array.from(merged);
    });
  }, [notifications]);

  const seenSet = useMemo(
    () => new Set(seenNotificationIds),
    [seenNotificationIds],
  );

  const unreadNotifications = useMemo(() => {
    const wishlistedSet = new Set(itemIds);
    return notifications.filter(
      (n) =>
        wishlistedSet.has(n.productId) &&
        !n.seenAt &&
        !seenSet.has(n.id),
    );
  }, [notifications, itemIds, seenSet]);

  const getContestState = useCallback(
    (productId: string, productStatus?: ProductStatus): ProductContestState => {
      const soldNotif = notifications.find(
        (n) => n.productId === productId && n.eventType === 'sold',
      );
      if (productStatus === 'Sold') {
        return { kind: 'sold', message: soldNotif?.message };
      }

      if (!itemIds.includes(productId)) {
        return { kind: 'none' };
      }

      const authoritativeLot = bidLotsByProductId[productId];
      if (authoritativeLot) {
        const endsMs = Date.parse(authoritativeLot.endsAt);
        if (
          authoritativeLot.status === 'active' &&
          Number.isFinite(endsMs) &&
          endsMs > nowMs
        ) {
          return {
            kind: authoritativeLot.startedBySelf
              ? 'contested_by_self'
              : 'contested_by_other',
            startedAt: authoritativeLot.startedAt,
            expiresAt: authoritativeLot.endsAt,
            remainingMs: endsMs - nowMs,
          };
        }
        if (authoritativeLot.status !== 'active') {
          return { kind: 'none' };
        }
      }

      // Check notifications from other buyers first
      const contestNotif = notifications.find(
        (n) => n.productId === productId && n.eventType === 'contest_started',
      );
      if (contestNotif) {
        const startedMs = Date.parse(contestNotif.createdAt);
        if (Number.isFinite(startedMs)) {
          const expiresMs = startedMs + CONTEST_WINDOW_MS;
          if (expiresMs > nowMs) {
            return {
              kind: 'contested_by_other',
              startedAt: contestNotif.createdAt,
              expiresAt: new Date(expiresMs).toISOString(),
              remainingMs: expiresMs - nowMs,
              message: contestNotif.message,
            };
          }
        }
      }

      const localContest = contestsByProductId[productId];
      if (localContest) {
        const expiresMs = Date.parse(localContest.expiresAt);
        if (Number.isFinite(expiresMs) && expiresMs > nowMs) {
          return {
            kind: localContest.startedBySelf
              ? 'contested_by_self'
              : 'contested_by_other',
            startedAt: localContest.startedAt,
            expiresAt: localContest.expiresAt,
            remainingMs: expiresMs - nowMs,
          };
        }
      }

      return { kind: 'none' };
    },
    [itemIds, bidLotsByProductId, notifications, contestsByProductId, nowMs],
  );

  const value = useMemo<WishlistContextValue>(
    () => ({
      wishlistId,
      itemIds,
      items,
      isLoadingItems,
      isWishlistOpen,
      savedContact,
      alertsByProductId,
      bidLotsByProductId,
      notifications,
      unreadNotifications,
      nowMs,
      openWishlist,
      closeWishlist,
      addItem,
      removeItem,
      toggleItem,
      clearWishlist,
      hasItem,
      registerAlert,
      startContest,
      placeBid,
      refreshBidLot,
      refreshWishlistedBidLots,
      refreshNotifications,
      markAllNotificationsSeen,
      getContestState,
    }),
    [
      wishlistId,
      itemIds,
      items,
      isLoadingItems,
      isWishlistOpen,
      savedContact,
      alertsByProductId,
      bidLotsByProductId,
      notifications,
      unreadNotifications,
      nowMs,
      openWishlist,
      closeWishlist,
      addItem,
      removeItem,
      toggleItem,
      clearWishlist,
      hasItem,
      registerAlert,
      startContest,
      placeBid,
      refreshBidLot,
      refreshWishlistedBidLots,
      refreshNotifications,
      markAllNotificationsSeen,
      getContestState,
    ],
  );

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return ctx;
}
