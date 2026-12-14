import {
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type TouchEvent,
} from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FadeImage } from '../components/FadeImage';
import { ProductCard } from '../components/ProductCard';
import { SlidingText } from '../components/SlidingText';
import { WishlistAlertForm } from '../components/WishlistAlertForm';
import { useBag } from '../context/BagContext';
import {
  formatContestCountdown,
  useWishlist,
} from '../context/WishlistContext';
import { repository } from '../data/repository';
import { formatNaira } from '../lib/money';
import { buildSingleItemWhatsAppUrl } from '../lib/whatsapp';
import type { Product } from '../types';

interface BidLotData {
  id: string;
  status: string;
  ends_at: string;
  starting_price_ngn: number;
  min_increment_ngn: number;
  current_highest_bid_ngn: number | null;
  started_by_self: boolean;
  checkout_allowed: boolean;
  own_bid_id: string | null;
  own_bid_amount_ngn: number | null;
  own_bid_status: string | null;
  own_payment_due_at: string | null;
}

export function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { addItem, removeItem, hasItem, openBag } = useBag();
  const {
    hasItem: hasWishlistItem,
    toggleItem: toggleWishlistItem,
    openWishlist,
    alertsByProductId,
    wishlistId,
    startContest,
    refreshNotifications,
    getContestState,
  } = useWishlist();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [repoVersion, setRepoVersion] = useState(0);
  const [activeImage, setActiveImage] = useState(0);
  const [openAccordion, setOpenAccordion] = useState<number | null>(1);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [showAlertForm, setShowAlertForm] = useState(false);
  const [contestPending, setContestPending] = useState(false);
  const [contestError, setContestError] = useState<string | null>(null);
  const [bidLot, setBidLot] = useState<BidLotData | null>(null);
  const [bidAmount, setBidAmount] = useState('');
  const [bidError, setBidError] = useState<string | null>(null);
  const [bidSubmitting, setBidSubmitting] = useState(false);
  const [checkingBidLot, setCheckingBidLot] = useState(true);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const mainActionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return repository.subscribe(() => {
      setRepoVersion((v) => v + 1);
    });
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    setActiveImage(0);
    setOpenAccordion(1);
    setShowStickyBar(false);
    setShowAlertForm(false);
    setContestError(null);
    void refreshNotifications();

    if (!slug) {
      setLoading(false);
      return;
    }

    repository
      .getProductBySlug(slug)
      .then(async (found) => {
        if (!active) return;
        setProduct(found);
        if (found) {
          const hasMeasurements = Boolean(found.measurements?.trim());
          const hasDetails = Boolean(
            found.details &&
              found.details.some((entry) => entry.trim().length > 0),
          );
          const hasFabricCare = Boolean(
            found.fabricCare?.trim() ||
              found.fabric?.trim() ||
              found.care?.trim(),
          );
          setOpenAccordion(
            hasMeasurements ? 1 : hasDetails ? 2 : hasFabricCare ? 3 : null,
          );
          const rel = await repository.getRelatedProducts(found.id, 4);
          if (active) setRelated(rel);
        } else {
          setRelated([]);
        }
      })
      .catch((err) => {
        if (active) {
          setProduct(null);
          setRelated([]);
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Unable to load garment details from Supabase.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, repoVersion]);

  useEffect(() => {
    if (!product) return;
    let active = true;
    const refreshLot = async () => {
      try {
        const params = new URLSearchParams({
          wishlist_id: wishlistId,
          product_id: product.id,
        });
        const response = await fetch(`/api/wishlist/lots?${params}`, {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });
        const payload = (await response.json().catch(() => null)) as {
          lot?: BidLotData | null;
        } | null;
        if (active && response.ok) {
          setBidLot(payload?.lot ?? null);
          setBidError(null);
        }
      } catch {
        // The checkout endpoint remains authoritative if lot status is unavailable.
      } finally {
        if (active) setCheckingBidLot(false);
      }
    };
    void refreshLot();
    const intervalId = window.setInterval(() => void refreshLot(), 10000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [product?.id, wishlistId]);

  useEffect(() => {
    const target = mainActionRef.current;
    if (!target || loading || !product) {
      setShowStickyBar(false);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowStickyBar(!entry.isIntersecting);
      },
      { threshold: 0 },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [loading, product]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="aspect-[4/5] w-full bg-surface-alt lg:col-span-7" />
          <div className="space-y-4 lg:col-span-5">
            <div className="h-8 w-3/4 bg-surface-alt" />
            <div className="h-6 w-1/3 bg-surface-alt" />
            <div className="h-24 w-full bg-surface-alt" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <p
          role="alert"
          className="max-w-xl border border-line bg-surface-alt px-4 py-3 text-xs leading-[1.5] text-ink text-left"
        >
          {loadError}
        </p>
        <Link
          to="/collection"
          className="btn-press mt-6 inline-flex min-h-12 items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface"
        >
          Back to collection
        </Link>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-medium leading-[1.1] text-ink">
          Piece not found
        </h1>
        <p className="mt-3 text-sm leading-[1.5] text-muted text-left">
          This garment may have been moved from the archive.
        </p>
        <Link
          to="/collection"
          className="btn-press mt-6 inline-flex min-h-12 items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface"
        >
          Back to collection
        </Link>
      </div>
    );
  }

  const images =
    product.images && product.images.length > 0
      ? product.images
      : [product.imageUrl];
  const totalImages = images.length;
  const inBag = hasItem(product.id);
  const inWishlist = hasWishlistItem(product.id);
  const isSold = product.status === 'Sold';
  const isReserved = product.status === 'Reserved';
  const isUnavailable = isSold || isReserved;
  const savedAlert = alertsByProductId[product.id];
  const alertSummary = savedAlert?.registered
    ? [
        savedAlert.email ?? '',
        savedAlert.instagram ? `@${savedAlert.instagram}` : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : '';
  const contestState = getContestState(product.id, product.status);
  const lotIsOpen =
    bidLot?.status === 'active' && Date.parse(bidLot.ends_at) > Date.now();
  const lotAwaitingSettlement =
    bidLot?.status === 'active' && Date.parse(bidLot.ends_at) <= Date.now();
  const bidWinnerOwesPayment = bidLot?.own_bid_status === 'won_pending_payment';
  const lotHasWinner =
    Boolean(bidLot?.current_highest_bid_ngn) && !lotIsOpen;
  const lotCheckoutBlocked =
    Boolean(bidLot) &&
    !bidWinnerOwesPayment &&
    !bidLot?.checkout_allowed &&
    !lotIsOpen;

  const handlePlaceBid = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBidError(null);
    setBidSubmitting(true);
    try {
      const response = await fetch('/api/wishlist/bids', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          wishlist_id: wishlistId,
          product_id: product.id,
          amount_ngn: Number(bidAmount),
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        setBidError(payload?.error ?? 'Could not place your bid.');
        return;
      }
      setBidAmount('');
      const params = new URLSearchParams({
        wishlist_id: wishlistId,
        product_id: product.id,
      });
      const lotResponse = await fetch(`/api/wishlist/lots?${params}`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const lotPayload = (await lotResponse.json().catch(() => null)) as {
        lot?: BidLotData | null;
      } | null;
      if (lotResponse.ok) setBidLot(lotPayload?.lot ?? null);
    } catch {
      setBidError('Network error while placing your bid. Please try again.');
    } finally {
      setBidSubmitting(false);
    }
  };

  const handlePayWinningBid = () => {
    if (!bidLot?.own_bid_id) return;
    addItem(product);
    navigate(`/checkout?bid_id=${encodeURIComponent(bidLot.own_bid_id)}`);
  };

  const handleToggleWishlist = () => {
    const saved = toggleWishlistItem(product);
    setContestError(null);
    if (saved && !savedAlert?.registered) {
      setShowAlertForm(true);
    } else if (!saved) {
      setShowAlertForm(false);
    }
  };

  const handleContestClick = async () => {
    setContestError(null);
    setContestPending(true);
    const result = await startContest(product);
    setContestPending(false);
    if (!result.ok) {
      setContestError(result.error);
    }
  };

  const measurementsText = product.measurements?.trim() ?? '';
  const cleanDetails = (product.details ?? [])
    .map((d) => d.trim())
    .filter((d) => d.length > 0);
  const fabricCareText = product.fabricCare?.trim() ?? '';
  const fabricText = product.fabric?.trim() ?? '';
  const careText = product.care?.trim() ?? '';
  const hasFabricCare = Boolean(fabricCareText || fabricText || careText);

  const prevImage = () =>
    setActiveImage((prev) => (prev === 0 ? totalImages - 1 : prev - 1));
  const nextImage = () =>
    setActiveImage((prev) => (prev === totalImages - 1 ? 0 : prev + 1));

  const handleTouchStart = (e: TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: TouchEvent) => {
    if (!touchStartRef.current || totalImages < 2) return;
    const touch = e.changedTouches[0];
    if (!touch) {
      touchStartRef.current = null;
      return;
    }
    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(deltaX) > 40 && Math.abs(deltaX) > Math.abs(deltaY)) {
      if (deltaX > 0) prevImage();
      else nextImage();
    }
  };

  const handleCarouselKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (totalImages < 2) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      prevImage();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      nextImage();
    }
  };

  const toggleAccordion = (idx: number) => {
    setOpenAccordion((prev) => (prev === idx ? null : idx));
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pt-6 pb-20 sm:px-6 md:pb-10 lg:px-8 lg:py-10">
      {/* Main split layout */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Image carousel — fixed 4:5 aspect ratio, square corners, zero blur */}
        <div className="lg:col-span-7">
          <div
            key={product.id}
            tabIndex={0}
            onKeyDown={handleCarouselKeyDown}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            aria-roledescription="carousel"
            aria-label={`${product.name} gallery`}
            className="relative touch-pan-y overflow-hidden bg-surface-alt focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
          >
            <div
              style={{
                transform: `translateX(-${activeImage * 100}%)`,
                transitionProperty: 'transform',
                transitionDuration: '180ms',
                transitionTimingFunction: 'var(--ease-enter)',
              }}
              className="flex"
            >
              {images.map((src, index) => (
                <div
                  key={`${src}-${index}`}
                  className="w-full basis-full shrink-0"
                >
                  <FadeImage
                    src={src}
                    alt={`${product.name}, view ${index + 1}`}
                    aspectClassName="aspect-[4/5]"
                    eager
                  />
                </div>
              ))}
            </div>

            {totalImages > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevImage}
                  aria-label="Previous product image"
                  className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center bg-surface text-ink transition-opacity duration-150 hover:opacity-80 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={nextImage}
                  aria-label="Next product image"
                  className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center bg-surface text-ink transition-opacity duration-150 hover:opacity-80 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                </button>

                <div className="absolute inset-x-0 bottom-2 flex items-center justify-center">
                  {images.map((_, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => setActiveImage(index)}
                      aria-label={`View image ${index + 1}`}
                      aria-current={activeImage === index ? 'true' : 'false'}
                      className="inline-flex h-11 w-11 items-center justify-center cursor-pointer"
                    >
                      <span
                        className={`block h-2.5 w-2.5 border border-ink transition-opacity duration-150 ${
                          activeImage === index ? 'bg-ink' : 'bg-surface'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Purchase & Info Module focused on price and Add to bag */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-24">
            {/* Breadcrumb */}
            <nav aria-label="Breadcrumb" className="mb-6">
              <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                <li>
                  <Link
                    to="/"
                    className="inline-flex min-h-11 items-center hover:text-ink transition-opacity"
                  >
                    Home
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li>
                  <Link
                    to="/collection"
                    className="inline-flex min-h-11 items-center hover:text-ink transition-opacity"
                  >
                    Catalog
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li className="inline-flex min-h-11 items-center text-ink break-words">
                  {product.name}
                </li>
              </ol>
            </nav>

            <div className="flex items-baseline justify-between gap-4">
              <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-normal leading-[1.15] text-ink text-left">
                {product.name}
              </h1>
              <span className="text-xl font-normal tabular-nums text-ink whitespace-nowrap shrink-0">
                {formatNaira(product.priceNaira)}
              </span>
            </div>

            <div className="mt-4 space-y-1.5 text-xs font-normal text-muted text-left">
              <p>
                {product.audience} · {product.category}
              </p>
              {fabricText && <p>Fabric: {fabricText}</p>}
              <p className="text-ink">
                Size: {product.size ?? 'One of one'}
              </p>
              <p>Condition: {product.condition}</p>
            </div>

            <p className="mt-5 text-sm font-normal leading-[1.5] text-ink text-left">
              {product.description}
            </p>

            <div ref={mainActionRef} className="mt-6 space-y-3">
              {isUnavailable ? (
                <>
                  {isSold ? (
                    <div
                      role="status"
                      className="inline-flex min-h-12 w-full items-center justify-center border border-line bg-surface-alt px-6 py-3 text-sm font-medium uppercase tracking-[0.16em] text-ink"
                    >
                      Sold
                    </div>
                  ) : (
                    <>
                      <div
                        role="status"
                        className="inline-flex min-h-12 w-full items-center justify-center bg-surface-alt px-6 py-3 text-sm font-medium uppercase tracking-[0.16em] text-muted"
                      >
                        Reserved
                      </div>
                      <a
                        href={buildSingleItemWhatsAppUrl(product)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-press inline-flex min-h-12 w-full items-center justify-center border border-line bg-surface px-6 py-3 text-sm font-medium text-ink transition-opacity duration-150 hover:opacity-80"
                      >
                        Inquire via WhatsApp
                      </a>
                    </>
                  )}
                </>
              ) : (
                <>
                  {checkingBidLot ? (
                    <div
                      role="status"
                      className="inline-flex min-h-12 w-full items-center justify-center bg-surface-alt px-6 py-3 text-sm text-muted"
                    >
                      Checking contest status...
                    </div>
                  ) : lotIsOpen || lotAwaitingSettlement ? (
                    <div className="space-y-3 border border-ink bg-surface-alt p-4 text-left">
                      <div>
                        <p className="text-sm font-medium text-ink">
                          {lotAwaitingSettlement ? (
                            'Contest window closed · resolving bids'
                          ) : (
                            <>
                              Bidding is open ·{' '}
                              <span className="tabular-nums">
                                {formatContestCountdown(
                                  Date.parse(bidLot.ends_at) - Date.now(),
                                )}
                              </span>{' '}
                              left
                            </>
                          )}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          Current high bid:{' '}
                          {formatNaira(
                            bidLot.current_highest_bid_ngn ??
                              bidLot.starting_price_ngn,
                          )}
                          . Minimum next bid:{' '}
                          {formatNaira(
                            bidLot.current_highest_bid_ngn === null
                              ? bidLot.starting_price_ngn
                              : bidLot.current_highest_bid_ngn +
                                  bidLot.min_increment_ngn,
                          )}
                          .
                        </p>
                      </div>
                      {!inWishlist ? (
                        <button
                          type="button"
                          onClick={handleToggleWishlist}
                          className="inline-flex min-h-11 w-full items-center justify-center bg-ink px-4 py-2 text-xs font-medium text-surface cursor-pointer"
                        >
                          Save to wishlist to bid
                        </button>
                      ) : savedAlert?.registered ? (
                        <form onSubmit={handlePlaceBid} className="flex gap-2">
                          <label className="sr-only" htmlFor={`bid-${product.id}`}>
                            Bid amount in Naira
                          </label>
                          <input
                            id={`bid-${product.id}`}
                            type="number"
                            min={
                              bidLot.current_highest_bid_ngn === null
                                ? bidLot.starting_price_ngn
                                : bidLot.current_highest_bid_ngn +
                                  bidLot.min_increment_ngn
                            }
                            step="1"
                            required
                            value={bidAmount}
                            onChange={(event) => setBidAmount(event.target.value)}
                            placeholder="Bid amount (NGN)"
                            className="min-h-11 min-w-0 flex-1 border border-line bg-surface px-3 text-xs text-ink focus:border-ink focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={bidSubmitting}
                            className="inline-flex min-h-11 shrink-0 items-center justify-center bg-ink px-4 text-xs font-medium text-surface disabled:opacity-50 cursor-pointer"
                          >
                            {bidSubmitting ? 'Placing...' : 'Place bid'}
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowAlertForm(true)}
                          className="inline-flex min-h-11 w-full items-center justify-center border border-line bg-surface px-4 py-2 text-xs font-medium text-ink cursor-pointer"
                        >
                          Save an email or Instagram alert to bid
                        </button>
                      )}
                      {bidError && (
                        <p role="alert" className="text-xs text-ink">
                          {bidError}
                        </p>
                      )}
                    </div>
                  ) : bidWinnerOwesPayment ? (
                    <button
                      type="button"
                      onClick={handlePayWinningBid}
                      className="inline-flex min-h-12 w-full items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface cursor-pointer"
                    >
                      Pay winning bid ·{' '}
                      {formatNaira(bidLot.own_bid_amount_ngn ?? 0)}
                    </button>
                  ) : lotCheckoutBlocked || lotHasWinner ? (
                    <div
                      role="status"
                      className="inline-flex min-h-12 w-full items-center justify-center border border-line bg-surface-alt px-6 py-3 text-sm text-muted"
                    >
                      Bidding closed · winner payment pending
                    </div>
                  ) : inBag ? (
                    <div className="animate-panel-enter space-y-3 pb-2">
                      <button
                        type="button"
                        onClick={openBag}
                        className="inline-flex min-h-12 w-full items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface transition-opacity duration-150 hover:opacity-85 cursor-pointer"
                      >
                        Check Bag
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(product.id)}
                        className="inline-flex min-h-11 w-full items-center justify-center px-6 py-2.5 text-xs font-normal text-muted underline underline-offset-4 transition-opacity duration-150 hover:text-ink cursor-pointer"
                      >
                        Remove from bag
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => addItem(product)}
                      className="inline-flex min-h-12 w-full items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface transition-opacity duration-150 hover:opacity-85 cursor-pointer"
                    >
                      Add to bag
                    </button>
                  )}

                  <a
                    href={buildSingleItemWhatsAppUrl(product)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-press inline-flex min-h-12 w-full items-center justify-center border border-line bg-surface px-6 py-3 text-sm font-medium text-ink transition-opacity duration-150 hover:opacity-80"
                  >
                    Claim or inquire via WhatsApp
                  </a>
                </>
              )}

              {(!isSold || inWishlist) && (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleToggleWishlist}
                      aria-pressed={inWishlist}
                      className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 border px-4 py-2.5 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                        inWishlist
                          ? 'border-ink bg-surface-alt text-ink'
                          : 'border-line bg-surface text-ink hover:border-ink'
                      }`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${inWishlist ? 'fill-ink text-ink' : 'text-ink'}`}
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <span>
                        {inWishlist
                          ? isSold
                            ? 'Saved to wishlist — Sold'
                            : 'Saved to wishlist'
                          : 'Save for later'}
                      </span>
                    </button>

                    {inWishlist && (
                      <button
                        type="button"
                        onClick={openWishlist}
                        className="animate-panel-enter inline-flex min-h-11 shrink-0 items-center justify-center border border-line bg-surface px-4 py-2.5 text-xs font-normal text-ink transition-opacity duration-150 hover:opacity-75 cursor-pointer"
                      >
                        View wishlist
                      </button>
                    )}
                  </div>

                  {!isSold && !inWishlist && (
                    <p className="text-[11px] leading-[1.45] text-muted text-left">
                      Save to your wishlist to set email/Instagram alerts or
                      contest this piece.
                    </p>
                  )}

                  {!isSold && inWishlist && (
                    <div className="animate-panel-enter space-y-2.5">
                      {contestState.kind === 'contested_by_other' && (
                        <div className="border border-ink bg-surface-alt p-3 text-left">
                          <p className="text-xs font-medium text-ink">
                            Another buyer initiated a contest ·{' '}
                            <span className="tabular-nums">
                              {formatContestCountdown(contestState.remainingMs)}
                            </span>{' '}
                            left
                          </p>
                          <p className="mt-1 text-[11px] leading-[1.45] text-muted">
                            Instant checkout is paused while this wishlisted
                            piece is being bid on.
                          </p>
                        </div>
                      )}

                      {contestState.kind === 'contested_by_self' && (
                        <div className="border border-line bg-surface-alt p-3 text-left">
                          <p className="text-xs font-medium text-ink">
                            30-minute contest active ·{' '}
                            <span className="tabular-nums">
                              {formatContestCountdown(contestState.remainingMs)}
                            </span>{' '}
                            left
                          </p>
                          <p className="mt-1 text-[11px] leading-[1.45] text-muted">
                            Other shoppers who wishlisted this piece have been
                            notified.
                          </p>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        {contestState.kind === 'none' && (
                          <button
                            type="button"
                            disabled={contestPending}
                            onClick={() => void handleContestClick()}
                            className="inline-flex min-h-11 items-center justify-center border border-line bg-surface px-4 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:border-ink disabled:opacity-50 cursor-pointer"
                          >
                            {contestPending
                              ? 'Starting contest...'
                              : 'Contest piece (30m)'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setShowAlertForm((prev) => !prev)}
                          className="inline-flex min-h-11 items-center gap-1.5 border border-line bg-surface px-4 py-2 text-xs font-normal text-ink transition-colors duration-150 hover:border-ink cursor-pointer"
                        >
                          <Bell
                            className="h-3.5 w-3.5"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                          <span>
                            {showAlertForm
                              ? 'Hide alert form'
                              : alertSummary
                                ? 'Edit alert'
                                : 'Get alerts'}
                          </span>
                        </button>
                      </div>

                      {alertSummary && !showAlertForm && (
                        <p className="text-[11px] text-muted text-left">
                          Alert active: {alertSummary}
                        </p>
                      )}

                      {contestError && (
                        <p
                          role="alert"
                          className="text-[11px] leading-[1.4] text-ink text-left"
                        >
                          {contestError}
                        </p>
                      )}

                      {showAlertForm && (
                        <WishlistAlertForm
                          productId={product.id}
                          onSaved={() => setShowAlertForm(false)}
                          onCancel={() => setShowAlertForm(false)}
                        />
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Unnumbered collapsible accordions shown only when data is provided */}
            {(measurementsText || cleanDetails.length > 0 || hasFabricCare) && (
              <div className="mt-8 border-t border-line divide-y divide-line">
                {measurementsText && (
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleAccordion(1)}
                      aria-expanded={openAccordion === 1}
                      className="flex min-h-11 w-full items-center justify-between py-3.5 text-left text-xs font-medium text-ink transition-opacity hover:opacity-70 cursor-pointer"
                    >
                      <span>Fit &amp; measurements</span>
                      <ChevronDown
                        className={`h-4 w-4 text-muted transition-transform duration-150 ${
                          openAccordion === 1 ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.5}
                      />
                    </button>
                    {openAccordion === 1 && (
                      <div className="animate-panel-enter pb-4 text-xs leading-[1.5] text-muted space-y-1.5 text-left whitespace-pre-line">
                        <p>{measurementsText}</p>
                      </div>
                    )}
                  </div>
                )}

                {cleanDetails.length > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleAccordion(2)}
                      aria-expanded={openAccordion === 2}
                      className="flex min-h-11 w-full items-center justify-between py-3.5 text-left text-xs font-medium text-ink transition-opacity hover:opacity-70 cursor-pointer"
                    >
                      <span>Details</span>
                      <ChevronDown
                        className={`h-4 w-4 text-muted transition-transform duration-150 ${
                          openAccordion === 2 ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.5}
                      />
                    </button>
                    {openAccordion === 2 && (
                      <ul className="animate-panel-enter pb-4 text-xs leading-[1.5] text-muted list-disc pl-4 space-y-1 text-left">
                        {cleanDetails.map((detail, index) => (
                          <li key={index}>{detail}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {hasFabricCare && (
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleAccordion(3)}
                      aria-expanded={openAccordion === 3}
                      className="flex min-h-11 w-full items-center justify-between py-3.5 text-left text-xs font-medium text-ink transition-opacity hover:opacity-70 cursor-pointer"
                    >
                      <span>Fabric &amp; care</span>
                      <ChevronDown
                        className={`h-4 w-4 text-muted transition-transform duration-150 ${
                          openAccordion === 3 ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.5}
                      />
                    </button>
                    {openAccordion === 3 && (
                      <div className="animate-panel-enter pb-4 text-xs leading-[1.5] text-muted space-y-1.5 text-left whitespace-pre-line">
                        {fabricCareText && <p>{fabricCareText}</p>}
                        {fabricText && <p>Fabric: {fabricText}</p>}
                        {careText && <p>Care: {careText}</p>}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Related products */}
      {related.length > 0 && (
        <section
          aria-label="You might also like"
          className="mt-16 pt-4"
        >
          <h2 className="font-[family-name:var(--font-display)] text-xl font-normal leading-[1.1] text-ink text-left">
            You might also like
          </h2>
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile sticky bottom Add to bag bar (56px tall) when main button scrolls out of view */}
      <div
        aria-hidden={!showStickyBar}
        style={{
          transitionProperty: 'transform, opacity',
          transitionDuration: '180ms',
          transitionTimingFunction: showStickyBar
            ? 'var(--ease-enter)'
            : 'var(--ease-leave)',
        }}
        className={`fixed inset-x-0 bottom-0 z-20 flex h-14 items-center justify-between gap-4 border-t border-line bg-surface px-4 md:hidden ${
          showStickyBar
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : 'translate-y-full opacity-0 pointer-events-none'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-ink">
            <SlidingText text={product.name} />
          </div>
          <p className="text-xs tabular-nums text-muted">
            {formatNaira(product.priceNaira)}
          </p>
        </div>

        {isUnavailable ? (
          <span className="inline-flex h-11 shrink-0 items-center justify-center bg-surface-alt px-5 text-xs font-medium uppercase tracking-[0.14em] text-muted">
            {isReserved ? 'Reserved' : 'Sold'}
          </span>
        ) : checkingBidLot ||
          lotIsOpen ||
          lotAwaitingSettlement ||
          lotCheckoutBlocked ||
          lotHasWinner ? (
          <button
            type="button"
            disabled={!bidWinnerOwesPayment}
            onClick={bidWinnerOwesPayment ? handlePayWinningBid : undefined}
            className="inline-flex h-11 shrink-0 items-center justify-center border border-line bg-surface-alt px-5 text-xs font-medium text-ink disabled:text-muted cursor-pointer disabled:cursor-not-allowed"
          >
            {checkingBidLot
              ? 'Checking...'
              : bidWinnerOwesPayment
                ? 'Pay winning bid'
                : lotIsOpen || lotAwaitingSettlement
                  ? 'Bidding open'
                  : 'Bidding closed'}
          </button>
        ) : inBag ? (
          <button
            type="button"
            onClick={openBag}
            className="inline-flex h-11 shrink-0 items-center justify-center bg-ink px-5 text-xs font-medium text-surface transition-opacity duration-150 hover:opacity-85 cursor-pointer"
          >
            Check Bag
          </button>
        ) : (
          <button
            type="button"
            onClick={() => addItem(product)}
            className="inline-flex h-11 shrink-0 items-center justify-center bg-ink px-6 text-xs font-medium text-surface cursor-pointer"
          >
            Add to bag
          </button>
        )}
      </div>
    </div>
  );
}
