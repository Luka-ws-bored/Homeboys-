import { ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

export function BackToTopButton() {
  const [visible, setVisible] = useState(false);
  const [bottomPx, setBottomPx] = useState(24);
  const { pathname } = useLocation();

  useEffect(() => {
    const updatePositionAndVisibility = () => {
      const heroEl = document.querySelector<HTMLElement>('[data-hero-section]');
      if (heroEl) {
        const rect = heroEl.getBoundingClientRect();
        setVisible(rect.bottom <= 64);
      } else {
        setVisible(window.scrollY > 480);
      }

      const isMobile = window.innerWidth < 768;
      const isProductPage = pathname.startsWith('/product/');
      const baseBottom = isMobile && isProductPage ? 76 : isMobile ? 20 : 24;

      const footerEl = document.querySelector<HTMLElement>('footer');
      if (footerEl) {
        const footerRect = footerEl.getBoundingClientRect();
        const overlapClearance = window.innerHeight - footerRect.top + 16;
        setBottomPx(Math.max(baseBottom, overlapClearance));
      } else {
        setBottomPx(baseBottom);
      }
    };

    updatePositionAndVisibility();
    window.addEventListener('scroll', updatePositionAndVisibility, { passive: true });
    window.addEventListener('resize', updatePositionAndVisibility, { passive: true });

    return () => {
      window.removeEventListener('scroll', updatePositionAndVisibility);
      window.removeEventListener('resize', updatePositionAndVisibility);
    };
  }, [pathname]);

  const scrollToTop = () => {
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Back to top"
      title="Back to top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      style={{
        bottom: `${bottomPx}px`,
        transitionProperty: 'opacity, transform',
        transitionDuration: visible ? '200ms' : '160ms',
        transitionTimingFunction: visible
          ? 'var(--ease-enter)'
          : 'var(--ease-leave)',
      }}
      className={`fixed right-4 sm:right-6 z-30 inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-ink shadow-layered hover:bg-surface-alt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer ${
        visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-3 pointer-events-none'
      }`}
    >
      <ArrowUp className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}
