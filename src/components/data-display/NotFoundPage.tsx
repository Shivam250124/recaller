import { Link } from 'react-router-dom';
import { Button } from '@/components/forms/Button';

export function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-text-muted">404</p>
      <h1 className="mt-2 text-2xl font-bold text-text">We couldn&apos;t find that.</h1>
      <p className="mt-2 text-sm text-text-muted">
        The page or item you requested does not exist or is no longer available.
      </p>
      <div className="mt-6 flex gap-3">
        <Link to="/app">
          <Button>Go to dashboard</Button>
        </Link>
        <Link to="/app/today">
          <Button variant="secondary">Today&apos;s queue</Button>
        </Link>
      </div>
    </div>
  );
}
