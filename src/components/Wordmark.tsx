import { SIGNATURE_TEXT } from '../lib/constants';

interface WordmarkProps {
  variant?: 'header' | 'footer';
  tone?: 'dark' | 'light';
  className?: string;
}

export function Wordmark({
  variant = 'header',
  tone = 'dark',
  className = '',
}: WordmarkProps) {
  const isFooter = variant === 'footer';
  const colorClass = tone === 'light' ? 'text-footer-text' : 'text-ink';
  const signatureColorClass =
    tone === 'light' ? 'text-footer-text' : 'text-ink';

  return (
    <span
      className={`inline-flex flex-col items-center select-none leading-none ${colorClass} ${className}`}
    >
      <span
        className={`font-[family-name:var(--font-logo)] font-extrabold uppercase tracking-[-0.05em] min-[360px]:tracking-[-0.04em] leading-none ${
          isFooter
            ? 'text-2xl min-[360px]:text-3xl sm:text-5xl md:text-6xl'
            : 'text-[13px] min-[360px]:text-base sm:text-2xl'
        }`}
      >
        Homeboys
        <sup
          className={`font-sans font-bold leading-none ${
            isFooter
              ? 'text-base min-[360px]:text-lg sm:text-2xl -top-2 sm:-top-5 ml-0.5'
              : 'text-[0.6rem] -top-1.5 sm:-top-2.5 ml-0.5'
          }`}
          aria-hidden="true"
        >
          *
        </sup>
      </span>
      <span
        className={`font-[family-name:var(--font-signature)] leading-none ${signatureColorClass} ${
          isFooter
            ? 'text-sm sm:text-xl self-end pr-1 mt-1'
            : 'text-[11px] sm:text-xs self-end pr-0.5 -mt-0.5'
        }`}
      >
        {SIGNATURE_TEXT}
      </span>
    </span>
  );
}
