import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
      <p className="text-xs text-muted">404</p>
      <h1 className="mt-2 font-[family-name:var(--font-display)] text-3xl font-semibold leading-[1.1] tracking-tight text-ink">
        Page not found
      </h1>
      <p className="mt-3 text-sm leading-[1.5] text-muted text-left">
        The link you followed may be out of date. Browse the curated archive to
        find available pieces.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          to="/collection"
          className="btn-press inline-flex min-h-12 items-center justify-center bg-ink px-6 py-3 text-sm font-medium text-surface"
        >
          Browse all pieces
        </Link>
        <Link
          to="/"
          className="btn-press inline-flex min-h-12 items-center justify-center border border-ink bg-surface px-6 py-3 text-sm font-medium text-ink"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}
