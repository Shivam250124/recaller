import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Map,
  Plus,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/forms/Button';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { MetricCard } from '@/components/data-display/MetricCard';
import { EmptyState } from '@/components/data-display/EmptyState';
import { SectionCard } from '@/components/data-display/SectionCard';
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
  const formattedDate = queue?.localDate
    ? format(new Date(`${queue.localDate}T12:00:00`), 'EEE, MMM d')
    : format(new Date(), 'EEE, MMM d');

  if (!roadmaps || roadmaps.length === 0) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-heading">Hi {displayName}</h1>
            <p className="mt-1 text-sm text-text-secondary">Keep learning, stay consistent!</p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-secondary shadow-card">
            <CalendarDays className="h-3.5 w-3.5 text-primary-dark" strokeWidth={1.8} />
            <span>{formattedDate}</span>
          </div>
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

  const weeklyEvents = analytics?.weeklyActivity ?? [];
  const hasRecentActivity = weeklyEvents.some((d) => d.count > 0);

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-heading">Hi {displayName}</h1>
          <p className="mt-1 text-sm text-text-secondary">Keep learning, stay consistent!</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-text-secondary shadow-card">
          <CalendarDays className="h-3.5 w-3.5 text-primary-dark" strokeWidth={1.8} />
          <span>{formattedDate}</span>
        </div>
      </div>

      {/* 4 Compact Metric Cards */}
      <section aria-label="Progress overview" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Day Streak"
          value={analytics?.currentStreak ?? 0}
          icon={<Zap className="h-5 w-5" strokeWidth={1.8} />}
          iconBgClass="bg-primary-light text-primary-dark"
        />
        <MetricCard
          label="Total Questions"
          value={totalQuestions}
          icon={<BookOpen className="h-5 w-5" strokeWidth={1.8} />}
          iconBgClass="bg-bg-secondary text-heading"
        />
        <MetricCard
          label="Solved"
          value={solvedQuestions}
          icon={<CheckCircle2 className="h-5 w-5" strokeWidth={1.8} />}
          iconBgClass="bg-success-bg text-success-dark"
        />
        <MetricCard
          label="Overall Progress"
          value={`${overallProgress}%`}
          icon={<TrendingUp className="h-5 w-5" strokeWidth={1.8} />}
          iconBgClass="bg-success-bg text-success-dark"
        />
      </section>

      {/* Continue Your DSA Journey Hero Card */}
      <section className="relative overflow-hidden rounded-lg border border-primary-border bg-gradient-to-r from-[#FFF6E5] via-[#FFFCF6] to-[#FCECCB] p-6 shadow-card sm:p-7">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-md space-y-3">
            <h2 className="text-xl font-bold text-heading">Continue Your DSA Journey</h2>
            <p className="text-sm leading-relaxed text-text-secondary">
              Revise due questions, solve new ones and stay on track with your roadmap.
            </p>
            <div className="pt-1">
              <Link to="/app/today">
                <Button size="lg">
                  Go to Today
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </Button>
              </Link>
            </div>
          </div>

          {/* Warm saffron & charcoal laptop + books SVG illustration */}
          <svg
            aria-hidden="true"
            viewBox="0 0 240 130"
            className="hidden h-32 w-56 shrink-0 md:block"
          >
            <ellipse cx="120" cy="116" rx="100" ry="6" fill="#EFD5A7" opacity="0.65" />
            <rect x="28" y="90" width="18" height="22" rx="3" fill="#A85D12" opacity="0.75" />
            <path d="M37,90 C28,74 22,68 28,60 C34,68 37,76 37,90 Z" fill="#347653" />
            <path d="M37,90 C46,72 52,66 46,58 C40,66 37,76 37,90 Z" fill="#286143" />
            <rect x="74" y="24" width="96" height="66" rx="6" fill="#453D34" />
            <rect x="79" y="29" width="86" height="54" rx="3" fill="#FFF6E5" />
            <text
              x="122"
              y="62"
              textAnchor="middle"
              fill="#A85D12"
              fontSize="22"
              fontWeight="700"
              fontFamily="monospace"
            >
              &lt;/&gt;
            </text>
            <path d="M62,92 L182,92 L190,104 L54,104 Z" fill="#D99024" />
            <rect x="108" y="95" width="28" height="3" rx="1.5" fill="#FFF6E5" />
            <rect x="184" y="84" width="38" height="9" rx="2" fill="#347653" />
            <rect x="187" y="75" width="32" height="9" rx="2" fill="#D99024" />
            <rect x="182" y="93" width="42" height="11" rx="2" fill="#A85D12" />
          </svg>
        </div>
      </section>

      {/* Recent Activity (only when real activity exists) */}
      {hasRecentActivity && (
        <SectionCard title="Recent 7-Day Activity" subtitle="Completed solves and revisions">
          <div className="grid grid-cols-7 gap-2">
            {weeklyEvents.map((day) => (
              <div
                key={day.date}
                className="flex flex-col items-center rounded-sm border border-border-light bg-bg px-2 py-2.5 text-center"
              >
                <span className="text-[11px] text-text-muted">{day.date.slice(5)}</span>
                <span className="mt-1 text-sm font-semibold text-heading">{day.count}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      )}
    </div>
  );
}
