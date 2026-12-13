import { Link } from 'react-router-dom';
import {
  POLICY_PLACEHOLDER_COPY,
  SUPPORT_CHANNEL_PLACEHOLDER,
  SUPPORT_EMAIL_PLACEHOLDER,
} from '../lib/constants';

interface PolicyPageProps {
  title: string;
}

export function PolicyPage({ title }: PolicyPageProps) {
  const isSupport = title.toLowerCase() === 'support';

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
      <nav aria-label="Breadcrumb" className="mb-4">
        <ol className="flex items-center gap-2 text-xs text-muted">
          <li>
            <Link
              to="/"
              className="inline-flex min-h-11 items-center hover:text-ink transition-opacity"
            >
              Home
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li className="text-ink py-2">{title}</li>
        </ol>
      </nav>

      <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-normal leading-[1.15] text-ink text-left">
        {title}
      </h1>

      <div className="mt-6 space-y-4">
        {isSupport ? (
          <div className="space-y-3 border border-line bg-surface-alt p-5 text-sm leading-[1.5] text-ink text-left">
            <p>Email: {SUPPORT_EMAIL_PLACEHOLDER}</p>
            <p>Studio channel: {SUPPORT_CHANNEL_PLACEHOLDER}</p>
            <p className="text-xs text-muted">{POLICY_PLACEHOLDER_COPY}</p>
          </div>
        ) : (
          <p className="text-sm font-normal leading-[1.5] text-muted text-left">
            {POLICY_PLACEHOLDER_COPY}
          </p>
        )}
      </div>
    </div>
  );
}
