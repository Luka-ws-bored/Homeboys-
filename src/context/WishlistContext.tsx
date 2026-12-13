import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { repository } from '../data/repository';
import { isSupabaseConfigured } from '../lib/supabase';
import type { Product } from '../types';
import { useStore } from './StoreContext';

const STORAGE_KEY = 'homeboys_wishlist_product_ids_v1';
const SNAPSHOT_STORAGE_KEY = 'homeboys_wishlist_items_snapshot_v1';

interface WishlistContextValue {
  itemIds: string[];
  items: Product[];
  isLoadingItems: boolean;
  isWishlistOpen: boolean;
  openWishlist: () => void;
  closeWishlist: () => void;
  addItem: (product: Product) => void;
  removeItem: (productId: string) => void;
  toggleItem: (product: Product) => boolean;
  clearWishlist: () => void;
  hasItem: (productId: string) => boolean;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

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

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { products: storeProducts } = useStore();
  const [itemIds, setItemIds] = useState<string[]>(() => readStoredIds());
  const [snapshotById, setSnapshotById] = useState<Record<string, Product>>(
    () => readStoredSnapshots(),
  );
  const [liveById, setLiveById] = useState<Record<string, Product>>({});
  const [isLoadingItems, setIsLoadingItems] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [repoVersion, setRepoVersion] = useState(0);

  useEffect(() => {
    return repository.subscribe(() => {
      setRepoVersion((v) => v + 1);
    });
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(itemIds));
    } catch {
      // Ignore storage quota errors in restricted browsing contexts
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
      // Ignore storage quota errors in restricted browsing contexts
    }
  }, [itemIds, snapshotById]);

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

  const openWishlist = useCallback(() => setIsWishlistOpen(true), []);
  const closeWishlist = useCallback(() => setIsWishlistOpen(false), []);

  const addItem = useCallback((product: Product) => {
    setSnapshotById((prev) => ({ ...prev, [product.id]: product }));
    setLiveById((prev) => ({ ...prev, [product.id]: product }));
    setItemIds((prev) =>
      prev.includes(product.id) ? prev : [...prev, product.id],
    );
  }, []);

  const removeItem = useCallback((productId: string) => {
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
  }, []);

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
    setItemIds([]);
    setLiveById({});
    setSnapshotById({});
  }, []);

  const hasItem = useCallback(
    (productId: string) => itemIds.includes(productId),
    [itemIds],
  );

  const value = useMemo<WishlistContextValue>(
    () => ({
      itemIds,
      items,
      isLoadingItems,
      isWishlistOpen,
      openWishlist,
      closeWishlist,
      addItem,
      removeItem,
      toggleItem,
      clearWishlist,
      hasItem,
    }),
    [
      itemIds,
      items,
      isLoadingItems,
      isWishlistOpen,
      openWishlist,
      closeWishlist,
      addItem,
      removeItem,
      toggleItem,
      clearWishlist,
      hasItem,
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
