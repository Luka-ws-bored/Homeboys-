export type Condition = 'Mint' | 'Gently Worn' | 'Distressed';

export type Audience = 'Guys' | 'Babes';

export type ProductCategory =
  | 'Outerwear'
  | 'Tops'
  | 'Pants / Bottoms'
  | 'Accessories';

export type ProductStatus = 'Available' | 'Reserved' | 'Sold';

export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string;
  priceNaira: number;
  condition: Condition;
  audience: Audience;
  category: ProductCategory;
  status: ProductStatus;
  imageUrl: string;

  // Optional archive metadata for curated studio pieces
  images?: string[];
  size?: string;
  fabric?: string;
  measurements?: string;
  details?: string[];
  care?: string;
  fabricCare?: string;
  isUnisex?: boolean;
  isNew?: boolean;
  featuredOnHome?: boolean;
  isSold?: boolean;
  stockCount?: number;
  reservedUntil?: string;
  createdAt?: string;
}

export interface Pin {
  productId: string;
  xPercent: number;
  yPercent: number;
}

export interface LookbookEntry {
  id: string;
  title: string;
  lookImageUrl: string;
  taggedProductIds: string[];

  // Optional editorial copy & hotspot coordinates
  caption?: string;
  pins?: Pin[];
}

export type Look = LookbookEntry;

export interface SiteSettings {
  announcementText: string;
  freeDeliveryThresholdKobo: number;
}

export type SortOption = 'newest' | 'price_asc' | 'price_desc';

export type Gender = 'woman' | 'man' | 'unisex';

export interface ProductFilters {
  category?: string;
  audience?: Audience;
  gender?: Gender;
  condition?: Condition;
  size?: string;
  availability?: 'all' | 'available';
  onlyNew?: boolean;
  search?: string;
  sort?: SortOption;
}

export interface NewProductInput {
  name: string;
  description: string;
  priceNaira: number;
  condition: Condition;
  audience: Audience;
  category: ProductCategory;
  status: ProductStatus;
  imageUrl: string;
  imageFile?: File | null;
  featuredOnHome?: boolean;
  measurements?: string;
  details?: string[];
  fabric?: string;
  care?: string;
  fabricCare?: string;
}

export interface NewLookbookEntryInput {
  title: string;
  lookImageUrl: string;
  lookImageFile?: File | null;
  taggedProductIds: string[];
  pins?: Pin[];
}
