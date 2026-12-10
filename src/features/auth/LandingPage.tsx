import { Link, Navigate } from 'react-router-dom';
import { Brain, CalendarCheck, Layers, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/forms/Button';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { useSession } from './useSession';

export function LandingPage() {
  const { session, isLoading } = useSession();

  if (isLoading) {
    return <PageSkeleton />;
  }

  if (session) {
    return <Navigate to="/app" replace />;
  }

  return (
    <div className="min-h-screen bg-bg text-text">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold text-text">
            <Brain className="h-6 w-6 text-primary-dark" aria-hidden="true" />
            <span>Recallr</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/login">
              <Button variant="ghost">Log in</Button>
            </Link>
            <Link to="/signup">
              <Button>Get started</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <section className="max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight text-text sm:text-4xl">
            Stop forgetting solved DSA problems.
          </h1>
          <p className="mt-4 text-base text-text-muted sm:text-lg">
            Recallr is a private spaced-repetition manager for your coding interview roadmaps.
            Import any problem list, rate how well you recalled it, and let FSRS schedule your daily
            revision queue.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/signup">
              <Button size="lg">Create free account</Button>
            </Link>
            <Link to="/login">
              <Button size="lg" variant="secondary">
                Sign in
              </Button>
            </Link>
          </div>
        </section>

        <section className="mt-16 grid gap-6 sm:grid-cols-3" aria-label="Key capabilities">
          <div className="rounded-lg border border-border bg-surface p-6">
            <Layers className="h-6 w-6 text-primary" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-text">Custom & Imported Roadmaps</h2>
            <p className="mt-2 text-sm text-text-muted">
              Paste Markdown, numbered lists, or LeetCode URLs and edit everything in a live preview
              before saving.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-6">
            <CalendarCheck className="h-6 w-6 text-primary" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-text">FSRS-Powered Daily Queue</h2>
            <p className="mt-2 text-sm text-text-muted">
              Server-computed FSRS intervals adapt to your recall ratings with Standard, Light, and
              Bare Minimum workload modes.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface p-6">
            <ShieldCheck className="h-6 w-6 text-primary" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-text">Private by Default</h2>
            <p className="mt-2 text-sm text-text-muted">
              Row-level security isolates every learner&apos;s roadmaps, progress, notes, and review
              history.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
