import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type TouchEvent,
  type TransitionEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { formatNaira } from '../lib/money';
import type { Look, Product } from '../types';
import { FadeImage } from './FadeImage';
import { SlidingText } from './SlidingText';

interface LookbookCarouselProps {
  looks: Look[];
  productsById: Record<string, Product>;
}

interface LookTrackSlide {
  slideKey: string;
  look: Look;
  logicalIndex: number;
  isClone: boolean;
}

const LOOK_TRANSITION_MS = 280;

export function LookbookCarousel({
  looks,
  productsById,
}: LookbookCarouselProps) {
  const total = looks.length;
  const hasMultiple = total > 1;

  const [trackIndex, setTrackIndex] = useState(hasMultiple ? 1 : 0);
  const [instantJump, setInstantJump] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [activePinKey, setActivePinKey] = useState<string | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  const touchStartRef = useRef<{
    x: number;
    y: number;
    lockedAxis: 'x' | 'y' | null;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const wrapTimeoutRef = useRef<number | null>(null);
  const rafRestoreRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => setPrefersReducedMotion(mediaQuery.matches);
    handleChange();
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    looks.forEach((look) => {
      const preload = new window.Image();
      preload.src = look.lookImageUrl;
    });
  }, [looks]);

  const trackSlides = useMemo<LookTrackSlide[]>(() => {
    if (total === 0) return [];
    if (total === 1) {
      return [
        {
          slideKey: `real-${looks[0].id}`,
          look: looks[0],
          logicalIndex: 0,
          isClone: false,
        },
      ];
    }

    const firstLook = looks[0];
    const lastLook = looks[total - 1];

    return [
      {
        slideKey: `clone-prev-${lastLook.id}`,
        look: lastLook,
        logicalIndex: total - 1,
        isClone: true,
      },
      ...looks.map((look, idx) => ({
        slideKey: `real-${look.id}`,
        look,
        logicalIndex: idx,
        isClone: false,
      })),
      {
        slideKey: `clone-next-${firstLook.id}`,
        look: firstLook,
        logicalIndex: 0,
        isClone: true,
      },
    ];
  }, [looks, total]);

  const maxTrackIndex = Math.max(0, trackSlides.length - 1);
  const safeTrackIndex =
    trackSlides.length > 0
      ? Math.max(0, Math.min(trackIndex, maxTrackIndex))
      : 0;
  const activeSlide = trackSlides[safeTrackIndex] ?? null;
  const safeIndex = activeSlide?.logicalIndex ?? 0;
  const activeLook = activeSlide?.look ?? null;
  const activeSlideKey = activeSlide?.slideKey ?? null;

  useEffect(() => {
    setActivePinKey(null);
    setInstantJump(true);
    setTrackIndex(total > 1 ? 1 : 0);
    let innerId = 0;
    const outerId = window.requestAnimationFrame(() => {
      innerId = window.requestAnimationFrame(() => {
        setInstantJump(false);
      });
    });
    return () => {
      window.cancelAnimationFrame(outerId);
      if (innerId) window.cancelAnimationFrame(innerId);
    };
  }, [total]);

  useEffect(() => {
    return () => {
      if (wrapTimeoutRef.current !== null) {
        window.clearTimeout(wrapTimeoutRef.current);
      }
      if (rafRestoreRef.current !== null) {
        window.cancelAnimationFrame(rafRestoreRef.current);
      }
    };
  }, []);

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

  const clearScheduledWrap = useCallback(() => {
    if (wrapTimeoutRef.current !== null) {
      window.clearTimeout(wrapTimeoutRef.current);
      wrapTimeoutRef.current = null;
    }
    if (rafRestoreRef.current !== null) {
      window.cancelAnimationFrame(rafRestoreRef.current);
      rafRestoreRef.current = null;
    }
  }, []);

  const settleCloneBoundary = useCallback(() => {
    if (!hasMultiple) return;
    if (safeTrackIndex !== 0 && safeTrackIndex !== total + 1) return;

    clearScheduledWrap();
    const targetTrackIndex = safeTrackIndex === 0 ? total : 1;

    setInstantJump(true);
    setTrackIndex(targetTrackIndex);

    rafRestoreRef.current = window.requestAnimationFrame(() => {
      rafRestoreRef.current = window.requestAnimationFrame(() => {
        setInstantJump(false);
      });
    });
  }, [clearScheduledWrap, hasMultiple, safeTrackIndex, total]);

  useEffect(() => {
    if (!hasMultiple) return;
    if (safeTrackIndex !== 0 && safeTrackIndex !== total + 1) return;

    const delayMs = prefersReducedMotion ? 20 : LOOK_TRANSITION_MS + 40;
    wrapTimeoutRef.current = window.setTimeout(() => {
      settleCloneBoundary();
    }, delayMs);

    return () => {
      if (wrapTimeoutRef.current !== null) {
        window.clearTimeout(wrapTimeoutRef.current);
        wrapTimeoutRef.current = null;
      }
    };
  }, [hasMultiple, prefersReducedMotion, safeTrackIndex, settleCloneBoundary, total]);

  const goPrev = useCallback(() => {
    setActivePinKey(null);
    if (!hasMultiple) return;
    clearScheduledWrap();

    if (prefersReducedMotion) {
      setInstantJump(true);
      const prevLogical = (safeIndex - 1 + total) % total;
      setTrackIndex(prevLogical + 1);
      rafRestoreRef.current = window.requestAnimationFrame(() => {
        rafRestoreRef.current = window.requestAnimationFrame(() => {
          setInstantJump(false);
        });
      });
      return;
    }

    if (safeTrackIndex <= 0) {
      setInstantJump(true);
      setTrackIndex(total);
      rafRestoreRef.current = window.requestAnimationFrame(() => {
        rafRestoreRef.current = window.requestAnimationFrame(() => {
          setInstantJump(false);
          setTrackIndex(total - 1);
        });
      });
      return;
    }

    setInstantJump(false);
    setTrackIndex((prev) => Math.max(0, prev - 1));
  }, [clearScheduledWrap, hasMultiple, prefersReducedMotion, safeIndex, safeTrackIndex, total]);

  const goNext = useCallback(() => {
    setActivePinKey(null);
    if (!hasMultiple) return;
    clearScheduledWrap();

    if (prefersReducedMotion) {
      setInstantJump(true);
      const nextLogical = (safeIndex + 1) % total;
      setTrackIndex(nextLogical + 1);
      rafRestoreRef.current = window.requestAnimationFrame(() => {
        rafRestoreRef.current = window.requestAnimationFrame(() => {
          setInstantJump(false);
        });
      });
      return;
    }

    if (safeTrackIndex >= total + 1) {
      setInstantJump(true);
      setTrackIndex(1);
      rafRestoreRef.current = window.requestAnimationFrame(() => {
        rafRestoreRef.current = window.requestAnimationFrame(() => {
          setInstantJump(false);
          setTrackIndex(2);
        });
      });
      return;
    }

    setInstantJump(false);
    setTrackIndex((prev) => Math.min(total + 1, prev + 1));
  }, [clearScheduledWrap, hasMultiple, prefersReducedMotion, safeIndex, safeTrackIndex, total]);

  if (total === 0 || !activeLook) return null;

  const currentCounter = `${String(safeIndex + 1).padStart(2, '0')} / ${String(
    total,
  ).padStart(2, '0')}`;
  const taggedProducts = activeLook.taggedProductIds
    .map((id) => productsById[id])
    .filter((item): item is Product => Boolean(item));

  const resolvedPins = (activeLook.pins ?? [])
    .map((pin, idx) => {
      const product = productsById[pin.productId];
      if (!product) return null;
      const pinKey = `${activeLook.id}-${pin.productId}-${idx}`;
      return { pin, product, pinKey };
    })
    .filter(
      (
        entry,
      ): entry is {
        pin: NonNullable<Look['pins']>[number];
        product: Product;
        pinKey: string;
      } => entry !== null,
    );

  const activePinEntry =
    resolvedPins.find((entry) => entry.pinKey === activePinKey) ?? null;

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (!hasMultiple) return;
    const touch = event.touches[0];
    if (!touch) return;

    if (safeTrackIndex === 0 || safeTrackIndex === total + 1) {
      settleCloneBoundary();
    }

    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      lockedAxis: null,
    };
    setIsDragging(true);
    setDragOffsetPx(0);
  };

  const handleTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current || !hasMultiple) return;
    const touch = event.touches[0];
    if (!touch) return;

    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;

    if (!touchStartRef.current.lockedAxis) {
      if (Math.abs(deltaX) > 10 || Math.abs(deltaY) > 10) {
        touchStartRef.current.lockedAxis =
          Math.abs(deltaX) > Math.abs(deltaY) ? 'x' : 'y';
      }
    }

    if (touchStartRef.current.lockedAxis === 'x') {
      const width = containerRef.current?.clientWidth || 350;
      const clamped = Math.max(-width * 0.45, Math.min(width * 0.45, deltaX));
      setDragOffsetPx(clamped);
    }
  };

  const finishTouch = (clientX?: number) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    setIsDragging(false);

    if (!start || !hasMultiple) {
      setDragOffsetPx(0);
      return;
    }

    const deltaX =
      typeof clientX === 'number' ? clientX - start.x : dragOffsetPx;
    setDragOffsetPx(0);

    if (start.lockedAxis !== 'y' && Math.abs(deltaX) > 40) {
      if (deltaX > 0) {
        goPrev();
      } else {
        goNext();
      }
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!hasMultiple) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrev();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goNext();
    }
  };

  const handleTrackTransitionEnd = (event: TransitionEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.propertyName !== 'transform') return;
    if (hasMultiple && (safeTrackIndex === 0 || safeTrackIndex === total + 1)) {
      settleCloneBoundary();
    }
  };

  return (
    <section
      aria-label="Shop the look"
      className="bg-surface pt-8 pb-14 sm:pt-10 sm:pb-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="mb-6 font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-normal leading-[1.15] text-ink text-left">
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
              onTouchMove={handleTouchMove}
              onTouchEnd={(event) => finishTouch(event.changedTouches[0]?.clientX)}
              onTouchCancel={() => finishTouch()}
              aria-roledescription="carousel"
              aria-label="Lookbook slides"
              className="relative w-full touch-pan-y overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
            >
              <div
                data-carousel-track
                onTransitionEnd={handleTrackTransitionEnd}
                style={{
                  transform: `translate3d(calc(-${safeTrackIndex * 100}% + ${dragOffsetPx}px), 0, 0)`,
                  transitionProperty:
                    isDragging || instantJump || prefersReducedMotion
                      ? 'none'
                      : 'transform',
                  transitionDuration:
                    isDragging || instantJump || prefersReducedMotion
                      ? '0ms'
                      : `${LOOK_TRANSITION_MS}ms`,
                  transitionTimingFunction: 'var(--ease-spring)',
                  willChange: 'transform',
                }}
                className="flex w-full"
              >
                {trackSlides.map(({ slideKey, look }) => {
                  const isActiveSlide = slideKey === activeSlideKey;
                  const slidePins = (look.pins ?? [])
                    .map((pin, idx) => {
                      const product = productsById[pin.productId];
                      if (!product) return null;
                      return {
                        pin,
                        product,
                        pinKey: `${look.id}-${pin.productId}-${idx}`,
                      };
                    })
                    .filter(
                      (
                        entry,
                      ): entry is {
                        pin: NonNullable<Look['pins']>[number];
                        product: Product;
                        pinKey: string;
                      } => entry !== null,
                    );

                  return (
                    <div
                      key={slideKey}
                      aria-hidden={!isActiveSlide}
                      className="relative w-full basis-full shrink-0"
                    >
                      <FadeImage
                        src={look.lookImageUrl}
                        alt={look.title}
                        aspectClassName="aspect-[3/4]"
                        eager
                      />

                      {slidePins.map(({ pin, product, pinKey }) => {
                        const isOpen = isActiveSlide && activePinKey === pinKey;

                        return (
                          <div
                            key={pinKey}
                            data-look-pin
                            style={{
                              left: `${pin.xPercent}%`,
                              top: `${pin.yPercent}%`,
                            }}
                            className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
                          >
                            <button
                              type="button"
                              tabIndex={isActiveSlide ? 0 : -1}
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
                                  <Plus
                                    className="h-3.5 w-3.5"
                                    strokeWidth={1.75}
                                  />
                                )}
                              </span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              {activePinEntry && (
                <div
                  data-look-pin
                  className={`animate-panel-enter absolute left-3 right-3 sm:right-auto sm:w-72 z-20 flex items-center gap-2 bg-surface p-2 text-left shadow-layered ${
                    activePinEntry.pin.yPercent > 65 ? 'top-3' : 'bottom-3'
                  }`}
                >
                  <Link
                    to={`/product/${activePinEntry.product.slug}`}
                    className="card-press flex min-w-0 flex-1 items-center gap-3 p-0.5 hover:opacity-80"
                  >
                    <img
                      src={activePinEntry.product.imageUrl}
                      alt={activePinEntry.product.name}
                      referrerPolicy="no-referrer"
                      className="h-14 w-11 shrink-0 bg-surface-alt object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-[family-name:var(--font-display)] text-xs font-normal leading-snug text-ink">
                        <SlidingText text={activePinEntry.product.name} />
                      </div>
                      <p className="mt-1 text-xs tabular-nums text-ink">
                        {formatNaira(activePinEntry.product.priceNaira)}
                      </p>
                      <span className="mt-0.5 inline-block text-[11px] text-muted underline underline-offset-2">
                        {activePinEntry.product.status === 'Sold'
                          ? 'Sold — View archive'
                          : 'View piece'}
                      </span>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setActivePinKey(null)}
                    aria-label={`Close ${activePinEntry.product.name} card`}
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-muted transition-colors duration-150 hover:text-ink cursor-pointer"
                  >
                    <X className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              )}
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

            <div key={activeLook.id} className="animate-look-copy mt-6 space-y-2">
              <h3 className="font-[family-name:var(--font-display)] text-lg font-normal leading-[1.15] text-ink">
                {activeLook.title}
              </h3>
              {activeLook.caption && (
                <p className="text-sm font-normal leading-[1.5] text-muted text-left">
                  {activeLook.caption}
                </p>
              )}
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
                      <span className="flex items-baseline gap-2 text-xs font-normal tabular-nums text-muted whitespace-nowrap shrink-0">
                        {piece.status === 'Sold' && (
                          <span className="bg-ink px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-surface">
                            Sold
                          </span>
                        )}
                        <span>{formatNaira(piece.priceNaira)}</span>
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
