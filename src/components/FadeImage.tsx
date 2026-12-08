import { useLayoutEffect, useRef, useState } from 'react';

interface FadeImageProps {
  src: string;
  alt: string;
  className?: string;
  aspectClassName?: string;
  eager?: boolean;
}

function FadeImageContent({
  src,
  alt,
  eager,
}: {
  src: string;
  alt: string;
  eager: boolean;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useLayoutEffect(() => {
    const img = imgRef.current;
    if (img && img.complete) {
      if (img.naturalWidth > 0 || src.endsWith('.svg')) {
        setLoaded(true);
      }
    }
  }, [src]);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="flex h-full w-full flex-col items-center justify-center bg-surface-alt p-4 text-center text-muted"
      >
        <span className="text-[11px] tracking-wide">Archive piece</span>
        <span className="mt-1 text-xs text-ink line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <>
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-surface-alt"
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        data-loaded={loaded ? 'true' : 'false'}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className="fade-image relative block h-full w-full object-cover"
      />
    </>
  );
}

export function FadeImage({
  src,
  alt,
  className = '',
  aspectClassName = 'aspect-[3/4]',
  eager = true,
}: FadeImageProps) {
  return (
    <div
      className={`relative w-full overflow-hidden bg-surface-alt ${aspectClassName} ${className}`}
    >
      <FadeImageContent key={src} src={src} alt={alt} eager={eager} />
    </div>
  );
}
