import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FadeImage } from '../components/FadeImage';
import { Wordmark } from '../components/Wordmark';
import { useBag } from '../context/BagContext';
import { CONDITION_LABELS } from '../lib/constants';
import { formatNaira } from '../lib/money';
import { buildWhatsAppClaimUrl } from '../lib/whatsapp';

export type PaymentGateway = 'paystack' | 'flutterwave';

const CHECKOUT_STEPS = ['Bag', 'Claim or Pay', 'Confirm'] as const;

export function CheckoutPage() {
  const { items, totalKobo, removeItem } = useBag();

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

      {/* Stepper: one step at a time */}
      <ol
        aria-label="Checkout progress"
        className="flex flex-wrap items-center gap-3 border-b border-line pb-3.5 text-xs"
      >
        {CHECKOUT_STEPS.map((step, idx) => (
          <li key={step} className="flex items-center gap-3">
            <span
              className={
                idx === 1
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

      {/* Single-column checkout ready for WhatsApp claim now & Paystack/Flutterwave later */}
      <div className="mt-10 space-y-10">
        <section aria-label="Order summary">
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-normal leading-[1.1] tracking-tight text-ink text-left">
            Checkout ({String(items.length).padStart(2, '0')})
          </h1>

          {items.length === 0 ? (
            <div className="mt-4">
              <p className="text-sm font-normal leading-[1.5] text-muted text-left">
                Your bag is empty. Add a one-of-one garment before claiming or
                checking out.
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
                {items.map((item) => (
                  <li key={item.id} className="flex items-start gap-4 py-4">
                    <Link
                      to={`/product/${item.slug}`}
                      className="relative w-14 shrink-0 bg-surface-alt"
                    >
                      <FadeImage
                        src={item.images[0]}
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
                        Size: {item.size}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        Condition: {CONDITION_LABELS[item.condition]}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="mt-2 inline-flex min-h-11 items-center text-xs font-normal text-muted underline underline-offset-4 transition-opacity duration-150 hover:text-ink cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                    <span className="text-xs font-normal tabular-nums text-ink whitespace-nowrap">
                      {formatNaira(item.priceKobo)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 border-t border-line pt-4 space-y-2.5 text-xs">
                <div className="flex items-baseline justify-between text-muted">
                  <span>Subtotal</span>
                  <span className="tabular-nums text-ink">
                    {formatNaira(totalKobo)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between text-muted">
                  <span>Shipping</span>
                  <span>Confirmed with studio</span>
                </div>
                <div className="flex items-baseline justify-between pt-3 border-t border-line text-sm font-medium text-ink">
                  <span>Total</span>
                  <span className="tabular-nums">{formatNaira(totalKobo)}</span>
                </div>
              </div>

              <div className="mt-8 border-t border-line pt-6 space-y-6 text-left">
                <div>
                  <h2 className="font-[family-name:var(--font-display)] text-lg font-normal leading-[1.15] text-ink">
                    Claim via WhatsApp
                  </h2>
                  <p className="mt-2 text-sm font-normal leading-[1.5] text-muted">
                    Reserve these one-of-one garments directly with the studio.
                    Your selected piece names, conditions, and Naira total will
                    be pre-filled in WhatsApp.
                  </p>
                  <div className="mt-5">
                    <a
                      href={buildWhatsAppClaimUrl(items)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-press inline-flex min-h-12 w-full items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface transition-opacity duration-150 hover:opacity-85"
                    >
                      Claim via WhatsApp ({formatNaira(totalKobo)})
                    </a>
                  </div>
                </div>

                <div className="border-t border-line pt-6">
                  <h2 className="font-[family-name:var(--font-display)] text-base font-normal leading-[1.15] text-ink">
                    Card &amp; bank transfer
                  </h2>
                  <p className="mt-2 text-xs font-normal leading-[1.5] text-muted">
                    Paystack and Flutterwave instant checkout will connect here
                    next. Use Claim via WhatsApp above to hold your pieces now.
                  </p>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
