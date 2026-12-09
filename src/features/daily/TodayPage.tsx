import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/forms/Button';
import { Badge } from '@/components/data-display/Badge';
import { PageHeader } from '@/components/data-display/PageHeader';
import { SectionCard } from '@/components/data-display/SectionCard';
import { ProgressBar } from '@/components/data-display/ProgressBar';
import { EmptyState } from '@/components/data-display/EmptyState';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { useToast } from '@/components/feedback/ToastProvider';
import { formatDueLabel, formatInUserTimezone } from '@/lib/datetime';
import { getUserErrorMessage } from '@/lib/errors';
import { ratingIntToLabel } from '@/features/reviews/ratingAdapter';
import {
  RecordAttemptDialog,
  type RecordAttemptTarget,
} from '@/features/reviews/RecordAttemptDialog';
import { useSaveDefaultWorkloadMode } from '@/features/settings/hooks';
import type { WorkloadMode } from '@/types/domain';
import { useDailyQueue } from './hooks';
import { computeEffectiveQueue } from './queueLogic';

export function TodayPage() {
  const { data: queue, isLoading } = useDailyQueue();
  const saveDefaultMode = useSaveDefaultWorkloadMode();
  const { pushToast } = useToast();

  const [modeOverride, setModeOverride] = React.useState<WorkloadMode | null>(null);
  const [showAllDue, setShowAllDue] = React.useState(false);
  const [showBareMinPreview, setShowBareMinPreview] = React.useState(false);
  const [attemptTarget, setAttemptTarget] = React.useState<RecordAttemptTarget | null>(null);

  if (isLoading || !queue) {
    return <PageSkeleton />;
  }

  const effectiveMode = modeOverride ?? queue.workloadMode;
  const view = computeEffectiveQueue(queue, modeOverride, showAllDue);
  const isBareMinimum = effectiveMode === 'bare_minimum';

  const handleSaveDefault = async () => {
    try {
      await saveDefaultMode.mutateAsync(effectiveMode);
      setModeOverride(null);
      pushToast({ title: 'Default workload mode saved', variant: 'success' });
    } catch (err) {
      pushToast({ title: getUserErrorMessage(err), variant: 'danger' });
    }
  };

  return (
    <div className="space-y-6">
      {/* A. Page heading */}
      <PageHeader
        title="Today's Tasks"
        subtitle="Your daily revision and practice plan."
        actions={
          <div className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-secondary shadow-card">
            <CalendarDays className="h-3.5 w-3.5 text-primary" strokeWidth={1.8} />
            <span>
              {queue.localDate} · {queue.timezone}
            </span>
          </div>
        }
      />

      {/* B. Daily progress */}
      <SectionCard>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-primary" strokeWidth={1.8} />
            <span className="text-sm font-semibold text-heading">
              {view.completedCount} of {view.plannedTotal} tasks completed
            </span>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="today-mode" className="text-xs font-medium text-text-secondary">
              Today&apos;s pace:
            </label>
            <select
              id="today-mode"
              value={effectiveMode}
              onChange={(e) => setModeOverride(e.target.value as WorkloadMode)}
              className="h-8 rounded-sm border border-border bg-surface px-2.5 text-xs font-medium text-heading focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
            >
              <option value="standard">Standard</option>
              <option value="light">Light (50%)</option>
              <option value="bare_minimum">Bare Minimum</option>
            </select>
            {modeOverride && modeOverride !== queue.workloadMode && (
              <Button
                size="sm"
                variant="secondary"
                onClick={handleSaveDefault}
                disabled={saveDefaultMode.isPending}
              >
                Save as default
              </Button>
            )}
          </div>
        </div>
        <ProgressBar
          value={view.completedCount}
          max={view.plannedTotal}
          label="Daily tasks progress"
          className="mt-3"
        />
      </SectionCard>

      {/* C. Due for Revision */}
      <SectionCard
        title={`Due for Revision (${queue.dueCount})`}
        subtitle="Questions scheduled for spaced repetition review"
        actions={
          queue.dueCount > view.visibleDue.length ? (
            <div className="flex items-center gap-2 text-xs text-text-secondary">
              <span>
                Showing {view.visibleDue.length} of {queue.dueCount}
              </span>
              <Button size="sm" variant="ghost" onClick={() => setShowAllDue(true)}>
                Show all
              </Button>
            </div>
          ) : undefined
        }
      >
        {view.visibleDue.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-5 w-5" strokeWidth={1.8} />}
            title="You're all caught up!"
            description="No questions are waiting for revision right now."
          />
        ) : (
          <div className="divide-y divide-border-light">
            {view.visibleDue.map((item) => {
              const primaryRoadmap = item.roadmaps[0];
              return (
                <div
                  key={item.questionId}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <RefreshCw
                        className="h-4 w-4 shrink-0 text-primary"
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                      <Link
                        to={`/app/questions/${item.questionId}`}
                        className="text-sm font-semibold text-heading hover:text-primary hover:underline"
                      >
                        {item.externalId ? `${item.externalId}. ` : ''}
                        {item.title}
                      </Link>
                      {item.canonicalUrl && (
                        <a
                          href={item.canonicalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${item.title} on LeetCode`}
                          className="inline-flex items-center text-text-secondary transition-colors hover:text-primary"
                        >
                          <ExternalLink className="h-4 w-4" strokeWidth={1.8} />
                        </a>
                      )}
                      <Badge variant={item.isOverdue ? 'warning' : 'primary'}>
                        <Clock className="h-3 w-3" strokeWidth={1.8} />
                        {formatDueLabel(item.dueAt, queue.timezone)}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pl-6">
                      {primaryRoadmap && (
                        <span className="text-xs text-text-secondary">
                          {primaryRoadmap.topicName}
                          {item.roadmaps.length > 1
                            ? ` · +${item.roadmaps.length - 1} more`
                            : ` · ${primaryRoadmap.roadmapName}`}
                        </span>
                      )}
                    </div>
                  </div>

                  <Button
                    size="sm"
                    onClick={() =>
                      setAttemptTarget({
                        questionId: item.questionId,
                        progressId: item.progressId,
                        title: item.title,
                        canonicalUrl: item.canonicalUrl,
                        eventType: 'review',
                        stateVersion: item.stateVersion,
                      })
                    }
                  >
                    Record attempt
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* D. New Questions */}
      <SectionCard
        title={`New Questions (${view.visibleNew.length})`}
        subtitle="Fresh problems from your active roadmaps"
      >
        {view.visibleNew.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-5 w-5" strokeWidth={1.8} />}
            title="You've completed your planned new questions."
            description="Check your roadmap if you'd like to practice additional problems."
          />
        ) : (
          <div className="divide-y divide-border-light">
            {view.visibleNew.map((item) => {
              const primaryRoadmap = item.roadmaps[0];
              return (
                <div
                  key={item.questionId}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <BookOpen
                        className="h-4 w-4 shrink-0 text-text-secondary"
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                      <Link
                        to={`/app/questions/${item.questionId}`}
                        className="text-sm font-semibold text-heading hover:text-primary hover:underline"
                      >
                        {item.externalId ? `${item.externalId}. ` : ''}
                        {item.title}
                      </Link>
                      {item.canonicalUrl && (
                        <a
                          href={item.canonicalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${item.title} on LeetCode`}
                          className="inline-flex items-center text-text-secondary transition-colors hover:text-primary"
                        >
                          <ExternalLink className="h-4 w-4" strokeWidth={1.8} />
                        </a>
                      )}
                      <Badge variant="info">New</Badge>
                    </div>
                    {primaryRoadmap && (
                      <p className="pl-6 text-xs text-text-secondary">
                        {primaryRoadmap.topicName} · {primaryRoadmap.roadmapName}
                      </p>
                    )}
                  </div>

                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setAttemptTarget({
                        questionId: item.questionId,
                        progressId: null,
                        title: item.title,
                        canonicalUrl: item.canonicalUrl,
                        eventType: 'initial_solve',
                        stateVersion: null,
                      })
                    }
                  >
                    Record attempt
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* E. Bare Minimum */}
      <SectionCard className="border-primary-border bg-primary-light/30">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-primary-light text-primary">
              <Zap className="h-4 w-4" strokeWidth={1.8} />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-heading">Bare Minimum</h2>
              <p className="mt-0.5 text-xs text-text-secondary">
                Busy day? Complete a few priority tasks and keep your learning consistent.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={isBareMinimum ? 'primary' : 'secondary'}
              onClick={() => setModeOverride(isBareMinimum ? 'standard' : 'bare_minimum')}
            >
              {isBareMinimum ? 'Exit Bare Minimum' : 'Use Bare Minimum today'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label={
                showBareMinPreview ? 'Collapse Bare Minimum list' : 'Expand Bare Minimum list'
              }
              onClick={() => setShowBareMinPreview((v) => !v)}
            >
              {showBareMinPreview ? (
                <ChevronUp className="h-4 w-4" strokeWidth={1.8} />
              ) : (
                <ChevronDown className="h-4 w-4" strokeWidth={1.8} />
              )}
            </Button>
          </div>
        </div>

        {showBareMinPreview && (
          <div className="mt-4 space-y-2 border-t border-primary-border/60 pt-3 text-sm">
            {view.bareMinimumDue.length === 0 && !view.bareMinimumNew ? (
              <p className="text-xs text-text-secondary">Nothing scheduled — well done.</p>
            ) : (
              <>
                {view.bareMinimumDue.map((d) => (
                  <div key={d.questionId} className="flex items-center justify-between text-xs">
                    <span className="font-medium text-heading">{d.title}</span>
                    <span className="text-text-secondary">
                      {formatDueLabel(d.dueAt, queue.timezone)}
                    </span>
                  </div>
                ))}
                {view.bareMinimumNew && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-heading">{view.bareMinimumNew.title}</span>
                    <Badge variant="info">New</Badge>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </SectionCard>

      {/* Completed Today */}
      {queue.completedToday.length > 0 && (
        <SectionCard title={`Completed Today (${queue.completedToday.length})`}>
          <ul className="divide-y divide-border-light">
            {queue.completedToday.map((c) => (
              <li
                key={c.reviewId}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-success" strokeWidth={1.8} />
                  <Link
                    to={`/app/questions/${c.questionId}`}
                    className="text-sm font-medium text-heading hover:text-primary hover:underline"
                  >
                    {c.title}
                  </Link>
                  <Badge variant={c.rating >= 3 ? 'success' : 'warning'}>
                    {ratingIntToLabel(c.rating)}
                  </Badge>
                </div>
                <span className="text-xs text-text-subtle">
                  {formatInUserTimezone(c.reviewedAt, queue.timezone, 'HH:mm')}
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      <RecordAttemptDialog
        target={attemptTarget}
        timezone={queue.timezone}
        onClose={() => setAttemptTarget(null)}
      />
    </div>
  );
}
