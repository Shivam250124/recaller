import * as React from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Circle,
  CircleDot,
  ExternalLink,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/forms/Button';
import { Input } from '@/components/forms/Input';
import { Label } from '@/components/forms/Label';
import { Badge } from '@/components/data-display/Badge';
import { PageHeader } from '@/components/data-display/PageHeader';
import { ProgressBar } from '@/components/data-display/ProgressBar';
import { NotFoundPage } from '@/components/data-display/NotFoundPage';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { useToast } from '@/components/feedback/ToastProvider';
import { getUserErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import {
  RecordAttemptDialog,
  type RecordAttemptTarget,
} from '@/features/reviews/RecordAttemptDialog';
import { useUserSettings } from '@/features/settings/hooks';
import { useRoadmapDetail, useTopicMutations } from './hooks';
import { addQuestionFormSchema, topicFormSchema } from './schemas';

type TopicFormValues = z.infer<typeof topicFormSchema>;
type AddQuestionValues = z.infer<typeof addQuestionFormSchema>;

export function RoadmapDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: detail, isLoading } = useRoadmapDetail(id);
  const { data: settings } = useUserSettings();
  const mutations = useTopicMutations(id ?? '');
  const { pushToast } = useToast();

  const [expandedTopics, setExpandedTopics] = React.useState<Record<string, boolean>>({});
  const [editMode, setEditMode] = React.useState(false);
  const [addingToTopic, setAddingToTopic] = React.useState<string | null>(null);
  const [attemptTarget, setAttemptTarget] = React.useState<RecordAttemptTarget | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = React.useState('');

  const currentCheckpointRef = React.useRef<HTMLDivElement | null>(null);

  const topicForm = useForm<TopicFormValues>({
    resolver: zodResolver(topicFormSchema),
    defaultValues: { name: '' },
  });

  const questionForm = useForm<AddQuestionValues>({
    resolver: zodResolver(addQuestionFormSchema),
    defaultValues: { title: '', url: '', externalId: '' },
  });

  if (isLoading) {
    return <PageSkeleton />;
  }

  if (!detail) {
    return <NotFoundPage />;
  }

  const { roadmap, topics } = detail;
  const totalQ = topics.reduce((sum, t) => sum + t.questions.length, 0);
  const solvedQ = topics.reduce(
    (sum, t) => sum + t.questions.filter((q) => Boolean(q.progress?.firstSolvedAt)).length,
    0,
  );
  const pct = totalQ > 0 ? Math.round((solvedQ / totalQ) * 100) : 0;

  // Determine checkpoint statuses: completed, current, next, upcoming
  const firstIncompleteIdx = topics.findIndex((t) => {
    const tSolved = t.questions.filter((q) => Boolean(q.progress?.firstSolvedAt)).length;
    return t.questions.length === 0 || tSolved < t.questions.length;
  });

  const toggleTopic = (topicId: string) => {
    setExpandedTopics((prev) => ({ ...prev, [topicId]: !prev[topicId] }));
  };

  const scrollToCurrent = () => {
    if (firstIncompleteIdx >= 0 && topics[firstIncompleteIdx]) {
      const targetId = topics[firstIncompleteIdx]!.id;
      setExpandedTopics((prev) => ({ ...prev, [targetId]: true }));
      currentCheckpointRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleAddTopic = async (values: TopicFormValues) => {
    try {
      await mutations.create.mutateAsync({ name: values.name, position: topics.length });
      topicForm.reset();
      pushToast({ title: 'Checkpoint added', variant: 'success' });
    } catch (err) {
      pushToast({ title: getUserErrorMessage(err), variant: 'danger' });
    }
  };

  const moveTopic = async (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= topics.length) return;
    const ids = topics.map((t) => t.id);
    const current = ids[index]!;
    const swap = ids[nextIdx]!;
    ids[index] = swap;
    ids[nextIdx] = current;
    try {
      await mutations.reorder.mutateAsync(ids);
      setLiveAnnouncement(`Moved checkpoint ${topics[index]?.name} to position ${nextIdx + 1}`);
    } catch (err) {
      pushToast({ title: getUserErrorMessage(err), variant: 'danger' });
    }
  };

  const handleAddQuestion = async (values: AddQuestionValues) => {
    if (!addingToTopic) return;
    try {
      await mutations.addQuestion.mutateAsync({
        topicId: addingToTopic,
        title: values.title,
        url: values.url,
        externalId: values.externalId ?? undefined,
      });
      questionForm.reset();
      setAddingToTopic(null);
      pushToast({ title: 'Question added', variant: 'success' });
    } catch (err) {
      pushToast({ title: getUserErrorMessage(err), variant: 'danger' });
    }
  };

  const moveQuestion = async (topicId: string, qIds: string[], index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= qIds.length) return;
    const next = [...qIds];
    const curr = next[index]!;
    next[index] = next[nextIdx]!;
    next[nextIdx] = curr;
    try {
      await mutations.reorderQuestions.mutateAsync({ topicId, questionIds: next });
      setLiveAnnouncement(`Reordered question to position ${nextIdx + 1}`);
    } catch (err) {
      pushToast({ title: getUserErrorMessage(err), variant: 'danger' });
    }
  };

  return (
    <div className="space-y-6">
      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      <PageHeader
        title="DSA Roadmap"
        subtitle="Sequential learning journey with checkpoints and spaced repetition"
        actions={
          <>
            {firstIncompleteIdx >= 0 && (
              <Button size="sm" variant="secondary" onClick={scrollToCurrent}>
                Current checkpoint
              </Button>
            )}
            <Button
              size="sm"
              variant={editMode ? 'primary' : 'secondary'}
              onClick={() => setEditMode((v) => !v)}
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.8} />
              {editMode ? 'Done editing' : 'Edit mode'}
            </Button>
            <Link to="/app/roadmaps/new">
              <Button size="sm">
                <Plus className="h-4 w-4" strokeWidth={2} />
                Create Roadmap
              </Button>
            </Link>
          </>
        }
      />

      {/* A. Roadmap Overview Card */}
      <section className="rounded-lg border border-primary-border bg-surface p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-primary-light text-primary-dark">
              <BookOpen className="h-5 w-5" strokeWidth={1.8} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-heading">{roadmap.name}</h2>
                {roadmap.is_archived && <Badge>Archived</Badge>}
              </div>
              {roadmap.description && (
                <p className="mt-1 text-sm text-text-secondary">{roadmap.description}</p>
              )}
              <p className="mt-1.5 text-xs font-medium text-text-secondary">
                {topics.length} Checkpoints · {solvedQ} of {totalQ} Items Completed
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-lg font-bold text-success-dark">{pct}%</span>
              <p className="text-[11px] text-text-muted">Overall progress</p>
            </div>
            <Link
              to={`/app/roadmaps/${roadmap.id}/edit`}
              aria-label="Roadmap settings"
              className="rounded-sm border border-border bg-surface-elevated p-2 text-text-secondary transition-colors hover:bg-surface-muted hover:text-heading"
            >
              <MoreHorizontal className="h-4 w-4" strokeWidth={1.8} />
            </Link>
          </div>
        </div>

        <ProgressBar
          value={solvedQ}
          max={totalQ}
          tone="success"
          label="Overall roadmap progress"
          className="mt-4 h-2.5"
        />
      </section>

      {/* B. Vertical Checkpoint Timeline */}
      <div className="relative space-y-4">
        {topics.map((topic, tIdx) => {
          const topicTotal = topic.questions.length;
          const topicSolved = topic.questions.filter((q) =>
            Boolean(q.progress?.firstSolvedAt),
          ).length;
          const topicPct = topicTotal > 0 ? Math.round((topicSolved / topicTotal) * 100) : 0;
          const qIds = topic.questions.map((q) => q.questionId);
          const isExpanded = Boolean(expandedTopics[topic.id]);

          const isCompleted = topicTotal > 0 && topicSolved === topicTotal;
          const isCurrent = tIdx === firstIncompleteIdx;
          const isNext = firstIncompleteIdx >= 0 && tIdx === firstIncompleteIdx + 1;
          const isLast = tIdx === topics.length - 1;

          return (
            <div
              key={topic.id}
              ref={isCurrent ? currentCheckpointRef : undefined}
              className="relative flex gap-4"
            >
              {/* Vertical Connector & Milestone Marker */}
              <div className="relative flex flex-col items-center">
                <div
                  className={cn(
                    'relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors duration-200',
                    isCompleted && 'bg-success text-success-fg shadow-card',
                    isCurrent && 'border-2 border-primary bg-primary text-primary-fg shadow-card',
                    isNext && 'border-2 border-primary bg-primary-subtle text-primary-dark',
                    !isCompleted &&
                      !isCurrent &&
                      !isNext &&
                      'border border-border bg-surface text-text-secondary',
                  )}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="h-5 w-5" strokeWidth={2} aria-label="Completed" />
                  ) : isCurrent ? (
                    <CircleDot className="h-5 w-5" strokeWidth={2} aria-label="Current" />
                  ) : (
                    <span>{tIdx + 1}</span>
                  )}
                </div>

                {!isLast && (
                  <div
                    aria-hidden="true"
                    className={cn(
                      'mt-1 w-0.5 flex-1 rounded-full transition-colors duration-200',
                      isCompleted ? 'bg-success' : 'bg-border',
                    )}
                  />
                )}
              </div>

              {/* Checkpoint Card */}
              <section
                className={cn(
                  'mb-1 flex-1 rounded-lg border shadow-card transition-all duration-200',
                  isCompleted && 'border-success-border bg-surface',
                  isCurrent && 'border-primary-border bg-primary-subtle',
                  !isCompleted && !isCurrent && 'border-border bg-surface',
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleTopic(topic.id)}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-[15px] font-semibold text-heading">
                          {String(tIdx + 1).padStart(2, '0')}. {topic.name}
                        </h3>
                        {isCompleted && <Badge variant="success">Completed</Badge>}
                        {isCurrent && <Badge variant="primary">Current</Badge>}
                        {isNext && <Badge variant="warning">Next</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-text-secondary">
                        {topicSolved} / {topicTotal} completed · {topicPct}%
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="hidden w-24 sm:block">
                        <ProgressBar
                          value={topicSolved}
                          max={topicTotal}
                          tone={isCompleted ? 'success' : 'primary'}
                          label={`${topic.name} progress`}
                          className="h-1.5"
                        />
                      </div>
                      <ChevronDown
                        className={cn(
                          'h-4 w-4 shrink-0 text-text-secondary transition-transform duration-200',
                          isExpanded && 'rotate-180',
                        )}
                        strokeWidth={1.8}
                      />
                    </div>
                  </button>

                  {editMode && (
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setExpandedTopics((prev) => ({ ...prev, [topic.id]: true }));
                          setAddingToTopic(addingToTopic === topic.id ? null : topic.id);
                        }}
                      >
                        <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                        Add
                      </Button>
                      <DropdownMenu.Root>
                        <DropdownMenu.Trigger asChild>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Checkpoint ${topic.name} actions`}
                          >
                            <MoreHorizontal className="h-4 w-4" strokeWidth={1.8} />
                          </Button>
                        </DropdownMenu.Trigger>
                        <DropdownMenu.Portal>
                          <DropdownMenu.Content
                            align="end"
                            className="z-50 min-w-[165px] rounded-md border border-border bg-surface-elevated p-1 shadow-hover"
                          >
                            <DropdownMenu.Item
                              disabled={tIdx === 0 || mutations.reorder.isPending}
                              onSelect={() => moveTopic(tIdx, -1)}
                              className="flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs text-text outline-none hover:bg-surface-muted disabled:opacity-40"
                            >
                              <ArrowUp className="h-3.5 w-3.5" /> Move up
                            </DropdownMenu.Item>
                            <DropdownMenu.Item
                              disabled={tIdx === topics.length - 1 || mutations.reorder.isPending}
                              onSelect={() => moveTopic(tIdx, 1)}
                              className="flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs text-text outline-none hover:bg-surface-muted disabled:opacity-40"
                            >
                              <ArrowDown className="h-3.5 w-3.5" /> Move down
                            </DropdownMenu.Item>
                            <DropdownMenu.Separator className="my-1 h-px bg-divider" />
                            <DropdownMenu.Item
                              onSelect={() => mutations.remove.mutate(topic.id)}
                              className="flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs text-danger outline-none hover:bg-danger-bg"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Delete checkpoint
                            </DropdownMenu.Item>
                          </DropdownMenu.Content>
                        </DropdownMenu.Portal>
                      </DropdownMenu.Root>
                    </div>
                  )}
                </div>

                {/* C. Expandable Learning Items */}
                <div
                  className={cn(
                    'grid transition-all duration-200 ease-out',
                    isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                  )}
                >
                  <div className="overflow-hidden">
                    <div className="border-t border-border-light px-4 pb-4 pt-3 sm:px-5">
                      {addingToTopic === topic.id && (
                        <form
                          onSubmit={questionForm.handleSubmit(handleAddQuestion)}
                          className="mb-3 grid gap-3 rounded-md border border-border bg-bg p-3 sm:grid-cols-3"
                        >
                          <div>
                            <Label htmlFor={`q-title-${topic.id}`}>Title</Label>
                            <Input
                              id={`q-title-${topic.id}`}
                              placeholder="Two Sum"
                              className="mt-1"
                              {...questionForm.register('title')}
                            />
                            {questionForm.formState.errors.title && (
                              <p className="mt-1 text-xs text-danger">
                                {questionForm.formState.errors.title.message}
                              </p>
                            )}
                          </div>
                          <div>
                            <Label htmlFor={`q-url-${topic.id}`}>LeetCode URL (optional)</Label>
                            <Input
                              id={`q-url-${topic.id}`}
                              placeholder="https://leetcode.com/problems/two-sum/"
                              className="mt-1"
                              {...questionForm.register('url')}
                            />
                            {questionForm.formState.errors.url && (
                              <p className="mt-1 text-xs text-danger">
                                {questionForm.formState.errors.url.message}
                              </p>
                            )}
                          </div>
                          <div className="flex items-end gap-2">
                            <Button type="submit" disabled={mutations.addQuestion.isPending}>
                              Add
                            </Button>
                            <Button variant="ghost" onClick={() => setAddingToTopic(null)}>
                              Cancel
                            </Button>
                          </div>
                        </form>
                      )}

                      {topic.questions.length === 0 ? (
                        <div className="flex items-center justify-between py-2 text-xs text-text-secondary">
                          <span>No questions in this checkpoint yet.</span>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setAddingToTopic(topic.id)}
                          >
                            <Plus className="h-3.5 w-3.5" /> Add question
                          </Button>
                        </div>
                      ) : (
                        <ul className="divide-y divide-border-light">
                          {topic.questions.map((q, qIdx) => {
                            const isSolved = Boolean(q.progress?.firstSolvedAt);
                            return (
                              <li
                                key={q.membershipId}
                                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                              >
                                <div className="flex min-w-0 items-center gap-2.5">
                                  {isSolved ? (
                                    <CheckCircle2
                                      className="h-4 w-4 shrink-0 text-success"
                                      strokeWidth={2}
                                      aria-label="Completed"
                                    />
                                  ) : (
                                    <Circle
                                      className="h-4 w-4 shrink-0 text-text-muted"
                                      strokeWidth={1.8}
                                      aria-label="Pending"
                                    />
                                  )}
                                  <Link
                                    to={`/app/questions/${q.questionId}`}
                                    className="truncate text-sm font-medium text-heading hover:text-primary-dark hover:underline"
                                  >
                                    {q.externalId ? `${q.externalId}. ` : ''}
                                    {q.title}
                                  </Link>
                                  {q.isPrivate && <Badge variant="warning">unverified</Badge>}
                                  {q.canonicalUrl && (
                                    <a
                                      href={q.canonicalUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      aria-label={`Open ${q.title} on LeetCode`}
                                      className="text-text-secondary transition-colors hover:text-primary-dark"
                                    >
                                      <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.8} />
                                    </a>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <Button
                                    size="sm"
                                    variant={isSolved ? 'secondary' : 'primary'}
                                    onClick={() =>
                                      setAttemptTarget({
                                        questionId: q.questionId,
                                        progressId: q.progress?.id ?? null,
                                        title: q.title,
                                        canonicalUrl: q.canonicalUrl,
                                        eventType: isSolved ? 'review' : 'initial_solve',
                                        stateVersion: q.progress?.stateVersion ?? null,
                                      })
                                    }
                                  >
                                    {isSolved ? 'Review' : 'Record attempt'}
                                  </Button>

                                  {editMode && (
                                    <DropdownMenu.Root>
                                      <DropdownMenu.Trigger asChild>
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          aria-label={`More actions for ${q.title}`}
                                        >
                                          <MoreHorizontal className="h-4 w-4" strokeWidth={1.8} />
                                        </Button>
                                      </DropdownMenu.Trigger>
                                      <DropdownMenu.Portal>
                                        <DropdownMenu.Content
                                          align="end"
                                          className="z-50 min-w-[150px] rounded-md border border-border bg-surface-elevated p-1 shadow-hover"
                                        >
                                          <DropdownMenu.Item
                                            disabled={
                                              qIdx === 0 || mutations.reorderQuestions.isPending
                                            }
                                            onSelect={() => moveQuestion(topic.id, qIds, qIdx, -1)}
                                            className="flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs text-text outline-none hover:bg-surface-muted disabled:opacity-40"
                                          >
                                            <ArrowUp className="h-3.5 w-3.5" /> Move up
                                          </DropdownMenu.Item>
                                          <DropdownMenu.Item
                                            disabled={
                                              qIdx === topic.questions.length - 1 ||
                                              mutations.reorderQuestions.isPending
                                            }
                                            onSelect={() => moveQuestion(topic.id, qIds, qIdx, 1)}
                                            className="flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs text-text outline-none hover:bg-surface-muted disabled:opacity-40"
                                          >
                                            <ArrowDown className="h-3.5 w-3.5" /> Move down
                                          </DropdownMenu.Item>
                                          <DropdownMenu.Separator className="my-1 h-px bg-divider" />
                                          <DropdownMenu.Item
                                            onSelect={() =>
                                              mutations.removeQuestion.mutate(q.membershipId)
                                            }
                                            className="flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs text-danger outline-none hover:bg-danger-bg"
                                          >
                                            <Trash2 className="h-3.5 w-3.5" /> Remove
                                          </DropdownMenu.Item>
                                        </DropdownMenu.Content>
                                      </DropdownMenu.Portal>
                                    </DropdownMenu.Root>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          );
        })}
      </div>

      {/* Add Checkpoint Form (visible in Edit mode or when empty) */}
      {(editMode || topics.length === 0) && (
        <form
          onSubmit={topicForm.handleSubmit(handleAddTopic)}
          className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-surface p-4 shadow-card"
        >
          <div className="min-w-[200px] flex-1">
            <Label htmlFor="new-topic-name">Add checkpoint / topic</Label>
            <Input
              id="new-topic-name"
              placeholder="e.g. Sliding Window"
              className="mt-1.5"
              {...topicForm.register('name')}
            />
            {topicForm.formState.errors.name && (
              <p className="mt-1 text-xs text-danger">{topicForm.formState.errors.name.message}</p>
            )}
          </div>
          <Button type="submit" disabled={mutations.create.isPending}>
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Add checkpoint
          </Button>
        </form>
      )}

      <RecordAttemptDialog
        target={attemptTarget}
        timezone={settings?.timezone ?? 'UTC'}
        onClose={() => setAttemptTarget(null)}
      />
    </div>
  );
}
