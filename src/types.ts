export type Condition = 'mint' | 'gently_worn' | 'distressed';

export type Gender = 'woman' | 'man' | 'unisex';

export type ProductStatus = 'available' | 'reserved' | 'sold';

export type ProductCategory =
  | 'Outerwear'
  | 'Shirts'
  | 'Trousers'
  | 'Knitwear'
  | 'Skirts'
  | 'Tees'
  | 'Accessories';

export interface Product {
  id: string;
  slug: string;
  name: string;
  priceKobo: number;
  size: string;
  condition: Condition;
  fabric: string;
  measurements: string;
  details: string[];
  care: string;
  description: string;
  category: ProductCategory;
  gender: Gender;
  images: string[];
  status: ProductStatus;
  isNew: boolean;
  createdAt: string;
}

export interface Pin {
  productId: string;
  xPercent: number;
  yPercent: number;
}

export interface Look {
  id: string;
  title: string;
  caption: string;
  image: string;
  pins: Pin[];
}

export interface SiteSettings {
  announcementText: string;
  freeDeliveryThresholdKobo: number;
}

export type SortOption = 'newest' | 'price_asc' | 'price_desc';

export interface ProductFilters {
  category?: string;
  gender?: Gender;
  condition?: Condition;
  size?: string;
  availability?: 'all' | 'available';
  onlyNew?: boolean;
  search?: string;
  sort?: SortOption;
}
