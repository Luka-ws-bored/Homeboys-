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
  availability?: 'all' | 'available' | 'sold';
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

export interface StudioVideo {
  id: string;
  title: string;
  caption?: string;
  videoUrl: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: string;
  isSeedFallback?: boolean;
}

export interface NewStudioVideoInput {
  title: string;
  caption?: string;
  videoUrl: string;
  videoFile?: File | null;
  sortOrder?: number;
  isActive?: boolean;
}

export interface WishlistAlertContact {
  email: string | null;
  instagram: string | null;
  registered: boolean;
  updatedAt?: string;
}

export interface WishlistContest {
  id: string;
  productId: string;
  startedAt: string;
  expiresAt: string;
  windowMinutes: number;
  alreadyActive: boolean;
  startedBySelf: boolean;
}

export type WishlistNotificationEventType = 'contest_started' | 'sold';

export interface WishlistNotification {
  id: string;
  productId: string;
  eventType: WishlistNotificationEventType;
  message: string;
  createdAt: string;
  seenAt: string | null;
}

export type WishlistBidStatus =
  | 'active'
  | 'outbid'
  | 'won_pending_payment'
  | 'paid'
  | 'defaulted';

export type WishlistLotStatus = 'active' | 'expired' | 'closed';

export interface WishlistBidLot {
  id: string;
  productId: string;
  startedAt: string;
  endsAt: string;
  status: WishlistLotStatus;
  startingPriceNgn: number;
  minIncrementNgn: number;
  currentHighestBidNgn: number | null;
  winnerPaymentDueAt: string | null;
  startedBySelf: boolean;
  checkoutAllowed: boolean;
  ownBidId: string | null;
  ownBidAmountNgn: number | null;
  ownBidStatus: WishlistBidStatus | null;
  ownPaymentDueAt: string | null;
}
