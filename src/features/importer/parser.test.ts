import { describe, expect, it } from 'vitest';
import { MAX_IMPORT_LINES, parseRoadmapText } from './parser';
import { defaultProblemResolver } from './resolver';
import mixedTxt from '../../test/fixtures/importer/mixed.txt?raw';
import urlsOnlyTxt from '../../test/fixtures/importer/urls-only.txt?raw';
import headingsFreeTxt from '../../test/fixtures/importer/headings-free.txt?raw';
import duplicatesTxt from '../../test/fixtures/importer/duplicates.txt?raw';
import unsupportedHostTxt from '../../test/fixtures/importer/unsupported-host.txt?raw';
import crlfTxt from '../../test/fixtures/importer/crlf.txt?raw';

const FIXTURES: Record<string, string> = {
  'mixed.txt': mixedTxt,
  'urls-only.txt': urlsOnlyTxt,
  'headings-free.txt': headingsFreeTxt,
  'duplicates.txt': duplicatesTxt,
  'unsupported-host.txt': unsupportedHostTxt,
  'crlf.txt': crlfTxt,
};

const fixture = (name: string) => FIXTURES[name] ?? '';

describe('parseRoadmapText', () => {
  it('parses mixed.txt with topics, URLs, numbered items, bullets, and delimited lines', () => {
    const res = parseRoadmapText(fixture('mixed.txt'), {
      treatLeadingNumbersAsProblemIds: true,
      defaultTopicName: 'General',
    });

    expect(res.truncated).toBe(false);
    expect(res.topics.map((t) => t.name)).toEqual(['Arrays & Hashing', 'Trees']);
    expect(res.totals.questions).toBe(6);

    const arraysQs = res.topics[0]?.questions ?? [];
    expect(arraysQs[0]).toMatchObject({
      title: 'Two Sum',
      externalId: '1',
      confidence: 'id_and_title',
    });
    expect(arraysQs[0]?.warnings).toContain('ambiguous_leading_number');

    expect(arraysQs[1]).toMatchObject({
      title: 'Contains Duplicate',
      slug: 'contains-duplicate',
      canonicalUrl: 'https://leetcode.com/problems/contains-duplicate/',
      confidence: 'resolved_url',
    });

    expect(arraysQs[2]).toMatchObject({
      title: 'Valid Anagram',
      confidence: 'title_only',
    });

    const treeQs = res.topics[1]?.questions ?? [];
    expect(treeQs[0]).toMatchObject({
      title: 'Invert Binary Tree',
      slug: 'invert-binary-tree',
      confidence: 'resolved_url',
    });
    expect(treeQs[1]).toMatchObject({
      title: 'Same Tree',
      externalId: '226',
    });
    expect(treeQs[2]).toMatchObject({
      title: '104 | Maximum Depth of Binary Tree',
      externalId: null,
      slug: 'maximum-depth-of-binary-tree',
      confidence: 'resolved_url',
    });
  });

  it('toggles treatLeadingNumbersAsProblemIds cleanly', () => {
    const res = parseRoadmapText('1. Two Sum\n2. Add Two Numbers', {
      treatLeadingNumbersAsProblemIds: false,
      defaultTopicName: 'General',
    });

    const qs = res.topics[0]?.questions ?? [];
    expect(qs[0]?.externalId).toBeNull();
    expect(qs[0]?.confidence).toBe('title_only');
    expect(qs[0]?.warnings).toContain('ambiguous_leading_number');
  });

  it('parses urls-only.txt into default topic', () => {
    const res = parseRoadmapText(fixture('urls-only.txt'));
    expect(res.topics).toHaveLength(1);
    expect(res.topics[0]?.name).toBe('General');
    expect(res.topics[0]?.questions.map((q) => q.slug)).toEqual([
      'two-sum',
      '3sum',
      'number-of-islands',
      'lru-cache',
    ]);
  });

  it('parses headings-free.txt into default topic', () => {
    const res = parseRoadmapText(fixture('headings-free.txt'));
    expect(res.topics).toHaveLength(1);
    expect(res.topics[0]?.name).toBe('General');
    expect(res.topics[0]?.questions).toHaveLength(4);
  });

  it('deduplicates by slug, externalId, and normalized title in duplicates.txt', () => {
    const res = parseRoadmapText(fixture('duplicates.txt'));
    expect(res.totals.questions).toBe(2);
    expect(res.skippedDuplicates).toHaveLength(3);
    expect(res.skippedDuplicates.every((d) => d.warnings.includes('duplicate_in_import'))).toBe(
      true,
    );
  });

  it('flags unsupported hosts in unsupported-host.txt without storing URL', () => {
    const res = parseRoadmapText(fixture('unsupported-host.txt'));
    const qs = res.topics[0]?.questions ?? [];
    expect(qs[0]?.canonicalUrl).toBeNull();
    expect(qs[0]?.confidence).toBe('title_only');
    expect(qs[0]?.warnings).toContain('unsupported_host');
    expect(qs[1]?.canonicalUrl).toBe('https://leetcode.com/problems/two-sum/');
  });

  it('normalizes CRLF line endings in crlf.txt', () => {
    const res = parseRoadmapText(fixture('crlf.txt'));
    expect(res.topics[0]?.name).toBe('Sliding Window');
    expect(res.topics[0]?.questions).toHaveLength(2);
  });

  it('truncates imports exceeding 5,000 lines', () => {
    const lines = Array.from({ length: 6000 }, (_, i) => `- Problem ${i + 1}`).join('\n');
    const res = parseRoadmapText(lines);
    expect(res.truncated).toBe(true);
    expect(res.lineReport).toHaveLength(MAX_IMPORT_LINES);
    expect(res.totals.questions).toBe(MAX_IMPORT_LINES);
  });

  it('reopens repeated topic names case-insensitively', () => {
    const res = parseRoadmapText('# Arrays\n- One\n# arrays\n- Two');
    expect(res.topics).toHaveLength(1);
    expect(res.topics[0]?.questions).toHaveLength(2);
  });

  it('handles delimited lines, implicit headings, and unparsed long lines', () => {
    const longLine = 'x'.repeat(305);
    const input = [
      'Dynamic Programming',
      '198 | House Robber',
      '[Graph Problems]',
      'Clone Graph',
      longLine,
    ].join('\n');

    const res = parseRoadmapText(input);
    expect(res.topics.map((t) => t.name)).toEqual(['Dynamic Programming', 'Graph Problems']);
    expect(res.topics[0]?.questions[0]).toMatchObject({
      externalId: '198',
      confidence: 'id_and_title',
    });
    expect(res.totals.ignoredLines).toBe(1);
  });
});

describe('UserInputResolver', () => {
  it('resolves valid leetcode URLs and returns null/[] for ID/title', async () => {
    const byUrl = await defaultProblemResolver.resolveByUrl('http://leetcode.com/problems/two-sum');
    expect(byUrl).toMatchObject({
      slug: 'two-sum',
      canonicalUrl: 'https://leetcode.com/problems/two-sum/',
      source: 'user_input',
    });
    expect(await defaultProblemResolver.resolveById('1')).toBeNull();
    expect(await defaultProblemResolver.resolveByTitle('Two Sum')).toEqual([]);
  });
});
