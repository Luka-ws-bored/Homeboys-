import { useEffect, useRef, useState } from 'react';

interface SlidingTextProps {
  text: string;
  className?: string;
}

/**
 * Renders full text cleanly on desktop or when it fits on mobile.
 * When text exceeds container width on mobile (< 768px), slides horizontally
 * in a smooth loop instead of clipping mid-word with "...".
 */
export function SlidingText({ text, className = '' }: SlidingTextProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [shouldSlide, setShouldSlide] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    const measure = measureRef.current;
    if (!container || !measure) return;

    const checkOverflow = () => {
      const isMobile = window.innerWidth < 768;
      if (!isMobile) {
        setShouldSlide(false);
        return;
      }
      setShouldSlide(measure.scrollWidth > container.clientWidth + 2);
    };

    checkOverflow();

    const observer = new ResizeObserver(checkOverflow);
    observer.observe(container);
    window.addEventListener('resize', checkOverflow, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', checkOverflow);
    };
  }, [text]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden ${className}`}
    >
      {/* Hidden single-line span used to measure natural text width accurately */}
      <span
        ref={measureRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap"
      >
        {text}
      </span>

      {shouldSlide ? (
        <div className="sliding-text-track flex w-max items-baseline gap-8 whitespace-nowrap">
          <span>{text}</span>
          <span aria-hidden="true" data-sliding-clone>
            {text}
          </span>
        </div>
      ) : (
        <span className="block md:whitespace-normal">{text}</span>
      )}
    </div>
  );
}
