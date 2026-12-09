import * as React from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MoreHorizontal,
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
  const [addingToTopic, setAddingToTopic] = React.useState<string | null>(null);
  const [attemptTarget, setAttemptTarget] = React.useState<RecordAttemptTarget | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = React.useState('');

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
    (sum, t) => sum + t.questions.filter((q) => q.progress?.firstSolvedAt !== null).length,
    0,
  );
  const pct = totalQ > 0 ? Math.round((solvedQ / totalQ) * 100) : 0;

  const toggleTopic = (topicId: string) => {
    setExpandedTopics((prev) => ({ ...prev, [topicId]: !prev[topicId] }));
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
        subtitle="Structured learning path with topics and questions"
        actions={
          <Link to="/app/roadmaps/new">
            <Button>
              <Plus className="h-4 w-4" strokeWidth={1.8} />
              Create Roadmap
            </Button>
          </Link>
        }
      />

      {/* Unified Roadmap Card matching reference */}
      <div className="overflow-hidden rounded-lg border border-border bg-surface shadow-card">
        {/* Roadmap Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-light p-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary-light text-primary">
              <BookOpen className="h-5 w-5" strokeWidth={1.8} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[17px] font-bold text-heading">{roadmap.name}</h2>
                {roadmap.is_archived && <Badge>Archived</Badge>}
              </div>
              <p className="text-xs text-text-secondary">
                {topics.length} Checkpoints · {totalQ} Questions
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-36 text-right">
              <span className="text-xs font-semibold text-heading">{pct}%</span>
              <ProgressBar
                value={solvedQ}
                max={totalQ}
                label="Roadmap completion"
                className="mt-1 h-1.5"
              />
            </div>
            <Link
              to={`/app/roadmaps/${roadmap.id}/edit`}
              aria-label="Edit roadmap settings"
              className="rounded-sm border border-border p-1.5 text-text-secondary transition-colors hover:bg-surface-muted hover:text-heading"
            >
              <MoreHorizontal className="h-4 w-4" strokeWidth={1.8} />
            </Link>
          </div>
        </div>

        {/* Checkpoints Accordion Rows */}
        <div className="divide-y divide-border-light">
          {topics.map((topic, tIdx) => {
            const topicSolved = topic.questions.filter(
              (q) => q.progress?.firstSolvedAt !== null,
            ).length;
            const qIds = topic.questions.map((q) => q.questionId);
            const isExpanded = Boolean(expandedTopics[topic.id]);

            return (
              <div key={topic.id}>
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-bg/60">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleTopic(topic.id)}
                    className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-semibold text-text-secondary">
                      {tIdx + 1}
                    </span>
                    <span className="truncate text-sm font-medium text-heading">{topic.name}</span>
                  </button>

                  <div className="flex items-center gap-4">
                    <span className="text-xs font-medium text-text-secondary">
                      {topicSolved} / {topic.questions.length}
                    </span>
                    <div className="hidden w-24 sm:block">
                      <ProgressBar
                        value={topicSolved}
                        max={topic.questions.length}
                        label={`${topic.name} progress`}
                        className="h-1.5"
                      />
                    </div>
                    <button
                      type="button"
                      aria-label={isExpanded ? `Collapse ${topic.name}` : `Expand ${topic.name}`}
                      onClick={() => toggleTopic(topic.id)}
                      className="rounded-sm p-1 text-text-secondary hover:bg-surface-muted hover:text-heading"
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" strokeWidth={1.8} />
                      ) : (
                        <ChevronDown className="h-4 w-4" strokeWidth={1.8} />
                      )}
                    </button>

                    <DropdownMenu.Root>
                      <DropdownMenu.Trigger asChild>
                        <button
                          type="button"
                          aria-label={`Checkpoint ${topic.name} actions`}
                          className="rounded-sm p-1 text-text-secondary hover:bg-surface-muted hover:text-heading"
                        >
                          <MoreHorizontal className="h-4 w-4" strokeWidth={1.8} />
                        </button>
                      </DropdownMenu.Trigger>
                      <DropdownMenu.Portal>
                        <DropdownMenu.Content
                          align="end"
                          className="z-50 min-w-[165px] rounded-md border border-border bg-surface p-1 shadow-hover"
                        >
                          <DropdownMenu.Item
                            onSelect={() => {
                              setExpandedTopics((prev) => ({ ...prev, [topic.id]: true }));
                              setAddingToTopic(topic.id);
                            }}
                            className="flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs text-text outline-none hover:bg-surface-muted"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add question
                          </DropdownMenu.Item>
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
                          <DropdownMenu.Separator className="my-1 h-px bg-border-light" />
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
                </div>

                {isExpanded && (
                  <div className="border-t border-border-light bg-bg/50 px-5 py-3 pl-14">
                    {addingToTopic === topic.id && (
                      <form
                        onSubmit={questionForm.handleSubmit(handleAddQuestion)}
                        className="mb-3 grid gap-3 rounded-md border border-border bg-surface p-3 sm:grid-cols-3"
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
                        {topic.questions.map((q, qIdx) => (
                          <li
                            key={q.membershipId}
                            className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              {q.progress?.firstSolvedAt ? (
                                <CheckCircle2
                                  className="h-4 w-4 shrink-0 text-success"
                                  strokeWidth={1.8}
                                  aria-label="Solved"
                                />
                              ) : (
                                <span
                                  className="h-4 w-4 shrink-0 rounded-full border border-border bg-surface"
                                  aria-label="Unsolved"
                                />
                              )}
                              <Link
                                to={`/app/questions/${q.questionId}`}
                                className="truncate text-sm font-medium text-heading hover:text-primary hover:underline"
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
                                  className="text-text-secondary transition-colors hover:text-primary"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.8} />
                                </a>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  setAttemptTarget({
                                    questionId: q.questionId,
                                    progressId: q.progress?.id ?? null,
                                    title: q.title,
                                    canonicalUrl: q.canonicalUrl,
                                    eventType: q.progress?.firstSolvedAt
                                      ? 'review'
                                      : 'initial_solve',
                                    stateVersion: q.progress?.stateVersion ?? null,
                                  })
                                }
                              >
                                Record attempt
                              </Button>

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
                                    className="z-50 min-w-[150px] rounded-md border border-border bg-surface p-1 shadow-hover"
                                  >
                                    <DropdownMenu.Item
                                      disabled={qIdx === 0 || mutations.reorderQuestions.isPending}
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
                                    <DropdownMenu.Separator className="my-1 h-px bg-border-light" />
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
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Checkpoint Form */}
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
        <Button type="submit" variant="secondary" disabled={mutations.create.isPending}>
          <Plus className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
          Add checkpoint
        </Button>
      </form>

      <RecordAttemptDialog
        target={attemptTarget}
        timezone={settings?.timezone ?? 'UTC'}
        onClose={() => setAttemptTarget(null)}
      />
    </div>
  );
}
