import { CONDITION_LABELS, WHATSAPP_NUMBER } from './constants';
import { formatNaira } from './money';
import type { Product } from '../types';

export function buildWhatsAppClaimMessage(items: Product[]): string {
  const totalKobo = items.reduce((sum, item) => sum + item.priceKobo, 0);
  const itemLines = items.map(
    (item) =>
      `- ${item.name} (Size: ${item.size}, Condition: ${CONDITION_LABELS[item.condition]}, Price: ${formatNaira(item.priceKobo)})`,
  );

  return [
    'Hello Homeboys* by Native Studios, I would like to claim/inquire about:',
    ...itemLines,
    `Total: ${formatNaira(totalKobo)}`,
    'Please share availability and delivery details.',
  ].join('\n');
}

export function buildWhatsAppClaimUrl(items: Product[]): string {
  const message = buildWhatsAppClaimMessage(items);
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function buildSingleItemWhatsAppUrl(product: Product): string {
  return buildWhatsAppClaimUrl([product]);
}
