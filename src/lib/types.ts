export const STORES = [
  'Amazon',
  'Flipkart',
  'Myntra',
  'Ajio',
  'Swiggy',
  'Zomato',
  'Other',
] as const;

export const CATEGORIES = [
  'Electronics',
  'Fashion',
  'Beauty',
  'Home',
  'Food & Dining',
] as const;

export const DEAL_STATUSES = ['published', 'draft'] as const;

export type StoreName = (typeof STORES)[number];
export type CategoryName = (typeof CATEGORIES)[number];
export type DealStatus = (typeof DEAL_STATUSES)[number];

export const BOOTSTRAP_ADMIN_EMAIL = 'praveensilent04@gmail.com';
export const LEGACY_LOCALSTORAGE_KEY = 'dealhob_deals_data_v1';

// Schema constraints synchronized verbatim with firebase-blueprint.json
export const DEAL_CONSTRAINTS = {
  TITLE_MIN: 3,
  TITLE_MAX: 180,
  URL_MAX: 1000,
  LINK_MIN: 8,
  COUPON_MAX: 80,
  MAX_PRICE: 10000000,
  HTTP_URL_PATTERN: /^https?:\/\/.+$/,
  OPTIONAL_HTTP_URL_PATTERN: /^(|https?:\/\/.+)$/,
} as const;

export const SETTINGS_CONSTRAINTS = {
  HEADLINE_MIN: 3,
  HEADLINE_MAX: 120,
  SUBTITLE_MAX: 240,
  BANNER_MAX: 180,
} as const;

export interface Deal {
  id: string;
  title: string;
  imageUrl: string;
  link: string;
  store: StoreName;
  category: CategoryName;
  originalPrice: number;
  dealPrice: number;
  couponCode: string;
  status: DealStatus;
  featured: boolean;
  expiresAt: Date | null;
  authorId: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface DealFormValues {
  title: string;
  imageUrl: string;
  link: string;
  store: StoreName;
  category: CategoryName;
  originalPrice: number;
  dealPrice: number;
  couponCode: string;
  status: DealStatus;
  featured: boolean;
  expiresAt: Date | null;
}

export interface StorefrontSettings {
  headline: string;
  subtitle: string;
  bannerText: string;
  bannerEnabled: boolean;
  storefrontLive: boolean;
  updatedBy: string;
  updatedAt: Date | null;
}

export interface StorefrontSettingsInput {
  headline: string;
  subtitle: string;
  bannerText: string;
  bannerEnabled: boolean;
  storefrontLive: boolean;
}

export const DEFAULT_STOREFRONT_SETTINGS: StorefrontSettings = {
  headline: 'Verified daily deals across India.',
  subtitle:
    'Hand-picked discounts, bank offers, and working coupon codes curated directly from top Indian stores.',
  bannerText: 'Live offers refreshed daily — check coupon codes before checkout.',
  bannerEnabled: false,
  storefrontLive: true,
  updatedBy: '',
  updatedAt: null,
};

export const STORE_TEXT_COLORS: Record<StoreName, string> = {
  Amazon: 'text-amber-700',
  Flipkart: 'text-blue-700',
  Myntra: 'text-pink-700',
  Ajio: 'text-slate-700',
  Swiggy: 'text-orange-700',
  Zomato: 'text-red-700',
  Other: 'text-indigo-700',
};

export const CATEGORY_VISUAL_THEMES: Record<
  CategoryName,
  { bg: string; accent: string; label: string }
> = {
  Electronics: {
    bg: 'from-slate-100 to-blue-50',
    accent: 'text-blue-700',
    label: 'Electronics',
  },
  Fashion: {
    bg: 'from-stone-100 to-rose-50',
    accent: 'text-rose-700',
    label: 'Fashion',
  },
  Beauty: {
    bg: 'from-slate-50 to-amber-50',
    accent: 'text-amber-700',
    label: 'Beauty',
  },
  Home: {
    bg: 'from-slate-100 to-emerald-50',
    accent: 'text-emerald-700',
    label: 'Home & Living',
  },
  'Food & Dining': {
    bg: 'from-orange-50 to-amber-50',
    accent: 'text-orange-700',
    label: 'Food & Dining',
  },
};

function hoursFromNow(hours: number): Date {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

// Curated Indian starter deals for explicit one-click seeding in Admin (no fragile external URLs)
export const SAMPLE_DEALS: DealFormValues[] = [
  {
    title: 'Sony WH-CH520 Wireless Bluetooth Headphones with Mic (50 Hr Battery)',
    imageUrl: '',
    link: 'https://www.amazon.in',
    store: 'Amazon',
    category: 'Electronics',
    originalPrice: 5990,
    dealPrice: 3990,
    couponCode: 'HDFC10',
    status: 'published',
    featured: true,
    expiresAt: hoursFromNow(6),
  },
  {
    title: 'Nike Revolution 6 Next Nature Running Shoes for Men (Breathable Mesh)',
    imageUrl: '',
    link: 'https://www.myntra.com',
    store: 'Myntra',
    category: 'Fashion',
    originalPrice: 3695,
    dealPrice: 1995,
    couponCode: 'MYNTRA200',
    status: 'published',
    featured: false,
    expiresAt: hoursFromNow(36),
  },
  {
    title: 'Minimalist 10% Niacinamide Face Serum with Zinc (30ml) — Combo Offer',
    imageUrl: '',
    link: 'https://www.flipkart.com',
    store: 'Flipkart',
    category: 'Beauty',
    originalPrice: 599,
    dealPrice: 449,
    couponCode: 'GLOW15',
    status: 'published',
    featured: false,
    expiresAt: hoursFromNow(18),
  },
  {
    title: 'Flat ₹150 Off on Swiggy Food Orders Above ₹399 (Top Restaurants)',
    imageUrl: '',
    link: 'https://www.swiggy.com',
    store: 'Swiggy',
    category: 'Food & Dining',
    originalPrice: 450,
    dealPrice: 300,
    couponCode: 'SWIGGYIT',
    status: 'published',
    featured: false,
    expiresAt: hoursFromNow(2),
  },
  {
    title: 'Prestige Electric Kettle PKOSS 1.5L (1500W, Stainless Steel Body)',
    imageUrl: '',
    link: 'https://www.amazon.in',
    store: 'Amazon',
    category: 'Home',
    originalPrice: 1245,
    dealPrice: 649,
    couponCode: 'HOME50',
    status: 'published',
    featured: false,
    expiresAt: null,
  },
  {
    title: 'Zomato Gold Special: Up to 40% Off Dining Out + Free Delivery',
    imageUrl: '',
    link: 'https://www.zomato.com',
    store: 'Zomato',
    category: 'Food & Dining',
    originalPrice: 700,
    dealPrice: 420,
    couponCode: 'TRYNEW',
    status: 'draft',
    featured: false,
    expiresAt: hoursFromNow(12),
  },
];

export function formatINR(value: number): string {
  return '₹' + Math.round(Number(value || 0)).toLocaleString('en-IN');
}

export function getDiscountPercent(originalPrice: number, dealPrice: number): number {
  if (!originalPrice || originalPrice <= 0 || dealPrice >= originalPrice) {
    return 0;
  }
  return Math.round(((originalPrice - dealPrice) / originalPrice) * 100);
}

export function normalizeStore(value: unknown): StoreName {
  if (typeof value === 'string' && (STORES as readonly string[]).includes(value)) {
    return value as StoreName;
  }
  return 'Other';
}

export function normalizeCategory(value: unknown): CategoryName {
  if (typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value)) {
    return value as CategoryName;
  }
  return 'Electronics';
}

export function normalizeStatus(value: unknown): DealStatus {
  return value === 'draft' ? 'draft' : 'published';
}

export function sanitizeHttpUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (DEAL_CONSTRAINTS.HTTP_URL_PATTERN.test(trimmed)) {
    return trimmed.slice(0, DEAL_CONSTRAINTS.URL_MAX);
  }
  return '';
}

export function validateDealForm(input: DealFormValues): string | null {
  const title = input.title.trim();
  if (title.length < DEAL_CONSTRAINTS.TITLE_MIN || title.length > DEAL_CONSTRAINTS.TITLE_MAX) {
    return `Title must be between ${DEAL_CONSTRAINTS.TITLE_MIN} and ${DEAL_CONSTRAINTS.TITLE_MAX} characters.`;
  }

  const imageUrl = input.imageUrl.trim();
  if (imageUrl && !DEAL_CONSTRAINTS.OPTIONAL_HTTP_URL_PATTERN.test(imageUrl)) {
    return 'Image URL must start with http:// or https:// (or leave it empty).';
  }
  if (imageUrl.length > DEAL_CONSTRAINTS.URL_MAX) {
    return `Image URL must be under ${DEAL_CONSTRAINTS.URL_MAX} characters.`;
  }

  const link = input.link.trim();
  if (link.length < DEAL_CONSTRAINTS.LINK_MIN || !DEAL_CONSTRAINTS.HTTP_URL_PATTERN.test(link)) {
    return 'Product or affiliate link must be a valid http:// or https:// URL.';
  }
  if (link.length > DEAL_CONSTRAINTS.URL_MAX) {
    return `Product link must be under ${DEAL_CONSTRAINTS.URL_MAX} characters.`;
  }

  if (!Number.isFinite(input.originalPrice) || input.originalPrice <= 0 || input.originalPrice > DEAL_CONSTRAINTS.MAX_PRICE) {
    return 'Original price must be a positive number.';
  }
  if (!Number.isFinite(input.dealPrice) || input.dealPrice < 0 || input.dealPrice > input.originalPrice) {
    return 'Deal price cannot be negative or higher than original price.';
  }
  if (input.couponCode.trim().length > DEAL_CONSTRAINTS.COUPON_MAX) {
    return `Coupon code must be under ${DEAL_CONSTRAINTS.COUPON_MAX} characters.`;
  }
  return null;
}

export function validateStorefrontSettings(input: StorefrontSettingsInput): string | null {
  const headline = input.headline.trim();
  if (headline.length < SETTINGS_CONSTRAINTS.HEADLINE_MIN || headline.length > SETTINGS_CONSTRAINTS.HEADLINE_MAX) {
    return `Headline must be between ${SETTINGS_CONSTRAINTS.HEADLINE_MIN} and ${SETTINGS_CONSTRAINTS.HEADLINE_MAX} characters.`;
  }
  if (input.subtitle.trim().length > SETTINGS_CONSTRAINTS.SUBTITLE_MAX) {
    return `Subtitle must be under ${SETTINGS_CONSTRAINTS.SUBTITLE_MAX} characters.`;
  }
  if (input.bannerText.trim().length > SETTINGS_CONSTRAINTS.BANNER_MAX) {
    return `Banner text must be under ${SETTINGS_CONSTRAINTS.BANNER_MAX} characters.`;
  }
  return null;
}

export function generateDealId(prefix = 'deal'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function parseOptionalDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

export function toDateTimeLocalValue(date: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function parseDateTimeLocalValue(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function readLegacyLocalStorageDeals(): DealFormValues[] {
  try {
    const raw = localStorage.getItem(LEGACY_LOCALSTORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => {
        const record = item as Record<string, unknown>;
        const originalPrice = Number(record.originalPrice) || 0;
        const dealPrice = Number(record.dealPrice) || 0;
        const rawLink = typeof record.link === 'string' ? record.link.trim() : '';
        const rawImage = sanitizeHttpUrl(record.imageUrl ?? record.image ?? '');
        const title = typeof record.title === 'string' ? record.title.trim().slice(0, DEAL_CONSTRAINTS.TITLE_MAX) : '';
        if (title.length < 3 || !DEAL_CONSTRAINTS.HTTP_URL_PATTERN.test(rawLink) || originalPrice <= 0) {
          return null;
        }
        return {
          title,
          imageUrl: rawImage,
          link: rawLink.slice(0, DEAL_CONSTRAINTS.URL_MAX),
          store: normalizeStore(record.store),
          category: normalizeCategory(record.category),
          originalPrice: Math.min(originalPrice, DEAL_CONSTRAINTS.MAX_PRICE),
          dealPrice: Math.max(0, Math.min(dealPrice, originalPrice)),
          couponCode: String(record.couponCode ?? record.coupon ?? '')
            .trim()
            .slice(0, DEAL_CONSTRAINTS.COUPON_MAX),
          status: normalizeStatus(record.status),
          featured: Boolean(record.featured),
          expiresAt: parseOptionalDate(record.expiresAt),
        } satisfies DealFormValues;
      })
      .filter((item): item is DealFormValues => item !== null);
  } catch {
    return [];
  }
}
