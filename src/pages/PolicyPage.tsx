import { Link } from 'react-router-dom';
import { POLICY_PLACEHOLDER_COPY } from '../lib/constants';

interface PolicyPageProps {
  title: string;
}

export function PolicyPage({ title }: PolicyPageProps) {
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

      <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-normal leading-[1.1] tracking-tight text-ink text-left">
        {title}
      </h1>

      <div className="mt-6">
        <p className="text-sm font-normal leading-[1.5] text-muted text-left">
          {POLICY_PLACEHOLDER_COPY}
        </p>
      </div>
    </div>
  );
}
