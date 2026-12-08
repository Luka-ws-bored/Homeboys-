import { ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

export function BackToTopButton() {
  const [visible, setVisible] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    const updateVisibility = () => {
      const heroEl = document.querySelector<HTMLElement>('[data-hero-section]');
      if (heroEl) {
        const rect = heroEl.getBoundingClientRect();
        setVisible(rect.bottom <= 64);
      } else {
        setVisible(window.scrollY > 480);
      }
    };

    updateVisibility();
    window.addEventListener('scroll', updateVisibility, { passive: true });
    window.addEventListener('resize', updateVisibility, { passive: true });

    return () => {
      window.removeEventListener('scroll', updateVisibility);
      window.removeEventListener('resize', updateVisibility);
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
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      style={{
        transitionProperty: 'opacity, transform',
        transitionDuration: visible ? '200ms' : '160ms',
        transitionTimingFunction: visible
          ? 'var(--ease-enter)'
          : 'var(--ease-leave)',
      }}
      className={`fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-30 inline-flex min-h-11 items-center gap-2 border border-line bg-surface px-4 py-2.5 text-xs font-normal text-ink shadow-layered hover:bg-surface-alt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer ${
        visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-3 pointer-events-none'
      }`}
    >
      <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
      <span>Back to top</span>
    </button>
  );
}
