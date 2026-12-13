import { ChevronDown, Heart, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useBag } from '../context/BagContext';
import { useWishlist } from '../context/WishlistContext';
import { Wordmark } from './Wordmark';

interface HeaderProps {
  onOpenMenu: () => void;
  onOpenSearch: () => void;
}

type GenderMenuKey = 'woman' | 'man';

const DROPDOWN_CATEGORIES = [
  { label: 'Outerwear', query: '?category=Outerwear' },
  { label: 'Tops', query: '?category=Tops' },
  { label: 'Pants / Bottoms', query: '?category=Bottoms' },
  { label: 'Accessories', query: '?category=Accessories' },
  { label: 'All', query: '' },
] as const;

const CONDITION_QUICK_LINKS = [
  { label: 'Mint', query: '?condition=Mint' },
  { label: 'Gently Worn', query: '?condition=Gently%20Worn' },
  { label: 'Distressed', query: '?condition=Distressed' },
] as const;

export function Header({ onOpenMenu, onOpenSearch }: HeaderProps) {
  const { items, openBag } = useBag();
  const {
    items: wishlistItems,
    unreadNotifications,
    openWishlist,
  } = useWishlist();
  const paddedCount = String(items.length).padStart(2, '0');
  const paddedWishlistCount = String(wishlistItems.length).padStart(2, '0');
  const hasUnreadWishlistAlerts = unreadNotifications.length > 0;
  const prevCountRef = useRef(items.length);
  const prevWishlistCountRef = useRef(wishlistItems.length);
  const [bumpKey, setBumpKey] = useState(0);
  const [wishlistBumpKey, setWishlistBumpKey] = useState(0);
  const [openDropdown, setOpenDropdown] = useState<GenderMenuKey | null>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const { pathname, search } = useLocation();

  useEffect(() => {
    if (items.length > prevCountRef.current) {
      setBumpKey((k) => k + 1);
    }
    prevCountRef.current = items.length;
  }, [items.length]);

  useEffect(() => {
    if (wishlistItems.length > prevWishlistCountRef.current) {
      setWishlistBumpKey((k) => k + 1);
    }
    prevWishlistCountRef.current = wishlistItems.length;
  }, [wishlistItems.length]);

  useEffect(() => {
    setOpenDropdown(null);
  }, [pathname, search]);

  useEffect(() => {
    if (!openDropdown) return;

    const handleOutside = (event: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDropdown(null);
      }
    };

    document.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [openDropdown]);

  const renderDropdown = (key: GenderMenuKey, label: string) => {
    const isOpen = openDropdown === key;
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenDropdown((prev) => (prev === key ? null : key))}
          aria-expanded={isOpen}
          aria-haspopup="menu"
          className="inline-flex min-h-11 items-center gap-1 px-1.5 text-xs font-normal text-ink transition-opacity duration-150 hover:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink whitespace-nowrap cursor-pointer"
        >
          <span>{label}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-muted transition-transform duration-150 ${
              isOpen ? 'rotate-180' : ''
            }`}
            strokeWidth={1.5}
            aria-hidden="true"
          />
        </button>

        <div
          role="menu"
          aria-label={`${label} categories`}
          aria-hidden={!isOpen}
          style={{
            transitionProperty: 'opacity, transform',
            transitionDuration: isOpen ? '160ms' : '120ms',
            transitionTimingFunction: isOpen
              ? 'var(--ease-enter)'
              : 'var(--ease-leave)',
          }}
          className={`absolute left-0 top-full mt-1 w-52 bg-surface py-2 shadow-layered z-40 ${
            isOpen
              ? 'visible opacity-100 translate-y-0 pointer-events-auto'
              : 'invisible opacity-0 -translate-y-1 pointer-events-none'
          }`}
        >
          <ul>
            {DROPDOWN_CATEGORIES.map((item) => (
              <li key={item.label}>
                <Link
                  role="menuitem"
                  tabIndex={isOpen ? 0 : -1}
                  to={`/collection/${key}${item.query}`}
                  onClick={() => setOpenDropdown(null)}
                  className="flex min-h-11 items-center px-4 text-xs font-normal text-ink transition-opacity duration-150 hover:bg-surface-alt"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-1 border-t border-line pt-1">
            <p className="px-4 py-1.5 text-[11px] font-normal text-muted">
              Condition
            </p>
            <ul>
              {CONDITION_QUICK_LINKS.map((cond) => (
                <li key={cond.label}>
                  <Link
                    role="menuitem"
                    tabIndex={isOpen ? 0 : -1}
                    to={`/collection/${key}${cond.query}`}
                    onClick={() => setOpenDropdown(null)}
                    className="flex min-h-11 items-center px-4 text-xs font-normal text-muted transition-opacity duration-150 hover:bg-surface-alt hover:text-ink"
                  >
                    {cond.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 min-[360px]:px-4 sm:h-16 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr] md:gap-4 lg:px-8">
        <div
          ref={navRef}
          className="flex items-center justify-start gap-2 sm:gap-3 shrink-0"
        >
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-11 w-11 -ml-2 items-center justify-center text-ink transition-opacity duration-150 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer shrink-0"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <line x1="0" y1="6" x2="24" y2="6" />
              <line x1="0" y1="12" x2="24" y2="12" />
              <line x1="0" y1="18" x2="24" y2="18" />
            </svg>
          </button>

          <nav
            aria-label="Primary categories"
            className="hidden md:flex items-center gap-3 lg:gap-4"
          >
            {renderDropdown('woman', 'Babes')}
            {renderDropdown('man', 'Guys')}
            <Link
              to="/collection?filter=new"
              className="hidden lg:inline-flex min-h-11 items-center px-1.5 text-xs font-normal text-ink transition-opacity duration-150 hover:opacity-65 whitespace-nowrap"
            >
              New in
            </Link>
          </nav>
        </div>

        <Link
          to="/"
          aria-label="Homeboys* Home"
          className="inline-flex items-center justify-center py-1 transition-opacity duration-150 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink whitespace-nowrap shrink-0 md:justify-self-center"
        >
          <Wordmark variant="header" tone="dark" />
        </Link>

        <div className="flex items-center justify-end gap-1 min-[360px]:gap-2 sm:gap-3 lg:gap-4 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search archive"
            className="hidden md:inline-flex min-h-11 items-center gap-1.5 px-1.5 text-xs font-normal text-ink transition-opacity duration-150 hover:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink whitespace-nowrap cursor-pointer"
          >
            <Search className="h-3.5 w-3.5 text-muted" strokeWidth={1.5} aria-hidden="true" />
            <span>Search</span>
          </button>
          <button
            type="button"
            onClick={openWishlist}
            aria-label={`Open wishlist, ${wishlistItems.length} saved items${
              hasUnreadWishlistAlerts
                ? `, ${unreadNotifications.length} new alerts`
                : ''
            }`}
            className="inline-flex min-h-11 min-w-11 items-center justify-end gap-1 px-1.5 text-[11px] font-medium uppercase tracking-[0.04em] sm:tracking-[0.08em] lg:tracking-[0.12em] tabular-nums text-ink whitespace-nowrap shrink-0 transition-opacity duration-150 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer"
          >
            <span
              key={wishlistBumpKey}
              className={
                wishlistBumpKey > 0
                  ? 'inline-flex items-center gap-1 animate-cart-bump'
                  : 'inline-flex items-center gap-1'
              }
            >
              <Heart
                className={`h-3.5 w-3.5 shrink-0 ${
                  wishlistItems.length > 0 || hasUnreadWishlistAlerts
                    ? 'fill-ink text-ink'
                    : 'text-ink'
                }`}
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span
                className={`sm:hidden ${
                  hasUnreadWishlistAlerts ? 'underline underline-offset-4' : ''
                }`}
              >
                ({paddedWishlistCount})
              </span>
              <span
                className={`hidden sm:inline ${
                  hasUnreadWishlistAlerts ? 'underline underline-offset-4' : ''
                }`}
              >
                WISHLIST ({paddedWishlistCount})
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={openBag}
            aria-label={`Open shopping bag, ${items.length} items`}
            className="inline-flex min-h-11 items-center justify-end pl-1.5 pr-0 text-[11px] font-medium uppercase tracking-[0.04em] sm:tracking-[0.08em] lg:tracking-[0.12em] tabular-nums text-ink whitespace-nowrap shrink-0 transition-opacity duration-150 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer"
          >
            <span
              key={bumpKey}
              className={bumpKey > 0 ? 'inline-block animate-cart-bump' : 'inline-block'}
            >
              CART ({paddedCount})
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
