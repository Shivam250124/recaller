import * as React from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/forms/Button';
import { Input } from '@/components/forms/Input';
import { Label } from '@/components/forms/Label';
import { Textarea } from '@/components/forms/Textarea';
import { useToast } from '@/components/feedback/ToastProvider';
import { getUserErrorMessage } from '@/lib/errors';
import { MAX_IMPORT_CHARS, parseRoadmapText } from '@/features/importer/parser';
import { type ParseResult, type ParsedTopic } from '@/features/importer/classify';
import { ImportPreviewEditor } from '@/features/importer/ImportPreviewEditor';
import { useCreateBlankRoadmap, useSaveImportedRoadmap } from './hooks';
import { createRoadmapSchema } from './schemas';

type BlankValues = z.infer<typeof createRoadmapSchema>;

export function NewRoadmapPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const createBlank = useCreateBlankRoadmap();
  const saveImported = useSaveImportedRoadmap();

  const blankForm = useForm<BlankValues>({
    resolver: zodResolver(createRoadmapSchema),
    defaultValues: { name: '', description: '' },
  });

  // Import state
  const [importName, setImportName] = React.useState('');
  const [importDesc, setImportDesc] = React.useState('');
  const [rawText, setRawText] = React.useState('');
  const [treatNumbersAsIds, setTreatNumbersAsIds] = React.useState(true);
  const [parseResult, setParseResult] = React.useState<ParseResult | null>(null);
  const [editedTopics, setEditedTopics] = React.useState<ParsedTopic[]>([]);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  const handleBlankSubmit = async (values: BlankValues) => {
    try {
      const id = await createBlank.mutateAsync(values);
      pushToast({ title: 'Roadmap created', variant: 'success' });
      navigate(`/app/roadmaps/${id}`);
    } catch (err) {
      pushToast({ title: getUserErrorMessage(err), variant: 'danger' });
    }
  };

  const runParse = (text: string, numbersAsIds: boolean) => {
    const res = parseRoadmapText(text, {
      treatLeadingNumbersAsProblemIds: numbersAsIds,
      defaultTopicName: 'General',
    });
    setParseResult(res);
    setEditedTopics(res.topics);
  };

  const handleToggleNumbers = (next: boolean) => {
    setTreatNumbersAsIds(next);
    runParse(rawText, next);
  };

  const handleSaveImport = async () => {
    setSaveError(null);
    if (!importName.trim()) {
      setSaveError('Roadmap name is required.');
      return;
    }
    try {
      const id = await saveImported.mutateAsync({
        name: importName.trim(),
        description: importDesc.trim(),
        topics: editedTopics,
      });
      pushToast({ title: 'Roadmap imported', variant: 'success' });
      navigate(`/app/roadmaps/${id}`);
    } catch (err) {
      setSaveError(getUserErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text">Create or import roadmap</h1>
        <p className="mt-1 text-sm text-text-muted">
          Start from a blank roadmap or paste a problem list to preview before saving.
        </p>
      </div>

      <Tabs.Root defaultValue="blank" className="space-y-4">
        <Tabs.List className="inline-flex rounded-md border border-border bg-surface p-1">
          <Tabs.Trigger
            value="blank"
            className="rounded px-4 py-1.5 text-sm font-medium text-text-muted data-[state=active]:bg-primary data-[state=active]:text-primary-fg"
          >
            Blank
          </Tabs.Trigger>
          <Tabs.Trigger
            value="import"
            className="rounded px-4 py-1.5 text-sm font-medium text-text-muted data-[state=active]:bg-primary data-[state=active]:text-primary-fg"
          >
            Import
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="blank">
          <form
            onSubmit={blankForm.handleSubmit(handleBlankSubmit)}
            className="max-w-xl space-y-4 rounded-lg border border-border bg-surface p-6"
          >
            <div>
              <Label htmlFor="blank-name">Roadmap name</Label>
              <Input
                id="blank-name"
                placeholder="e.g. NeetCode 150"
                className="mt-1"
                {...blankForm.register('name')}
              />
              {blankForm.formState.errors.name && (
                <p className="mt-1 text-xs text-danger">
                  {blankForm.formState.errors.name.message}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="blank-desc">Description (optional)</Label>
              <Textarea id="blank-desc" className="mt-1" {...blankForm.register('description')} />
            </div>
            <Button type="submit" disabled={createBlank.isPending}>
              {createBlank.isPending ? 'Creating...' : 'Create roadmap'}
            </Button>
          </form>
        </Tabs.Content>

        <Tabs.Content value="import" className="space-y-4">
          <div className="grid gap-4 rounded-lg border border-border bg-surface p-6 sm:grid-cols-2">
            <div>
              <Label htmlFor="import-name">Roadmap name</Label>
              <Input
                id="import-name"
                placeholder="e.g. Blind 75"
                className="mt-1"
                value={importName}
                onChange={(e) => setImportName(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="import-desc">Description (optional)</Label>
              <Input
                id="import-desc"
                className="mt-1"
                value={importDesc}
                onChange={(e) => setImportDesc(e.target.value)}
              />
            </div>
          </div>

          {!parseResult ? (
            <div className="space-y-3 rounded-lg border border-border bg-surface p-6">
              <div className="flex items-center justify-between">
                <Label htmlFor="import-raw">Paste problem list</Label>
                <span
                  className={`text-xs ${
                    rawText.length >= MAX_IMPORT_CHARS
                      ? 'font-semibold text-danger'
                      : 'text-text-muted'
                  }`}
                >
                  {rawText.length.toLocaleString()} / {MAX_IMPORT_CHARS.toLocaleString()} chars
                </span>
              </div>
              <Textarea
                id="import-raw"
                rows={12}
                maxLength={MAX_IMPORT_CHARS}
                placeholder={'# Arrays\n1. Two Sum\nhttps://leetcode.com/problems/3sum/'}
                value={rawText}
                onChange={(e) => setRawText(e.target.value.slice(0, MAX_IMPORT_CHARS))}
              />
              <Button
                disabled={rawText.trim().length === 0}
                onClick={() => runParse(rawText, treatNumbersAsIds)}
              >
                Preview import
              </Button>
            </div>
          ) : (
            <ImportPreviewEditor
              topics={editedTopics}
              skippedDuplicates={parseResult.skippedDuplicates}
              truncated={parseResult.truncated}
              treatNumbersAsIds={treatNumbersAsIds}
              onToggleNumbersAsIds={handleToggleNumbers}
              onChangeTopics={setEditedTopics}
              onBackToPaste={() => setParseResult(null)}
              onSave={handleSaveImport}
              isSaving={saveImported.isPending}
              saveError={saveError}
            />
          )}
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
