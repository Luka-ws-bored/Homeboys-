import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useBag } from '../context/BagContext';
import { formatNaira } from '../lib/money';
import { buildWhatsAppClaimUrl } from '../lib/whatsapp';
import { FadeImage } from './FadeImage';

export function BagDrawer() {
  const {
    items,
    unavailableItems,
    isBagOpen,
    closeBag,
    removeItem,
    totalNaira,
  } = useBag();
  const [isVisible, setIsVisible] = useState(isBagOpen);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isBagOpen) {
      setIsVisible(true);
      return;
    }

    const timer = window.setTimeout(() => {
      setIsVisible(false);
    }, 200);

    return () => window.clearTimeout(timer);
  }, [isBagOpen]);

  useEffect(() => {
    if (!isBagOpen) return;

    const focusTimer = window.setTimeout(() => {
      closeRef.current?.focus();
    }, 20);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeBag();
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
  }, [isBagOpen, closeBag]);

  const paddedCount = String(items.length).padStart(2, '0');

  return (
    <div
      aria-hidden={!isBagOpen}
      className={`fixed inset-0 z-50 ${
        isVisible ? 'visible' : 'invisible pointer-events-none'
      } ${isBagOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
    >
      {/* Dimming scrim fades smoothly, no backdrop blur */}
      <div
        onClick={closeBag}
        aria-hidden="true"
        style={{
          transitionProperty: 'opacity',
          transitionDuration: isBagOpen ? '240ms' : '200ms',
          transitionTimingFunction: isBagOpen
            ? 'var(--ease-enter)'
            : 'var(--ease-leave)',
        }}
        className={`absolute inset-0 bg-ink/45 ${
          isBagOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Bag drawer slides with smooth spring easing */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Your shopping bag"
        style={{
          transitionProperty: 'transform',
          transitionDuration: isBagOpen ? '280ms' : '200ms',
          transitionTimingFunction: isBagOpen
            ? 'var(--ease-spring)'
            : 'var(--ease-spring-close)',
          willChange: 'transform',
        }}
        className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-hairline-dark bg-footer-bg text-footer-text shadow-layered ${
          isBagOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex h-14 sm:h-16 items-center justify-between border-b border-hairline-dark px-5 sm:px-6">
          <h2 className="text-xs font-medium uppercase tracking-[0.16em] tabular-nums text-footer-text">
            BAG ({paddedCount})
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={closeBag}
            aria-label="Close bag drawer"
            className="inline-flex h-11 w-11 -mr-2 items-center justify-center text-footer-text transition-opacity duration-150 hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-footer-text cursor-pointer"
          >
            <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 sm:px-6 pt-4 pb-6">
          {unavailableItems.length > 0 && (
            <div className="mb-4 border border-hairline-dark p-3 text-left">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-footer-text">
                No longer available
              </p>
              <ul className="mt-2 divide-y divide-hairline-dark">
                {unavailableItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-footer-text">{item.name}</p>
                      <p className="text-[11px] uppercase tracking-[0.12em] text-footer-muted">
                        {item.status === 'Reserved' ? 'Reserved' : 'Sold'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="inline-flex min-h-11 shrink-0 items-center px-2 text-xs text-footer-muted underline underline-offset-4 hover:text-footer-text cursor-pointer"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {items.length === 0 && unavailableItems.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-16 text-center">
              <p className="text-sm font-normal text-footer-muted">
                Your bag is empty.
              </p>
              <Link
                to="/collection"
                onClick={closeBag}
                className="btn-press mt-6 inline-flex min-h-12 items-center justify-center bg-surface px-6 py-3 text-sm font-medium text-ink transition-opacity duration-150 hover:opacity-90"
              >
                Browse all pieces
              </Link>
            </div>
          ) : items.length > 0 ? (
            <ul className="divide-y divide-hairline-dark">
              {items.map((item) => (
                <li key={item.id} className="flex gap-4 py-4">
                  <Link
                    to={`/product/${item.slug}`}
                    onClick={closeBag}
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
                        onClick={closeBag}
                        className="font-[family-name:var(--font-display)] text-sm font-normal leading-snug text-footer-text hover:underline underline-offset-4"
                      >
                        {item.name}
                      </Link>
                      <p className="mt-1 text-xs font-normal text-footer-muted">
                        Size: {item.size ?? 'One of one'}
                      </p>
                      <p className="mt-0.5 text-xs font-normal text-footer-muted">
                        Condition: {item.condition}
                      </p>
                      <p className="mt-1.5 text-xs font-medium tabular-nums text-footer-text">
                        {formatNaira(item.priceNaira)}
                      </p>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-xs font-normal text-footer-muted">
                        One of one
                      </span>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="inline-flex min-h-11 min-w-11 -mr-2 items-center justify-end px-2 text-xs font-normal text-footer-muted transition-opacity duration-150 hover:text-footer-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-footer-text cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="border-t border-hairline-dark px-5 sm:px-6 pt-6 pb-6">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-normal text-footer-muted">
              Total
            </span>
            <span className="text-lg font-medium tabular-nums text-footer-text">
              {formatNaira(totalNaira)}
            </span>
          </div>
          <p className="mt-1 text-xs font-normal text-footer-muted text-left">
            Claim via WhatsApp or proceed to checkout
          </p>

          <div className="mt-6 flex flex-col gap-3">
            {items.length > 0 ? (
              <>
                <Link
                  to="/checkout"
                  onClick={closeBag}
                  className="btn-press inline-flex min-h-12 w-full items-center justify-center border border-surface bg-surface px-6 py-3 text-sm font-medium text-ink transition-opacity duration-150 hover:opacity-90"
                >
                  Proceed to checkout
                </Link>
                <a
                  href={buildWhatsAppClaimUrl(items)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-press inline-flex min-h-12 w-full items-center justify-center border border-surface bg-surface px-6 py-3 text-sm font-medium text-ink transition-opacity duration-150 hover:opacity-90"
                >
                  Claim via WhatsApp
                </a>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled
                  className="inline-flex min-h-12 w-full items-center justify-center border border-hairline-dark bg-footer-bg px-6 py-3 text-sm font-medium text-footer-muted cursor-not-allowed"
                >
                  Proceed to checkout
                </button>
                <button
                  type="button"
                  disabled
                  className="inline-flex min-h-12 w-full items-center justify-center border border-hairline-dark bg-footer-bg px-6 py-3 text-sm font-medium text-footer-muted cursor-not-allowed"
                >
                  Claim via WhatsApp
                </button>
              </>
            )}
            <button
              type="button"
              onClick={closeBag}
              className="inline-flex min-h-11 w-full items-center justify-center px-6 py-2.5 text-xs font-normal text-footer-text transition-opacity duration-150 hover:opacity-75 cursor-pointer"
            >
              Continue shopping
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
