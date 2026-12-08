import * as React from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/forms/Button';
import { Input } from '@/components/forms/Input';
import { Label } from '@/components/forms/Label';
import { Badge } from '@/components/data-display/Badge';
import { normalizeLeetCodeUrl } from '@/lib/validation';
import type { ParsedQuestion, ParsedTopic } from './classify';

interface ImportPreviewEditorProps {
  topics: ParsedTopic[];
  skippedDuplicates: ParsedQuestion[];
  truncated: boolean;
  treatNumbersAsIds: boolean;
  onToggleNumbersAsIds: (next: boolean) => void;
  onChangeTopics: (next: ParsedTopic[]) => void;
  onBackToPaste: () => void;
  onSave: () => void;
  isSaving: boolean;
  saveError: string | null;
}

export function ImportPreviewEditor({
  topics,
  skippedDuplicates,
  truncated,
  treatNumbersAsIds,
  onToggleNumbersAsIds,
  onChangeTopics,
  onBackToPaste,
  onSave,
  isSaving,
  saveError,
}: ImportPreviewEditorProps) {
  const [liveMsg, setLiveMsg] = React.useState('');

  const renameTopic = (tIdx: number, name: string) => {
    const next = topics.map((t, i) => (i === tIdx ? { ...t, name } : t));
    onChangeTopics(next);
  };

  const updateQuestion = (
    tIdx: number,
    qIdx: number,
    patch: Partial<Pick<ParsedQuestion, 'title' | 'externalId' | 'canonicalUrl' | 'slug'>>,
  ) => {
    const next = topics.map((t, i) => {
      if (i !== tIdx) return t;
      const qs = t.questions.map((q, j) => (j === qIdx ? { ...q, ...patch } : q));
      return { ...t, questions: qs };
    });
    onChangeTopics(next);
  };

  const deleteQuestion = (tIdx: number, qIdx: number) => {
    const next = topics.map((t, i) =>
      i === tIdx ? { ...t, questions: t.questions.filter((_, j) => j !== qIdx) } : t,
    );
    onChangeTopics(next);
  };

  const addManualQuestion = (tIdx: number) => {
    const next = topics.map((t, i) =>
      i === tIdx
        ? {
            ...t,
            questions: [
              ...t.questions,
              {
                lineNumber: 0,
                raw: '',
                title: 'New Problem',
                externalId: null,
                slug: null,
                canonicalUrl: null,
                confidence: 'title_only' as const,
                warnings: [],
              },
            ],
          }
        : t,
    );
    onChangeTopics(next);
  };

  const moveQuestion = (tIdx: number, qIdx: number, delta: -1 | 1) => {
    const topic = topics[tIdx];
    if (!topic) return;
    const nextIdx = qIdx + delta;
    if (nextIdx < 0 || nextIdx >= topic.questions.length) return;
    const qs = [...topic.questions];
    const curr = qs[qIdx]!;
    qs[qIdx] = qs[nextIdx]!;
    qs[nextIdx] = curr;
    onChangeTopics(topics.map((t, i) => (i === tIdx ? { ...t, questions: qs } : t)));
    setLiveMsg(`Moved ${curr.title} to position ${nextIdx + 1}`);
  };

  const moveQuestionToTopic = (fromTIdx: number, qIdx: number, toTIdx: number) => {
    if (fromTIdx === toTIdx) return;
    const q = topics[fromTIdx]?.questions[qIdx];
    if (!q) return;
    const next = topics.map((t, i) => {
      if (i === fromTIdx) return { ...t, questions: t.questions.filter((_, j) => j !== qIdx) };
      if (i === toTIdx) return { ...t, questions: [...t.questions, q] };
      return t;
    });
    onChangeTopics(next);
  };

  return (
    <div className="space-y-5">
      <div aria-live="polite" className="sr-only">
        {liveMsg}
      </div>

      {truncated && (
        <div
          role="status"
          className="rounded-md border border-warning/40 bg-warning/10 p-3 text-sm text-warning"
        >
          Import exceeded 5,000 lines and was truncated. Review the parsed items below before
          saving.
        </div>
      )}

      {saveError && (
        <div
          role="alert"
          className="rounded-md border border-danger/40 bg-danger/10 p-3 text-sm text-danger"
        >
          {saveError}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface p-4">
        <label className="flex items-center gap-2 text-sm font-medium text-text">
          <input
            type="checkbox"
            checked={treatNumbersAsIds}
            onChange={(e) => onToggleNumbersAsIds(e.target.checked)}
          />
          Leading numbers are LeetCode problem IDs
        </label>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onBackToPaste} disabled={isSaving}>
            Back to raw text
          </Button>
          <Button onClick={onSave} disabled={isSaving || topics.length === 0}>
            {isSaving ? 'Saving...' : 'Save roadmap'}
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {topics.map((topic, tIdx) => (
          <div
            key={`${tIdx}-${topic.lineNumber}`}
            className="rounded-lg border border-border bg-surface p-4"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <div className="flex-1">
                <Label htmlFor={`preview-topic-${tIdx}`} className="sr-only">
                  Topic name
                </Label>
                <Input
                  id={`preview-topic-${tIdx}`}
                  value={topic.name}
                  onChange={(e) => renameTopic(tIdx, e.target.value)}
                  className="font-semibold"
                />
              </div>
              <Button size="sm" variant="secondary" onClick={() => addManualQuestion(tIdx)}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add row
              </Button>
            </div>

            <div className="mt-3 space-y-2">
              {topic.questions.map((q, qIdx) => (
                <div
                  key={`${tIdx}-${qIdx}-${q.lineNumber}`}
                  className="grid gap-2 rounded-md border border-border bg-surface-muted/50 p-2.5 sm:grid-cols-12 sm:items-center"
                >
                  <div className="flex items-center gap-2 sm:col-span-5">
                    {q.warnings.includes('ambiguous_leading_number') && (
                      <span
                        title="Ambiguous leading number"
                        className="h-2.5 w-2.5 shrink-0 rounded-full bg-warning"
                      />
                    )}
                    <Input
                      aria-label="Question title"
                      value={q.title}
                      onKeyDown={(e) => {
                        if (e.altKey && e.key === 'ArrowUp') {
                          e.preventDefault();
                          moveQuestion(tIdx, qIdx, -1);
                        } else if (e.altKey && e.key === 'ArrowDown') {
                          e.preventDefault();
                          moveQuestion(tIdx, qIdx, 1);
                        }
                      }}
                      onChange={(e) => updateQuestion(tIdx, qIdx, { title: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      aria-label="External ID"
                      placeholder="ID"
                      value={q.externalId ?? ''}
                      onChange={(e) =>
                        updateQuestion(tIdx, qIdx, {
                          externalId: e.target.value.trim() || null,
                        })
                      }
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Input
                      aria-label="LeetCode URL"
                      placeholder="https://leetcode.com/problems/..."
                      value={q.canonicalUrl ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        const norm = normalizeLeetCodeUrl(val);
                        updateQuestion(tIdx, qIdx, {
                          canonicalUrl: norm ? norm.canonicalUrl : val || null,
                          slug: norm ? norm.slug : null,
                        });
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-end gap-1 sm:col-span-2">
                    {topics.length > 1 && (
                      <select
                        aria-label="Move to topic"
                        value={tIdx}
                        onChange={(e) => moveQuestionToTopic(tIdx, qIdx, Number(e.target.value))}
                        className="h-8 max-w-[80px] rounded border border-border bg-surface px-1 text-xs"
                      >
                        {topics.map((opt, idx) => (
                          <option key={idx} value={idx}>
                            {opt.name}
                          </option>
                        ))}
                      </select>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Move ${q.title} up`}
                      disabled={qIdx === 0}
                      onClick={() => moveQuestion(tIdx, qIdx, -1)}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Move ${q.title} down`}
                      disabled={qIdx === topic.questions.length - 1}
                      onClick={() => moveQuestion(tIdx, qIdx, 1)}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete ${q.title}`}
                      onClick={() => deleteQuestion(tIdx, qIdx)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-danger" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {skippedDuplicates.length > 0 && (
        <details className="rounded-lg border border-border bg-surface p-4">
          <summary className="cursor-pointer text-sm font-medium text-text">
            Skipped duplicates ({skippedDuplicates.length})
          </summary>
          <ul className="mt-2 space-y-1 text-xs text-text-muted">
            {skippedDuplicates.map((d, i) => (
              <li key={i} className="flex items-center gap-2">
                <Badge variant="neutral">Line {d.lineNumber}</Badge>
                <span>{d.title}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
