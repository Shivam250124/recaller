import * as React from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/forms/Button';
import { Badge } from '@/components/data-display/Badge';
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
  const [attemptTarget, setAttemptTarget] = React.useState<RecordAttemptTarget | null>(null);

  if (isLoading || !queue) {
    return <PageSkeleton />;
  }

  const effectiveMode = modeOverride ?? queue.workloadMode;
  const view = computeEffectiveQueue(queue, modeOverride, showAllDue);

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
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">Today&apos;s Queue</h1>
          <p className="mt-1 text-sm text-text-muted">
            {queue.localDate} ({queue.timezone}) &middot; {view.completedCount} of{' '}
            {view.plannedTotal} planned done
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface p-2">
          <label htmlFor="today-mode" className="text-xs font-medium text-text-muted">
            Today only:
          </label>
          <select
            id="today-mode"
            value={effectiveMode}
            onChange={(e) => setModeOverride(e.target.value as WorkloadMode)}
            className="h-8 rounded border border-border bg-surface px-2 text-xs font-medium text-text"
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
              Save as my default
            </Button>
          )}
        </div>
      </div>

      {/* Due & Overdue */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-text">Due &amp; Overdue ({queue.dueCount})</h2>
          {queue.dueCount > view.visibleDue.length && (
            <div className="flex items-center gap-2 text-xs text-text-muted">
              <span>
                showing {view.visibleDue.length} of {queue.dueCount}
              </span>
              <Button size="sm" variant="ghost" onClick={() => setShowAllDue(true)}>
                Show all
              </Button>
            </div>
          )}
        </div>

        {view.visibleDue.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface p-4 text-sm text-text-muted">
            No due reviews right now.
          </p>
        ) : (
          <div className="space-y-2.5">
            {view.visibleDue.map((item) => (
              <div
                key={item.questionId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/app/questions/${item.questionId}`}
                      className="text-sm font-semibold text-text hover:text-primary hover:underline"
                    >
                      {item.externalId ? `${item.externalId}. ` : ''}
                      {item.title}
                    </Link>
                    <Badge variant={item.isOverdue ? 'danger' : 'warning'}>
                      {formatDueLabel(item.dueAt, queue.timezone)}
                    </Badge>
                    {item.canonicalUrl && (
                      <a
                        href={item.canonicalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${item.title} on LeetCode`}
                        className="text-text-muted hover:text-primary"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {item.roadmaps.map((rm) => (
                      <Badge key={`${rm.roadmapId}-${rm.topicId}`} variant="neutral">
                        {rm.roadmapName} &middot; {rm.topicName}
                      </Badge>
                    ))}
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
            ))}
          </div>
        )}
      </section>

      {/* New Questions */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-text">
          New Questions ({view.visibleNew.length})
        </h2>
        {view.visibleNew.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface p-4 text-sm text-text-muted">
            No new questions suggested for this mode today.
          </p>
        ) : (
          <div className="space-y-2.5">
            {view.visibleNew.map((item) => (
              <div
                key={item.questionId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/app/questions/${item.questionId}`}
                      className="text-sm font-semibold text-text hover:text-primary hover:underline"
                    >
                      {item.externalId ? `${item.externalId}. ` : ''}
                      {item.title}
                    </Link>
                    <Badge variant="primary">New</Badge>
                    {item.canonicalUrl && (
                      <a
                        href={item.canonicalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${item.title} on LeetCode`}
                        className="text-text-muted hover:text-primary"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {item.roadmaps.map((rm) => (
                      <Badge key={`${rm.roadmapId}-${rm.topicId}`} variant="neutral">
                        {rm.roadmapName} &middot; {rm.topicName}
                      </Badge>
                    ))}
                  </div>
                </div>

                <Button
                  size="sm"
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
            ))}
          </div>
        )}
      </section>

      {/* Bare Minimum (Collapsed) */}
      <details className="rounded-lg border border-border bg-surface p-4">
        <summary className="cursor-pointer text-sm font-semibold text-text">
          Bare Minimum subset (
          {view.bareMinimumDue.length > 0
            ? `${view.bareMinimumDue.length} due`
            : view.bareMinimumNew
              ? '1 new question'
              : '0 items'}
          )
        </summary>
        <div className="mt-3 space-y-2 text-sm">
          {view.bareMinimumDue.length === 0 && !view.bareMinimumNew ? (
            <p className="text-text-muted">Nothing scheduled — well done.</p>
          ) : (
            <>
              {view.bareMinimumDue.map((d) => (
                <div key={d.questionId} className="flex items-center justify-between">
                  <span>{d.title}</span>
                  <span className="text-xs text-text-muted">
                    {formatDueLabel(d.dueAt, queue.timezone)}
                  </span>
                </div>
              ))}
              {view.bareMinimumNew && (
                <div className="flex items-center justify-between">
                  <span>{view.bareMinimumNew.title}</span>
                  <Badge variant="primary">New</Badge>
                </div>
              )}
            </>
          )}
        </div>
      </details>

      {/* Completed Today */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-text">
          Completed Today ({queue.completedToday.length})
        </h2>
        {queue.completedToday.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface p-4 text-sm text-text-muted">
            No reviews completed today yet.
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
            {queue.completedToday.map((c) => (
              <li
                key={c.reviewId}
                className="flex flex-wrap items-center justify-between gap-2 p-3"
              >
                <div className="flex items-center gap-2">
                  <Link
                    to={`/app/questions/${c.questionId}`}
                    className="text-sm font-medium text-text hover:underline"
                  >
                    {c.title}
                  </Link>
                  <Badge variant={c.rating >= 3 ? 'success' : 'warning'}>
                    {ratingIntToLabel(c.rating)}
                  </Badge>
                </div>
                <span className="text-xs text-text-muted">
                  {formatInUserTimezone(c.reviewedAt, queue.timezone, 'HH:mm')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <RecordAttemptDialog
        target={attemptTarget}
        timezone={queue.timezone}
        onClose={() => setAttemptTarget(null)}
      />
    </div>
  );
}
