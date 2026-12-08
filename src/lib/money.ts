/**
 * Format an integer kobo amount into Naira display format, e.g. 2500000 -> "₦25,000".
 * Omits decimals for whole Naira amounts and adds thousands separators.
 */
export function formatNaira(kobo: number): string {
  const naira = kobo / 100;
  const isWhole = Number.isInteger(naira);

  return `₦${naira.toLocaleString('en-NG', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  })}`;
}
