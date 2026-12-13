import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { AnnouncementBar } from './AnnouncementBar';
import { BackToTopButton } from './BackToTopButton';
import { BagDrawer } from './BagDrawer';
import { Footer } from './Footer';
import { Header } from './Header';
import { MenuOverlay } from './MenuOverlay';
import { WishlistDrawer } from './WishlistDrawer';

export function Layout({ children }: { children: ReactNode }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [openWithSearch, setOpenWithSearch] = useState(false);
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, search]);

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:border focus:border-ink focus:bg-surface focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-ink"
      >
        Skip to main content
      </a>

      <AnnouncementBar />
      <Header
        onOpenMenu={() => {
          setOpenWithSearch(false);
          setIsMenuOpen(true);
        }}
        onOpenSearch={() => {
          setOpenWithSearch(true);
          setIsMenuOpen(true);
        }}
      />
      <MenuOverlay
        isOpen={isMenuOpen}
        initialSearchOpen={openWithSearch}
        onClose={() => {
          setIsMenuOpen(false);
          setOpenWithSearch(false);
        }}
      />
      <BagDrawer />
      <WishlistDrawer />

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <Footer />
      <BackToTopButton />
    </div>
  );
}
