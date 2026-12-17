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
  useRef,
  useState,
  type KeyboardEvent,
  type TouchEvent,
} from 'react';
import { SEED_STUDIO_VIDEO_URL } from '../lib/constants';
import type { StudioVideo } from '../types';

interface VideoCarouselProps {
  videos: StudioVideo[];
}

export function VideoCarousel({ videos }: VideoCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [progressRatio, setProgressRatio] = useState(0);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const prevActiveVideoIdRef = useRef<string | null>(null);
  const touchStartRef = useRef<{
    x: number;
    y: number;
    lockedAxis: 'x' | 'y' | null;
  } | null>(null);

  const total = videos.length;
  const safeIndex = total > 0 ? Math.min(activeIndex, total - 1) : 0;
  const activeVideo = total > 0 ? videos[safeIndex] : null;
  const activeVideoId = activeVideo?.id ?? null;

  useEffect(() => {
    setActiveIndex((prev) =>
      videos.length === 0 ? 0 : Math.min(prev, videos.length - 1),
    );
    setProgressRatio(0);
  }, [videos.length]);

  useEffect(() => {
    if (!activeVideoId) return;
    const isSlideChange = prevActiveVideoIdRef.current !== activeVideoId;
    prevActiveVideoIdRef.current = activeVideoId;

    if (isSlideChange) {
      setProgressRatio(0);
    }

    videos.forEach((video) => {
      const el = videoRefs.current[video.id];
      if (!el) return;

      el.muted = isMuted;
      el.playsInline = true;

      if (video.id === activeVideoId) {
        if (isSlideChange) {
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
  }, [activeVideoId, isMuted, videos]);

  const goToSlide = useCallback(
    (nextIndex: number) => {
      if (total <= 1) return;
      setProgressRatio(0);
      setActiveIndex(((nextIndex % total) + total) % total);
    },
    [total],
  );

  const goPrev = useCallback(() => {
    goToSlide(safeIndex - 1);
  }, [goToSlide, safeIndex]);

  const goNext = useCallback(() => {
    goToSlide(safeIndex + 1);
  }, [goToSlide, safeIndex]);

  // Safety fallback: if the current slide errored out while auto-rotate is enabled, advance smoothly
  useEffect(() => {
    if (total <= 1 || isPaused || !activeVideoId || !failedIds[activeVideoId]) {
      return;
    }
    const timer = window.setTimeout(() => {
      goNext();
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [activeVideoId, failedIds, goNext, isPaused, total]);

  if (total === 0 || !activeVideo) {
    return null;
  }

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (total <= 1) return;
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      lockedAxis: null,
    };
    setIsDragging(true);
    setDragOffsetPx(0);
  };

  const handleTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current || total <= 1) return;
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

    if (!start || total <= 1) {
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
    if (total <= 1) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrev();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goNext();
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
            {/* Consistent 4:3 sliding track */}
            <div
              data-carousel-track
              style={{
                transform: `translate3d(calc(-${safeIndex * 100}% + ${dragOffsetPx}px), 0, 0)`,
                transitionProperty: 'transform',
                transitionDuration: isDragging ? '0ms' : '300ms',
                transitionTimingFunction: 'var(--ease-spring)',
                willChange: 'transform',
              }}
              className="flex h-full w-full items-stretch"
            >
              {videos.map((video, slideIndex) => {
                const isActiveSlide = slideIndex === safeIndex;
                const hasFailed = Boolean(failedIds[video.id]);
                const shouldSubtleZoom =
                  slideIndex > 0 || video.videoUrl !== SEED_STUDIO_VIDEO_URL;

                return (
                  <div
                    key={video.id}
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
                          videoRefs.current[video.id] = node;
                        }}
                        src={video.videoUrl}
                        autoPlay={isActiveSlide}
                        muted={isMuted}
                        loop={total === 1 || isPaused}
                        playsInline
                        preload={isActiveSlide ? 'auto' : 'metadata'}
                        onEnded={() => {
                          if (!isPaused && total > 1 && isActiveSlide) {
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
            {total > 1 && (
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
          {total > 1 && (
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
              {total > 1 && (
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
