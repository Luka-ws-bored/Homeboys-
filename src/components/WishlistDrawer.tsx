import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useBag } from '../context/BagContext';
import { useWishlist } from '../context/WishlistContext';
import { formatNaira } from '../lib/money';
import type { Product } from '../types';
import { FadeImage } from './FadeImage';

export function WishlistDrawer() {
  const {
    items,
    isWishlistOpen,
    closeWishlist,
    removeItem,
    clearWishlist,
  } = useWishlist();
  const {
    addItem: addBagItem,
    hasItem: hasBagItem,
    openBag,
  } = useBag();

  const [isVisible, setIsVisible] = useState(isWishlistOpen);
  const [movedLabel, setMovedLabel] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isWishlistOpen) {
      setIsVisible(true);
      setMovedLabel(null);
      return;
    }

    const timer = window.setTimeout(() => {
      setIsVisible(false);
    }, 200);

    return () => window.clearTimeout(timer);
  }, [isWishlistOpen]);

  useEffect(() => {
    if (!isWishlistOpen) return;

    const focusTimer = window.setTimeout(() => {
      closeRef.current?.focus();
    }, 20);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeWishlist();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isWishlistOpen, closeWishlist]);

  const paddedCount = String(items.length).padStart(2, '0');
  const movableItems = items.filter(
    (item) => item.status === 'Available' && !hasBagItem(item.id),
  );

  const handleMoveToBag = (product: Product) => {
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
        movedCount === 1
          ? movableItems[0].name
          : `${movedCount} pieces`,
      );
    }
  };

  return (
    <div
      aria-hidden={!isWishlistOpen}
      className={`fixed inset-0 z-50 ${
        isVisible ? 'visible' : 'invisible pointer-events-none'
      } ${isWishlistOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
    >
      {/* Dimming scrim */}
      <div
        onClick={closeWishlist}
        aria-hidden="true"
        style={{
          transitionProperty: 'opacity',
          transitionDuration: isWishlistOpen ? '240ms' : '200ms',
          transitionTimingFunction: isWishlistOpen
            ? 'var(--ease-enter)'
            : 'var(--ease-leave)',
        }}
        className={`absolute inset-0 bg-ink/45 ${
          isWishlistOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Slide-over drawer matching editorial light surface */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Your saved wishlist"
        style={{
          transitionProperty: 'transform',
          transitionDuration: isWishlistOpen ? '280ms' : '200ms',
          transitionTimingFunction: isWishlistOpen
            ? 'var(--ease-spring)'
            : 'var(--ease-spring-close)',
          willChange: 'transform',
        }}
        className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-line bg-surface text-ink shadow-layered ${
          isWishlistOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex h-14 sm:h-16 items-center justify-between border-b border-line px-5 sm:px-6">
          <h2 className="text-xs font-medium uppercase tracking-[0.16em] tabular-nums text-ink">
            WISHLIST ({paddedCount})
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={closeWishlist}
            aria-label="Close wishlist drawer"
            className="inline-flex h-11 w-11 -mr-2 items-center justify-center text-ink transition-opacity duration-150 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer"
          >
            <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 sm:px-6 pt-4 pb-6">
          {movedLabel && (
            <div className="animate-panel-enter mb-4 flex items-center justify-between gap-3 border border-line bg-surface-alt px-3.5 py-2.5 text-xs text-ink">
              <span className="min-w-0 truncate">
                Moved {movedLabel} to bag.
              </span>
              <button
                type="button"
                onClick={() => {
                  closeWishlist();
                  openBag();
                }}
                className="shrink-0 font-medium underline underline-offset-4 hover:opacity-75 cursor-pointer"
              >
                Check Bag
              </button>
            </div>
          )}

          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-16 text-center">
              <p className="text-sm font-normal text-muted">
                Your wishlist is empty.
              </p>
              <p className="mt-2 max-w-xs text-xs leading-[1.5] text-muted">
                Save one-of-one garments while browsing without adding them to
                your bag.
              </p>
              <Link
                to="/collection"
                onClick={closeWishlist}
                className="btn-press mt-6 inline-flex min-h-12 items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface transition-opacity duration-150 hover:opacity-85"
              >
                Browse all pieces
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {items.map((item) => {
                const isAvailable = item.status === 'Available';
                const inBag = hasBagItem(item.id);

                return (
                  <li key={item.id} className="flex gap-4 py-4">
                    <Link
                      to={`/product/${item.slug}`}
                      onClick={closeWishlist}
                      className="w-20 shrink-0 bg-surface-alt"
                    >
                      <FadeImage
                        src={item.imageUrl}
                        alt={item.name}
                        aspectClassName="aspect-[3/4]"
                        eager
                      />
                    </Link>

                    <div className="flex flex-1 flex-col justify-between py-0.5 text-left">
                      <div>
                        <Link
                          to={`/product/${item.slug}`}
                          onClick={closeWishlist}
                          className="font-[family-name:var(--font-display)] text-sm font-normal leading-snug text-ink hover:underline underline-offset-4"
                        >
                          {item.name}
                        </Link>
                        <p className="mt-1 text-xs font-normal text-muted">
                          Size: {item.size ?? 'One of one'}
                        </p>
                        <p className="mt-0.5 text-xs font-normal text-muted">
                          Condition: {item.condition}
                        </p>
                        <p className="mt-1.5 text-xs font-medium tabular-nums text-ink">
                          {formatNaira(item.priceNaira)}
                        </p>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        {!isAvailable ? (
                          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
                            {item.status}
                          </span>
                        ) : inBag ? (
                          <button
                            type="button"
                            onClick={() => {
                              closeWishlist();
                              openBag();
                            }}
                            className="inline-flex min-h-11 items-center border border-line bg-surface-alt px-3 text-xs font-medium text-ink transition-opacity duration-150 hover:opacity-80 cursor-pointer"
                          >
                            Check Bag
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleMoveToBag(item)}
                            className="inline-flex min-h-11 items-center bg-ink px-3.5 text-xs font-medium text-surface transition-opacity duration-150 hover:opacity-85 cursor-pointer"
                          >
                            Move to bag
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="inline-flex min-h-11 min-w-11 -mr-2 items-center justify-end px-2 text-xs font-normal text-muted transition-opacity duration-150 hover:text-ink cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-line px-5 sm:px-6 pt-5 pb-6">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-normal text-muted">
              Saved pieces
            </span>
            <span className="text-xs font-medium tabular-nums text-ink">
              {items.length} {items.length === 1 ? 'piece' : 'pieces'}
            </span>
          </div>
          <p className="mt-1 text-xs font-normal text-muted text-left">
            Saving for later does not reserve one-of-one stock.
          </p>

          <div className="mt-5 flex flex-col gap-3">
            {movableItems.length > 0 && (
              <button
                type="button"
                onClick={handleMoveAllAvailable}
                className="inline-flex min-h-12 w-full items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface transition-opacity duration-150 hover:opacity-85 cursor-pointer"
              >
                Move available to bag ({movableItems.length})
              </button>
            )}

            <div className="flex items-center gap-3">
              <Link
                to="/wishlist"
                onClick={closeWishlist}
                className="btn-press inline-flex min-h-11 flex-1 items-center justify-center border border-line bg-surface px-4 py-2.5 text-xs font-medium text-ink transition-opacity duration-150 hover:opacity-80"
              >
                Open wishlist page
              </Link>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={clearWishlist}
                  className="inline-flex min-h-11 items-center justify-center border border-line bg-surface px-4 py-2.5 text-xs font-normal text-muted transition-opacity duration-150 hover:text-ink cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={closeWishlist}
              className="inline-flex min-h-11 w-full items-center justify-center px-6 py-2 text-xs font-normal text-muted transition-opacity duration-150 hover:text-ink cursor-pointer"
            >
              Continue shopping
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
