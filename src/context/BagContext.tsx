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
import {
  ANNOUNCEMENT_COPY,
  FREE_DELIVERY_THRESHOLD_KOBO,
} from '../lib/constants';
import type { Product, SiteSettings } from '../types';

const STORAGE_KEY = 'homeboys_bag_product_ids_v1';

interface BagContextValue {
  itemIds: string[];
  items: Product[];
  unavailableItems: Product[];
  isLoadingItems: boolean;
  isBagOpen: boolean;
  totalNaira: number;
  siteSettings: SiteSettings;
  openBag: () => void;
  closeBag: () => void;
  addItem: (product: Product) => boolean;
  removeItem: (productId: string) => void;
  clearBag: () => void;
  refreshBag: () => void;
  hasItem: (productId: string) => boolean;
}

const BagContext = createContext<BagContextValue | null>(null);

function readStoredIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(parsed.filter((entry): entry is string => typeof entry === 'string')),
    );
  } catch {
    return [];
  }
}

export function BagProvider({ children }: { children: ReactNode }) {
  const [itemIds, setItemIds] = useState<string[]>(() => readStoredIds());
  const [items, setItems] = useState<Product[]>([]);
  const [unavailableItems, setUnavailableItems] = useState<Product[]>([]);
  const [isLoadingItems, setIsLoadingItems] = useState(false);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [repoVersion, setRepoVersion] = useState(0);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>({
    announcementText: ANNOUNCEMENT_COPY,
    freeDeliveryThresholdKobo: FREE_DELIVERY_THRESHOLD_KOBO,
  });

  useEffect(() => {
    return repository.subscribe(() => {
      setRepoVersion((v) => v + 1);
    });
  }, []);

  useEffect(() => {
    let active = true;
    repository.getSiteSettings().then((settings) => {
      if (active) setSiteSettings(settings);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(itemIds));
    } catch {
      // Ignore storage quota errors in restricted browsing contexts
    }
  }, [itemIds]);

  useEffect(() => {
    let active = true;
    if (itemIds.length === 0) {
      setItems([]);
      setUnavailableItems([]);
      setIsLoadingItems(false);
      return;
    }

    setIsLoadingItems(true);
    Promise.all(itemIds.map((id) => repository.getProductById(id)))
      .then((resolved) => {
        if (!active) return;
        const existing = resolved.filter(
          (item): item is Product => item !== null,
        );
        const available = existing.filter(
          (item) => item.status === 'Available',
        );
        const unavailable = existing.filter(
          (item) => item.status !== 'Available',
        );
        setItems(available);
        setUnavailableItems(unavailable);

        // Prune only deleted IDs; keep Sold/Reserved IDs visible until user removes them
        const existingIds = existing.map((item) => item.id);
        if (existingIds.length !== itemIds.length) {
          setItemIds(existingIds);
        }
      })
      .catch(() => {
        // Keep stored item IDs intact if Supabase is temporarily unreachable
      })
      .finally(() => {
        if (active) setIsLoadingItems(false);
      });

    return () => {
      active = false;
    };
  }, [itemIds, repoVersion]);

  const openBag = useCallback(() => setIsBagOpen(true), []);
  const closeBag = useCallback(() => setIsBagOpen(false), []);

  const addItem = useCallback((product: Product): boolean => {
    if (product.status !== 'Available') {
      return false;
    }
    setItemIds((prev) => (prev.includes(product.id) ? prev : [...prev, product.id]));
    return true;
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItemIds((prev) => prev.filter((id) => id !== productId));
  }, []);

  const clearBag = useCallback(() => {
    setItemIds([]);
    setItems([]);
    setUnavailableItems([]);
  }, []);

  const refreshBag = useCallback(() => {
    setRepoVersion((v) => v + 1);
  }, []);

  const hasItem = useCallback(
    (productId: string) => itemIds.includes(productId),
    [itemIds],
  );

  const totalNaira = useMemo(
    () => items.reduce((sum, item) => sum + item.priceNaira, 0),
    [items],
  );

  const value = useMemo<BagContextValue>(
    () => ({
      itemIds,
      items,
      unavailableItems,
      isLoadingItems,
      isBagOpen,
      totalNaira,
      siteSettings,
      openBag,
      closeBag,
      addItem,
      removeItem,
      clearBag,
      refreshBag,
      hasItem,
    }),
    [
      itemIds,
      items,
      unavailableItems,
      isLoadingItems,
      isBagOpen,
      totalNaira,
      siteSettings,
      openBag,
      closeBag,
      addItem,
      removeItem,
      clearBag,
      refreshBag,
      hasItem,
    ],
  );

  return <BagContext.Provider value={value}>{children}</BagContext.Provider>;
}

export function useBag(): BagContextValue {
  const ctx = useContext(BagContext);
  if (!ctx) {
    throw new Error('useBag must be used within a BagProvider');
  }
  return ctx;
}
