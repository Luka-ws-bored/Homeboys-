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
import { DEFAULT_SEED_STUDIO_VIDEO } from '../data/supabaseRepository';
import { isSupabaseConfigured, supabaseConfigError } from '../lib/supabase';
import type {
  LookbookEntry,
  NewLookbookEntryInput,
  NewProductInput,
  NewStudioVideoInput,
  Product,
  StudioVideo,
} from '../types';

interface StoreContextValue {
  products: Product[];
  looks: LookbookEntry[];
  studioVideos: StudioVideo[];
  studioVideosSetupIssue: string | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  addProduct: (input: NewProductInput) => Promise<Product>;
  updateProduct: (id: string, input: NewProductInput) => Promise<Product>;
  deleteProduct: (id: string) => Promise<void>;
  toggleProductHomepage: (id: string) => Promise<void>;
  addLook: (input: NewLookbookEntryInput) => Promise<LookbookEntry>;
  updateLook: (id: string, input: NewLookbookEntryInput) => Promise<LookbookEntry>;
  deleteLook: (id: string) => Promise<void>;
  addStudioVideo: (input: NewStudioVideoInput) => Promise<StudioVideo>;
  updateStudioVideo: (
    id: string,
    input: NewStudioVideoInput,
  ) => Promise<StudioVideo>;
  toggleStudioVideoActive: (id: string) => Promise<void>;
  reorderStudioVideos: (orderedIds: string[]) => Promise<void>;
  deleteStudioVideo: (id: string) => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [looks, setLooks] = useState<LookbookEntry[]>([]);
  const [studioVideos, setStudioVideos] = useState<StudioVideo[]>([
    DEFAULT_SEED_STUDIO_VIDEO,
  ]);
  const [studioVideosSetupIssue, setStudioVideosSetupIssue] = useState<
    string | null
  >(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(supabaseConfigError);

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setProducts([]);
      setLooks([]);
      setStudioVideos([DEFAULT_SEED_STUDIO_VIDEO]);
      setStudioVideosSetupIssue(null);
      setError(supabaseConfigError);
      setLoading(false);
      return;
    }

    try {
      const [allProducts, allLooks, allStudioVideos, videoSetupIssue] =
        await Promise.all([
          repository.listProducts({ sort: 'newest' }),
          repository.listLooks(),
          repository
            .listStudioVideos()
            .catch(() => [DEFAULT_SEED_STUDIO_VIDEO]),
          repository.checkStudioVideosSetup
            ? repository.checkStudioVideosSetup().catch(() => null)
            : Promise.resolve(null),
        ]);
      setProducts(allProducts);
      setLooks(allLooks);
      setStudioVideos(allStudioVideos);
      setStudioVideosSetupIssue(videoSetupIssue);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load catalog data from Supabase.',
      );
    } finally {
      setLoading(false);
    }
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

  const updateLook = useCallback(
    async (id: string, input: NewLookbookEntryInput) => {
      return repository.updateLook(id, input);
    },
    [],
  );

  const deleteLook = useCallback(async (id: string) => {
    await repository.deleteLook(id);
  }, []);

  const addStudioVideo = useCallback(async (input: NewStudioVideoInput) => {
    return repository.addStudioVideo(input);
  }, []);

  const updateStudioVideo = useCallback(
    async (id: string, input: NewStudioVideoInput) => {
      return repository.updateStudioVideo(id, input);
    },
    [],
  );

  const toggleStudioVideoActive = useCallback(async (id: string) => {
    await repository.toggleStudioVideoActive(id);
  }, []);

  const reorderStudioVideos = useCallback(async (orderedIds: string[]) => {
    await repository.reorderStudioVideos(orderedIds);
  }, []);

  const deleteStudioVideo = useCallback(async (id: string) => {
    await repository.deleteStudioVideo(id);
  }, []);

  const value = useMemo<StoreContextValue>(
    () => ({
      products,
      looks,
      studioVideos,
      studioVideosSetupIssue,
      loading,
      error,
      refresh,
      addProduct,
      updateProduct,
      deleteProduct,
      toggleProductHomepage,
      addLook,
      updateLook,
      deleteLook,
      addStudioVideo,
      updateStudioVideo,
      toggleStudioVideoActive,
      reorderStudioVideos,
      deleteStudioVideo,
    }),
    [
      products,
      looks,
      studioVideos,
      studioVideosSetupIssue,
      loading,
      error,
      refresh,
      addProduct,
      updateProduct,
      deleteProduct,
      toggleProductHomepage,
      addLook,
      updateLook,
      deleteLook,
      addStudioVideo,
      updateStudioVideo,
      toggleStudioVideoActive,
      reorderStudioVideos,
      deleteStudioVideo,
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
