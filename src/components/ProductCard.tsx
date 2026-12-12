import { Link } from 'react-router-dom';
import { formatNaira } from '../lib/money';
import type { Product } from '../types';
import { FadeImage } from './FadeImage';
import { SlidingText } from './SlidingText';

interface ProductCardProps {
  product: Product;
  eager?: boolean;
}

export function ProductCard({ product, eager = true }: ProductCardProps) {
  const isUnavailable = product.status !== 'Available';
  const statusLabel = product.status === 'Reserved' ? 'RESERVED' : 'SOLD';
  const subtitle = product.fabric
    ? `Fabric: ${product.fabric}`
    : `${product.audience} · ${product.category}`;

  return (
    <article className="group flex h-full flex-col">
      <Link
        to={`/product/${product.slug}`}
        className="card-press flex h-full flex-col focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
      >
        <div className="relative overflow-hidden bg-surface-alt">
          <div className="transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]">
            <FadeImage
              src={product.imageUrl}
              alt={`${product.name}, ${product.condition}`}
              aspectClassName="aspect-[3/4]"
              eager={eager}
            />
          </div>

          {isUnavailable && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-surface/80">
              <span className="bg-ink px-3 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-surface">
                {statusLabel}
              </span>
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-1 flex-col justify-between gap-2 text-left">
          <div className="min-w-0 space-y-1">
            <h3 className="font-[family-name:var(--font-display)] text-sm font-normal leading-snug text-ink group-hover:underline underline-offset-4">
              <SlidingText text={product.name} />
            </h3>
            <div className="text-xs font-normal leading-snug text-muted">
              <SlidingText text={subtitle} />
            </div>
            <p className="text-xs font-normal leading-snug text-muted">
              Condition: {product.condition}
            </p>
          </div>
          <p className="text-xs font-normal tabular-nums text-ink">
            {formatNaira(product.priceNaira)}
          </p>
        </div>
      </Link>
    </article>
  );
}
