import { Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  formatContestCountdown,
  useWishlist,
} from '../context/WishlistContext';
import { formatNaira } from '../lib/money';
import type { Product } from '../types';
import { FadeImage } from './FadeImage';
import { SlidingText } from './SlidingText';

interface ProductCardProps {
  product: Product;
  eager?: boolean;
  transitionKey?: string;
}

export function ProductCard({
  product,
  eager = true,
  transitionKey,
}: ProductCardProps) {
  const { hasItem, toggleItem, getContestState } = useWishlist();
  const isSaved = hasItem(product.id);
  const isSold = product.status === 'Sold';
  const isUnavailable = product.status !== 'Available';
  const statusLabel = product.status === 'Reserved' ? 'Reserved' : 'Sold';
  const contestState = getContestState(product.id, product.status);
  const subtitle = product.fabric
    ? `Fabric: ${product.fabric}`
    : `${product.audience} · ${product.category}`;

  return (
    <article className="product-card group relative flex h-full flex-col bg-surface p-2 sm:p-2.5">
      <div className="relative flex h-full flex-col">
        {(!isSold || isSaved) && (
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              toggleItem(product);
            }}
            aria-pressed={isSaved}
            aria-label={
              isSaved
                ? `Remove ${product.name} from wishlist`
                : `Save ${product.name} to wishlist`
            }
            className="absolute right-1.5 top-1.5 z-10 inline-flex h-11 w-11 items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <span
              className={`inline-flex h-8 w-8 items-center justify-center border transition-colors duration-150 ${
                isSaved
                  ? 'border-ink bg-ink text-surface'
                  : 'border-line bg-surface/95 text-ink hover:border-ink'
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`}
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </span>
          </button>
        )}

        <Link
          to={`/product/${product.slug}`}
          className="flex h-full flex-col focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
        >
          <div className="relative overflow-hidden bg-surface-alt">
            <div className="product-card-media">
              <FadeImage
                src={product.imageUrl}
                alt={`${product.name}, ${product.condition}`}
                aspectClassName="aspect-[3/4]"
                eager={eager}
              />
            </div>

            {isUnavailable && (
              <div
                key={`status-${product.id}-${transitionKey ?? 'default'}`}
                className="animate-overlay-fade pointer-events-none absolute inset-0 flex items-center justify-center bg-surface/80"
              >
                <span className="animate-badge-enter bg-ink px-3 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-surface">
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
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-xs font-normal leading-snug text-muted">
                <span>Condition:</span>
                <span
                  key={`condition-${product.id}-${product.condition}-${transitionKey ?? 'default'}`}
                  className="animate-badge-enter inline-flex items-center border border-line bg-surface-alt px-1.5 py-0.5 text-[10px] sm:text-[11px] leading-none text-ink transition-[opacity,transform,border-color,background-color] duration-200 group-hover:border-ink/35"
                >
                  {product.condition}
                </span>
              </div>
              {isSaved && contestState.kind === 'contested_by_other' && (
                <p className="pt-0.5 text-[11px] font-medium leading-snug text-ink">
                  Contest active ·{' '}
                  <span className="tabular-nums">
                    {formatContestCountdown(contestState.remainingMs)}
                  </span>{' '}
                  left
                </p>
              )}
              {isSaved && contestState.kind === 'contested_by_self' && (
                <p className="pt-0.5 text-[11px] font-medium leading-snug text-muted">
                  Your contest active ·{' '}
                  <span className="tabular-nums">
                    {formatContestCountdown(contestState.remainingMs)}
                  </span>{' '}
                  left
                </p>
              )}
            </div>
            <p className="text-xs font-normal tabular-nums text-ink">
              {formatNaira(product.priceNaira)}
            </p>
          </div>
        </Link>
      </div>
    </article>
  );
}
