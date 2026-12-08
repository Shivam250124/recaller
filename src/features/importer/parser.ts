import {
  classifyLine,
  normalizeLine,
  normalizeTitleForDedupe,
  type LineKind,
  type ParseOptions,
  type ParseResult,
  type ParsedQuestion,
  type ParsedTopic,
} from './classify';

export const MAX_IMPORT_CHARS = 200_000;
export const MAX_IMPORT_LINES = 5_000;

export function parseRoadmapText(
  input: string,
  options: ParseOptions = {
    treatLeadingNumbersAsProblemIds: true,
    defaultTopicName: 'General',
  },
): ParseResult {
  const normalizedInput = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = normalizedInput.split('\n');
  const truncated = rawLines.length > MAX_IMPORT_LINES;
  const linesToProcess = truncated ? rawLines.slice(0, MAX_IMPORT_LINES) : rawLines;
  const normalizedLines = linesToProcess.map((l) => normalizeLine(l));

  const topics: ParsedTopic[] = [];
  const topicByKey = new Map<string, ParsedTopic>();
  let currentTopic: ParsedTopic | null = null;

  const seenSlugs = new Set<string>();
  const seenExternalIds = new Set<string>();
  const seenTitles = new Set<string>();
  const skippedDuplicates: ParsedQuestion[] = [];

  const lineReport: Array<{ lineNumber: number; kind: LineKind; message?: string }> = [];
  let ignoredLines = 0;
  let warningsCount = 0;

  const getOrCreateTopic = (name: string, lineNumber: number): ParsedTopic => {
    const key = name.trim().toLowerCase();
    const existing = topicByKey.get(key);
    if (existing) return existing;
    const created: ParsedTopic = { name: name.trim(), lineNumber, questions: [] };
    topicByKey.set(key, created);
    topics.push(created);
    return created;
  };

  for (let i = 0; i < normalizedLines.length; i++) {
    const lineNumber = i + 1;
    const raw = linesToProcess[i] ?? '';
    const norm = normalizedLines[i] ?? '';

    const nextNonBlank: string[] = [];
    for (let j = i + 1; j < normalizedLines.length && nextNonBlank.length < 3; j++) {
      const candidate = normalizedLines[j] ?? '';
      if (candidate.length > 0) {
        nextNonBlank.push(candidate);
      }
    }

    const result = classifyLine(norm, lineNumber, raw, nextNonBlank, options);
    lineReport.push({
      lineNumber,
      kind: result.kind,
      ...(result.message ? { message: result.message } : {}),
    });

    if (result.kind === 'blank' || result.kind === 'separator' || result.kind === 'unparsed') {
      ignoredLines++;
      continue;
    }

    if (result.kind === 'topic' && result.topicName) {
      currentTopic = getOrCreateTopic(result.topicName, lineNumber);
      continue;
    }

    if (result.kind === 'question' && result.question) {
      const q = result.question;
      const normTitle = normalizeTitleForDedupe(q.title);
      const isDuplicate =
        (q.slug !== null && seenSlugs.has(q.slug)) ||
        (q.externalId !== null && seenExternalIds.has(q.externalId)) ||
        (normTitle.length > 0 && seenTitles.has(normTitle));

      if (isDuplicate) {
        const dup: ParsedQuestion = {
          ...q,
          warnings: [...q.warnings, 'duplicate_in_import'],
        };
        skippedDuplicates.push(dup);
        warningsCount += dup.warnings.length;
        continue;
      }

      if (q.slug) seenSlugs.add(q.slug);
      if (q.externalId) seenExternalIds.add(q.externalId);
      if (normTitle) seenTitles.add(normTitle);

      if (!currentTopic) {
        currentTopic = getOrCreateTopic(options.defaultTopicName || 'General', lineNumber);
      }

      currentTopic.questions.push(q);
      warningsCount += q.warnings.length;
    }
  }

  const totalQuestions = topics.reduce((sum, t) => sum + t.questions.length, 0);

  return {
    topics,
    skippedDuplicates,
    totals: {
      topics: topics.length,
      questions: totalQuestions,
      warnings: warningsCount,
      ignoredLines,
    },
    lineReport,
    truncated,
  };
}
