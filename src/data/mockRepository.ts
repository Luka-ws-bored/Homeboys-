import lookbookLagosCargoImg from '../assets/images/lookbook_lagos_cargo_1796573323682.jpg';
import lookbookLagosLinenImg from '../assets/images/lookbook_lagos_linen_1796573322510.jpg';
import lookbookLagosWorkwearImg from '../assets/images/lookbook_lagos_workwear_1796573322100.jpg';
import newArrivalsLagosImg from '../assets/images/new_arrivals_lagos_editorial_1796573322220.jpg';
import pleatedWoolTrousersImg from '../assets/images/product_pleated_wool_trousers_1796573324195.jpg';
import vintageIndigoJacketImg from '../assets/images/product_vintage_indigo_jacket_1796573322393.jpg';
import {
  ANNOUNCEMENT_COPY,
  FREE_DELIVERY_THRESHOLD_KOBO,
} from '../lib/constants';
import type { Look, Product, ProductFilters, SiteSettings } from '../types';
import type { StoreRepository } from './repository';

// SAMPLE products — clearly fake archive data for Stage 1 storefront shell.
const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'prod-01', // SAMPLE
    slug: 'washed-indigo-chore-jacket', // SAMPLE
    name: 'Washed Indigo Chore Jacket', // SAMPLE
    priceKobo: 4800000, // SAMPLE (₦48,000)
    size: 'L', // SAMPLE
    condition: 'gently_worn', // SAMPLE
    fabric: '100% Heavyweight Cotton Twill', // SAMPLE
    measurements: 'Chest 60cm, Length 72cm, Shoulder 50cm', // SAMPLE
    details: [
      'Three patch utility pockets with copper-tone rivets',
      'Natural sun-faded patina along sleeves and seams',
      'Single-needle topstitching throughout',
    ], // SAMPLE
    care: 'Cold hand wash or gentle cycle inside out. Line dry in shade.', // SAMPLE
    description:
      'One-of-one boxy workwear chore jacket with honest wear along the elbows and four-button placket.', // SAMPLE
    category: 'Outerwear', // SAMPLE
    gender: 'unisex', // SAMPLE
    images: [vintageIndigoJacketImg],
    status: 'available', // SAMPLE
    isNew: true, // SAMPLE
    createdAt: '2026-12-01T10:00:00Z',
  },
  {
    id: 'prod-02', // SAMPLE
    slug: 'charcoal-pleated-wool-trousers', // SAMPLE
    name: 'Double-Pleated Wool Trousers', // SAMPLE
    priceKobo: 3600000, // SAMPLE (₦36,000)
    size: 'M (32" Waist)', // SAMPLE
    condition: 'mint', // SAMPLE
    fabric: '95% Virgin Wool, 5% Polyamide', // SAMPLE
    measurements: 'Waist 81cm, Inseam 77cm, Hem 23cm', // SAMPLE
    details: [
      'Deep double front pleats for wide-leg drape',
      'Horn button waist tab and half-lined knee',
      'Side slash pockets with rear welt closures',
    ], // SAMPLE
    care: 'Dry clean only. Steam lightly to press pleats.', // SAMPLE
    description:
      'Tailored charcoal flannel trousers discovered in crisp condition with an easy wide silhouette.', // SAMPLE
    category: 'Trousers', // SAMPLE
    gender: 'man', // SAMPLE
    images: [pleatedWoolTrousersImg],
    status: 'available', // SAMPLE
    isNew: true, // SAMPLE
    createdAt: '2026-11-30T10:00:00Z',
  },
  {
    id: 'prod-03', // SAMPLE
    slug: 'sand-boxy-linen-blazer', // SAMPLE
    name: 'Sand Boxy Linen Blazer', // SAMPLE
    priceKobo: 4200000, // SAMPLE (₦42,000)
    size: 'M', // SAMPLE
    condition: 'mint', // SAMPLE
    fabric: '100% Breathable Linen', // SAMPLE
    measurements: 'Chest 54cm, Length 71cm, Shoulder 45cm', // SAMPLE
    details: [
      'Unstructured shoulder construction for relaxed layering',
      'Two-button front with dual flap pockets',
      'Breathable open-weave texture suited to Lagos heat',
    ], // SAMPLE
    care: 'Gentle cold wash or dry clean. Press while damp.', // SAMPLE
    description:
      'Relaxed sand-toned linen blazer with clean architectural lapels and soft drape.', // SAMPLE
    category: 'Outerwear', // SAMPLE
    gender: 'woman', // SAMPLE
    images: ['/placeholders/garment-blazer.svg', lookbookLagosLinenImg],
    status: 'available', // SAMPLE
    isNew: true, // SAMPLE
    createdAt: '2026-11-29T10:00:00Z',
  },
  {
    id: 'prod-04', // SAMPLE
    slug: 'charcoal-archive-graphic-tee', // SAMPLE
    name: 'Washed Charcoal Graphic Tee', // SAMPLE
    priceKobo: 1650000, // SAMPLE (₦16,500)
    size: 'S', // SAMPLE
    condition: 'gently_worn', // SAMPLE
    fabric: '100% Combed Cotton Jersey', // SAMPLE
    measurements: 'Chest 50cm, Length 66cm, Shoulder 46cm', // SAMPLE
    details: [
      'Sun-washed charcoal dye with cracked chest print',
      'Tubular knit body with no side seams',
      'Ribbed crew neckline holds structure',
    ], // SAMPLE
    care: 'Machine wash cold with like colours. Hang dry.', // SAMPLE
    description:
      'Softened heavyweight jersey tee with a sun-faded charcoal wash and tonal print.', // SAMPLE
    category: 'Tees', // SAMPLE
    gender: 'woman', // SAMPLE
    images: ['/placeholders/garment-tee.svg'],
    status: 'available', // SAMPLE
    isNew: true, // SAMPLE
    createdAt: '2026-11-28T10:00:00Z',
  },
  {
    id: 'prod-05', // SAMPLE
    slug: 'raw-denim-split-midi-skirt', // SAMPLE
    name: 'Raw Indigo Split Midi Skirt', // SAMPLE
    priceKobo: 2900000, // SAMPLE (₦29,000)
    size: 'S (27" Waist)', // SAMPLE
    condition: 'gently_worn', // SAMPLE
    fabric: '100% Rigid Indigo Denim', // SAMPLE
    measurements: 'Waist 69cm, Length 82cm, Hip 94cm', // SAMPLE
    details: [
      'Centre-front walking slit with subtle frayed hem',
      'High-rise waist with five-pocket hardware',
      'Mid-weight non-stretch denim',
    ], // SAMPLE
    care: 'Wash infrequently in cold water. Air dry.', // SAMPLE
    description:
      'Structured indigo denim midi skirt with an asymmetric seam and clean raw-edge finish.', // SAMPLE
    category: 'Skirts', // SAMPLE
    gender: 'woman', // SAMPLE
    images: ['/placeholders/garment-skirt.svg'],
    status: 'available', // SAMPLE
    isNew: false, // SAMPLE
    createdAt: '2026-11-26T10:00:00Z',
  },
  {
    id: 'prod-06', // SAMPLE
    slug: 'woven-leather-crossbody-bag', // SAMPLE
    name: 'Woven Leather Crossbody', // SAMPLE
    priceKobo: 3900000, // SAMPLE (₦39,000)
    size: 'One Size', // SAMPLE
    condition: 'mint', // SAMPLE
    fabric: '100% Full-Grain Calf Leather', // SAMPLE
    measurements: 'Width 24cm, Height 17cm, Strap Drop 52cm', // SAMPLE
    details: [
      'Hand-plaited basketweave exterior',
      'Adjustable crossbody strap with matte brass buckle',
      'Suede-lined interior slip pocket',
    ], // SAMPLE
    care: 'Wipe clean with a dry cloth. Condition leather seasonally.', // SAMPLE
    description:
      'Compact woven black leather crossbody with clean architectural lines.', // SAMPLE
    category: 'Accessories', // SAMPLE
    gender: 'unisex', // SAMPLE
    images: ['/placeholders/garment-bag.svg'],
    status: 'reserved', // SAMPLE
    isNew: true, // SAMPLE
    createdAt: '2026-11-25T10:00:00Z',
  },
  {
    id: 'prod-07', // SAMPLE
    slug: 'heavyweight-ecru-studio-tee', // SAMPLE
    name: 'Heavyweight Ecru Studio Tee', // SAMPLE
    priceKobo: 1500000, // SAMPLE (₦15,000)
    size: 'L', // SAMPLE
    condition: 'mint', // SAMPLE
    fabric: '100% Loopwheel Cotton', // SAMPLE
    measurements: 'Chest 58cm, Length 71cm, Shoulder 52cm', // SAMPLE
    details: [
      'Dry-hand 280gsm cotton knit',
      'Dropped shoulder with thick bound collar',
      'Clean unbleached ecru tone',
    ], // SAMPLE
    care: 'Machine wash cold. Lay flat to dry.', // SAMPLE
    description:
      'Boxy staple tee in heavyweight ecru cotton, built to anchor layered silhouettes.', // SAMPLE
    category: 'Tees', // SAMPLE
    gender: 'man', // SAMPLE
    images: ['/placeholders/garment-tee-ecru.svg'],
    status: 'available', // SAMPLE
    isNew: false, // SAMPLE
    createdAt: '2026-11-22T10:00:00Z',
  },
  {
    id: 'prod-08', // SAMPLE
    slug: 'distressed-olive-field-jacket', // SAMPLE
    name: 'Distressed Olive Field Jacket', // SAMPLE
    priceKobo: 5200000, // SAMPLE (₦52,000)
    size: 'L', // SAMPLE
    condition: 'distressed', // SAMPLE
    fabric: '100% Waxed Cotton Sateen', // SAMPLE
    measurements: 'Chest 61cm, Length 76cm, Shoulder 51cm', // SAMPLE
    details: [
      'Four bellows cargo pockets with concealed snaps',
      'Authentic cuff abrasion and mellowed olive fade',
      'Internal waist drawcord for adjustable fit',
    ], // SAMPLE
    care: 'Spot clean with damp sponge. Do not dry clean.', // SAMPLE
    description:
      'Character-rich military field jacket with natural distress at the sleeves and pockets.', // SAMPLE
    category: 'Outerwear', // SAMPLE
    gender: 'man', // SAMPLE
    images: ['/placeholders/garment-field-jacket.svg', lookbookLagosCargoImg],
    status: 'available', // SAMPLE
    isNew: true, // SAMPLE
    createdAt: '2026-11-21T10:00:00Z',
  },
  {
    id: 'prod-09', // SAMPLE
    slug: 'oatmeal-ribbed-knit-vest', // SAMPLE
    name: 'Oatmeal Ribbed Knit Vest', // SAMPLE
    priceKobo: 2400000, // SAMPLE (₦24,000)
    size: 'M', // SAMPLE
    condition: 'gently_worn', // SAMPLE
    fabric: '80% Cotton, 20% Linen Knit', // SAMPLE
    measurements: 'Chest 53cm, Length 63cm, Shoulder 43cm', // SAMPLE
    details: [
      'Chunky fisherman rib texture with V-neckline',
      'Wide ribbed hem sits neatly at the waist',
      'Lightweight enough for year-round layering',
    ], // SAMPLE
    care: 'Hand wash cold. Reshape and dry flat.', // SAMPLE
    description:
      'Textural oatmeal sleeveless knit vest ideal over crisp tees or under field coats.', // SAMPLE
    category: 'Knitwear', // SAMPLE
    gender: 'unisex', // SAMPLE
    images: ['/placeholders/garment-vest.svg'],
    status: 'available', // SAMPLE
    isNew: false, // SAMPLE
    createdAt: '2026-11-19T10:00:00Z',
  },
  {
    id: 'prod-10', // SAMPLE
    slug: 'obsidian-utility-cargo-trousers', // SAMPLE
    name: 'Obsidian Utility Cargo Pants', // SAMPLE
    priceKobo: 3400000, // SAMPLE (₦34,000)
    size: 'L (34" Waist)', // SAMPLE
    condition: 'gently_worn', // SAMPLE
    fabric: '100% Cotton Ripstop', // SAMPLE
    measurements: 'Waist 86cm, Inseam 76cm, Hem 22cm', // SAMPLE
    details: [
      'Gusseted side cargo pockets',
      'Articulated knee darts for relaxed movement',
      'Drawcord hem toggles',
    ], // SAMPLE
    care: 'Machine wash cold. Tumble dry low.', // SAMPLE
    description:
      'Straight-leg matte black ripstop cargo trousers with understated utilitarian hardware.', // SAMPLE
    category: 'Trousers', // SAMPLE
    gender: 'man', // SAMPLE
    images: ['/placeholders/garment-cargo.svg'],
    status: 'sold', // SAMPLE
    isNew: false, // SAMPLE
    createdAt: '2026-11-17T10:00:00Z',
  },
  {
    id: 'prod-11', // SAMPLE
    slug: 'ochre-printed-camp-shirt', // SAMPLE
    name: 'Ochre Geometric Camp Shirt', // SAMPLE
    priceKobo: 2750000, // SAMPLE (₦27,500)
    size: 'M', // SAMPLE
    condition: 'mint', // SAMPLE
    fabric: '100% Cupro Silk Blend', // SAMPLE
    measurements: 'Chest 57cm, Length 70cm, Shoulder 48cm', // SAMPLE
    details: [
      'Open revere camp collar with mother-of-pearl buttons',
      'Warm ochre and espresso geometric motif',
      'Fluid, cool-touch drape',
    ], // SAMPLE
    care: 'Hand wash cold. Hang dry.', // SAMPLE
    description:
      'Fluid short-sleeve camp-collar shirt in warm ochre geometric print.', // SAMPLE
    category: 'Shirts', // SAMPLE
    gender: 'unisex', // SAMPLE
    images: ['/placeholders/garment-shirt.svg'],
    status: 'available', // SAMPLE
    isNew: true, // SAMPLE
    createdAt: '2026-11-15T10:00:00Z',
  },
  {
    id: 'prod-12', // SAMPLE
    slug: 'washed-black-canvas-work-coat', // SAMPLE
    name: 'Washed Black Canvas Work Coat', // SAMPLE
    priceKobo: 5600000, // SAMPLE (₦56,000)
    size: 'XL', // SAMPLE
    condition: 'gently_worn', // SAMPLE
    fabric: '100% Duck Canvas', // SAMPLE
    measurements: 'Chest 64cm, Length 78cm, Shoulder 53cm', // SAMPLE
    details: [
      'Contrast corduroy collar',
      'Heavy-duty brass zip under storm flap',
      'Generous boxy cut for oversized layering',
    ], // SAMPLE
    care: 'Spot clean or cold gentle wash.', // SAMPLE
    description:
      'Oversized sun-faded black duck canvas coat with broken-in softness.', // SAMPLE
    category: 'Outerwear', // SAMPLE
    gender: 'man', // SAMPLE
    images: ['/placeholders/garment-coat.svg'],
    status: 'sold', // SAMPLE
    isNew: false, // SAMPLE
    createdAt: '2026-11-10T10:00:00Z',
  },
];

// SAMPLE looks — 4 editorial looks with spaced hotspot pins (>= 14% apart)
const SAMPLE_LOOKS: Look[] = [
  {
    id: 'look-01', // SAMPLE
    title: 'Look 01 — Studio Workwear', // SAMPLE
    caption: 'Indigo chore layering with tailored wool drape.', // SAMPLE
    image: lookbookLagosWorkwearImg,
    pins: [
      { productId: 'prod-01', xPercent: 38, yPercent: 46 },
      { productId: 'prod-07', xPercent: 52, yPercent: 31 },
      { productId: 'prod-02', xPercent: 52, yPercent: 69 },
    ],
  },
  {
    id: 'look-02', // SAMPLE
    title: 'Look 02 — Courtyard Linen', // SAMPLE
    caption: 'Structured sand tailoring paired with raw denim.', // SAMPLE
    image: lookbookLagosLinenImg,
    pins: [
      { productId: 'prod-03', xPercent: 61, yPercent: 48 },
      { productId: 'prod-04', xPercent: 50, yPercent: 34 },
      { productId: 'prod-06', xPercent: 41, yPercent: 53 },
      { productId: 'prod-05', xPercent: 52, yPercent: 71 },
    ],
  },
  {
    id: 'look-03', // SAMPLE
    title: 'Look 03 — Concrete Field', // SAMPLE
    caption: 'Distressed olive canvas over textured knitwear.', // SAMPLE
    image: lookbookLagosCargoImg,
    pins: [
      { productId: 'prod-08', xPercent: 36, yPercent: 47 },
      { productId: 'prod-09', xPercent: 52, yPercent: 31 },
      { productId: 'prod-10', xPercent: 55, yPercent: 66 },
    ],
  },
  {
    id: 'look-04', // SAMPLE
    title: 'Look 04 — Lagos Late Light', // SAMPLE
    caption: 'Printed camp shirts layered under heavy canvas.', // SAMPLE
    image: newArrivalsLagosImg,
    pins: [
      { productId: 'prod-01', xPercent: 36, yPercent: 42 },
      { productId: 'prod-11', xPercent: 58, yPercent: 36 },
      { productId: 'prod-12', xPercent: 68, yPercent: 52 },
    ],
  },
];

const SAMPLE_SITE_SETTINGS: SiteSettings = {
  announcementText: ANNOUNCEMENT_COPY,
  freeDeliveryThresholdKobo: FREE_DELIVERY_THRESHOLD_KOBO,
};

export const mockRepository: StoreRepository = {
  async listProducts(filters?: ProductFilters): Promise<Product[]> {
    let items = [...SAMPLE_PRODUCTS];

    if (filters?.gender) {
      items = items.filter(
        (item) => item.gender === filters.gender || item.gender === 'unisex',
      );
    }

    if (filters?.category && filters.category !== 'all') {
      const normalized = filters.category.trim().toLowerCase();
      if (normalized === 'tops') {
        items = items.filter((item) =>
          ['shirts', 'tees', 'knitwear'].includes(item.category.toLowerCase()),
        );
      } else if (normalized === 'bottoms' || normalized === 'pants/bottoms') {
        items = items.filter((item) =>
          ['trousers', 'skirts'].includes(item.category.toLowerCase()),
        );
      } else {
        items = items.filter(
          (item) => item.category.toLowerCase() === normalized,
        );
      }
    }

    if (filters?.condition) {
      items = items.filter((item) => item.condition === filters.condition);
    }

    if (filters?.size) {
      items = items.filter((item) =>
        item.size.toLowerCase().startsWith(filters.size!.toLowerCase()),
      );
    }

    if (filters?.availability === 'available') {
      items = items.filter((item) => item.status === 'available');
    }

    if (filters?.onlyNew) {
      items = items.filter((item) => item.isNew);
    }

    if (filters?.search && filters.search.trim().length > 0) {
      const q = filters.search.trim().toLowerCase();
      items = items.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.fabric.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q),
      );
    }

    const sort = filters?.sort ?? 'newest';
    items.sort((a, b) => {
      if (sort === 'price_asc') return a.priceKobo - b.priceKobo;
      if (sort === 'price_desc') return b.priceKobo - a.priceKobo;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return items;
  },

  async getProductBySlug(slug: string): Promise<Product | null> {
    return SAMPLE_PRODUCTS.find((item) => item.slug === slug) ?? null;
  },

  async getProductById(id: string): Promise<Product | null> {
    return SAMPLE_PRODUCTS.find((item) => item.id === id) ?? null;
  },

  async getRelatedProducts(id: string, limit = 4): Promise<Product[]> {
    const current = SAMPLE_PRODUCTS.find((item) => item.id === id);
    const others = SAMPLE_PRODUCTS.filter((item) => item.id !== id);
    if (!current) return others.slice(0, limit);

    const sameCategory = others.filter(
      (item) => item.category === current.category || item.gender === current.gender,
    );
    const rest = others.filter((item) => !sameCategory.includes(item));
    return [...sameCategory, ...rest].slice(0, limit);
  },

  async listLooks(): Promise<Look[]> {
    return SAMPLE_LOOKS;
  },

  async getSiteSettings(): Promise<SiteSettings> {
    return SAMPLE_SITE_SETTINGS;
  },
};
