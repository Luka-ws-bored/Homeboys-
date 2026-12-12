import type {
  LookbookEntry,
  NewLookbookEntryInput,
  NewProductInput,
  Product,
  ProductFilters,
  SiteSettings,
} from '../types';
import { mockRepository } from './mockRepository';

export interface StoreRepository {
  listProducts(filters?: ProductFilters): Promise<Product[]>;
  getProductBySlug(slug: string): Promise<Product | null>;
  getProductById(id: string): Promise<Product | null>;
  getRelatedProducts(id: string, limit?: number): Promise<Product[]>;
  addProduct(input: NewProductInput): Promise<Product>;
  updateProduct(id: string, input: NewProductInput): Promise<Product>;
  deleteProduct(id: string): Promise<void>;
  toggleProductHomepage(id: string): Promise<void>;
  listLooks(): Promise<LookbookEntry[]>;
  addLook(input: NewLookbookEntryInput): Promise<LookbookEntry>;
  deleteLook(id: string): Promise<void>;
  resetLocalData(): Promise<void>;
  getCustomCounts(): { products: number; looks: number };
  subscribe(listener: () => void): () => void;
  getSiteSettings(): Promise<SiteSettings>;
}

/**
 * Single repository entrypoint used by all storefront components/pages.
 * To connect Supabase later, implement StoreRepository in a supabaseRepository module
 * and swap the exported binding here.
 */
export const repository: StoreRepository = mockRepository;
