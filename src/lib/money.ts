/**
 * Format a whole Naira integer amount into Naira display format, e.g. 25000 -> "₦25,000".
 * Database columns (`products.price_naira`, `orders.amount_ngn`) store whole Naira integers.
 */
export function formatNaira(priceNaira: number): string {
  const whole = Number.isFinite(priceNaira) ? Math.round(priceNaira) : 0;
  return `₦${whole.toLocaleString('en-NG')}`;
}

/**
 * Convert whole Naira to kobo (integer) strictly at the Paystack API boundary.
 */
export function nairaToKobo(amountNaira: number): number {
  if (!Number.isFinite(amountNaira)) return 0;
  return Math.round(amountNaira * 100);
}

/**
 * Convert Paystack kobo amount back to whole Naira.
 */
export function koboToNaira(amountKobo: number): number {
  if (!Number.isFinite(amountKobo)) return 0;
  return Math.round(amountKobo / 100);
}
