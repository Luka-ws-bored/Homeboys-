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
import type {
  LookbookEntry,
  NewLookbookEntryInput,
  NewProductInput,
  Product,
} from '../types';

interface StoreContextValue {
  products: Product[];
  looks: LookbookEntry[];
  loading: boolean;
  customCounts: { products: number; looks: number };
  addProduct: (input: NewProductInput) => Promise<Product>;
  updateProduct: (id: string, input: NewProductInput) => Promise<Product>;
  deleteProduct: (id: string) => Promise<void>;
  toggleProductHomepage: (id: string) => Promise<void>;
  addLook: (input: NewLookbookEntryInput) => Promise<LookbookEntry>;
  deleteLook: (id: string) => Promise<void>;
  resetLocalData: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [looks, setLooks] = useState<LookbookEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [customCounts, setCustomCounts] = useState(() =>
    repository.getCustomCounts(),
  );

  const refresh = useCallback(async () => {
    const [allProducts, allLooks] = await Promise.all([
      repository.listProducts({ sort: 'newest' }),
      repository.listLooks(),
    ]);
    setProducts(allProducts);
    setLooks(allLooks);
    setCustomCounts(repository.getCustomCounts());
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
    return repository.subscribe(() => {
      void refresh();
    });
  }, [refresh]);

  const addProduct = useCallback(async (input: NewProductInput) => {
    return repository.addProduct(input);
  }, []);

  const updateProduct = useCallback(
    async (id: string, input: NewProductInput) => {
      return repository.updateProduct(id, input);
    },
    [],
  );

  const deleteProduct = useCallback(async (id: string) => {
    await repository.deleteProduct(id);
  }, []);

  const toggleProductHomepage = useCallback(async (id: string) => {
    await repository.toggleProductHomepage(id);
  }, []);

  const addLook = useCallback(async (input: NewLookbookEntryInput) => {
    return repository.addLook(input);
  }, []);

  const deleteLook = useCallback(async (id: string) => {
    await repository.deleteLook(id);
  }, []);

  const resetLocalData = useCallback(async () => {
    await repository.resetLocalData();
  }, []);

  const value = useMemo<StoreContextValue>(
    () => ({
      products,
      looks,
      loading,
      customCounts,
      addProduct,
      updateProduct,
      deleteProduct,
      toggleProductHomepage,
      addLook,
      deleteLook,
      resetLocalData,
    }),
    [
      products,
      looks,
      loading,
      customCounts,
      addProduct,
      updateProduct,
      deleteProduct,
      toggleProductHomepage,
      addLook,
      deleteLook,
      resetLocalData,
    ],
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return ctx;
}
