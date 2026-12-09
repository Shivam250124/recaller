import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Map,
  Plus,
  TrendingUp,
} from 'lucide-react';
import { Button } from '@/components/forms/Button';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { MetricCard } from '@/components/data-display/MetricCard';
import { SectionCard } from '@/components/data-display/SectionCard';
import { ProgressBar } from '@/components/data-display/ProgressBar';
import { EmptyState } from '@/components/data-display/EmptyState';
import { useSession } from '@/features/auth/useSession';
import { useProfile } from '@/features/settings/hooks';
import { useDailyQueue } from '@/features/daily/hooks';
import { useAnalytics } from '@/features/analytics/hooks';
import { useRoadmaps } from '@/features/roadmaps/hooks';

export function DashboardPage() {
  const { user } = useSession();
  const { data: profile } = useProfile();
  const { data: roadmaps, isLoading: roadmapsLoading } = useRoadmaps();
  const { data: queue, isLoading: queueLoading } = useDailyQueue();
  const { data: analytics, isLoading: analyticsLoading } = useAnalytics('7d', null);

  if (roadmapsLoading || queueLoading || analyticsLoading) {
    return <PageSkeleton />;
  }

  const displayName = profile?.display_name?.trim() || user?.email?.split('@')[0] || 'Learner';

  if (!roadmaps || roadmaps.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-heading">
            Welcome, {displayName}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">Keep learning, stay consistent.</p>
        </div>

        <EmptyState
          icon={<Map className="h-5 w-5" strokeWidth={1.8} />}
          title="Create your first DSA roadmap"
          description="Build a structured roadmap from scratch or paste a problem list to start scheduling daily revisions."
          action={
            <Link to="/app/roadmaps/new">
              <Button>
                <Plus className="h-4 w-4" strokeWidth={1.8} />
                Create or import roadmap
              </Button>
            </Link>
          }
          className="py-12"
        />
      </div>
    );
  }

  const activeRoadmaps = roadmaps.filter((r) => !r.is_archived);
  const totalQuestions = activeRoadmaps.reduce((sum, r) => sum + r.totalQuestions, 0);
  const solvedQuestions = analytics?.uniqueSolved ?? 0;
  const totalSolvedMemberships = activeRoadmaps.reduce((sum, r) => sum + r.solvedQuestions, 0);
  const overallProgress =
    totalQuestions > 0 ? Math.round((totalSolvedMemberships / totalQuestions) * 100) : 0;

  const dueCount = queue?.dueCount ?? 0;
  const newSuggested = Math.min(queue?.newItems.length ?? 0, queue?.maxNewPerDay ?? 5);
  const weeklyEvents = analytics?.weeklyActivity ?? [];
  const hasRecentActivity = weeklyEvents.some((d) => d.count > 0);

  return (
    <div className="space-y-7">
      {/* A. Welcome section */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-heading">
            Welcome back, {displayName}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">Keep learning, stay consistent.</p>
        </div>
        {queue?.localDate && (
          <div className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-secondary shadow-card">
            <CalendarDays className="h-3.5 w-3.5 text-primary" strokeWidth={1.8} />
            <span>{queue.localDate}</span>
          </div>
        )}
      </div>

      {/* B. Progress overview cards */}
      <section aria-label="Progress overview" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Day Streak"
          value={`${analytics?.currentStreak ?? 0}d`}
          subtext={`Longest: ${analytics?.longestStreak ?? 0}d`}
          icon={<CalendarDays className="h-5 w-5" strokeWidth={1.8} />}
        />
        <MetricCard
          label="Total Questions"
          value={totalQuestions}
          subtext={`${activeRoadmaps.length} active roadmap${activeRoadmaps.length === 1 ? '' : 's'}`}
          icon={<BookOpen className="h-5 w-5" strokeWidth={1.8} />}
        />
        <MetricCard
          label="Solved Questions"
          value={solvedQuestions}
          subtext="Unique problems"
          icon={<CheckCircle2 className="h-5 w-5" strokeWidth={1.8} />}
        />
        <MetricCard
          label="Overall Progress"
          value={`${overallProgress}%`}
          subtext={`${totalSolvedMemberships} of ${totalQuestions} completed`}
          icon={<TrendingUp className="h-5 w-5" strokeWidth={1.8} />}
        />
      </section>

      {/* C. Continue learning section */}
      <section className="relative overflow-hidden rounded-lg border border-primary-border bg-surface p-6 shadow-card">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-primary-light/80"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl">
            <span className="inline-flex items-center rounded-full bg-primary-light px-2.5 py-0.5 text-xs font-medium text-primary">
              {dueCount} due · {newSuggested} new today
            </span>
            <h2 className="mt-2.5 text-lg font-semibold text-heading">Continue Your DSA Journey</h2>
            <p className="mt-1 text-sm text-text-secondary">
              Revise due questions, solve new ones and stay on track with your roadmap.
            </p>
          </div>
          <Link to="/app/today">
            <Button size="lg">
              Go to Today&apos;s Tasks
              <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
            </Button>
          </Link>
        </div>
      </section>

      {/* Active Roadmaps Summary */}
      <SectionCard
        title="Your Roadmaps"
        subtitle="Track completion across your active study plans"
        actions={
          <Link to="/app/roadmaps">
            <Button variant="ghost" size="sm">
              View all
            </Button>
          </Link>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {activeRoadmaps.map((rm) => {
            const pct =
              rm.totalQuestions > 0
                ? Math.round((rm.solvedQuestions / rm.totalQuestions) * 100)
                : 0;
            return (
              <Link
                key={rm.id}
                to={`/app/roadmaps/${rm.id}`}
                className="block rounded-md border border-border bg-surface p-4 transition-all duration-150 hover:border-primary-border hover:shadow-hover"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="truncate text-[15px] font-semibold text-heading">{rm.name}</h3>
                  <span className="text-xs font-semibold text-primary">{pct}%</span>
                </div>
                <p className="mt-1 text-xs text-text-secondary">
                  {rm.totalQuestions === 0
                    ? 'No questions yet'
                    : `${rm.solvedQuestions} of ${rm.totalQuestions} questions solved`}
                </p>
                <ProgressBar
                  value={rm.solvedQuestions}
                  max={rm.totalQuestions}
                  label={`${rm.name} progress`}
                  className="mt-3"
                />
              </Link>
            );
          })}
        </div>
      </SectionCard>

      {/* D. Optional recent activity (omitted if no activity data) */}
      {hasRecentActivity && (
        <SectionCard title="Recent 7-Day Activity" subtitle="Completed solves and revisions">
          <div className="grid grid-cols-7 gap-2">
            {weeklyEvents.map((day) => (
              <div
                key={day.date}
                className="flex flex-col items-center rounded-sm border border-border-light bg-bg px-2 py-2.5 text-center"
              >
                <span className="text-[11px] text-text-subtle">{day.date.slice(5)}</span>
                <span className="mt-1 text-sm font-semibold text-heading">{day.count}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      )}
    </div>
  );
}
