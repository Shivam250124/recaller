import { Link } from 'react-router-dom';
import { Flame, Plus, Upload } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/forms/Button';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { useDailyQueue } from '@/features/daily/hooks';
import { useAnalytics } from '@/features/analytics/hooks';
import { useRoadmaps } from '@/features/roadmaps/hooks';

export function DashboardPage() {
  const { data: roadmaps, isLoading: roadmapsLoading } = useRoadmaps();
  const { data: queue, isLoading: queueLoading } = useDailyQueue();
  const { data: analytics, isLoading: analyticsLoading } = useAnalytics('7d', null);

  if (roadmapsLoading || queueLoading || analyticsLoading) {
    return <PageSkeleton />;
  }

  if (!roadmaps || roadmaps.length === 0) {
    return (
      <div className="mx-auto my-8 max-w-lg rounded-lg border border-border bg-surface p-8 text-center">
        <h1 className="text-2xl font-bold text-text">Welcome to Recallr</h1>
        <p className="mt-2 text-sm text-text-muted">
          Create your first DSA roadmap or import a problem list to start scheduling daily
          revisions.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/app/roadmaps/new">
            <Button>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create your first roadmap
            </Button>
          </Link>
          <Link to="/app/roadmaps/new">
            <Button variant="secondary">
              <Upload className="h-4 w-4" aria-hidden="true" />
              Import from a list
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const dueCount = queue?.dueCount ?? 0;
  const overdueCount = queue?.overdueCount ?? 0;
  const newSuggested = Math.min(queue?.newItems.length ?? 0, queue?.maxNewPerDay ?? 5);
  const completedToday = queue?.completedToday.length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-text">Dashboard</h1>
        <div className="flex flex-wrap gap-2">
          <Link to="/app/roadmaps/new">
            <Button variant="secondary" size="sm">
              Create / import roadmap
            </Button>
          </Link>
          <Link to="/app/today">
            <Button size="sm">Start today&apos;s queue</Button>
          </Link>
        </div>
      </div>

      {/* Today's Summary */}
      <section aria-label="Today's summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          to="/app/today"
          className="rounded-lg border border-border bg-surface p-4 transition-colors hover:border-primary/60"
        >
          <p className="text-xs text-text-muted">Due now</p>
          <p className="mt-1 text-2xl font-bold text-text">{dueCount}</p>
        </Link>
        <Link
          to="/app/today"
          className="rounded-lg border border-border bg-surface p-4 transition-colors hover:border-primary/60"
        >
          <p className="text-xs text-text-muted">Overdue</p>
          <p className="mt-1 text-2xl font-bold text-danger">{overdueCount}</p>
        </Link>
        <Link
          to="/app/today"
          className="rounded-lg border border-border bg-surface p-4 transition-colors hover:border-primary/60"
        >
          <p className="text-xs text-text-muted">New suggested</p>
          <p className="mt-1 text-2xl font-bold text-primary">{newSuggested}</p>
        </Link>
        <Link
          to="/app/today"
          className="rounded-lg border border-border bg-surface p-4 transition-colors hover:border-primary/60"
        >
          <p className="text-xs text-text-muted">Completed today</p>
          <p className="mt-1 text-2xl font-bold text-success">{completedToday}</p>
        </Link>
      </section>

      {/* Streak & Weekly Activity */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-lg border border-border bg-surface p-5">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-warning" aria-hidden="true" />
            <h2 className="text-base font-semibold text-text">Activity streak</h2>
          </div>
          <p
            className="mt-1 text-xs text-text-muted"
            title="A local calendar day qualifies when you complete at least one initial solve or review."
          >
            Qualifies with at least 1 solve or review per local day
          </p>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-text-muted">Current streak</p>
              <p className="mt-1 text-2xl font-bold text-text">{analytics?.currentStreak ?? 0}d</p>
            </div>
            <div>
              <p className="text-xs text-text-muted">Longest streak</p>
              <p className="mt-1 text-2xl font-bold text-text">{analytics?.longestStreak ?? 0}d</p>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-surface p-5 lg:col-span-2">
          <h2 className="text-base font-semibold text-text">Weekly activity</h2>
          <div className="mt-3 h-40 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.weeklyActivity ?? []}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" name="Events" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <details className="mt-2">
            <summary className="cursor-pointer text-xs font-medium text-primary">
              View weekly table
            </summary>
            <table className="mt-2 w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-text-muted">
                  <th className="py-1">Date</th>
                  <th className="py-1">Events</th>
                </tr>
              </thead>
              <tbody>
                {(analytics?.weeklyActivity ?? []).map((w) => (
                  <tr key={w.date} className="border-b border-border/50">
                    <td className="py-1">{w.date}</td>
                    <td className="py-1">{w.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>
      </div>

      {/* Roadmap Progress & Cards */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-text">Your roadmaps</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {roadmaps
            .filter((r) => !r.is_archived)
            .map((rm) => {
              const pct =
                rm.totalQuestions > 0
                  ? Math.round((rm.solvedQuestions / rm.totalQuestions) * 100)
                  : 0;
              return (
                <div
                  key={rm.id}
                  className="flex flex-col justify-between rounded-lg border border-border bg-surface p-5"
                >
                  <div>
                    <h3 className="text-base font-semibold text-text">{rm.name}</h3>
                    <p className="mt-1 text-xs text-text-muted">
                      {rm.totalQuestions === 0
                        ? 'No questions yet'
                        : `Solved ${rm.solvedQuestions} of ${rm.totalQuestions} questions in this roadmap`}
                    </p>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <div className="mt-4 flex justify-end">
                    <Link to={`/app/roadmaps/${rm.id}`}>
                      <Button size="sm" variant="secondary">
                        Continue
                      </Button>
                    </Link>
                  </div>
                </div>
              );
            })}
        </div>
      </section>
    </div>
  );
}
