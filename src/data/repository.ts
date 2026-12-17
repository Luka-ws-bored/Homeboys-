import type {
  LookbookEntry,
  NewLookbookEntryInput,
  NewProductInput,
  NewStudioVideoInput,
  Product,
  ProductFilters,
  SiteSettings,
  StudioVideo,
} from '../types';
import { supabaseRepository } from './supabaseRepository';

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
  updateLook(id: string, input: NewLookbookEntryInput): Promise<LookbookEntry>;
  deleteLook(id: string): Promise<void>;
  listStudioVideos(): Promise<StudioVideo[]>;
  checkStudioVideosSetup?: () => Promise<string | null>;
  addStudioVideo(input: NewStudioVideoInput): Promise<StudioVideo>;
  updateStudioVideo(
    id: string,
    input: NewStudioVideoInput,
  ): Promise<StudioVideo>;
  toggleStudioVideoActive(id: string): Promise<void>;
  reorderStudioVideos(orderedIds: string[]): Promise<void>;
  deleteStudioVideo(id: string): Promise<void>;
  subscribe(listener: () => void): () => void;
  getSiteSettings(): Promise<SiteSettings>;
}

export const repository: StoreRepository = supabaseRepository;
