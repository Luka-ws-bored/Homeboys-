import { useEffect, useState, type FormEvent } from 'react';
import { useWishlist } from '../context/WishlistContext';

interface WishlistAlertFormProps {
  productId: string;
  onSaved?: () => void;
  onCancel?: () => void;
  compact?: boolean;
}

export function WishlistAlertForm({
  productId,
  onSaved,
  onCancel,
  compact = false,
}: WishlistAlertFormProps) {
  const { alertsByProductId, savedContact, registerAlert } = useWishlist();
  const existing = alertsByProductId[productId];

  const [email, setEmail] = useState(
    () => existing?.email ?? savedContact.email ?? '',
  );
  const [instagram, setInstagram] = useState(() => {
    const raw = existing?.instagram ?? savedContact.instagram ?? '';
    return raw ? `@${raw.replace(/^@/, '')}` : '';
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setEmail(existing.email ?? '');
      setInstagram(existing.instagram ? `@${existing.instagram.replace(/^@/, '')}` : '');
    }
  }, [existing]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    const result = await registerAlert(productId, { email, instagram });
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    onSaved?.();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`animate-panel-enter border border-line bg-surface-alt text-left ${
        compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'
      }`}
    >
      <div>
        <p className="text-xs font-medium text-ink">
          Wishlist alert contact
        </p>
        <p className="mt-0.5 text-[11px] leading-[1.45] text-muted">
          Add an email or Instagram handle to be notified if another buyer
          contests this piece or when it sells.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`alert-email-${productId}`}
            className="block text-[11px] font-medium text-ink"
          >
            Email (optional)
          </label>
          <input
            id={`alert-email-${productId}`}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1 min-h-11 w-full border border-line bg-surface px-3 py-2 text-xs text-ink placeholder:text-muted focus:border-ink focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor={`alert-ig-${productId}`}
            className="block text-[11px] font-medium text-ink"
          >
            Instagram (optional)
          </label>
          <input
            id={`alert-ig-${productId}`}
            type="text"
            value={instagram}
            onChange={(e) => setInstagram(e.target.value)}
            placeholder="@handle"
            className="mt-1 min-h-11 w-full border border-line bg-surface px-3 py-2 text-xs text-ink placeholder:text-muted focus:border-ink focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="text-[11px] leading-[1.4] text-ink">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-11 items-center justify-center bg-ink px-4 py-2 text-xs font-medium text-surface transition-opacity duration-150 hover:opacity-85 disabled:opacity-50 cursor-pointer"
        >
          {submitting
            ? 'Saving alert...'
            : existing?.registered
              ? 'Update alert'
              : 'Save alert'}
        </button>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-11 items-center justify-center px-3 py-2 text-xs font-normal text-muted transition-opacity duration-150 hover:text-ink cursor-pointer"
          >
            Not now
          </button>
        )}
      </div>
    </form>
  );
}
