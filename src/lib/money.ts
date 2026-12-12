/**
 * Format a whole Naira integer amount into Naira display format, e.g. 25000 -> "₦25,000".
 */
export function formatNaira(priceNaira: number): string {
  const whole = Number.isFinite(priceNaira) ? Math.round(priceNaira) : 0;
  return `₦${whole.toLocaleString('en-NG')}`;
}
