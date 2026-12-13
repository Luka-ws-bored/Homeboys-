export const STORE_NAME = 'Homeboys*';
export const SIGNATURE_TEXT = 'by Native Studios';

// Open placeholders to be replaced with final copy/links in later stages
export const ANNOUNCEMENT_COPY =
  'One-of-one Lagos vintage archive — new drops weekly';
export const SUPPORT_EMAIL_PLACEHOLDER = '[SUPPORT_EMAIL_PLACEHOLDER]';
export const SUPPORT_CHANNEL_PLACEHOLDER = '[SUPPORT_CHANNEL_PLACEHOLDER]';
export const SUPPORT_EMAIL = SUPPORT_EMAIL_PLACEHOLDER;
export const WHATSAPP_NUMBER = '2348000000000';
export const POLICY_PLACEHOLDER_COPY = '[POLICY COPY TO BE ADDED]';

// [FREE_DELIVERY_THRESHOLD_NAIRA]: placeholder numeric kobo value (₦50,000) so progress bar functions
export const FREE_DELIVERY_THRESHOLD_KOBO = 5_000_000;
export const FREE_DELIVERY_THRESHOLD_LABEL = '[FREE_DELIVERY_THRESHOLD_NAIRA]';

export const SOCIAL_LINKS = [
  { label: 'Instagram', href: '#instagram', placeholder: '[SOCIAL_URLS]' },
  { label: 'TikTok', href: '#tiktok', placeholder: '[SOCIAL_URLS]' },
  { label: 'Pinterest', href: '#pinterest', placeholder: '[SOCIAL_URLS]' },
] as const;

export const CONDITION_LABELS = {
  mint: 'Mint',
  gently_worn: 'Gently Worn',
  distressed: 'Distressed',
} as const;
