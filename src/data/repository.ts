import type { Look, Product, ProductFilters, SiteSettings } from '../types';
import { mockRepository } from './mockRepository';

export interface StoreRepository {
  listProducts(filters?: ProductFilters): Promise<Product[]>;
  getProductBySlug(slug: string): Promise<Product | null>;
  getProductById(id: string): Promise<Product | null>;
  getRelatedProducts(id: string, limit?: number): Promise<Product[]>;
  listLooks(): Promise<Look[]>;
  getSiteSettings(): Promise<SiteSettings>;
}

/**
 * Single repository entrypoint used by all storefront components/pages.
 * To connect Supabase later, implement StoreRepository in a supabaseRepository module
 * and swap the exported binding here.
 */
export const repository: StoreRepository = mockRepository;
