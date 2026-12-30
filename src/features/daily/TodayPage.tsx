import * as React from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Play,
  Plus,
  RefreshCw,
  Tag,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/forms/Button';
import { Badge } from '@/components/data-display/Badge';
import { PageHeader } from '@/components/data-display/PageHeader';
import { SectionCard } from '@/components/data-display/SectionCard';
import { EmptyState } from '@/components/data-display/EmptyState';
import { ProgressBar } from '@/components/data-display/ProgressBar';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { useToast } from '@/components/feedback/ToastProvider';
import { formatDueLabel, formatInUserTimezone } from '@/lib/datetime';
import { getUserErrorMessage } from '@/lib/errors';
import {
  detectQuestionPlatform,
  formatNumberedQuestionTitle,
  resolveQuestionDisplayTitle,
  resolveQuestionDisplayUrl,
} from '@/lib/validation';
import { useSession } from '@/features/auth/useSession';
import { ratingIntToLabel } from '@/features/reviews/ratingAdapter';
import {
  RecordAttemptDialog,
  type RecordAttemptTarget,
} from '@/features/reviews/RecordAttemptDialog';
import { useSaveDefaultWorkloadMode } from '@/features/settings/hooks';
import { cn } from '@/lib/utils';
import { CelebrationModal, type CelebrationKind } from './CelebrationModal';
import { useDailyQueue } from './hooks';
import { computeEffectiveQueue } from './queueLogic';

type ActiveBucket = 'review' | 'new' | 'bare_minimum';

export function TodayPage() {
  const { user } = useSession();
  const { data: queue, isLoading } = useDailyQueue();
  const saveDefaultMode = useSaveDefaultWorkloadMode();
  const { pushToast } = useToast();

  const [activeBucket, setActiveBucket] = React.useState<ActiveBucket | null>(null);
  const [showAllDue, setShowAllDue] = React.useState(false);
  const [attemptTarget, setAttemptTarget] = React.useState<RecordAttemptTarget | null>(null);
  const [celebration, setCelebration] = React.useState<CelebrationKind | null>(null);

  const prevCompletedRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (!queue || activeBucket !== null) return;
    if (queue.workloadMode === 'bare_minimum') {
      setActiveBucket('bare_minimum');
    } else if (queue.dueCount === 0 && queue.newItems.length > 0) {
      setActiveBucket('new');
    } else {
      setActiveBucket('review');
    }
  }, [queue, activeBucket]);

  // Celebration trigger: only when completedCount increases during this session, at most once per day
  React.useEffect(() => {
    if (!queue || !user?.id) return;

    const fullView = computeEffectiveQueue(queue, null, false);
    const currentCompleted = fullView.completedCount;

    if (prevCompletedRef.current === null) {
      prevCompletedRef.current = currentCompleted;
      return;
    }

    if (currentCompleted <= prevCompletedRef.current) {
      return;
    }

    prevCompletedRef.current = currentCompleted;

    const bareMinKey = `recallr:celebrated:bare_min:${user.id}:${queue.localDate}`;
    const fullGoalKey = `recallr:celebrated:full_goal:${user.id}:${queue.localDate}`;

    const isFullGoalDone =
      fullView.visibleDue.length === 0 && fullView.visibleNew.length === 0 && currentCompleted > 0;
    const isBareMinDone =
      fullView.bareMinimumTotal > 0 && fullView.bareMinimumCompleted >= fullView.bareMinimumTotal;

    if (isFullGoalDone && !localStorage.getItem(fullGoalKey)) {
      localStorage.setItem(fullGoalKey, '1');
      localStorage.setItem(bareMinKey, '1');
      setCelebration('full_goal');
    } else if (isBareMinDone && !localStorage.getItem(bareMinKey)) {
      localStorage.setItem(bareMinKey, '1');
      setCelebration('bare_minimum');
    }
  }, [queue, user?.id]);

  if (isLoading || !queue) {
    return <PageSkeleton />;
  }

  const currentBucket: ActiveBucket = activeBucket ?? 'review';
  const modeOverride = currentBucket === 'bare_minimum' ? 'bare_minimum' : null;
  const view = computeEffectiveQueue(queue, modeOverride, showAllDue);
  const bareMinRemaining = view.bareMinimumDue.length + view.bareMinimumNewItems.length;

  const formattedDate = format(new Date(`${queue.localDate}T12:00:00`), 'EEE, MMM d');

  const handleSetDefaultBareMin = async () => {
    try {
      await saveDefaultMode.mutateAsync('bare_minimum');
      pushToast({ title: 'Bare Minimum saved as default mode', variant: 'success' });
    } catch (err) {
      pushToast({ title: getUserErrorMessage(err), variant: 'danger' });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Today's Tasks"
        subtitle="Questions for revision and new practice"
        actions={
          <div className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-text-secondary shadow-card">
            <CalendarDays className="h-3.5 w-3.5 text-primary-dark" strokeWidth={1.8} />
            <span>{formattedDate}</span>
          </div>
        }
      />

      {queue.workloadMode === 'bare_minimum' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary-border bg-primary-subtle px-4 py-2.5 text-xs text-heading">
          <span>
            <strong>Bare Minimum Mode</strong> is enabled in your Settings (2 revisions + 1 new
            question daily target).
          </span>
          <Link to="/app/settings" className="font-semibold text-primary-dark hover:underline">
            Change in Settings
          </Link>
        </div>
      )}

      {/* Daily Progress Summary */}
      <SectionCard>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-heading">
            {view.completedCount} of {view.plannedTotal} tasks completed today
          </span>
          <span className="text-xs font-medium text-success-dark">
            {view.plannedTotal > 0
              ? `${Math.round((view.completedCount / view.plannedTotal) * 100)}%`
              : '0%'}
          </span>
        </div>
        <ProgressBar
          value={view.completedCount}
          max={view.plannedTotal}
          label="Daily progress"
          tone="success"
          className="mt-2.5"
        />
      </SectionCard>

      {/* 3 Primary Task Cards */}
      <div className="space-y-3">
        {/* 1. Review */}
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-surface px-5 py-4 shadow-card transition-all duration-150',
            currentBucket === 'review'
              ? 'border-primary-border ring-1 ring-primary/25'
              : 'border-border',
          )}
        >
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-light text-primary-dark">
              <RefreshCw className="h-5 w-5" strokeWidth={1.8} />
            </div>
            <div>
              <h2 className="text-[16px] font-semibold text-heading">Review</h2>
              <p className="text-[13px] text-text-secondary">
                Revise due questions (limit {queue.maxReviewsPerDay}/day)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-8 min-w-[32px] items-center justify-center rounded-full bg-surface-muted px-2.5 text-sm font-semibold text-heading">
              {view.visibleDue.length}
            </span>
            <Button size="sm" onClick={() => setActiveBucket('review')}>
              <Play className="h-3.5 w-3.5" strokeWidth={2} />
              Start
            </Button>
          </div>
        </div>

        {/* 2. New Questions */}
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-surface px-5 py-4 shadow-card transition-all duration-150',
            currentBucket === 'new'
              ? 'border-primary-border ring-1 ring-primary/25'
              : 'border-border',
          )}
        >
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-bg-secondary text-heading">
              <Plus className="h-5 w-5" strokeWidth={2} />
            </div>
            <div>
              <h2 className="text-[16px] font-semibold text-heading">New Questions</h2>
              <p className="text-[13px] text-text-secondary">
                Practice new questions from your roadmap ({view.newDoneToday}/{queue.maxNewPerDay}{' '}
                done today)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-8 min-w-[32px] items-center justify-center rounded-full bg-surface-muted px-2.5 text-sm font-semibold text-heading">
              {view.visibleNew.length}
            </span>
            <Button size="sm" onClick={() => setActiveBucket('new')}>
              <Play className="h-3.5 w-3.5" strokeWidth={2} />
              Start
            </Button>
          </div>
        </div>

        {/* 3. Bare Minimum (subtle saffron-tinted card) */}
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-primary-subtle px-5 py-4 shadow-card transition-all duration-150',
            currentBucket === 'bare_minimum'
              ? 'border-primary ring-1 ring-primary/30'
              : 'border-primary-border',
          )}
        >
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-light text-primary-dark">
              <Zap className="h-5 w-5" strokeWidth={1.8} />
            </div>
            <div>
              <h2 className="text-[16px] font-semibold text-heading">Bare Minimum</h2>
              <p className="text-[13px] text-text-secondary">
                Your minimum goal for today ({view.bareMinimumCompleted}/{view.bareMinimumTotal}{' '}
                Completed)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-8 min-w-[32px] items-center justify-center rounded-full bg-surface px-2.5 text-sm font-semibold text-heading">
              {bareMinRemaining}
            </span>
            <Button size="sm" onClick={() => setActiveBucket('bare_minimum')}>
              <Play className="h-3.5 w-3.5" strokeWidth={2} />
              Start
            </Button>
          </div>
        </div>
      </div>

      {/* Active Queue List */}
      {currentBucket === 'review' && (
        <SectionCard
          title={`Due for Revision (${view.visibleDue.length})`}
          subtitle="Questions scheduled by spaced repetition"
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
              tone="success"
              icon={<CheckCircle2 className="h-5 w-5" strokeWidth={1.8} />}
              title="You're all caught up!"
              description="No questions are waiting for revision right now."
            />
          ) : (
            <div className="divide-y divide-border-light">
              {view.visibleDue.map((item) => {
                const primaryRoadmap = item.roadmaps[0];
                const displayTitle = resolveQuestionDisplayTitle({
                  title: item.title,
                  customTitle: primaryRoadmap?.customTitle,
                });
                const displayHeading = formatNumberedQuestionTitle({
                  title: item.title,
                  customTitle: primaryRoadmap?.customTitle,
                  roadmapNumber: primaryRoadmap?.roadmapNumber ?? null,
                });
                const displayUrl = resolveQuestionDisplayUrl({
                  canonicalUrl: item.canonicalUrl,
                  customUrl: primaryRoadmap?.customUrl,
                });
                const platform = detectQuestionPlatform(displayUrl);
                const tags = primaryRoadmap?.tags ?? [];

                return (
                  <div
                    key={item.questionId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/app/questions/${item.questionId}`}
                          className="text-sm font-semibold text-heading hover:text-primary-dark hover:underline"
                        >
                          {displayHeading}
                        </Link>
                        {displayUrl && (
                          <a
                            href={displayUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${displayTitle} on ${platform === 'geeksforgeeks' ? 'GeeksforGeeks' : 'LeetCode'}`}
                            className="inline-flex items-center gap-1 rounded border border-border bg-bg px-1.5 py-0.5 text-[11px] font-medium text-text-secondary transition-colors hover:border-primary-border hover:text-primary-dark"
                          >
                            <span>{platform === 'geeksforgeeks' ? 'GFG' : 'LC'}</span>
                            <ExternalLink className="h-3 w-3" strokeWidth={1.8} />
                          </a>
                        )}
                        <Badge variant="primary">
                          <Clock className="h-3 w-3" strokeWidth={1.8} />
                          {formatDueLabel(item.dueAt, queue.timezone)}
                        </Badge>
                      </div>
                      {primaryRoadmap && (
                        <p className="text-xs text-text-secondary">
                          {primaryRoadmap.topicName} · {primaryRoadmap.roadmapName}
                          {item.roadmaps.length > 1 ? ` (+${item.roadmaps.length - 1})` : ''}
                        </p>
                      )}
                      {tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {tags.map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center gap-1 rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] font-medium text-text-secondary"
                            >
                              <Tag className="h-2.5 w-2.5" />
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <Button
                      size="sm"
                      onClick={() =>
                        setAttemptTarget({
                          questionId: item.questionId,
                          progressId: item.progressId,
                          title: displayTitle,
                          canonicalUrl: displayUrl,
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
      )}

      {currentBucket === 'new' && (
        <SectionCard
          title={`New Questions (${view.visibleNew.length})`}
          subtitle="Practice new problems from your active roadmaps"
        >
          {view.visibleNew.length === 0 ? (
            <EmptyState
              tone="success"
              icon={<CheckCircle2 className="h-5 w-5" strokeWidth={1.8} />}
              title="You've completed your planned new questions."
              description="Open a roadmap to practice additional questions anytime."
            />
          ) : (
            <div className="divide-y divide-border-light">
              {view.visibleNew.map((item) => {
                const primaryRoadmap = item.roadmaps[0];
                const displayTitle = resolveQuestionDisplayTitle({
                  title: item.title,
                  customTitle: primaryRoadmap?.customTitle,
                });
                const displayHeading = formatNumberedQuestionTitle({
                  title: item.title,
                  customTitle: primaryRoadmap?.customTitle,
                  roadmapNumber: primaryRoadmap?.roadmapNumber ?? null,
                });
                const displayUrl = resolveQuestionDisplayUrl({
                  canonicalUrl: item.canonicalUrl,
                  customUrl: primaryRoadmap?.customUrl,
                });
                const platform = detectQuestionPlatform(displayUrl);
                const tags = primaryRoadmap?.tags ?? [];

                return (
                  <div
                    key={item.questionId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/app/questions/${item.questionId}`}
                          className="text-sm font-semibold text-heading hover:text-primary-dark hover:underline"
                        >
                          {displayHeading}
                        </Link>
                        {displayUrl && (
                          <a
                            href={displayUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${displayTitle} on ${platform === 'geeksforgeeks' ? 'GeeksforGeeks' : 'LeetCode'}`}
                            className="inline-flex items-center gap-1 rounded border border-border bg-bg px-1.5 py-0.5 text-[11px] font-medium text-text-secondary transition-colors hover:border-primary-border hover:text-primary-dark"
                          >
                            <span>{platform === 'geeksforgeeks' ? 'GFG' : 'LC'}</span>
                            <ExternalLink className="h-3 w-3" strokeWidth={1.8} />
                          </a>
                        )}
                        <Badge variant="neutral">New</Badge>
                      </div>
                      {primaryRoadmap && (
                        <p className="text-xs text-text-secondary">
                          {primaryRoadmap.topicName} · {primaryRoadmap.roadmapName}
                          {item.roadmaps.length > 1 ? ` (+${item.roadmaps.length - 1})` : ''}
                        </p>
                      )}
                      {tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {tags.map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center gap-1 rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] font-medium text-text-secondary"
                            >
                              <Tag className="h-2.5 w-2.5" />
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <Button
                      size="sm"
                      onClick={() =>
                        setAttemptTarget({
                          questionId: item.questionId,
                          progressId: null,
                          title: displayTitle,
                          canonicalUrl: displayUrl,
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
      )}

      {currentBucket === 'bare_minimum' && (
        <SectionCard
          title={`Bare Minimum (${view.bareMinimumCompleted}/${view.bareMinimumTotal} Completed)`}
          subtitle="Your minimum goal for today — up to 2 revisions + 1 new question."
          actions={
            queue.workloadMode !== 'bare_minimum' ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={handleSetDefaultBareMin}
                disabled={saveDefaultMode.isPending}
              >
                Save as default
              </Button>
            ) : undefined
          }
        >
          <ProgressBar
            value={view.bareMinimumCompleted}
            max={view.bareMinimumTotal}
            tone="success"
            label="Bare Minimum progress"
            className="mb-4"
          />

          {view.bareMinimumNewUnavailable && (
            <p className="mb-3 rounded-sm border border-primary-border bg-primary-subtle px-3 py-2 text-xs text-primary-dark">
              No eligible new questions are available in your active roadmaps — showing your due
              revisions.
            </p>
          )}

          {bareMinRemaining === 0 ? (
            <EmptyState
              tone="success"
              icon={<CheckCircle2 className="h-5 w-5" strokeWidth={1.8} />}
              title={
                view.bareMinimumTotal > 0
                  ? 'Bare Minimum goal completed!'
                  : 'Nothing scheduled — well done.'
              }
              description={
                view.bareMinimumTotal > 0
                  ? 'Even on a busy day, you made progress. Keep the consistency going!'
                  : 'You have no due reviews or pending new questions right now.'
              }
            />
          ) : (
            <div className="divide-y divide-border-light">
              {view.bareMinimumDue.map((item) => {
                const primaryRoadmap = item.roadmaps[0];
                const displayTitle = resolveQuestionDisplayTitle({
                  title: item.title,
                  customTitle: primaryRoadmap?.customTitle,
                });
                const displayHeading = formatNumberedQuestionTitle({
                  title: item.title,
                  customTitle: primaryRoadmap?.customTitle,
                  roadmapNumber: primaryRoadmap?.roadmapNumber ?? null,
                });
                const displayUrl = resolveQuestionDisplayUrl({
                  canonicalUrl: item.canonicalUrl,
                  customUrl: primaryRoadmap?.customUrl,
                });
                const platform = detectQuestionPlatform(displayUrl);

                return (
                  <div
                    key={item.questionId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="primary">Revision</Badge>
                      <Link
                        to={`/app/questions/${item.questionId}`}
                        className="text-sm font-semibold text-heading hover:text-primary-dark hover:underline"
                      >
                        {displayHeading}
                      </Link>
                      {displayUrl && (
                        <a
                          href={displayUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${displayTitle} on ${platform === 'geeksforgeeks' ? 'GeeksforGeeks' : 'LeetCode'}`}
                          className="inline-flex items-center gap-1 rounded border border-border bg-bg px-1.5 py-0.5 text-[11px] font-medium text-text-secondary hover:border-primary-border hover:text-primary-dark"
                        >
                          <span>{platform === 'geeksforgeeks' ? 'GFG' : 'LC'}</span>
                          <ExternalLink className="h-3 w-3" strokeWidth={1.8} />
                        </a>
                      )}
                      <span className="text-xs text-text-secondary">
                        {formatDueLabel(item.dueAt, queue.timezone)}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      onClick={() =>
                        setAttemptTarget({
                          questionId: item.questionId,
                          progressId: item.progressId,
                          title: displayTitle,
                          canonicalUrl: displayUrl,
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

              {view.bareMinimumNewItems.map((item) => {
                const primaryRoadmap = item.roadmaps[0];
                const displayTitle = resolveQuestionDisplayTitle({
                  title: item.title,
                  customTitle: primaryRoadmap?.customTitle,
                });
                const displayHeading = formatNumberedQuestionTitle({
                  title: item.title,
                  customTitle: primaryRoadmap?.customTitle,
                  roadmapNumber: primaryRoadmap?.roadmapNumber ?? null,
                });
                const displayUrl = resolveQuestionDisplayUrl({
                  canonicalUrl: item.canonicalUrl,
                  customUrl: primaryRoadmap?.customUrl,
                });
                const platform = detectQuestionPlatform(displayUrl);

                return (
                  <div
                    key={item.questionId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="neutral">New</Badge>
                      <Link
                        to={`/app/questions/${item.questionId}`}
                        className="text-sm font-semibold text-heading hover:text-primary-dark hover:underline"
                      >
                        {displayHeading}
                      </Link>
                      {displayUrl && (
                        <a
                          href={displayUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${displayTitle} on ${platform === 'geeksforgeeks' ? 'GeeksforGeeks' : 'LeetCode'}`}
                          className="inline-flex items-center gap-1 rounded border border-border bg-bg px-1.5 py-0.5 text-[11px] font-medium text-text-secondary hover:border-primary-border hover:text-primary-dark"
                        >
                          <span>{platform === 'geeksforgeeks' ? 'GFG' : 'LC'}</span>
                          <ExternalLink className="h-3 w-3" strokeWidth={1.8} />
                        </a>
                      )}
                    </div>
                    <Button
                      size="sm"
                      onClick={() =>
                        setAttemptTarget({
                          questionId: item.questionId,
                          progressId: null,
                          title: displayTitle,
                          canonicalUrl: displayUrl,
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
      )}

      {/* Completed Today */}
      {queue.completedToday.length > 0 && (
        <SectionCard title={`Completed Today (${queue.completedToday.length})`}>
          <ul className="space-y-2">
            {queue.completedToday.map((c) => {
              const primaryRoadmap = c.roadmaps?.[0];
              const displayHeading = formatNumberedQuestionTitle({
                title: c.title,
                customTitle: primaryRoadmap?.customTitle,
                roadmapNumber: primaryRoadmap?.roadmapNumber ?? null,
              });
              return (
                <li
                  key={c.reviewId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-success-border bg-success-subtle px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-success" strokeWidth={2} />
                    <Link
                      to={`/app/questions/${c.questionId}`}
                      className="text-sm font-medium text-heading hover:text-success-dark hover:underline"
                    >
                      {displayHeading}
                    </Link>
                    <Badge variant={c.rating >= 3 ? 'success' : 'warning'}>
                      {ratingIntToLabel(c.rating)}
                    </Badge>
                  </div>
                  <span className="text-xs text-text-secondary">
                    {formatInUserTimezone(c.reviewedAt, queue.timezone, 'HH:mm')}
                  </span>
                </li>
              );
            })}
          </ul>
        </SectionCard>
      )}

      <RecordAttemptDialog
        target={attemptTarget}
        timezone={queue.timezone}
        onClose={() => setAttemptTarget(null)}
      />

      <CelebrationModal
        kind={celebration}
        completedCount={view.completedCount}
        onClose={() => setCelebration(null)}
      />
    </div>
  );
}
