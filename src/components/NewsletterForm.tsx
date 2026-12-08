import { useId, useState, type FormEvent } from 'react';
import { normalizeEmail } from '../lib/input';

interface NewsletterFormProps {
  tone?: 'light' | 'dark';
  buttonStyle?: 'primary' | 'secondary';
}

export function NewsletterForm({
  tone = 'light',
  buttonStyle = 'primary',
}: NewsletterFormProps) {
  const inputId = useId();
  const errorId = useId();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const isDarkSurface = tone === 'dark';

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    const normalized = normalizeEmail(email);

    if (!normalized) {
      setError('Enter your email address, such as name@example.com.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalized)) {
      setError('Include an @ and domain, such as name@example.com.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    setEmail(normalized);

    window.setTimeout(() => {
      setIsSubmitting(false);
      setSubmitted(true);
      setEmail('');
    }, 180);
  };

  if (submitted) {
    return (
      <div
        role="status"
        className={`border-t py-3 text-left text-xs ${
          isDarkSurface
            ? 'border-hairline-dark text-footer-text'
            : 'border-line text-ink'
        }`}
      >
        Thank you, you are on the list for new drops.
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full text-left">
      <label
        htmlFor={inputId}
        className={`block text-xs font-medium mb-2 ${
          isDarkSurface ? 'text-footer-text' : 'text-ink'
        }`}
      >
        Email address
      </label>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          id={inputId}
          type="email"
          value={email}
          disabled={isSubmitting}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError('');
          }}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? errorId : undefined}
          className={`min-h-12 w-full sm:flex-1 border px-3.5 py-3 text-sm focus:outline-none ${
            isDarkSurface
              ? 'border-hairline-dark bg-footer-bg text-footer-text focus:border-footer-text'
              : 'border-line bg-surface text-ink focus:border-ink'
          }`}
        />

        {error && (
          <p
            id={errorId}
            role="alert"
            className={`text-xs sm:max-w-[220px] shrink-0 ${
              isDarkSurface ? 'text-footer-text' : 'text-ink'
            }`}
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className={`inline-flex min-h-12 shrink-0 items-center justify-center px-6 py-3 text-sm font-medium transition-opacity duration-150 ${
            isSubmitting ? 'opacity-65 cursor-wait' : 'hover:opacity-85 cursor-pointer'
          } ${
            isDarkSurface
              ? 'bg-surface text-ink'
              : buttonStyle === 'primary'
                ? 'bg-ink text-surface'
                : 'border border-ink bg-surface text-ink'
          }`}
        >
          {isSubmitting ? 'Joining...' : 'Join the list'}
        </button>
      </div>
    </form>
  );
}
