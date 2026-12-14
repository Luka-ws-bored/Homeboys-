import { ChevronLeft } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FadeImage } from '../components/FadeImage';
import { Wordmark } from '../components/Wordmark';
import { useBag } from '../context/BagContext';
import {
  formatContestCountdown,
  useWishlist,
} from '../context/WishlistContext';
import {
  SUPPORT_CHANNEL_PLACEHOLDER,
  SUPPORT_EMAIL_PLACEHOLDER,
} from '../lib/constants';
import { formatNaira } from '../lib/money';
import { buildWhatsAppClaimUrl } from '../lib/whatsapp';

export type PaymentGateway = 'paystack' | 'flutterwave';

const CHECKOUT_STEPS = ['Bag', 'Claim or Pay', 'Confirm'] as const;

const DELIVERY_ZONES = [
  { value: 'lagos_island', label: 'Lagos Island (Lekki / VI / Ikoyi)' },
  { value: 'lagos_mainland', label: 'Lagos Mainland' },
  { value: 'nationwide', label: 'Outside Lagos (Nationwide)' },
] as const;

interface OrderStatusItem {
  product_id: string;
  slug: string;
  name: string;
  price_naira: number;
  condition: string;
  image_url: string;
}

interface OrderStatusData {
  order_reference: string;
  status: string;
  amount_ngn: number;
  items: OrderStatusItem[];
  paid_at: string | null;
  reserved_until: string | null;
  resolution_required: boolean;
}

interface ConflictItemNotice {
  id: string;
  name: string;
  reason: 'sold' | 'reserved' | 'missing' | 'bidding';
}

function formatTimestamp(iso: string | null): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleString('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function CheckoutPage() {
  const [searchParams] = useSearchParams();
  const orderReference = (
    searchParams.get('reference') ||
    searchParams.get('trxref') ||
    ''
  ).trim();
  const bidId = searchParams.get('bid_id')?.trim() ?? '';
  const bidProductIdParam = searchParams.get('product_id')?.trim() ?? '';
  const {
    wishlistId,
    items: wishlistItems,
    bidLotsByProductId,
    nowMs,
    refreshBidLot,
    refreshWishlistedBidLots,
  } = useWishlist();

  const {
    items,
    unavailableItems,
    totalNaira,
    removeItem,
    clearBag,
    refreshBag,
  } = useBag();

  const targetBidProductId =
    bidProductIdParam || (bidId && items.length === 1 ? items[0].id : '');

  useEffect(() => {
    if (!bidId || !targetBidProductId) return;
    void refreshBidLot(targetBidProductId);
  }, [bidId, targetBidProductId, refreshBidLot]);

  const winningLot = targetBidProductId
    ? bidLotsByProductId[targetBidProductId] ?? null
    : null;
  const winningProduct = useMemo(() => {
    if (!bidId || !targetBidProductId) return null;
    return (
      items.find((entry) => entry.id === targetBidProductId) ??
      wishlistItems.find((entry) => entry.id === targetBidProductId) ??
      null
    );
  }, [bidId, targetBidProductId, items, wishlistItems]);

  const isWinningBidCheckout = Boolean(
    bidId &&
      winningProduct &&
      winningLot &&
      winningLot.ownBidId === bidId &&
      winningLot.ownBidStatus === 'won_pending_payment',
  );

  const checkoutItems = useMemo(
    () => (isWinningBidCheckout && winningProduct ? [winningProduct] : items),
    [isWinningBidCheckout, winningProduct, items],
  );

  const checkoutTotalNaira =
    isWinningBidCheckout && winningLot?.ownBidAmountNgn
      ? winningLot.ownBidAmountNgn
      : totalNaira;

  // Checkout form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [deliveryZone, setDeliveryZone] = useState<string>('lagos_island');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [conflictItems, setConflictItems] = useState<ConflictItemNotice[]>([]);

  // Order confirmation / status lookup state
  const [orderData, setOrderData] = useState<OrderStatusData | null>(null);
  const [orderLoading, setOrderLoading] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [pollCount, setPollCount] = useState(0);
  const clearedForRef = useRef<string | null>(null);

  const fetchOrderStatus = useCallback(async (refCode: string) => {
    setOrderLoading(true);
    setOrderError(null);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(refCode)}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        },
      );

      const payload = (await res.json().catch(() => null)) as
        | (OrderStatusData & { error?: string })
        | null;

      if (!res.ok || !payload || !payload.order_reference) {
        setOrderData(null);
        setOrderError(
          payload?.error || 'Could not locate an order for this reference.',
        );
        return null;
      }

      setOrderData(payload);
      return payload;
    } catch {
      setOrderError('Network error while checking order status.');
      return null;
    } finally {
      setOrderLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!orderReference) {
      setOrderData(null);
      setOrderError(null);
      setPollCount(0);
      return;
    }

    let cancelled = false;
    let timerId: number | undefined;
    let attempts = 0;

    const runCheck = async () => {
      if (cancelled) return;
      const latest = await fetchOrderStatus(orderReference);
      if (cancelled) return;

      const statusLower = String(latest?.status ?? '').toLowerCase();
      if (
        latest &&
        statusLower === 'pending' &&
        !latest.resolution_required &&
        attempts < 12
      ) {
        attempts += 1;
        setPollCount(attempts);
        timerId = window.setTimeout(runCheck, 2500);
      }
    };

    runCheck();

    return () => {
      cancelled = true;
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
    };
  }, [orderReference, fetchOrderStatus]);

  const normalizedOrderStatus = String(orderData?.status ?? '').toLowerCase();
  const isOrderConfirmed =
    normalizedOrderStatus === 'paid' || normalizedOrderStatus === 'confirmed';

  useEffect(() => {
    if (
      orderReference &&
      isOrderConfirmed &&
      clearedForRef.current !== orderReference
    ) {
      clearedForRef.current = orderReference;
      clearBag();
      refreshBag();
      void refreshWishlistedBidLots();
    }
  }, [
    orderReference,
    isOrderConfirmed,
    clearBag,
    refreshBag,
    refreshWishlistedBidLots,
  ]);

  // Merge BagContext unavailable items + any live 409 conflict items from checkout init
  const mergedUnavailable = useMemo(() => {
    const map = new Map<string, ConflictItemNotice>();
    for (const item of unavailableItems) {
      map.set(item.id, {
        id: item.id,
        name: item.name,
        reason: item.status === 'Reserved' ? 'reserved' : 'sold',
      });
    }
    for (const conflict of conflictItems) {
      if (items.some((bagItem) => bagItem.id === conflict.id) || map.has(conflict.id)) {
        map.set(conflict.id, conflict);
      }
    }
    return Array.from(map.values());
  }, [unavailableItems, conflictItems, items]);

  const handleRemoveUnavailable = (productId: string) => {
    removeItem(productId);
    setConflictItems((prev) => prev.filter((item) => item.id !== productId));
    setFormError(null);
  };

  const handleCheckoutSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setConflictItems([]);

    if (checkoutItems.length === 0) {
      setFormError('Your bag has no available pieces to check out.');
      return;
    }

    if (!isWinningBidCheckout && mergedUnavailable.length > 0) {
      setFormError(
        'Remove sold or reserved pieces from your bag before paying.',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/checkout/init', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          items: checkoutItems.map((item) => ({ productId: item.id })),
          wishlist_id: wishlistId,
          ...(bidId ? { bid_id: bidId } : {}),
          buyer: {
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
            deliveryZone,
            deliveryAddress: deliveryAddress.trim(),
          },
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        authorization_url?: string;
        order_reference?: string;
        error?: string;
        unavailableItems?: ConflictItemNotice[];
      } | null;

      if (response.status === 409 && payload?.unavailableItems) {
        setConflictItems(payload.unavailableItems);
        setFormError(
          payload.error ||
            'One or more garments in your bag were just claimed or sold.',
        );
        refreshBag();
        return;
      }

      if (!response.ok || !payload?.authorization_url) {
        setFormError(
          payload?.error ||
            'Unable to start Paystack checkout. Please try again.',
        );
        return;
      }

      window.location.assign(payload.authorization_url);
    } catch {
      setFormError('Network error starting checkout. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeStepIndex = orderReference ? 2 : 1;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <div className="mb-4">
        <Link
          to="/collection"
          className="inline-flex min-h-11 items-center gap-1.5 text-xs text-muted transition-opacity hover:text-ink"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
          <span>Continue shopping</span>
        </Link>
      </div>

      <div className="mb-6">
        <Wordmark variant="header" tone="dark" />
      </div>

      <ol
        aria-label="Checkout progress"
        className="flex flex-wrap items-center gap-3 border-b border-line pb-3.5 text-xs"
      >
        {CHECKOUT_STEPS.map((step, idx) => (
          <li key={step} className="flex items-center gap-3">
            <span
              className={
                idx === activeStepIndex
                  ? 'font-medium text-ink underline underline-offset-4'
                  : 'text-muted'
              }
            >
              {step}
            </span>
            {idx < CHECKOUT_STEPS.length - 1 && (
              <span aria-hidden="true" className="text-muted">
                /
              </span>
            )}
          </li>
        ))}
      </ol>

      {orderReference ? (
        <section
          aria-label="Order confirmation"
          className="mt-10 space-y-6 text-left"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="font-[family-name:var(--font-display)] text-2xl font-normal leading-[1.15] text-ink">
              {isOrderConfirmed
                ? 'Order confirmed'
                : orderData?.resolution_required ||
                    normalizedOrderStatus === 'resolution_required'
                  ? 'Studio review required'
                  : normalizedOrderStatus === 'cancelled' ||
                      normalizedOrderStatus === 'failed' ||
                      normalizedOrderStatus === 'expired'
                    ? 'Order not completed'
                    : 'Confirming your order'}
            </h1>
            <span className="text-xs font-medium uppercase tracking-[0.14em] tabular-nums text-muted">
              {orderReference}
            </span>
          </div>

          {orderLoading && !orderData && (
            <div className="border border-line bg-surface-alt p-5 text-xs leading-[1.5] text-muted">
              Verifying payment confirmation with the studio server...
            </div>
          )}

          {orderError && (
            <div
              role="alert"
              className="space-y-4 border border-line bg-surface-alt p-5 text-sm leading-[1.5] text-ink"
            >
              <p>{orderError}</p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => fetchOrderStatus(orderReference)}
                  className="btn-press inline-flex min-h-11 items-center justify-center border border-line bg-surface px-5 py-2.5 text-xs font-medium text-ink cursor-pointer"
                >
                  Retry lookup
                </button>
                <Link
                  to="/checkout"
                  className="btn-press inline-flex min-h-11 items-center justify-center bg-ink px-5 py-2.5 text-xs font-medium text-surface"
                >
                  Return to checkout
                </Link>
              </div>
            </div>
          )}

          {orderData && (
            <>
              {isOrderConfirmed && (
                <div className="border border-ink bg-surface-alt p-5 space-y-2 text-sm leading-[1.5] text-ink">
                  <p className="font-medium">
                    Payment verified. These pieces are marked Sold and remain
                    in the archive.
                  </p>
                  {formatTimestamp(orderData.paid_at) && (
                    <p className="text-xs text-muted">
                      Confirmed on {formatTimestamp(orderData.paid_at)}
                    </p>
                  )}
                  <p className="text-xs text-muted">
                    Shipping dispatch is coordinated directly with the studio.
                  </p>
                </div>
              )}

              {(orderData.resolution_required ||
                normalizedOrderStatus === 'resolution_required') && (
                <div
                  role="alert"
                  className="border border-ink bg-surface-alt p-5 space-y-2 text-sm leading-[1.5] text-ink"
                >
                  <p className="font-medium">
                    This payment requires manual studio review.
                  </p>
                  <p className="text-xs text-muted">
                    A one-of-one garment may have been claimed simultaneously or
                    the payment amount did not match the order total. Quote{' '}
                    <span className="font-medium text-ink">
                      {orderData.order_reference}
                    </span>{' '}
                    when contacting support.
                  </p>
                </div>
              )}

              {normalizedOrderStatus === 'pending' &&
                !orderData.resolution_required && (
                  <div className="border border-line bg-surface-alt p-5 space-y-3 text-sm leading-[1.5] text-ink">
                    <p className="font-medium">
                      Awaiting verified Paystack webhook confirmation.
                    </p>
                    <p className="text-xs text-muted">
                      Orders are confirmed only after Paystack verifies payment
                      with our server.
                      {formatTimestamp(orderData.reserved_until)
                        ? ` Hold active until ${formatTimestamp(orderData.reserved_until)}.`
                        : ''}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => fetchOrderStatus(orderReference)}
                        disabled={orderLoading}
                        className="btn-press inline-flex min-h-11 items-center justify-center bg-ink px-5 py-2.5 text-xs font-medium text-surface disabled:opacity-60 cursor-pointer"
                      >
                        {orderLoading ? 'Checking...' : 'Refresh order status'}
                      </button>
                      {pollCount > 0 && (
                        <span className="text-xs text-muted tabular-nums">
                          Auto-checking ({pollCount}/12)
                        </span>
                      )}
                    </div>
                  </div>
                )}

              {(normalizedOrderStatus === 'cancelled' ||
                normalizedOrderStatus === 'failed' ||
                normalizedOrderStatus === 'expired') && (
                <div className="border border-line bg-surface-alt p-5 space-y-3 text-sm leading-[1.5] text-ink">
                  <p>
                    This order is {normalizedOrderStatus}. Any unclaimed
                    garments have been released back to the catalog.
                  </p>
                  <Link
                    to="/collection"
                    className="btn-press inline-flex min-h-11 items-center justify-center bg-ink px-5 py-2.5 text-xs font-medium text-surface"
                  >
                    Browse available pieces
                  </Link>
                </div>
              )}

              {orderData.items.length > 0 && (
                <div className="border-t border-line pt-5">
                  <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-muted">
                    Order items ({String(orderData.items.length).padStart(2, '0')})
                  </h2>
                  <ul className="mt-3 divide-y divide-line border-t border-line">
                    {orderData.items.map((item, idx) => (
                      <li
                        key={`${item.product_id || item.name}-${idx}`}
                        className="flex items-start gap-4 py-4"
                      >
                        {item.image_url ? (
                          <div className="w-14 shrink-0 bg-surface-alt">
                            <FadeImage
                              src={item.image_url}
                              alt={item.name}
                              aspectClassName="aspect-[3/4]"
                              eager
                            />
                          </div>
                        ) : (
                          <div className="aspect-[3/4] w-14 shrink-0 bg-surface-alt" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-[family-name:var(--font-display)] text-sm font-normal text-ink">
                            {item.name}
                          </p>
                          {isOrderConfirmed && (
                            <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                              Sold
                            </p>
                          )}
                          <p className="mt-1 text-xs text-muted">
                            Condition: {item.condition}
                          </p>
                        </div>
                        <span className="text-xs font-normal tabular-nums text-ink whitespace-nowrap">
                          {formatNaira(item.price_naira)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-2 border-t border-line pt-4 space-y-2 text-xs">
                    <div className="flex items-baseline justify-between text-muted">
                      <span>Shipping</span>
                      <span>Confirmed with studio</span>
                    </div>
                    <div className="flex items-baseline justify-between pt-2 border-t border-line text-sm font-medium text-ink">
                      <span>Total</span>
                      <span className="tabular-nums">
                        {formatNaira(orderData.amount_ngn)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="border-t border-line pt-6 space-y-2 text-xs leading-[1.5] text-muted">
                <p>
                  Need help with delivery or payment? Email{' '}
                  <span className="text-ink">{SUPPORT_EMAIL_PLACEHOLDER}</span>{' '}
                  or reach us via{' '}
                  <span className="text-ink">
                    {SUPPORT_CHANNEL_PLACEHOLDER}
                  </span>
                  .
                </p>
                <div className="flex flex-wrap gap-4 pt-1">
                  <Link
                    to="/shipping-policy"
                    className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink"
                  >
                    Shipping policy
                  </Link>
                  <Link
                    to="/refund-policy"
                    className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink"
                  >
                    Refund policy
                  </Link>
                  <Link
                    to="/collection"
                    className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink"
                  >
                    Browse all pieces
                  </Link>
                </div>
              </div>
            </>
          )}
        </section>
      ) : (
        <div className="mt-10 space-y-10">
          <section aria-label="Order summary">
            <h1 className="font-[family-name:var(--font-display)] text-2xl font-normal leading-[1.15] text-ink text-left">
              Checkout ({String(checkoutItems.length).padStart(2, '0')})
            </h1>

            {isWinningBidCheckout && winningLot && (
              <div className="animate-panel-enter mt-5 border border-ink bg-surface-alt p-4 text-left">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="bg-ink px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-surface">
                    Payment Due
                  </span>
                  {winningLot.ownPaymentDueAt && (
                    <span className="text-xs font-medium tabular-nums text-ink">
                      Pay within{' '}
                      {formatContestCountdown(
                        Date.parse(winningLot.ownPaymentDueAt) - nowMs,
                      )}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs leading-[1.5] text-muted">
                  Completing checkout for your winning bid of{' '}
                  <span className="font-medium tabular-nums text-ink">
                    {formatNaira(checkoutTotalNaira)}
                  </span>
                  .
                </p>
              </div>
            )}

            {!isWinningBidCheckout && mergedUnavailable.length > 0 && (
              <div
                role="alert"
                className="mt-5 border border-ink bg-surface-alt p-4 text-left"
              >
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-ink">
                  Unavailable pieces in your bag
                </p>
                <p className="mt-1 text-xs leading-[1.5] text-muted">
                  One-of-one garments that have sold, are held in another
                  checkout, or are in an active bidding lot cannot be paid for
                  from the bag.
                </p>
                <ul className="mt-3 divide-y divide-line border-t border-line">
                  {mergedUnavailable.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between gap-4 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-ink">{entry.name}</p>
                        <p className="text-[11px] uppercase tracking-[0.12em] text-muted">
                          {entry.reason === 'reserved'
                            ? 'Reserved in active checkout'
                            : entry.reason === 'bidding'
                              ? 'Bidding required'
                              : 'Sold'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveUnavailable(entry.id)}
                        className="inline-flex min-h-11 shrink-0 items-center px-2 text-xs font-medium text-ink underline underline-offset-4 hover:opacity-70 cursor-pointer"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {checkoutItems.length === 0 ? (
              <div className="mt-4">
                <p className="text-sm font-normal leading-[1.5] text-muted text-left">
                  Your bag has no available pieces. Add a one-of-one garment
                  before claiming or checking out.
                </p>
                <div className="mt-6">
                  <Link
                    to="/collection"
                    className="btn-press inline-flex min-h-12 items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface transition-opacity duration-150 hover:opacity-85"
                  >
                    Browse all pieces
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <ul className="mt-5 divide-y divide-line border-t border-line">
                  {checkoutItems.map((item) => (
                    <li key={item.id} className="flex items-start gap-4 py-4">
                      <Link
                        to={`/product/${item.slug}`}
                        className="relative w-14 shrink-0 bg-surface-alt"
                      >
                        <FadeImage
                          src={item.imageUrl}
                          alt={item.name}
                          aspectClassName="aspect-[3/4]"
                          eager
                        />
                      </Link>
                      <div className="flex-1 min-w-0 text-left">
                        <Link
                          to={`/product/${item.slug}`}
                          className="font-[family-name:var(--font-display)] text-sm font-normal text-ink leading-snug hover:underline underline-offset-4"
                        >
                          {item.name}
                        </Link>
                        <p className="mt-1 text-xs text-muted">
                          Size: {item.size ?? 'One of one'}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          Condition: {item.condition}
                        </p>
                        {!isWinningBidCheckout && (
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            className="mt-2 inline-flex min-h-11 items-center text-xs font-normal text-muted underline underline-offset-4 transition-opacity duration-150 hover:text-ink cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <span className="text-xs font-normal tabular-nums text-ink whitespace-nowrap">
                        {formatNaira(
                          isWinningBidCheckout
                            ? checkoutTotalNaira
                            : item.priceNaira,
                        )}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 border-t border-line pt-4 space-y-2.5 text-xs">
                  <div className="flex items-baseline justify-between text-muted">
                    <span>{isWinningBidCheckout ? 'Winning bid' : 'Subtotal'}</span>
                    <span className="tabular-nums text-ink">
                      {formatNaira(checkoutTotalNaira)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between text-muted">
                    <span>Shipping</span>
                    <span>Confirmed with studio</span>
                  </div>
                  <div className="flex items-baseline justify-between pt-3 border-t border-line text-sm font-medium text-ink">
                    <span>Total</span>
                    <span className="tabular-nums">
                      {formatNaira(checkoutTotalNaira)}
                    </span>
                  </div>
                </div>

                {/* Paystack NGN checkout form */}
                <form
                  onSubmit={handleCheckoutSubmit}
                  className="mt-8 border-t border-line pt-6 space-y-5 text-left"
                >
                  <div>
                    <h2 className="font-[family-name:var(--font-display)] text-lg font-normal leading-[1.15] text-ink">
                      Pay with Paystack
                    </h2>
                    <p className="mt-1.5 text-xs font-normal leading-[1.5] text-muted">
                      Enter your delivery details to hold your one-of-one pieces
                      for 15 minutes and pay securely in NGN via card, bank
                      transfer, or USSD.
                    </p>
                  </div>

                  {formError && (
                    <p
                      role="alert"
                      className="border border-ink bg-surface-alt px-4 py-3 text-xs leading-[1.5] text-ink"
                    >
                      {formError}
                    </p>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="checkout-name"
                        className="block text-xs font-medium text-ink"
                      >
                        Full name
                      </label>
                      <input
                        id="checkout-name"
                        type="text"
                        required
                        minLength={2}
                        maxLength={120}
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Chidi Okafor"
                        className="mt-1.5 min-h-11 w-full border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-email"
                        className="block text-xs font-medium text-ink"
                      >
                        Email address
                      </label>
                      <input
                        id="checkout-email"
                        type="email"
                        required
                        maxLength={160}
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="mt-1.5 min-h-11 w-full border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-phone"
                        className="block text-xs font-medium text-ink"
                      >
                        Phone number
                      </label>
                      <input
                        id="checkout-phone"
                        type="tel"
                        required
                        minLength={7}
                        maxLength={25}
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+234 800 000 0000"
                        className="mt-1.5 min-h-11 w-full border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="checkout-zone"
                        className="block text-xs font-medium text-ink"
                      >
                        Delivery zone
                      </label>
                      <select
                        id="checkout-zone"
                        value={deliveryZone}
                        onChange={(e) => setDeliveryZone(e.target.value)}
                        className="mt-1.5 min-h-11 w-full border border-line bg-surface px-3.5 py-2.5 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                      >
                        {DELIVERY_ZONES.map((zone) => (
                          <option key={zone.value} value={zone.value}>
                            {zone.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="checkout-address"
                        className="block text-xs font-medium text-ink"
                      >
                        Delivery street address &amp; landmark
                      </label>
                      <textarea
                        id="checkout-address"
                        required
                        minLength={5}
                        maxLength={400}
                        rows={2}
                        autoComplete="street-address"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="Street number, estate or area, nearest landmark"
                        className="mt-1.5 w-full border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={
                      isSubmitting ||
                      checkoutItems.length === 0 ||
                      (!isWinningBidCheckout && mergedUnavailable.length > 0)
                    }
                    className="btn-press inline-flex min-h-12 w-full items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface transition-opacity duration-150 hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmitting
                      ? 'Reserving & connecting to Paystack...'
                      : `Pay with Paystack (${formatNaira(checkoutTotalNaira)})`}
                  </button>

                  <p className="text-xs leading-[1.5] text-muted">
                    By continuing, you agree to our{' '}
                    <Link
                      to="/terms"
                      className="underline underline-offset-4 hover:text-ink"
                    >
                      Terms &amp; conditions
                    </Link>
                    ,{' '}
                    <Link
                      to="/shipping-policy"
                      className="underline underline-offset-4 hover:text-ink"
                    >
                      Shipping policy
                    </Link>
                    , and{' '}
                    <Link
                      to="/refund-policy"
                      className="underline underline-offset-4 hover:text-ink"
                    >
                      Refund policy
                    </Link>
                    . Support: {SUPPORT_EMAIL_PLACEHOLDER} ·{' '}
                    {SUPPORT_CHANNEL_PLACEHOLDER}.
                  </p>
                </form>

                {/* Secondary manual studio claim option */}
                {!isWinningBidCheckout && (
                  <div className="mt-8 border-t border-line pt-6 space-y-4 text-left">
                    <h2 className="font-[family-name:var(--font-display)] text-base font-normal leading-[1.15] text-ink">
                      Prefer to claim via WhatsApp?
                    </h2>
                    <p className="text-xs font-normal leading-[1.5] text-muted">
                      Reserve these one-of-one garments directly with the
                      studio. Your selected piece names, conditions, and Naira
                      total will be pre-filled.
                    </p>
                    <a
                      href={buildWhatsAppClaimUrl(items)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-press inline-flex min-h-12 w-full items-center justify-center border border-line bg-surface px-6 py-3 text-sm font-medium text-ink transition-opacity duration-150 hover:opacity-80"
                    >
                      Claim via WhatsApp ({formatNaira(totalNaira)})
                    </a>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
