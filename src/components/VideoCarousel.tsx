import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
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
import { SEED_STUDIO_VIDEO_URL } from '../lib/constants';
import type { StudioVideo } from '../types';

interface VideoCarouselProps {
  videos: StudioVideo[];
}

interface TrackSlide {
  slideKey: string;
  video: StudioVideo;
  logicalIndex: number;
  isClone: boolean;
}

const SLIDE_TRANSITION_MS = 320;

export function VideoCarousel({ videos }: VideoCarouselProps) {
  const total = videos.length;
  const hasMultiple = total > 1;

  // When multiple slides exist, prepend a clone of the last slide (index 0)
  // and append a clone of the first slide (index total + 1) for seamless infinite wrap.
  const [trackIndex, setTrackIndex] = useState(hasMultiple ? 1 : 0);
  const [instantJump, setInstantJump] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [progressRatio, setProgressRatio] = useState(0);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const prevTrackSlideKeyRef = useRef<string | null>(null);
  const prevLogicalIndexRef = useRef<number>(0);
  const isWrappingSilentlyRef = useRef(false);
  const wrapTimeoutRef = useRef<number | null>(null);
  const rafRestoreRef = useRef<number | null>(null);
  const touchStartRef = useRef<{
    x: number;
    y: number;
    lockedAxis: 'x' | 'y' | null;
  } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => setPrefersReducedMotion(mediaQuery.matches);
    handleChange();
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const trackSlides = useMemo<TrackSlide[]>(() => {
    if (total === 0) return [];
    if (total === 1) {
      return [
        {
          slideKey: `real-${videos[0].id}`,
          video: videos[0],
          logicalIndex: 0,
          isClone: false,
        },
      ];
    }

    const firstVideo = videos[0];
    const lastVideo = videos[total - 1];

    return [
      {
        slideKey: `clone-prev-${lastVideo.id}`,
        video: lastVideo,
        logicalIndex: total - 1,
        isClone: true,
      },
      ...videos.map((video, idx) => ({
        slideKey: `real-${video.id}`,
        video,
        logicalIndex: idx,
        isClone: false,
      })),
      {
        slideKey: `clone-next-${firstVideo.id}`,
        video: firstVideo,
        logicalIndex: 0,
        isClone: true,
      },
    ];
  }, [total, videos]);

  const maxTrackIndex = Math.max(0, trackSlides.length - 1);
  const safeTrackIndex =
    trackSlides.length > 0
      ? Math.max(0, Math.min(trackIndex, maxTrackIndex))
      : 0;
  const activeSlide = trackSlides[safeTrackIndex] ?? null;
  const safeIndex = activeSlide?.logicalIndex ?? 0;
  const activeVideo = activeSlide?.video ?? null;
  const activeSlideKey = activeSlide?.slideKey ?? null;

  useEffect(() => {
    setProgressRatio(0);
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
    const fromSlide = trackSlides[safeTrackIndex];
    const toSlide = trackSlides[targetTrackIndex];

    if (fromSlide && toSlide) {
      const fromEl = videoRefs.current[fromSlide.slideKey];
      const toEl = videoRefs.current[toSlide.slideKey];
      if (fromEl && toEl) {
        try {
          if (
            Number.isFinite(fromEl.currentTime) &&
            Math.abs(toEl.currentTime - fromEl.currentTime) > 0.04
          ) {
            toEl.currentTime = fromEl.currentTime;
          }
        } catch {
          // Ignore seek before metadata is loaded
        }
        toEl.muted = isMuted;
        toEl.playsInline = true;
        toEl.play().catch(() => {});
      }
    }

    isWrappingSilentlyRef.current = true;
    setInstantJump(true);
    setTrackIndex(targetTrackIndex);

    rafRestoreRef.current = window.requestAnimationFrame(() => {
      rafRestoreRef.current = window.requestAnimationFrame(() => {
        setInstantJump(false);
        isWrappingSilentlyRef.current = false;
      });
    });
  }, [clearScheduledWrap, hasMultiple, isMuted, safeTrackIndex, total, trackSlides]);

  // Ensure silent clone-to-real teleport completes even if transitionend doesn't fire (e.g. reduced motion)
  useEffect(() => {
    if (!hasMultiple) return;
    if (safeTrackIndex !== 0 && safeTrackIndex !== total + 1) return;

    const delayMs = prefersReducedMotion ? 20 : SLIDE_TRANSITION_MS + 40;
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

  // Synchronize video element playback whenever active slide or mute state changes
  useEffect(() => {
    if (!activeSlideKey || !activeSlide) return;

    const isSlideKeyChange = prevTrackSlideKeyRef.current !== activeSlideKey;
    const isLogicalSlideChange =
      prevLogicalIndexRef.current !== activeSlide.logicalIndex;
    prevTrackSlideKeyRef.current = activeSlideKey;
    prevLogicalIndexRef.current = activeSlide.logicalIndex;

    if (isLogicalSlideChange && !isWrappingSilentlyRef.current) {
      setProgressRatio(0);
    }

    trackSlides.forEach((slide) => {
      const el = videoRefs.current[slide.slideKey];
      if (!el) return;

      el.muted = isMuted;
      el.playsInline = true;

      if (slide.slideKey === activeSlideKey) {
        if (
          isSlideKeyChange &&
          isLogicalSlideChange &&
          !isWrappingSilentlyRef.current
        ) {
          try {
            el.currentTime = 0;
          } catch {
            // Ignore seek before metadata loads
          }
        }
        const playPromise = el.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            if (!el.muted) {
              el.muted = true;
              setIsMuted(true);
              el.play().catch(() => {});
            }
          });
        }
      } else {
        el.pause();
      }
    });
  }, [activeSlide, activeSlideKey, isMuted, trackSlides]);

  const goToSlide = useCallback(
    (nextLogicalIndex: number) => {
      if (!hasMultiple) return;
      clearScheduledWrap();
      isWrappingSilentlyRef.current = false;
      setInstantJump(false);
      setProgressRatio(0);
      const wrapped = ((nextLogicalIndex % total) + total) % total;
      setTrackIndex(wrapped + 1);
    },
    [clearScheduledWrap, hasMultiple, total],
  );

  const goPrev = useCallback(() => {
    if (!hasMultiple) return;
    clearScheduledWrap();
    setProgressRatio(0);

    if (prefersReducedMotion) {
      setInstantJump(true);
      const prevLogical = (safeIndex - 1 + total) % total;
      setTrackIndex(prevLogical + 1);
      rafRestoreRef.current = window.requestAnimationFrame(() => {
        setInstantJump(false);
      });
      return;
    }

    // If currently sitting on the left clone (0), snap cleanly to real last before stepping left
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
    if (!hasMultiple) return;
    clearScheduledWrap();
    setProgressRatio(0);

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

    // If currently sitting on the right clone (total + 1), snap cleanly to real first before stepping right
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

  // Safety fallback: if the current slide errored out while auto-rotate is enabled, advance smoothly
  useEffect(() => {
    if (!hasMultiple || isPaused || !activeVideo || !failedIds[activeVideo.id]) {
      return;
    }
    const timer = window.setTimeout(() => {
      goNext();
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [activeVideo, failedIds, goNext, hasMultiple, isPaused]);

  if (total === 0 || !activeVideo) {
    return null;
  }

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (!hasMultiple) return;
    const touch = event.touches[0];
    if (!touch) return;

    // Normalize if user initiates a swipe while resting on an edge clone mid-wrap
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

    if (start.lockedAxis !== 'y' && Math.abs(deltaX) > 42) {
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

  const currentCounter = `${String(safeIndex + 1).padStart(2, '0')} / ${String(
    total,
  ).padStart(2, '0')}`;

  return (
    <section
      aria-label="Studio campaign video"
      className="bg-surface pt-5 pb-2 sm:pt-8 sm:pb-4"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-[390px] sm:max-w-[500px] lg:max-w-[580px]">
          <div
            ref={containerRef}
            tabIndex={0}
            onKeyDown={handleKeyDown}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={(event) => finishTouch(event.changedTouches[0]?.clientX)}
            onTouchCancel={() => finishTouch()}
            aria-roledescription="carousel"
            aria-label="Studio video carousel"
            className="group relative aspect-[4/3] w-full overflow-hidden rounded-[2px] bg-surface-alt shadow-layered ring-1 ring-ink/5 touch-pan-y select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {/* Seamless infinite 4:3 sliding track */}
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
                    : `${SLIDE_TRANSITION_MS}ms`,
                transitionTimingFunction: 'var(--ease-enter)',
                willChange: 'transform',
              }}
              className="flex h-full w-full items-stretch"
            >
              {trackSlides.map((slide) => {
                const { slideKey, video, logicalIndex } = slide;
                const isActiveSlide = slideKey === activeSlideKey;
                const hasFailed = Boolean(failedIds[video.id]);
                const shouldSubtleZoom =
                  logicalIndex > 0 || video.videoUrl !== SEED_STUDIO_VIDEO_URL;

                return (
                  <div
                    key={slideKey}
                    aria-hidden={!isActiveSlide}
                    className="relative h-full w-full basis-full shrink-0 overflow-hidden bg-surface-alt"
                  >
                    {hasFailed ? (
                      <div className="flex h-full w-full items-center justify-center bg-surface-alt px-6 text-center text-ink">
                        <div className="max-w-sm space-y-1">
                          <p className="font-[family-name:var(--font-display)] text-base font-normal">
                            {video.title}
                          </p>
                          <p className="text-xs text-muted">
                            Studio video unavailable in this browser.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <video
                        ref={(node) => {
                          videoRefs.current[slideKey] = node;
                        }}
                        src={video.videoUrl}
                        autoPlay={isActiveSlide}
                        muted={isMuted}
                        loop={total === 1 || isPaused}
                        playsInline
                        preload="auto"
                        onEnded={() => {
                          if (!isPaused && hasMultiple && isActiveSlide) {
                            goNext();
                          }
                        }}
                        onTimeUpdate={(event) => {
                          if (!isActiveSlide) return;
                          const el = event.currentTarget;
                          if (el.duration > 0 && Number.isFinite(el.duration)) {
                            setProgressRatio(
                              Math.max(
                                0,
                                Math.min(1, el.currentTime / el.duration),
                              ),
                            );
                          }
                        }}
                        onError={() =>
                          setFailedIds((prev) => ({
                            ...prev,
                            [video.id]: true,
                          }))
                        }
                        className={`block h-full w-full object-cover object-center ${
                          shouldSubtleZoom ? 'scale-[1.06]' : ''
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop pointer hover-only arrows (hidden on mobile/touch viewports) */}
            {hasMultiple && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous studio video"
                  className="carousel-pointer-arrow absolute left-3 top-1/2 z-10 h-11 w-11 -translate-y-1/2 items-center justify-center border border-line/70 bg-surface/80 text-ink backdrop-blur-xs opacity-0 pointer-events-none transition-opacity duration-150 hover:bg-surface group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                </button>

                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next studio video"
                  className="carousel-pointer-arrow absolute right-3 top-1/2 z-10 h-11 w-11 -translate-y-1/2 items-center justify-center border border-line/70 bg-surface/80 text-ink backdrop-blur-xs opacity-0 pointer-events-none transition-opacity duration-150 hover:bg-surface group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </>
            )}
          </div>

          {/* Minimal segmented progress indicator when multiple slides exist */}
          {hasMultiple && (
            <div
              className="mt-2.5 flex items-center gap-1.5"
              role="tablist"
              aria-label="Choose studio video"
            >
              {videos.map((video, idx) => {
                const isCurrent = idx === safeIndex;
                const isCompleted = idx < safeIndex;
                const fillScale = isCurrent
                  ? Math.max(0.06, progressRatio)
                  : isCompleted
                    ? 1
                    : 0;

                return (
                  <button
                    key={video.id}
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    aria-label={`Play video ${idx + 1}: ${video.title}`}
                    onClick={() => goToSlide(idx)}
                    className="flex h-6 flex-1 items-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  >
                    <span className="relative block h-[2px] w-full overflow-hidden bg-line">
                      <span
                        style={{
                          transform: `scaleX(${fillScale})`,
                          transformOrigin: 'left center',
                        }}
                        className="block h-full w-full bg-ink transition-transform duration-150"
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Clean, minimal caption & mute/pause-loop controls sitting naturally below the video */}
          <div className="mt-3 flex items-start justify-between gap-4 text-left">
            <div className="min-w-0 flex-1">
              <p className="font-[family-name:var(--font-display)] text-sm font-normal leading-snug text-ink">
                {activeVideo.title}
              </p>
              {activeVideo.caption && (
                <p className="mt-0.5 text-xs leading-[1.5] text-muted">
                  {activeVideo.caption}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {hasMultiple && (
                <span
                  aria-live="polite"
                  className="text-xs tabular-nums text-muted select-none mr-0.5"
                >
                  {currentCounter}
                </span>
              )}

              <button
                type="button"
                onClick={() => setIsPaused((prev) => !prev)}
                aria-pressed={isPaused}
                aria-label={
                  isPaused
                    ? 'Resume auto-rotation'
                    : 'Pause auto-rotation and loop current video'
                }
                className={`inline-flex h-11 w-11 items-center justify-center border transition-colors duration-150 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer ${
                  isPaused
                    ? 'border-ink bg-surface-alt text-ink'
                    : 'border-line bg-surface text-ink'
                }`}
              >
                {isPaused ? (
                  <Play className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Pause className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsMuted((prev) => !prev)}
                aria-pressed={!isMuted}
                aria-label={isMuted ? 'Unmute studio video' : 'Mute studio video'}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border border-line bg-surface px-3 py-2 text-xs text-ink transition-colors duration-150 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer"
              >
                {isMuted ? (
                  <>
                    <VolumeX className="h-3.5 w-3.5 text-muted" strokeWidth={1.5} aria-hidden="true" />
                    <span>Muted</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-ink" strokeWidth={1.5} aria-hidden="true" />
                    <span>Sound on</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
