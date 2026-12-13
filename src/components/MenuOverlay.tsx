import { ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Wordmark } from './Wordmark';

interface MenuOverlayProps {
  isOpen: boolean;
  initialSearchOpen?: boolean;
  onClose: () => void;
}

type GenderMenuKey = 'woman' | 'man';

const DIRECT_LINKS = [
  { label: 'Shop all', to: '/collection' },
  { label: 'New in', to: '/collection?filter=new' },
] as const;

const GENDER_MENUS: Array<{ key: GenderMenuKey; label: string }> = [
  { key: 'woman', label: 'Babes' },
  { key: 'man', label: 'Guys' },
];

const DROPDOWN_CATEGORIES = [
  { label: 'Outerwear', query: '?category=Outerwear' },
  { label: 'Tops', query: '?category=Tops' },
  { label: 'Pants / Bottoms', query: '?category=Bottoms' },
  { label: 'Accessories', query: '?category=Accessories' },
  { label: 'All', query: '' },
] as const;

export function MenuOverlay({
  isOpen,
  initialSearchOpen = false,
  onClose,
}: MenuOverlayProps) {
  const [searchOpen, setSearchOpen] = useState(initialSearchOpen);
  const [expandedGender, setExpandedGender] = useState<GenderMenuKey | null>(null);
  const [query, setQuery] = useState('');
  const [isVisible, setIsVisible] = useState(isOpen);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (isOpen) {
      setIsVisible(true);
      if (initialSearchOpen) {
        setSearchOpen(true);
      }
      return;
    }

    const timer = window.setTimeout(() => {
      setIsVisible(false);
      setSearchOpen(false);
      setExpandedGender(null);
      setQuery('');
    }, 180);

    return () => window.clearTimeout(timer);
  }, [isOpen, initialSearchOpen]);

  useEffect(() => {
    if (!isOpen) return;

    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 20);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null);

        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey) {
          if (
            document.activeElement === first ||
            !dialogRef.current.contains(document.activeElement)
          ) {
            event.preventDefault();
            last.focus();
          }
        } else if (
          document.activeElement === last ||
          !dialogRef.current.contains(document.activeElement)
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      previouslyFocusedRef.current?.focus();
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    onClose();
    if (trimmed) {
      navigate(`/collection?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/collection');
    }
  };

  return (
    <div
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-50 ${
        isVisible ? 'visible' : 'invisible pointer-events-none'
      } ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
    >
      {/* Dimming scrim fades in 200ms */}
      <div
        onClick={onClose}
        aria-hidden="true"
        style={{
          transitionProperty: 'opacity',
          transitionDuration: '200ms',
          transitionTimingFunction: isOpen
            ? 'var(--ease-enter)'
            : 'var(--ease-leave)',
        }}
        className={`absolute inset-0 bg-ink/45 ${
          isOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Opaque slide-in drawer: 240ms enter, 180ms leave */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Site navigation"
        style={{
          transitionProperty: 'transform',
          transitionDuration: isOpen ? '240ms' : '180ms',
          transitionTimingFunction: isOpen
            ? 'var(--ease-enter)'
            : 'var(--ease-leave)',
        }}
        className={`relative flex h-full w-full flex-col bg-surface text-ink ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="mx-auto grid h-14 sm:h-16 w-full max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-4 border-b border-line px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-start">
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="inline-flex h-11 w-11 -ml-2.5 items-center justify-center text-ink transition-opacity duration-150 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer"
            >
              <X className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <Link
            to="/"
            onClick={onClose}
            aria-label="Homeboys* Home"
            className="inline-flex min-h-11 items-center justify-center py-1 whitespace-nowrap shrink-0"
          >
            <Wordmark variant="header" tone="dark" />
          </Link>

          <div aria-hidden="true" />
        </div>

        <nav
          aria-label="Primary categories"
          className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-between overflow-y-auto px-4 py-10 sm:px-6 lg:px-8"
        >
          <ul className="space-y-3 sm:space-y-4">
            {DIRECT_LINKS.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  onClick={onClose}
                  className="inline-flex min-h-11 items-center font-[family-name:var(--font-display)] text-3xl sm:text-5xl font-normal leading-[1.15] text-ink transition-opacity duration-150 hover:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
                >
                  {item.label}
                </Link>
              </li>
            ))}

            {GENDER_MENUS.map(({ key, label }) => {
              const isExpanded = expandedGender === key;
              return (
                <li key={key}>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedGender((prev) => (prev === key ? null : key))
                    }
                    aria-expanded={isExpanded}
                    className="inline-flex min-h-11 items-center gap-3 font-[family-name:var(--font-display)] text-3xl sm:text-5xl font-normal leading-[1.15] text-ink transition-opacity duration-150 hover:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink cursor-pointer"
                  >
                    <span>{label}</span>
                    <ChevronDown
                      className={`h-6 w-6 sm:h-7 sm:w-7 text-muted transition-transform duration-150 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  </button>

                  {isExpanded && (
                    <ul className="mt-2 ml-1 space-y-1 pl-4">
                      {DROPDOWN_CATEGORIES.map((cat) => (
                        <li key={cat.label}>
                          <Link
                            to={`/collection/${key}${cat.query}`}
                            onClick={onClose}
                            className="inline-flex min-h-11 items-center text-sm font-normal text-muted transition-opacity duration-150 hover:text-ink"
                          >
                            {cat.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}

            <li className="pt-2">
              {!searchOpen ? (
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="inline-flex min-h-11 items-center gap-3 font-[family-name:var(--font-display)] text-3xl sm:text-5xl font-normal leading-[1.15] text-ink transition-opacity duration-150 hover:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink cursor-pointer"
                >
                  <Search
                    className="h-6 w-6 sm:h-7 sm:w-7 text-muted"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>Search</span>
                </button>
              ) : (
                <form
                  onSubmit={handleSearchSubmit}
                  className="mt-2 max-w-md space-y-2"
                >
                  <label
                    htmlFor="menu-search-input"
                    className="block text-xs font-medium text-ink"
                  >
                    Search archive
                  </label>
                  <div className="flex flex-wrap items-stretch gap-3">
                    <input
                      ref={searchInputRef}
                      id="menu-search-input"
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      className="min-h-12 flex-1 min-w-[180px] border border-line bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-12 shrink-0 items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface transition-opacity duration-150 hover:opacity-85 cursor-pointer"
                    >
                      Search
                    </button>
                  </div>
                </form>
              )}
            </li>
          </ul>

          <div className="pt-8 text-xs text-muted flex flex-wrap gap-x-6 gap-y-1">
            <Link
              to="/wishlist"
              onClick={onClose}
              className="inline-flex min-h-11 items-center hover:text-ink transition-opacity"
            >
              Wishlist
            </Link>
            <Link
              to="/support"
              onClick={onClose}
              className="inline-flex min-h-11 items-center hover:text-ink transition-opacity"
            >
              Support
            </Link>
            <Link
              to="/shipping-policy"
              onClick={onClose}
              className="inline-flex min-h-11 items-center hover:text-ink transition-opacity"
            >
              Shipping policy
            </Link>
            <Link
              to="/refund-policy"
              onClick={onClose}
              className="inline-flex min-h-11 items-center hover:text-ink transition-opacity"
            >
              Refund policy
            </Link>
          </div>
        </nav>
      </div>
    </div>
  );
}
