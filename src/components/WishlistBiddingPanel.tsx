import { Bell } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBag } from '../context/BagContext';
import {
  formatContestCountdown,
  useWishlist,
} from '../context/WishlistContext';
import { formatNaira } from '../lib/money';
import type { Product, WishlistBidLot } from '../types';
import { WishlistAlertForm } from './WishlistAlertForm';

const DEFAULT_CONTEST_DURATION_MS = 30 * 60 * 1000;

interface WishlistBiddingPanelProps {
  product: Product;
  lot: WishlistBidLot | null;
  compact?: boolean;
  showProgress?: boolean;
  onNavigate?: () => void;
  onRequestAlertForm?: () => void;
}

export function WishlistBiddingPanel({
  product,
  lot,
  compact = false,
  showProgress = true,
  onNavigate,
  onRequestAlertForm,
}: WishlistBiddingPanelProps) {
  const navigate = useNavigate();
  const { addItem: addBagItem, hasItem: hasBagItem, openBag } = useBag();
  const {
    hasItem: hasWishlistItem,
    addItem: addWishlistItem,
    alertsByProductId,
    nowMs,
    placeBid,
    refreshBidLot,
    getContestState,
  } = useWishlist();

  const [bidAmount, setBidAmount] = useState('');
  const [bidSubmitting, setBidSubmitting] = useState(false);
  const [bidError, setBidError] = useState<string | null>(null);
  const [bidNotice, setBidNotice] = useState<string | null>(null);
  const [inlineAlertOpen, setInlineAlertOpen] = useState(false);

  const isSold = product.status === 'Sold' || lot?.ownBidStatus === 'paid';
  const inWishlist = hasWishlistItem(product.id);
  const hasAlertContact = Boolean(alertsByProductId[product.id]?.registered);
  const inBag = hasBagItem(product.id);
  const contestState = getContestState(product.id, product.status);

  const endsMs = lot?.endsAt ? Date.parse(lot.endsAt) : Number.NaN;
  const lotIsOpen =
    Boolean(lot) &&
    lot!.status === 'active' &&
    Number.isFinite(endsMs) &&
    endsMs > nowMs;
  const lotAwaitingSettlement =
    Boolean(lot) &&
    lot!.status === 'active' &&
    Number.isFinite(endsMs) &&
    endsMs <= nowMs;

  const ownDueMs = lot?.ownPaymentDueAt
    ? Date.parse(lot.ownPaymentDueAt)
    : Number.NaN;
  const isPaymentDue =
    !isSold &&
    lot?.ownBidStatus === 'won_pending_payment' &&
    (!Number.isFinite(ownDueMs) || ownDueMs > nowMs);
  const isPaymentExpired =
    !isSold &&
    lot?.ownBidStatus === 'won_pending_payment' &&
    Number.isFinite(ownDueMs) &&
    ownDueMs <= nowMs;

  const isReadyToProceed = !isSold && Boolean(lot?.checkoutAllowed);

  const fallbackContestOpen =
    !lot &&
    !isSold &&
    (contestState.kind === 'contested_by_self' ||
      contestState.kind === 'contested_by_other');

  useEffect(() => {
    if (lotAwaitingSettlement || isPaymentExpired) {
      const timer = window.setTimeout(() => {
        void refreshBidLot(product.id);
      }, 2500);
      return () => window.clearTimeout(timer);
    }
  }, [lotAwaitingSettlement, isPaymentExpired, product.id, refreshBidLot]);

  // Clear inline alert form automatically once alert contact is saved
  useEffect(() => {
    if (hasAlertContact) {
      setInlineAlertOpen(false);
    }
  }, [hasAlertContact]);

  if (isSold) {
    return (
      <div className="animate-panel-enter border border-line bg-surface-alt p-3 text-left">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
            Archive status
          </span>
          <span className="bg-ink px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-surface">
            Sold
          </span>
        </div>
        <p className="mt-1.5 text-[11px] leading-[1.45] text-muted">
          This one-of-one garment has sold and remains visible in the archive.
        </p>
      </div>
    );
  }

  if (
    !lot &&
    !fallbackContestOpen
  ) {
    return null;
  }

  const minNextBid = lot
    ? lot.currentHighestBidNgn === null
      ? lot.startingPriceNgn
      : lot.currentHighestBidNgn + lot.minIncrementNgn
    : product.priceNaira;

  const handleSubmitBid = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBidError(null);
    setBidNotice(null);

    const parsed = Number(bidAmount);
    if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed <= 0) {
      setBidError('Enter a whole Naira amount.');
      return;
    }
    if (parsed < minNextBid) {
      setBidError(`Bid must be at least ${formatNaira(minNextBid)}.`);
      return;
    }

    setBidSubmitting(true);
    const result = await placeBid(product.id, parsed);
    setBidSubmitting(false);

    if (!result.ok) {
      setBidError(result.error);
      return;
    }

    setBidAmount('');
    setBidNotice(`Bid placed at ${formatNaira(parsed)}.`);
  };

  const handlePayWinningBid = () => {
    if (!lot?.ownBidId) return;
    addBagItem(product);
    onNavigate?.();
    navigate(
      `/checkout?bid_id=${encodeURIComponent(lot.ownBidId)}&product_id=${encodeURIComponent(product.id)}`,
    );
  };

  const handleProceedNoCompetingBids = () => {
    if (inBag) {
      onNavigate?.();
      openBag();
      return;
    }
    const added = addBagItem(product);
    if (added) {
      onNavigate?.();
      openBag();
    }
  };

  const handleSaveAndUnlock = () => {
    addWishlistItem(product);
    if (onRequestAlertForm) {
      onRequestAlertForm();
    } else {
      setInlineAlertOpen(true);
    }
  };

  // Determine clear editorial status tag + label
  let statusBadge: {
    label: string;
    tone: 'solid' | 'outlined' | 'subtle';
  } | null = null;

  if (isPaymentDue) {
    statusBadge = { label: 'Payment Due', tone: 'solid' };
  } else if (isPaymentExpired) {
    statusBadge = { label: 'Payment Window Expired', tone: 'outlined' };
  } else if (isReadyToProceed) {
    statusBadge = {
      label: 'No Competing Bids / Ready to Proceed',
      tone: 'outlined',
    };
  } else if (lotIsOpen) {
    if (lot?.ownBidStatus === 'active') {
      statusBadge = { label: 'Leading', tone: 'solid' };
    } else if (lot?.ownBidStatus === 'outbid') {
      statusBadge = { label: 'Outbid', tone: 'outlined' };
    } else {
      statusBadge = { label: 'Contest Active', tone: 'subtle' };
    }
  } else if (lotAwaitingSettlement) {
    statusBadge = { label: 'Resolving Bids', tone: 'subtle' };
  } else if (lot?.ownBidStatus === 'defaulted') {
    statusBadge = { label: 'Payment Expired', tone: 'outlined' };
  } else if (lot && lot.currentHighestBidNgn !== null) {
    statusBadge = { label: 'Bidding Closed', tone: 'subtle' };
  } else if (lot) {
    statusBadge = { label: 'Contest Closed', tone: 'subtle' };
  } else if (fallbackContestOpen) {
    statusBadge = { label: 'Contest Active', tone: 'subtle' };
  }

  const badgeClassName =
    statusBadge?.tone === 'solid'
      ? 'bg-ink px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-surface'
      : statusBadge?.tone === 'outlined'
        ? 'border border-ink bg-surface px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-ink'
        : 'border border-line bg-surface px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-muted';

  const activeRemainingMs = lotIsOpen
    ? Math.max(0, endsMs - nowMs)
    : fallbackContestOpen &&
        (contestState.kind === 'contested_by_self' ||
          contestState.kind === 'contested_by_other')
      ? Math.max(0, contestState.remainingMs)
      : 0;

  let activeTotalMs = DEFAULT_CONTEST_DURATION_MS;
  if (lotIsOpen && lot) {
    const startMs = lot.startedAt ? Date.parse(lot.startedAt) : Number.NaN;
    if (Number.isFinite(startMs) && endsMs > startMs) {
      activeTotalMs = endsMs - startMs;
    }
  } else if (
    fallbackContestOpen &&
    (contestState.kind === 'contested_by_self' ||
      contestState.kind === 'contested_by_other')
  ) {
    const startMs = Date.parse(contestState.startedAt);
    const expMs = Date.parse(contestState.expiresAt);
    if (Number.isFinite(startMs) && Number.isFinite(expMs) && expMs > startMs) {
      activeTotalMs = expMs - startMs;
    }
  }
  const contestProgressPercent = Math.max(
    0,
    Math.min(100, (activeRemainingMs / activeTotalMs) * 100),
  );

  return (
    <div
      className={`animate-panel-enter border border-ink bg-surface-alt text-left ${
        compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'
      }`}
    >
      {/* Top status & countdown row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-medium text-ink">
          {lotIsOpen || fallbackContestOpen ? (
            <span>
              Contest ends in{' '}
              <span className="tabular-nums">
                {formatContestCountdown(activeRemainingMs)}
              </span>
            </span>
          ) : isPaymentDue ? (
            <span>
              Pay within{' '}
              <span className="tabular-nums">
                {Number.isFinite(ownDueMs)
                  ? formatContestCountdown(ownDueMs - nowMs)
                  : '15:00'}
              </span>
            </span>
          ) : lotAwaitingSettlement ? (
            <span>Contest window closed · resolving bids</span>
          ) : isReadyToProceed ? (
            <span>30-minute contest ended</span>
          ) : (
            <span>Contest status</span>
          )}
        </div>

        {statusBadge && (
          <span className={`animate-badge-enter shrink-0 ${badgeClassName}`}>
            {statusBadge.label}
          </span>
        )}
      </div>

      {showProgress && (lotIsOpen || fallbackContestOpen) && (
        <progress
          value={Math.round(contestProgressPercent)}
          max={100}
          aria-label={`Contest time remaining for ${product.name}`}
          className="block h-1 w-full appearance-none overflow-hidden bg-line [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-ink [&::-webkit-progress-value]:transition-[width] [&::-webkit-progress-value]:duration-700 [&::-webkit-progress-value]:ease-linear [&::-moz-progress-bar]:bg-ink"
        />
      )}

      {(lotIsOpen || fallbackContestOpen) && inWishlist && (
        <p className="text-[11px] leading-[1.45] text-muted">
          {(lot && !lot.startedBySelf) ||
          (!lot && contestState.kind === 'contested_by_other')
            ? 'Another buyer initiated a contest on this wishlisted piece.'
            : 'Contest initiated by you · other wishlisters have been notified.'}
        </p>
      )}

      {/* Key bidding figures when contest is active or has bid metrics */}
      {lot && (lotIsOpen || lotAwaitingSettlement) && (
        <div
          className={`grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-line pt-2.5 text-[11px] tabular-nums ${
            compact ? '' : 'sm:grid-cols-3'
          }`}
        >
          <div>
            <p className="text-muted">Current highest bid</p>
            <p className="font-medium text-ink">
              {lot.currentHighestBidNgn !== null
                ? formatNaira(lot.currentHighestBidNgn)
                : `${formatNaira(lot.startingPriceNgn)} (opening)`}
            </p>
          </div>
          <div>
            <p className="text-muted">Min. increment</p>
            <p className="font-medium text-ink">
              {formatNaira(lot.minIncrementNgn)}
            </p>
          </div>
          <div className={compact ? 'col-span-2' : ''}>
            <p className="text-muted">Minimum next bid</p>
            <p className="font-medium text-ink">{formatNaira(minNextBid)}</p>
          </div>
        </div>
      )}

      {/* Own bid feedback for active contest */}
      {lot && (lotIsOpen || lotAwaitingSettlement) && lot.ownBidAmountNgn !== null && (
        <p className="text-[11px] leading-[1.45] text-ink tabular-nums">
          {lot.ownBidStatus === 'active'
            ? `You are leading with ${formatNaira(lot.ownBidAmountNgn)}.`
            : lot.ownBidStatus === 'outbid'
              ? `Your previous bid of ${formatNaira(lot.ownBidAmountNgn)} was outbid.`
              : `Your bid: ${formatNaira(lot.ownBidAmountNgn)}.`}
        </p>
      )}

      {/* Active bidding actions */}
      {(lotIsOpen || fallbackContestOpen) && (
        <>
          {!inWishlist ? (
            <button
              type="button"
              onClick={handleSaveAndUnlock}
              className="btn-press inline-flex min-h-11 w-full items-center justify-center bg-ink px-4 py-2 text-xs font-medium text-surface transition-opacity duration-150 hover:opacity-85 cursor-pointer"
            >
              Save to wishlist to bid
            </button>
          ) : !hasAlertContact ? (
            <div className="space-y-2 border-t border-line pt-2.5">
              <p className="text-[11px] leading-[1.45] text-muted">
                Save an email address or Instagram handle on this wishlisted
                piece to enter a bid.
              </p>
              {onRequestAlertForm ? (
                <button
                  type="button"
                  onClick={onRequestAlertForm}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 border border-ink bg-surface px-4 py-2 text-xs font-medium text-ink transition-opacity duration-150 hover:opacity-80 cursor-pointer"
                >
                  <Bell
                    className="h-3.5 w-3.5"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>Save alert contact to bid</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setInlineAlertOpen((prev) => !prev)}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 border border-ink bg-surface px-4 py-2 text-xs font-medium text-ink transition-opacity duration-150 hover:opacity-80 cursor-pointer"
                  >
                    <Bell
                      className="h-3.5 w-3.5"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <span>
                      {inlineAlertOpen
                        ? 'Hide alert contact'
                        : 'Save alert contact to bid'}
                    </span>
                  </button>
                  {inlineAlertOpen && (
                    <WishlistAlertForm
                      productId={product.id}
                      compact
                      onSaved={() => setInlineAlertOpen(false)}
                      onCancel={() => setInlineAlertOpen(false)}
                    />
                  )}
                </>
              )}
            </div>
          ) : lot && lotIsOpen ? (
            <form onSubmit={handleSubmitBid} className="space-y-2 border-t border-line pt-2.5">
              <div className="flex items-stretch gap-2">
                <label className="sr-only" htmlFor={`bid-input-${product.id}-${compact ? 'c' : 'f'}`}>
                  Bid amount in Naira (minimum {formatNaira(minNextBid)})
                </label>
                <input
                  id={`bid-input-${product.id}-${compact ? 'c' : 'f'}`}
                  type="number"
                  inputMode="numeric"
                  min={minNextBid}
                  step={1}
                  required
                  value={bidAmount}
                  onChange={(e) => {
                    setBidAmount(e.target.value);
                    if (bidError) setBidError(null);
                    if (bidNotice) setBidNotice(null);
                  }}
                  placeholder={`Min ${minNextBid.toLocaleString('en-NG')}`}
                  className="min-h-11 min-w-0 flex-1 border border-line bg-surface px-3 text-xs tabular-nums text-ink placeholder:text-muted focus:border-ink focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={bidSubmitting}
                  className="btn-press inline-flex min-h-11 shrink-0 items-center justify-center bg-ink px-4 text-xs font-medium text-surface transition-opacity duration-150 hover:opacity-85 disabled:opacity-50 cursor-pointer"
                >
                  {bidSubmitting
                    ? 'Placing...'
                    : lot.ownBidStatus === 'active'
                      ? 'Raise bid'
                      : lot.ownBidStatus === 'outbid'
                        ? 'Re-bid'
                        : 'Place bid'}
                </button>
              </div>
            </form>
          ) : (
            <p className="text-[11px] text-muted">
              Loading current bid lot details...
            </p>
          )}
        </>
      )}

      {/* Payment Due state */}
      {isPaymentDue && lot && (
        <div className="space-y-2 border-t border-line pt-2.5">
          <p className="text-[11px] leading-[1.45] text-ink">
            You won the contest at{' '}
            <span className="font-medium tabular-nums">
              {formatNaira(lot.ownBidAmountNgn ?? 0)}
            </span>
            . Complete payment before the window expires.
          </p>
          <button
            type="button"
            onClick={handlePayWinningBid}
            className="btn-press inline-flex min-h-11 w-full items-center justify-center bg-ink px-4 py-2.5 text-xs font-medium text-surface transition-opacity duration-150 hover:opacity-85 cursor-pointer"
          >
            Pay winning bid · {formatNaira(lot.ownBidAmountNgn ?? 0)}
          </button>
        </div>
      )}

      {/* No Competing Bids / Ready to Proceed state */}
      {isReadyToProceed && (
        <div className="space-y-2 border-t border-line pt-2.5">
          <p className="text-[11px] leading-[1.45] text-ink">
            No competing bids were placed during the 30-minute contest. Ready to
            proceed at{' '}
            <span className="font-medium tabular-nums">
              {formatNaira(product.priceNaira)}
            </span>
            .
          </p>
          <button
            type="button"
            onClick={handleProceedNoCompetingBids}
            className="btn-press inline-flex min-h-11 w-full items-center justify-center bg-ink px-4 py-2.5 text-xs font-medium text-surface transition-opacity duration-150 hover:opacity-85 cursor-pointer"
          >
            {inBag ? 'Check Bag' : 'Proceed to bag'}
          </button>
        </div>
      )}

      {/* Closed / winner payment pending / expired states */}
      {!lotIsOpen &&
        !fallbackContestOpen &&
        !lotAwaitingSettlement &&
        !isPaymentDue &&
        !isReadyToProceed &&
        lot && (
          <p className="border-t border-line pt-2 text-[11px] leading-[1.45] text-muted">
            {isPaymentExpired || lot.ownBidStatus === 'defaulted'
              ? 'Your payment window expired and the lot moved to the next bidder or closed.'
              : lot.currentHighestBidNgn !== null
                ? 'Winner payment is pending.'
                : 'This 30-minute contest window closed without a winning bid.'}
          </p>
        )}

      {bidError && (
        <p role="alert" className="animate-panel-enter text-[11px] text-ink">
          {bidError}
        </p>
      )}
      {bidNotice && !bidError && (
        <p role="status" className="animate-panel-enter text-[11px] text-ink">
          {bidNotice}
        </p>
      )}
    </div>
  );
}
