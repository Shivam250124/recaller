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
            <CalendarDays className="h-3.5 w-3.5 text-primary" strokeWidth={1.8} />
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

  return (
    <div className="space-y-6">
      {/* Top Greeting + Date Pill */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-heading">Hi {displayName}</h1>
          <p className="mt-1 text-sm text-text-secondary">Keep learning, stay consistent!</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-text-secondary shadow-card">
          <CalendarDays className="h-3.5 w-3.5 text-text-secondary" strokeWidth={1.8} />
          <span>{formattedDate}</span>
        </div>
      </div>

      {/* 4 Compact Metric Cards */}
      <section aria-label="Progress overview" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Day Streak"
          value={analytics?.currentStreak ?? 0}
          icon={<Zap className="h-5 w-5" strokeWidth={1.8} />}
          iconBgClass="bg-warning-bg text-warning"
        />
        <MetricCard
          label="Total Questions"
          value={totalQuestions}
          icon={<BookOpen className="h-5 w-5" strokeWidth={1.8} />}
          iconBgClass="bg-info-bg text-info"
        />
        <MetricCard
          label="Solved"
          value={solvedQuestions}
          icon={<CheckCircle2 className="h-5 w-5" strokeWidth={1.8} />}
          iconBgClass="bg-success-bg text-success"
        />
        <MetricCard
          label="Overall Progress"
          value={`${overallProgress}%`}
          icon={<TrendingUp className="h-5 w-5" strokeWidth={1.8} />}
          iconBgClass="bg-primary-light text-primary"
        />
      </section>

      {/* Continue Your DSA Journey Hero Card */}
      <section className="relative overflow-hidden rounded-lg border border-primary-border bg-gradient-to-r from-[#EEF0FF] via-[#F4F5FF] to-[#E8EBFF] p-6 shadow-card sm:p-7">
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
                  <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
                </Button>
              </Link>
            </div>
          </div>

          {/* Clean geometric laptop + books vector illustration */}
          <svg
            aria-hidden="true"
            viewBox="0 0 240 130"
            className="hidden h-32 w-56 shrink-0 md:block"
          >
            {/* Soft shadow base */}
            <ellipse cx="120" cy="116" rx="100" ry="6" fill="#C7D2FE" opacity="0.6" />
            {/* Potted plant */}
            <rect x="28" y="90" width="18" height="22" rx="3" fill="#6366F1" opacity="0.7" />
            <path d="M37,90 C28,74 22,68 28,60 C34,68 37,76 37,90 Z" fill="#818CF8" />
            <path d="M37,90 C46,72 52,66 46,58 C40,66 37,76 37,90 Z" fill="#6366F1" />
            {/* Laptop screen */}
            <rect x="74" y="24" width="96" height="66" rx="6" fill="#4338CA" />
            <rect x="79" y="29" width="86" height="54" rx="3" fill="#EEF0FF" />
            {/* Code symbol </> */}
            <text
              x="122"
              y="62"
              textAnchor="middle"
              fill="#5145E5"
              fontSize="22"
              fontWeight="700"
              fontFamily="monospace"
            >
              &lt;/&gt;
            </text>
            {/* Laptop base */}
            <path d="M62,92 L182,92 L190,104 L54,104 Z" fill="#818CF8" />
            <rect x="108" y="95" width="28" height="3" rx="1.5" fill="#EEF0FF" />
            {/* Stacked books */}
            <rect x="184" y="84" width="38" height="9" rx="2" fill="#4338CA" />
            <rect x="187" y="75" width="32" height="9" rx="2" fill="#6366F1" />
            <rect x="182" y="93" width="42" height="11" rx="2" fill="#818CF8" />
          </svg>
        </div>
      </section>
    </div>
  );
}
