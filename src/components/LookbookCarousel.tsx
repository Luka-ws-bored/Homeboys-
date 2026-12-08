import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type TouchEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { formatNaira } from '../lib/money';
import type { Look, Product } from '../types';
import { FadeImage } from './FadeImage';

interface LookbookCarouselProps {
  looks: Look[];
  productsById: Record<string, Product>;
}

export function LookbookCarousel({
  looks,
  productsById,
}: LookbookCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [activePinKey, setActivePinKey] = useState<string | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    looks.forEach((look) => {
      const preload = new window.Image();
      preload.src = look.image;
    });
  }, [looks]);

  useEffect(() => {
    if (!activePinKey) return;

    const handleOutsideTap = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-look-pin]')) return;
      setActivePinKey(null);
    };

    document.addEventListener('pointerdown', handleOutsideTap);
    return () => {
      document.removeEventListener('pointerdown', handleOutsideTap);
    };
  }, [activePinKey]);

  if (looks.length === 0) return null;

  const total = looks.length;
  const safeIndex = activeIndex < total ? activeIndex : 0;
  const currentCounter = `${String(safeIndex + 1).padStart(2, '0')} / ${String(
    total,
  ).padStart(2, '0')}`;
  const activeLook = looks[safeIndex];
  const taggedProducts = activeLook.pins
    .map((pin) => productsById[pin.productId])
    .filter((item): item is Product => Boolean(item));

  const goPrev = () => {
    setActivePinKey(null);
    setActiveIndex((prev) => (prev === 0 ? total - 1 : prev - 1));
  };

  const goNext = () => {
    setActivePinKey(null);
    setActiveIndex((prev) => (prev === total - 1 ? 0 : prev + 1));
  };

  const handleTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: TouchEvent) => {
    if (!touchStartRef.current) return;
    const touch = event.changedTouches[0];
    if (!touch) {
      touchStartRef.current = null;
      return;
    }

    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(deltaX) > 40 && Math.abs(deltaX) > Math.abs(deltaY)) {
      if (deltaX > 0) {
        goPrev();
      } else {
        goNext();
      }
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrev();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goNext();
    }
  };

  return (
    <section
      aria-label="Shop the look"
      className="bg-surface pt-8 pb-14 sm:pt-10 sm:pb-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="mb-6 font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-normal leading-[1.1] tracking-tight text-ink text-left">
          Shop the look
        </h2>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-12">
          {/* Clean, borderless studio lookbook photography */}
          <div className="lg:col-span-7">
            <div
              ref={containerRef}
              tabIndex={0}
              onKeyDown={handleKeyDown}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              aria-roledescription="carousel"
              aria-label="Lookbook slides"
              className="relative w-full touch-pan-y overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
            >
              <div key={activeLook.id} className="relative w-full">
                <FadeImage
                  key={activeLook.image}
                  src={activeLook.image}
                  alt={activeLook.title}
                  aspectClassName="aspect-[3/4]"
                  eager
                />

                {activeLook.pins.map((pin) => {
                  const product = productsById[pin.productId];
                  if (!product) return null;
                  const pinKey = `${activeLook.id}-${pin.productId}`;
                  const isOpen = activePinKey === pinKey;
                  const placeAbove = pin.yPercent > 55;

                  return (
                    <div key={pinKey}>
                      <div
                        data-look-pin
                        style={{
                          left: `${pin.xPercent}%`,
                          top: `${pin.yPercent}%`,
                        }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setActivePinKey((prev) =>
                              prev === pinKey ? null : pinKey,
                            )
                          }
                          aria-expanded={isOpen}
                          aria-label={`Inspect ${product.name}`}
                          className="inline-flex h-11 w-11 items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer"
                        >
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center transition-transform duration-150 hover:scale-105 ${
                              isOpen
                                ? 'bg-ink text-surface'
                                : 'bg-surface text-ink shadow-layered'
                            }`}
                          >
                            {isOpen ? (
                              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                            ) : (
                              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                            )}
                          </span>
                        </button>
                      </div>

                      {isOpen && (
                        <Link
                          data-look-pin
                          to={`/product/${product.slug}`}
                          style={{
                            left: `clamp(16px, calc(${pin.xPercent}% - 110px), calc(100% - 236px))`,
                            maxWidth: 'calc(100vw - 32px)',
                            width: '220px',
                            ...(placeAbove
                              ? { bottom: `calc(${100 - pin.yPercent}% + 22px)` }
                              : { top: `calc(${pin.yPercent}% + 22px)` }),
                          }}
                          className="card-press absolute z-20 flex items-center gap-3 bg-surface p-2.5 text-left shadow-layered transition-opacity duration-150 hover:bg-surface-alt"
                        >
                          <img
                            src={product.images[0]}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className="h-14 w-11 shrink-0 bg-surface-alt object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-[family-name:var(--font-display)] text-xs font-normal leading-snug text-ink line-clamp-2">
                              {product.name}
                            </p>
                            <p className="mt-1 text-xs tabular-nums text-ink">
                              {formatNaira(product.priceKobo)}
                            </p>
                            <span className="mt-0.5 inline-block text-[11px] text-muted underline underline-offset-2">
                              View piece
                            </span>
                          </div>
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Left-aligned regular-weight editorial copy and look controls */}
          <div className="w-full lg:col-span-5 text-left">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous look"
                className="inline-flex h-11 w-11 -ml-3 items-center justify-center text-ink transition-opacity duration-150 hover:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
              </button>

              <span
                className="text-xs tabular-nums text-muted select-none"
                aria-live="polite"
              >
                {currentCounter}
              </span>

              <button
                type="button"
                onClick={goNext}
                aria-label="Next look"
                className="inline-flex h-11 w-11 items-center justify-center text-ink transition-opacity duration-150 hover:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="mt-6 space-y-2">
              <h3 className="font-[family-name:var(--font-display)] text-lg font-normal leading-[1.15] text-ink">
                {activeLook.title}
              </h3>
              <p className="text-sm font-normal leading-[1.5] text-muted text-left">
                {activeLook.caption}
              </p>
            </div>

            {taggedProducts.length > 0 && (
              <ul
                aria-label="Pieces in this look"
                className="mt-6 space-y-1"
              >
                {taggedProducts.map((piece) => (
                  <li key={piece.id}>
                    <Link
                      to={`/product/${piece.slug}`}
                      className="flex min-h-11 items-baseline justify-between gap-4 py-1 text-left transition-opacity duration-150 hover:opacity-65"
                    >
                      <span className="text-sm font-normal text-ink">
                        {piece.name}
                      </span>
                      <span className="text-xs font-normal tabular-nums text-muted whitespace-nowrap shrink-0">
                        {formatNaira(piece.priceKobo)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
