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
  GripVertical,
  MoreHorizontal,
  Pencil,
  Plus,
  Tag,
  Trash2,
  X,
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
  detectQuestionPlatform,
  normalizeQuestionUrl,
  stripLeadingQuestionNumber,
} from '@/lib/validation';
import {
  RecordAttemptDialog,
  type RecordAttemptTarget,
} from '@/features/reviews/RecordAttemptDialog';
import { useUserSettings } from '@/features/settings/hooks';
import { useRoadmapDetail, useTopicMutations } from './hooks';
import { addQuestionFormSchema, editQuestionFormSchema, topicFormSchema } from './schemas';

type TopicFormValues = z.infer<typeof topicFormSchema>;
type AddQuestionValues = z.infer<typeof addQuestionFormSchema>;
type EditQuestionValues = z.infer<typeof editQuestionFormSchema>;

export function RoadmapDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: detail, isLoading } = useRoadmapDetail(id);
  const { data: settings } = useUserSettings();
  const mutations = useTopicMutations(id ?? '');
  const { pushToast } = useToast();

  const [expandedTopics, setExpandedTopics] = React.useState<Record<string, boolean>>({});
  const [editMode, setEditMode] = React.useState(false);
  const [addingAt, setAddingAt] = React.useState<{ topicId: string; index: number } | null>(null);
  const [addQuestionError, setAddQuestionError] = React.useState<string | null>(null);
  const [dragState, setDragState] = React.useState<{
    topicId: string;
    fromIndex: number;
    overIndex: number;
  } | null>(null);
  const [optimisticOrder, setOptimisticOrder] = React.useState<Record<string, string[]>>({});
  const [editingTopicId, setEditingTopicId] = React.useState<string | null>(null);
  const [editingTopicName, setEditingTopicName] = React.useState('');
  const [editTopicError, setEditTopicError] = React.useState<string | null>(null);
  const [editingQuestionId, setEditingQuestionId] = React.useState<string | null>(null);
  const [editTags, setEditTags] = React.useState<string[]>([]);
  const [tagInput, setTagInput] = React.useState('');
  const [editQuestionError, setEditQuestionError] = React.useState<string | null>(null);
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

  const editQuestionForm = useForm<EditQuestionValues>({
    resolver: zodResolver(editQuestionFormSchema),
    defaultValues: { title: '', url: '' },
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

  const allExistingTags = Array.from(
    new Set(topics.flatMap((t) => t.questions.flatMap((q) => q.tags))),
  ).sort((a, b) => a.localeCompare(b));

  const openEditTopic = (topicId: string, currentName: string) => {
    setEditingTopicId(topicId);
    setEditingTopicName(currentName);
    setEditTopicError(null);
  };

  const closeEditTopic = () => {
    setEditingTopicId(null);
    setEditingTopicName('');
    setEditTopicError(null);
  };

  const handleSaveTopicEdit = async (topicId: string, currentName: string) => {
    if (mutations.rename.isPending) return;
    const parsed = topicFormSchema.safeParse({ name: editingTopicName });
    if (!parsed.success) {
      setEditTopicError(parsed.error.issues[0]?.message ?? 'Invalid checkpoint name');
      return;
    }
    const trimmed = parsed.data.name;
    if (trimmed === currentName) {
      closeEditTopic();
      return;
    }
    setEditTopicError(null);
    try {
      await mutations.rename.mutateAsync({ topicId, name: trimmed });
      closeEditTopic();
      pushToast({ title: 'Checkpoint renamed', variant: 'success' });
    } catch (err) {
      const msg = getUserErrorMessage(err);
      setEditTopicError(msg);
      pushToast({ title: msg, variant: 'danger' });
    }
  };

  const addTagToEdit = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 32) return;
    if (editTags.length >= 20) {
      setEditQuestionError('Maximum of 20 tags per question.');
      return;
    }
    const exists = editTags.some((t) => t.toLowerCase() === trimmed.toLowerCase());
    if (!exists) {
      setEditTags((prev) => [...prev, trimmed]);
    }
    setTagInput('');
  };

  const removeTagFromEdit = (tag: string) => {
    setEditTags((prev) => prev.filter((t) => t !== tag));
  };

  const openEditQuestion = (q: (typeof topics)[number]['questions'][number]) => {
    setEditingQuestionId(q.membershipId);
    editQuestionForm.reset({
      title: q.title,
      url: q.canonicalUrl ?? '',
    });
    setEditTags(q.tags);
    setTagInput('');
    setEditQuestionError(null);
  };

  const closeEditQuestion = () => {
    setEditingQuestionId(null);
    setEditTags([]);
    setTagInput('');
    setEditQuestionError(null);
    editQuestionForm.reset({ title: '', url: '' });
  };

  const handleSaveQuestionEdit = async (
    q: (typeof topics)[number]['questions'][number],
    values: EditQuestionValues,
  ) => {
    if (mutations.updateQuestion.isPending) return;
    setEditQuestionError(null);

    const trimmedTitle = values.title.trim();
    const rawUrl = (values.url ?? '').trim();
    const normalizedUrl = rawUrl ? (normalizeQuestionUrl(rawUrl)?.canonicalUrl ?? '') : '';

    const patch: { customTitle?: string | null; customUrl?: string | null; tags?: string[] } = {};

    if (trimmedTitle !== q.title) {
      patch.customTitle = trimmedTitle === q.baseTitle ? null : trimmedTitle;
    }

    const currentUrl = q.canonicalUrl ?? '';
    if (normalizedUrl !== currentUrl) {
      if (normalizedUrl === (q.baseUrl ?? '')) {
        patch.customUrl = null;
      } else if (normalizedUrl === '') {
        patch.customUrl = '';
      } else {
        patch.customUrl = normalizedUrl;
      }
    }

    const tagsChanged =
      editTags.length !== q.tags.length || editTags.some((t, i) => t !== q.tags[i]);
    if (tagsChanged) {
      patch.tags = editTags;
    }

    if (Object.keys(patch).length === 0) {
      closeEditQuestion();
      return;
    }

    try {
      await mutations.updateQuestion.mutateAsync({
        membershipId: q.membershipId,
        patch,
      });
      closeEditQuestion();
      pushToast({ title: 'Question updated', variant: 'success' });
    } catch (err) {
      const msg = getUserErrorMessage(err);
      setEditQuestionError(msg);
      pushToast({ title: msg, variant: 'danger' });
    }
  };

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

  const openAddForm = (topicId: string, index: number) => {
    setExpandedTopics((prev) => ({ ...prev, [topicId]: true }));
    setAddingAt({ topicId, index });
    setAddQuestionError(null);
    questionForm.reset({ title: '', url: '', externalId: '' });
  };

  const closeAddForm = () => {
    setAddingAt(null);
    setAddQuestionError(null);
    questionForm.reset({ title: '', url: '', externalId: '' });
  };

  const renderInlineAddForm = (topicId: string, slotIndex: number) => (
    <form
      onSubmit={questionForm.handleSubmit(handleAddQuestion)}
      className="my-2 grid gap-3 rounded-md border border-primary-border bg-bg p-3 sm:grid-cols-3"
    >
      <div>
        <Label htmlFor={`q-title-${topicId}-${slotIndex}`}>Title</Label>
        <Input
          id={`q-title-${topicId}-${slotIndex}`}
          placeholder="Two Sum"
          className="mt-1"
          {...questionForm.register('title')}
        />
        {questionForm.formState.errors.title && (
          <p className="mt-1 text-xs text-danger">{questionForm.formState.errors.title.message}</p>
        )}
      </div>
      <div>
        <Label htmlFor={`q-url-${topicId}-${slotIndex}`}>Question URL (optional)</Label>
        <Input
          id={`q-url-${topicId}-${slotIndex}`}
          placeholder="Paste a LeetCode or GeeksforGeeks URL"
          className="mt-1"
          {...questionForm.register('url')}
        />
        {questionForm.formState.errors.url && (
          <p className="mt-1 text-xs text-danger">{questionForm.formState.errors.url.message}</p>
        )}
      </div>
      <div className="flex items-end gap-2">
        <Button type="submit" disabled={mutations.addQuestion.isPending}>
          {mutations.addQuestion.isPending ? 'Adding...' : 'Add'}
        </Button>
        <Button type="button" variant="ghost" onClick={closeAddForm}>
          Cancel
        </Button>
      </div>
      {addQuestionError && (
        <p
          role="alert"
          className="sm:col-span-3 rounded-sm bg-danger-bg px-2.5 py-1.5 text-xs text-danger"
        >
          {addQuestionError}
        </p>
      )}
    </form>
  );

  const handleAddQuestion = async (values: AddQuestionValues) => {
    if (!addingAt || mutations.addQuestion.isPending) return;
    setAddQuestionError(null);
    const targetTopic = topics.find((t) => t.id === addingAt.topicId);
    const existingMembershipIds = targetTopic
      ? targetTopic.questions.map((q) => q.membershipId)
      : [];
    try {
      await mutations.addQuestion.mutateAsync({
        topicId: addingAt.topicId,
        title: values.title,
        url: values.url,
        externalId: values.externalId ?? undefined,
        insertAtIndex: addingAt.index,
        existingMembershipIds,
      });
      closeAddForm();
      pushToast({ title: 'Question added', variant: 'success' });
    } catch (err) {
      const msg = getUserErrorMessage(err);
      setAddQuestionError(msg);
      pushToast({ title: msg, variant: 'danger' });
    }
  };

  const handleDropQuestion = async (topicId: string, currentIds: string[]) => {
    if (!dragState || dragState.topicId !== topicId) return;
    const { fromIndex, overIndex } = dragState;
    setDragState(null);
    const targetIndex = overIndex > fromIndex ? overIndex - 1 : overIndex;
    if (targetIndex === fromIndex || targetIndex < 0 || targetIndex >= currentIds.length) {
      return;
    }
    const nextIds = [...currentIds];
    const [moved] = nextIds.splice(fromIndex, 1);
    if (!moved) return;
    nextIds.splice(targetIndex, 0, moved);

    setOptimisticOrder((prev) => ({ ...prev, [topicId]: nextIds }));
    try {
      await mutations.reorderQuestions.mutateAsync({ topicId, membershipIds: nextIds });
      setLiveAnnouncement(`Reordered question to position ${targetIndex + 1}`);
    } catch (err) {
      pushToast({ title: getUserErrorMessage(err), variant: 'danger' });
    } finally {
      setOptimisticOrder((prev) => {
        const next = { ...prev };
        delete next[topicId];
        return next;
      });
    }
  };

  const moveQuestion = async (topicId: string, mIds: string[], index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= mIds.length) return;
    const next = [...mIds];
    const curr = next[index]!;
    next[index] = next[nextIdx]!;
    next[nextIdx] = curr;
    try {
      await mutations.reorderQuestions.mutateAsync({ topicId, membershipIds: next });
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
          const topicStartNumber =
            topics.slice(0, tIdx).reduce((sum, prev) => sum + prev.questions.length, 0) + 1;
          const topicTotal = topic.questions.length;
          const topicSolved = topic.questions.filter((q) =>
            Boolean(q.progress?.firstSolvedAt),
          ).length;
          const topicPct = topicTotal > 0 ? Math.round((topicSolved / topicTotal) * 100) : 0;
          const orderOverride = optimisticOrder[topic.id];
          const orderedQuestions = orderOverride
            ? orderOverride
                .map((mId) => topic.questions.find((q) => q.membershipId === mId))
                .filter((q): q is (typeof topic.questions)[number] => Boolean(q))
            : topic.questions;
          const mIds = orderedQuestions.map((q) => q.membershipId);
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
                  {editingTopicId === topic.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleSaveTopicEdit(topic.id, topic.name);
                      }}
                      className="flex flex-1 flex-wrap items-center gap-2"
                    >
                      <Input
                        aria-label="Checkpoint title"
                        value={editingTopicName}
                        onChange={(e) => setEditingTopicName(e.target.value)}
                        className="min-w-[200px] flex-1"
                      />
                      <Button type="submit" size="sm" disabled={mutations.rename.isPending}>
                        {mutations.rename.isPending ? 'Saving...' : 'Save'}
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={closeEditTopic}>
                        Cancel
                      </Button>
                      {editTopicError && (
                        <p role="alert" className="w-full text-xs text-danger">
                          {editTopicError}
                        </p>
                      )}
                    </form>
                  ) : (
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
                  )}

                  {editMode && (
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          if (addingAt?.topicId === topic.id) {
                            closeAddForm();
                          } else {
                            openAddForm(topic.id, orderedQuestions.length);
                          }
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
                              onSelect={() => openEditTopic(topic.id, topic.name)}
                              className="flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs text-text outline-none hover:bg-surface-muted"
                            >
                              <Pencil className="h-3.5 w-3.5" /> Edit checkpoint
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
                      {orderedQuestions.length === 0 ? (
                        addingAt?.topicId === topic.id && addingAt.index === 0 ? (
                          renderInlineAddForm(topic.id, 0)
                        ) : (
                          <div className="flex items-center justify-between py-2 text-xs text-text-secondary">
                            <span>No questions in this checkpoint yet.</span>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => openAddForm(topic.id, 0)}
                            >
                              <Plus className="h-3.5 w-3.5" /> Add question
                            </Button>
                          </div>
                        )
                      ) : (
                        <div>
                          {editMode && (
                            <div className="group/slot py-0.5">
                              {addingAt?.topicId === topic.id && addingAt.index === 0 ? (
                                renderInlineAddForm(topic.id, 0)
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openAddForm(topic.id, 0)}
                                  className="flex w-full items-center gap-2 py-1 text-xs font-medium text-primary-dark opacity-100 transition-opacity sm:opacity-35 sm:group-hover/slot:opacity-100 sm:focus-visible:opacity-100"
                                >
                                  <span className="h-px flex-1 bg-border-light transition-colors group-hover/slot:bg-primary-border" />
                                  <span className="inline-flex items-center gap-1 rounded-full border border-transparent px-2 py-0.5 hover:border-primary-border hover:bg-primary-subtle">
                                    <Plus className="h-3 w-3" /> Add question here
                                  </span>
                                  <span className="h-px flex-1 bg-border-light transition-colors group-hover/slot:bg-primary-border" />
                                </button>
                              )}
                            </div>
                          )}

                          <ul className="divide-y divide-border-light">
                            {orderedQuestions.map((q, qIdx) => {
                              const isSolved = Boolean(q.progress?.firstSolvedAt);
                              const isDragging =
                                dragState?.topicId === topic.id && dragState.fromIndex === qIdx;
                              const showDropBefore =
                                dragState?.topicId === topic.id &&
                                dragState.overIndex === qIdx &&
                                dragState.fromIndex !== qIdx &&
                                dragState.fromIndex !== qIdx - 1;
                              const showDropAfter =
                                qIdx === orderedQuestions.length - 1 &&
                                dragState?.topicId === topic.id &&
                                dragState.overIndex === orderedQuestions.length &&
                                dragState.fromIndex !== qIdx;
                              const slotIdx = qIdx + 1;
                              const isAddingAfter =
                                addingAt?.topicId === topic.id && addingAt.index === slotIdx;

                              return (
                                <li
                                  key={q.membershipId}
                                  onDragOver={(e) => {
                                    if (!dragState || dragState.topicId !== topic.id) return;
                                    e.preventDefault();
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    const isBefore = e.clientY < rect.top + rect.height / 2;
                                    const nextOver = isBefore ? qIdx : qIdx + 1;
                                    if (dragState.overIndex !== nextOver) {
                                      setDragState((prev) =>
                                        prev ? { ...prev, overIndex: nextOver } : prev,
                                      );
                                    }
                                  }}
                                  onDrop={(e) => {
                                    e.preventDefault();
                                    void handleDropQuestion(topic.id, mIds);
                                  }}
                                  className="relative"
                                >
                                  {showDropBefore && (
                                    <div
                                      aria-hidden="true"
                                      className="h-0.5 w-full rounded-full bg-primary"
                                    />
                                  )}
                                  <div
                                    className={cn(
                                      'flex flex-wrap items-center justify-between gap-2 py-2.5 transition-opacity',
                                      isDragging && 'opacity-45',
                                    )}
                                  >
                                    <div className="flex min-w-0 items-center gap-2.5">
                                      {editMode && (
                                        <button
                                          type="button"
                                          draggable={!mutations.reorderQuestions.isPending}
                                          onDragStart={(e) => {
                                            e.dataTransfer.effectAllowed = 'move';
                                            e.dataTransfer.setData('text/plain', q.membershipId);
                                            setDragState({
                                              topicId: topic.id,
                                              fromIndex: qIdx,
                                              overIndex: qIdx,
                                            });
                                          }}
                                          onDragEnd={() => setDragState(null)}
                                          aria-label={`Drag to reorder ${q.title}`}
                                          className="cursor-grab touch-none rounded p-1 text-text-muted hover:bg-surface-muted hover:text-text active:cursor-grabbing"
                                        >
                                          <GripVertical className="h-4 w-4" strokeWidth={1.8} />
                                        </button>
                                      )}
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
                                      <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <Link
                                            to={`/app/questions/${q.questionId}`}
                                            className="truncate text-sm font-medium text-heading hover:text-primary-dark hover:underline"
                                          >
                                            {topicStartNumber + qIdx}.{' '}
                                            {stripLeadingQuestionNumber(q.title)}
                                          </Link>
                                          {q.isPrivate && (
                                            <Badge variant="warning">unverified</Badge>
                                          )}
                                          {q.canonicalUrl &&
                                            (() => {
                                              const platform = detectQuestionPlatform(
                                                q.canonicalUrl,
                                              );
                                              const platformName =
                                                platform === 'geeksforgeeks'
                                                  ? 'GeeksforGeeks'
                                                  : 'LeetCode';
                                              const platformShort =
                                                platform === 'geeksforgeeks' ? 'GFG' : 'LC';
                                              return (
                                                <a
                                                  href={q.canonicalUrl}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  aria-label={`Open ${stripLeadingQuestionNumber(q.title)} on ${platformName}`}
                                                  className="inline-flex items-center gap-1 rounded border border-border bg-bg px-1.5 py-0.5 text-[11px] font-medium text-text-secondary transition-colors hover:border-primary-border hover:text-primary-dark"
                                                >
                                                  <span>{platformShort}</span>
                                                  <ExternalLink
                                                    className="h-3 w-3"
                                                    strokeWidth={1.8}
                                                  />
                                                </a>
                                              );
                                            })()}
                                        </div>
                                        {q.tags.length > 0 && (
                                          <div className="mt-1 flex flex-wrap gap-1">
                                            {q.tags.map((tag) => (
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
                                              <MoreHorizontal
                                                className="h-4 w-4"
                                                strokeWidth={1.8}
                                              />
                                            </Button>
                                          </DropdownMenu.Trigger>
                                          <DropdownMenu.Portal>
                                            <DropdownMenu.Content
                                              align="end"
                                              className="z-50 min-w-[150px] rounded-md border border-border bg-surface-elevated p-1 shadow-hover"
                                            >
                                              <DropdownMenu.Item
                                                onSelect={() => openEditQuestion(q)}
                                                className="flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs text-text outline-none hover:bg-surface-muted"
                                              >
                                                <Pencil className="h-3.5 w-3.5" /> Edit
                                              </DropdownMenu.Item>
                                              <DropdownMenu.Item
                                                disabled={
                                                  qIdx === 0 || mutations.reorderQuestions.isPending
                                                }
                                                onSelect={() =>
                                                  moveQuestion(topic.id, mIds, qIdx, -1)
                                                }
                                                className="flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs text-text outline-none hover:bg-surface-muted disabled:opacity-40"
                                              >
                                                <ArrowUp className="h-3.5 w-3.5" /> Move up
                                              </DropdownMenu.Item>
                                              <DropdownMenu.Item
                                                disabled={
                                                  qIdx === orderedQuestions.length - 1 ||
                                                  mutations.reorderQuestions.isPending
                                                }
                                                onSelect={() =>
                                                  moveQuestion(topic.id, mIds, qIdx, 1)
                                                }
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
                                  </div>

                                  {editingQuestionId === q.membershipId && (
                                    <form
                                      onSubmit={editQuestionForm.handleSubmit((values) =>
                                        handleSaveQuestionEdit(q, values),
                                      )}
                                      className="my-2 space-y-3 rounded-md border border-primary-border bg-bg p-3"
                                    >
                                      <div className="grid gap-3 sm:grid-cols-2">
                                        <div>
                                          <Label htmlFor={`edit-q-title-${q.membershipId}`}>
                                            Question Title
                                          </Label>
                                          <Input
                                            id={`edit-q-title-${q.membershipId}`}
                                            className="mt-1"
                                            {...editQuestionForm.register('title')}
                                          />
                                          {editQuestionForm.formState.errors.title && (
                                            <p className="mt-1 text-xs text-danger">
                                              {editQuestionForm.formState.errors.title.message}
                                            </p>
                                          )}
                                        </div>
                                        <div>
                                          <Label htmlFor={`edit-q-url-${q.membershipId}`}>
                                            Question URL (optional)
                                          </Label>
                                          <Input
                                            id={`edit-q-url-${q.membershipId}`}
                                            placeholder="Paste a LeetCode or GeeksforGeeks URL"
                                            className="mt-1"
                                            {...editQuestionForm.register('url')}
                                          />
                                          {editQuestionForm.formState.errors.url && (
                                            <p className="mt-1 text-xs text-danger">
                                              {editQuestionForm.formState.errors.url.message}
                                            </p>
                                          )}
                                        </div>
                                      </div>

                                      <div>
                                        <Label htmlFor={`edit-q-tag-${q.membershipId}`}>Tags</Label>
                                        {editTags.length > 0 && (
                                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                                            {editTags.map((tag) => (
                                              <span
                                                key={tag}
                                                className="inline-flex items-center gap-1 rounded-full border border-primary-border bg-primary-subtle px-2.5 py-0.5 text-xs font-medium text-primary-dark"
                                              >
                                                <span>{tag}</span>
                                                <button
                                                  type="button"
                                                  onClick={() => removeTagFromEdit(tag)}
                                                  aria-label={`Remove tag ${tag}`}
                                                  className="rounded-full p-0.5 hover:bg-primary-light"
                                                >
                                                  <X className="h-3 w-3" />
                                                </button>
                                              </span>
                                            ))}
                                          </div>
                                        )}
                                        <div className="mt-2 flex flex-wrap items-center gap-2">
                                          <Input
                                            id={`edit-q-tag-${q.membershipId}`}
                                            value={tagInput}
                                            onChange={(e) => setTagInput(e.target.value)}
                                            onKeyDown={(e) => {
                                              if (e.key === 'Enter') {
                                                e.preventDefault();
                                                addTagToEdit(tagInput);
                                              }
                                            }}
                                            placeholder="Add tag (e.g. Array, Medium)"
                                            className="min-w-[180px] flex-1"
                                          />
                                          <Button
                                            type="button"
                                            size="sm"
                                            variant="secondary"
                                            onClick={() => addTagToEdit(tagInput)}
                                          >
                                            <Plus className="h-3.5 w-3.5" /> Add tag
                                          </Button>
                                        </div>
                                        {allExistingTags.some(
                                          (t) =>
                                            !editTags.some(
                                              (et) => et.toLowerCase() === t.toLowerCase(),
                                            ),
                                        ) && (
                                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                            <span className="text-[11px] text-text-secondary">
                                              Existing:
                                            </span>
                                            {allExistingTags
                                              .filter(
                                                (t) =>
                                                  !editTags.some(
                                                    (et) => et.toLowerCase() === t.toLowerCase(),
                                                  ),
                                              )
                                              .map((tag) => (
                                                <button
                                                  key={tag}
                                                  type="button"
                                                  onClick={() => addTagToEdit(tag)}
                                                  className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] text-text-secondary hover:border-primary-border hover:bg-primary-subtle hover:text-primary-dark"
                                                >
                                                  <Plus className="h-2.5 w-2.5" /> {tag}
                                                </button>
                                              ))}
                                          </div>
                                        )}
                                      </div>

                                      {editQuestionError && (
                                        <p
                                          role="alert"
                                          className="rounded-sm bg-danger-bg px-2.5 py-1.5 text-xs text-danger"
                                        >
                                          {editQuestionError}
                                        </p>
                                      )}

                                      <div className="flex items-center gap-2">
                                        <Button
                                          type="submit"
                                          size="sm"
                                          disabled={mutations.updateQuestion.isPending}
                                        >
                                          {mutations.updateQuestion.isPending
                                            ? 'Saving...'
                                            : 'Save'}
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          onClick={closeEditQuestion}
                                        >
                                          Cancel
                                        </Button>
                                      </div>
                                    </form>
                                  )}

                                  {showDropAfter && (
                                    <div
                                      aria-hidden="true"
                                      className="h-0.5 w-full rounded-full bg-primary"
                                    />
                                  )}

                                  {editMode && (
                                    <div className="group/slot py-0.5">
                                      {isAddingAfter ? (
                                        renderInlineAddForm(topic.id, slotIdx)
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => openAddForm(topic.id, slotIdx)}
                                          className="flex w-full items-center gap-2 py-1 text-xs font-medium text-primary-dark opacity-100 transition-opacity sm:opacity-35 sm:group-hover/slot:opacity-100 sm:focus-visible:opacity-100"
                                        >
                                          <span className="h-px flex-1 bg-border-light transition-colors group-hover/slot:bg-primary-border" />
                                          <span className="inline-flex items-center gap-1 rounded-full border border-transparent px-2 py-0.5 hover:border-primary-border hover:bg-primary-subtle">
                                            <Plus className="h-3 w-3" /> Add question here
                                          </span>
                                          <span className="h-px flex-1 bg-border-light transition-colors group-hover/slot:bg-primary-border" />
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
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
