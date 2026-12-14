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

const DEFAULT_CONTEST_DURATION_MS = 30 * 60 * 1000;

interface ProductCardProps {
  product: Product;
  eager?: boolean;
  transitionKey?: string;
  showContestProgress?: boolean;
}

export function ProductCard({
  product,
  eager = true,
  transitionKey,
  showContestProgress = false,
}: ProductCardProps) {
  const { hasItem, toggleItem, getContestState, bidLotsByProductId, nowMs } =
    useWishlist();
  const isSaved = hasItem(product.id);
  const isSold = product.status === 'Sold';
  const isUnavailable = product.status !== 'Available';
  const statusLabel = product.status === 'Reserved' ? 'Reserved' : 'Sold';
  const contestState = getContestState(product.id, product.status);
  const lot = isSaved ? bidLotsByProductId[product.id] ?? null : null;
  const lotEndsMs = lot?.endsAt ? Date.parse(lot.endsAt) : Number.NaN;
  const lotIsOpen =
    !isSold &&
    Boolean(lot) &&
    lot!.status === 'active' &&
    Number.isFinite(lotEndsMs) &&
    lotEndsMs > nowMs;
  const ownDueMs = lot?.ownPaymentDueAt
    ? Date.parse(lot.ownPaymentDueAt)
    : Number.NaN;
  const isPaymentDue =
    !isSold &&
    lot?.ownBidStatus === 'won_pending_payment' &&
    (!Number.isFinite(ownDueMs) || ownDueMs > nowMs);

  let activeContestRemainingMs = 0;
  let activeContestTotalMs = DEFAULT_CONTEST_DURATION_MS;
  if (lotIsOpen && lot) {
    activeContestRemainingMs = Math.max(0, lotEndsMs - nowMs);
    const lotStartMs = lot.startedAt ? Date.parse(lot.startedAt) : Number.NaN;
    if (Number.isFinite(lotStartMs) && lotEndsMs > lotStartMs) {
      activeContestTotalMs = lotEndsMs - lotStartMs;
    }
  } else if (
    !isSold &&
    !lot &&
    (contestState.kind === 'contested_by_other' ||
      contestState.kind === 'contested_by_self')
  ) {
    activeContestRemainingMs = Math.max(0, contestState.remainingMs);
    const startMs = Date.parse(contestState.startedAt);
    const expMs = Date.parse(contestState.expiresAt);
    if (Number.isFinite(startMs) && Number.isFinite(expMs) && expMs > startMs) {
      activeContestTotalMs = expMs - startMs;
    }
  }
  const contestProgressPercent = Math.max(
    0,
    Math.min(100, (activeContestRemainingMs / activeContestTotalMs) * 100),
  );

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
              {isSaved && !isSold && isPaymentDue && (
                <p className="pt-0.5 text-[11px] font-medium leading-snug text-ink">
                  Payment Due ·{' '}
                  <span className="tabular-nums">
                    {Number.isFinite(ownDueMs)
                      ? formatContestCountdown(ownDueMs - nowMs)
                      : '15:00'}
                  </span>
                </p>
              )}
              {isSaved && !isSold && !isPaymentDue && lot?.checkoutAllowed && (
                <p className="pt-0.5 text-[11px] font-medium leading-snug text-ink">
                  No Competing Bids · Ready to Proceed
                </p>
              )}
              {isSaved && !isSold && !isPaymentDue && lotIsOpen && (
                <p className="pt-0.5 text-[11px] font-medium leading-snug text-ink">
                  {lot!.ownBidStatus === 'active'
                    ? 'Leading'
                    : lot!.ownBidStatus === 'outbid'
                      ? 'Outbid'
                      : !lot!.startedBySelf
                        ? 'Another buyer contesting'
                        : 'Your contest active'}{' '}
                  ·{' '}
                  <span className="tabular-nums">
                    {formatContestCountdown(lotEndsMs - nowMs)}
                  </span>{' '}
                  left
                  {lot!.currentHighestBidNgn !== null && (
                    <span className="block font-normal text-muted tabular-nums">
                      High bid: {formatNaira(lot!.currentHighestBidNgn)}
                    </span>
                  )}
                </p>
              )}
              {isSaved &&
                !isSold &&
                !lot &&
                (contestState.kind === 'contested_by_other' ||
                  contestState.kind === 'contested_by_self') && (
                  <p className="pt-0.5 text-[11px] font-medium leading-snug text-ink">
                    {contestState.kind === 'contested_by_self'
                      ? 'Your contest active'
                      : 'Contest active'}{' '}
                    ·{' '}
                    <span className="tabular-nums">
                      {formatContestCountdown(contestState.remainingMs)}
                    </span>{' '}
                    left
                  </p>
                )}
              {showContestProgress &&
                isSaved &&
                !isSold &&
                !isPaymentDue &&
                activeContestRemainingMs > 0 && (
                  <div className="animate-panel-enter space-y-1 pt-1">
                    <progress
                      value={Math.round(contestProgressPercent)}
                      max={100}
                      aria-label={`Contest time remaining for ${product.name}`}
                      className="block h-1.5 w-full appearance-none overflow-hidden bg-line [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-ink [&::-webkit-progress-value]:transition-[width] [&::-webkit-progress-value]:duration-700 [&::-webkit-progress-value]:ease-linear [&::-moz-progress-bar]:bg-ink"
                    />
                    <p className="flex items-center justify-between text-[10px] tabular-nums text-muted">
                      <span>Contest timer</span>
                      <span>{Math.round(contestProgressPercent)}% left</span>
                    </p>
                  </div>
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
