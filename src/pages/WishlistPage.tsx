import { Bell } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { WishlistAlertForm } from '../components/WishlistAlertForm';
import { WishlistBiddingPanel } from '../components/WishlistBiddingPanel';
import { useBag } from '../context/BagContext';
import { useWishlist } from '../context/WishlistContext';
import type { Product } from '../types';

export function WishlistPage() {
  const {
    items,
    isLoadingItems,
    alertsByProductId,
    bidLotsByProductId,
    unreadNotifications,
    removeItem,
    clearWishlist,
    startContest,
    refreshBidLot,
    refreshWishlistedBidLots,
    refreshNotifications,
    markAllNotificationsSeen,
    getContestState,
  } = useWishlist();
  const { addItem: addBagItem, hasItem: hasBagItem, openBag } = useBag();

  const [movedLabel, setMovedLabel] = useState<string | null>(null);
  const [openAlertProductId, setOpenAlertProductId] = useState<string | null>(
    null,
  );
  const [contestingId, setContestingId] = useState<string | null>(null);
  const [contestErrorById, setContestErrorById] = useState<
    Record<string, string>
  >({});

  useEffect(() => {
    void refreshNotifications();
    void refreshWishlistedBidLots();
  }, [refreshNotifications, refreshWishlistedBidLots]);

  const itemsById = useMemo(() => {
    const map: Record<string, Product> = {};
    for (const item of items) {
      map[item.id] = item;
    }
    return map;
  }, [items]);

  const movableItems = items.filter((item) => {
    if (item.status !== 'Available' || hasBagItem(item.id)) return false;
    const lot = bidLotsByProductId[item.id];
    if (lot) return Boolean(lot.checkoutAllowed);
    return getContestState(item.id, item.status).kind === 'none';
  });

  const handleMoveToBag = (product: Product) => {
    const lot = bidLotsByProductId[product.id];
    if (lot ? !lot.checkoutAllowed : getContestState(product.id, product.status).kind !== 'none') {
      void refreshBidLot(product.id);
      return;
    }
    const added = addBagItem(product);
    if (!added) return;
    removeItem(product.id);
    setMovedLabel(product.name);
  };

  const handleMoveAllAvailable = () => {
    if (movableItems.length === 0) return;
    let movedCount = 0;
    for (const item of movableItems) {
      if (addBagItem(item)) {
        removeItem(item.id);
        movedCount += 1;
      }
    }
    if (movedCount > 0) {
      setMovedLabel(
        movedCount === 1 ? movableItems[0].name : `${movedCount} pieces`,
      );
    }
  };

  const handleStartContest = async (product: Product) => {
    setContestErrorById((prev) => {
      if (!(product.id in prev)) return prev;
      const next = { ...prev };
      delete next[product.id];
      return next;
    });
    setContestingId(product.id);
    const result = await startContest(product);
    setContestingId(null);

    if (!result.ok) {
      setContestErrorById((prev) => ({
        ...prev,
        [product.id]: result.error,
      }));
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      <header className="flex flex-col gap-4 border-b border-line pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-xl text-left">
          <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-4xl font-normal leading-[1.15] text-ink">
            Wishlist
          </h1>
          <p className="mt-3 text-sm font-normal leading-[1.5] text-muted text-left">
            Saved one-of-one pieces for later without adding them to your bag.
            Set email or Instagram alerts, track active 30-minute contests, or
            contest a wishlisted piece.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-muted shrink-0">
          <span className="tabular-nums">
            {items.length} {items.length === 1 ? 'piece' : 'pieces'}
          </span>

          {movableItems.length > 0 && (
            <button
              type="button"
              onClick={handleMoveAllAvailable}
              className="inline-flex min-h-11 items-center justify-center bg-ink px-4 py-2 text-xs font-medium text-surface transition-opacity duration-150 hover:opacity-85 cursor-pointer"
            >
              Move available to bag ({movableItems.length})
            </button>
          )}

          {items.length > 0 && (
            <button
              type="button"
              onClick={clearWishlist}
              className="inline-flex min-h-11 items-center justify-center border border-line bg-surface px-4 py-2 text-xs text-ink transition-opacity duration-150 hover:opacity-75 cursor-pointer"
            >
              Clear wishlist
            </button>
          )}
        </div>
      </header>

      {unreadNotifications.length > 0 && (
        <div className="animate-panel-enter mt-6 border border-ink bg-surface-alt p-4 text-left">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-ink">
              Wishlist notifications ({unreadNotifications.length})
            </p>
            <button
              type="button"
              onClick={markAllNotificationsSeen}
              className="text-xs text-muted underline underline-offset-4 hover:text-ink cursor-pointer"
            >
              Mark all read
            </button>
          </div>
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {unreadNotifications.map((notif) => {
              const target = itemsById[notif.productId];
              return (
                <li
                  key={notif.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 text-xs"
                >
                  <div>
                    {target ? (
                      <Link
                        to={`/product/${target.slug}`}
                        className="font-medium text-ink underline underline-offset-4"
                      >
                        {target.name}
                      </Link>
                    ) : (
                      <span className="font-medium text-ink">Archive piece</span>
                    )}
                    <span className="text-muted"> — {notif.message}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {movedLabel && (
        <div className="animate-panel-enter mt-6 flex flex-wrap items-center justify-between gap-3 border border-line bg-surface-alt px-4 py-3 text-xs text-ink">
          <span>Moved {movedLabel} to your bag.</span>
          <button
            type="button"
            onClick={openBag}
            className="font-medium underline underline-offset-4 hover:opacity-75 cursor-pointer"
          >
            Check Bag
          </button>
        </div>
      )}

      {isLoadingItems && items.length === 0 ? (
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="space-y-3">
              <div className="aspect-[3/4] w-full bg-surface-alt" />
              <div className="h-4 w-3/4 bg-surface-alt" />
              <div className="h-3 w-1/2 bg-surface-alt" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="py-16 text-left sm:text-center">
          <p className="text-sm font-normal text-muted">
            You have no saved items yet.
          </p>
          <p className="mt-2 text-xs text-muted">
            Tap the save icon on any garment to track pieces, register alerts,
            or start a 30-minute contest.
          </p>
          <div className="mt-6 flex flex-wrap justify-start gap-3 sm:justify-center">
            <Link
              to="/collection"
              className="btn-press inline-flex min-h-12 items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface transition-opacity duration-150 hover:opacity-85"
            >
              Browse collection
            </Link>
            <Link
              to="/"
              className="btn-press inline-flex min-h-12 items-center justify-center border border-line bg-surface px-6 py-3 text-sm font-medium text-ink transition-opacity duration-150 hover:opacity-80"
            >
              Back to home
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-12 lg:grid-cols-4 lg:gap-x-6">
          {items.map((product) => {
            const isSold = product.status === 'Sold';
            const isAvailable = product.status === 'Available';
            const inBag = hasBagItem(product.id);
            const alert = alertsByProductId[product.id];
            const isAlertOpen = openAlertProductId === product.id;
            const contestState = getContestState(product.id, product.status);
            const lot = bidLotsByProductId[product.id] ?? null;
            const hasLotOrContest = Boolean(lot) || contestState.kind !== 'none';
            const contestError = contestErrorById[product.id];
            const alertSummary = alert?.registered
              ? [
                  alert.email ?? '',
                  alert.instagram ? `@${alert.instagram}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ')
              : '';

            return (
              <div key={product.id} className="flex flex-col">
                <ProductCard product={product} showContestProgress />

                <div className="mt-3 space-y-2.5 border-t border-line pt-3 text-left">
                  {!isSold && hasLotOrContest && (
                    <WishlistBiddingPanel
                      product={product}
                      lot={lot}
                      compact
                      showProgress={false}
                      onRequestAlertForm={() =>
                        setOpenAlertProductId(product.id)
                      }
                    />
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {isSold ? (
                      <span className="inline-flex min-h-11 flex-1 items-center text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
                        Sold
                      </span>
                    ) : !isAvailable ? (
                      <span className="inline-flex min-h-11 flex-1 items-center text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
                        {product.status}
                      </span>
                    ) : hasLotOrContest ? (
                      <Link
                        to={`/product/${product.slug}`}
                        className="inline-flex min-h-11 flex-1 items-center justify-center border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink"
                      >
                        View piece
                      </Link>
                    ) : inBag ? (
                      <button
                        type="button"
                        onClick={openBag}
                        className="inline-flex min-h-11 flex-1 items-center justify-center border border-line bg-surface-alt px-3 text-xs font-medium text-ink transition-opacity duration-150 hover:opacity-80 cursor-pointer"
                      >
                        Check Bag
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleMoveToBag(product)}
                        className="inline-flex min-h-11 flex-1 items-center justify-center bg-ink px-3 text-xs font-medium text-surface transition-opacity duration-150 hover:opacity-85 cursor-pointer"
                      >
                        Move to bag
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => removeItem(product.id)}
                      aria-label={`Remove ${product.name} from wishlist`}
                      className="inline-flex min-h-11 shrink-0 items-center justify-center border border-line bg-surface px-3 text-xs font-normal text-muted transition-opacity duration-150 hover:text-ink cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>

                  {!isSold && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      {!hasLotOrContest && (
                        <button
                          type="button"
                          disabled={contestingId === product.id}
                          onClick={() => void handleStartContest(product)}
                          className="inline-flex min-h-9 items-center border border-line bg-surface px-2.5 py-1 text-xs text-ink transition-colors duration-150 hover:border-ink disabled:opacity-50 cursor-pointer"
                        >
                          {contestingId === product.id
                            ? 'Starting...'
                            : 'Contest (30m)'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setOpenAlertProductId((prev) =>
                            prev === product.id ? null : product.id,
                          )
                        }
                        className="inline-flex min-h-9 items-center gap-1 text-ink underline underline-offset-4 hover:opacity-75 cursor-pointer"
                      >
                        <Bell
                          className="h-3 w-3"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <span>
                          {isAlertOpen
                            ? 'Close'
                            : alertSummary
                              ? 'Edit alert'
                              : 'Get alerts'}
                        </span>
                      </button>
                    </div>
                  )}

                  {!isSold && alertSummary && !isAlertOpen && (
                    <p className="truncate text-[11px] text-muted">
                      Alert: {alertSummary}
                    </p>
                  )}

                  {contestError && (
                    <p role="alert" className="text-[11px] text-ink">
                      {contestError}
                    </p>
                  )}

                  {isAlertOpen && !isSold && (
                    <WishlistAlertForm
                      productId={product.id}
                      compact
                      onSaved={() => setOpenAlertProductId(null)}
                      onCancel={() => setOpenAlertProductId(null)}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
