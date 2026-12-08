import { LEETCODE_PROBLEM_URL_RE } from '@/lib/validation';

export type LineKind = 'blank' | 'separator' | 'topic' | 'question' | 'unparsed';

export type ParseWarning = 'ambiguous_leading_number' | 'duplicate_in_import' | 'unsupported_host';

export interface ParseOptions {
  treatLeadingNumbersAsProblemIds: boolean;
  defaultTopicName: string;
}

export interface ParsedQuestion {
  lineNumber: number;
  raw: string;
  title: string;
  externalId: string | null;
  slug: string | null;
  canonicalUrl: string | null;
  confidence: 'resolved_url' | 'id_and_title' | 'title_only';
  warnings: ParseWarning[];
}

export interface ParsedTopic {
  name: string;
  lineNumber: number;
  questions: ParsedQuestion[];
}

export interface ParseResult {
  topics: ParsedTopic[];
  skippedDuplicates: ParsedQuestion[];
  totals: {
    topics: number;
    questions: number;
    warnings: number;
    ignoredLines: number;
  };
  lineReport: Array<{ lineNumber: number; kind: LineKind; message?: string }>;
  truncated: boolean;
}

const ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF]/g;
const LEADING_CHECKBOX_RE = /^\s*(?:[-*•+]\s+)?\[[ xX]\]\s*/;
const TRAILING_EMPHASIS_RE = /[*_`~]+$/;
const SEPARATOR_RE = /^[-=_*~\s]{3,}$/;
const URL_RE = /https?:\/\/[^\s)]+/;
const MARKDOWN_HEADING_RE = /^#{1,6}\s+(.+)$/;
const NUMBERED_QUESTION_RE = /^(\d{1,5})\s*[.):-]\s*(\S.*)$/;
const BULLETED_QUESTION_RE = /^[-*•+]\s+(.+)$/;
// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;

export function normalizeLine(raw: string): string {
  let s = raw.replace(ZERO_WIDTH_RE, '').normalize('NFKC').trim();
  s = s.replace(/\s+/g, ' ');
  s = s.replace(LEADING_CHECKBOX_RE, '').trim();
  s = s.replace(TRAILING_EMPHASIS_RE, '').trim();
  return s;
}

export function slugToTitleCase(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function normalizeTitleForDedupe(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ');
}

function extractUrlQuestion(
  line: string,
  urlMatch: string,
  lineNumber: number,
  raw: string,
): ParsedQuestion {
  const lcMatch = urlMatch.match(LEETCODE_PROBLEM_URL_RE);
  if (lcMatch && lcMatch[1]) {
    const slug = lcMatch[1].toLowerCase();
    const canonicalUrl = `https://leetcode.com/problems/${slug}/`;
    const outsideText = line
      .replace(urlMatch, '')
      .replace(/^[-*•+|:\s]+|[-*•+|:\s]+$/g, '')
      .replace(/^\[(.*)\]\(\s*\)$/, '$1')
      .trim();
    const title = outsideText.length > 0 ? outsideText : slugToTitleCase(slug);
    return {
      lineNumber,
      raw,
      title,
      externalId: null,
      slug,
      canonicalUrl,
      confidence: 'resolved_url',
      warnings: [],
    };
  }

  return {
    lineNumber,
    raw,
    title: line,
    externalId: null,
    slug: null,
    canonicalUrl: null,
    confidence: 'title_only',
    warnings: ['unsupported_host'],
  };
}

function isLikelyQuestionLine(line: string): boolean {
  if (!line || line.length > 300 || CONTROL_CHAR_RE.test(line) || SEPARATOR_RE.test(line)) {
    return false;
  }
  if (URL_RE.test(line)) return true;
  if (NUMBERED_QUESTION_RE.test(line)) return true;
  if (BULLETED_QUESTION_RE.test(line)) return true;
  if (line.includes('\t') || line.includes(' | ')) return true;
  if (MARKDOWN_HEADING_RE.test(line)) return false;
  if (line.endsWith(':') && !/^\d+\./.test(line)) return false;
  if (
    (line.startsWith('[') && line.endsWith(']')) ||
    (line.startsWith('<') && line.endsWith('>'))
  ) {
    return false;
  }
  return true;
}

export function classifyLine(
  line: string,
  lineNumber: number,
  raw: string,
  nextNonBlankLines: string[],
  options: ParseOptions,
): { kind: LineKind; topicName?: string; question?: ParsedQuestion; message?: string } {
  // 1. blank
  if (line.length === 0) {
    return { kind: 'blank' };
  }

  // 10 (safety check early for control chars / >300 chars)
  if (line.length > 300 || CONTROL_CHAR_RE.test(line)) {
    return {
      kind: 'unparsed',
      message:
        line.length > 300 ? 'Line exceeds 300 characters' : 'Line contains control characters',
    };
  }

  // 2. separator
  if (SEPARATOR_RE.test(line)) {
    return { kind: 'separator' };
  }

  // 3. question by URL
  const urlMatch = line.match(URL_RE);
  if (urlMatch && urlMatch[0]) {
    return {
      kind: 'question',
      question: extractUrlQuestion(line, urlMatch[0], lineNumber, raw),
    };
  }

  // 4. explicit heading
  const mdHeading = line.match(MARKDOWN_HEADING_RE);
  if (mdHeading && mdHeading[1]) {
    const cleaned = mdHeading[1].replace(/\s*\(\d+\)\s*$/, '').trim();
    return { kind: 'topic', topicName: cleaned || options.defaultTopicName };
  }
  if (line.endsWith(':') && !/^\d+\./.test(line)) {
    const cleaned = line
      .slice(0, -1)
      .replace(/\s*\(\d+\)\s*$/, '')
      .trim();
    if (cleaned.length > 0) {
      return { kind: 'topic', topicName: cleaned };
    }
  }
  if (
    (line.startsWith('[') && line.endsWith(']')) ||
    (line.startsWith('<') && line.endsWith('>'))
  ) {
    const cleaned = line
      .slice(1, -1)
      .replace(/\s*\(\d+\)\s*$/, '')
      .trim();
    if (cleaned.length > 0) {
      return { kind: 'topic', topicName: cleaned };
    }
  }

  // 5. numbered question
  const numMatch = line.match(NUMBERED_QUESTION_RE);
  if (numMatch && numMatch[1] && numMatch[2]) {
    const num = numMatch[1];
    const rest = numMatch[2].trim();
    if (options.treatLeadingNumbersAsProblemIds) {
      return {
        kind: 'question',
        question: {
          lineNumber,
          raw,
          title: rest,
          externalId: num,
          slug: null,
          canonicalUrl: null,
          confidence: 'id_and_title',
          warnings: ['ambiguous_leading_number'],
        },
      };
    }
    return {
      kind: 'question',
      question: {
        lineNumber,
        raw,
        title: rest,
        externalId: null,
        slug: null,
        canonicalUrl: null,
        confidence: 'title_only',
        warnings: ['ambiguous_leading_number'],
      },
    };
  }

  // 6. bulleted question
  const bulletMatch = line.match(BULLETED_QUESTION_RE);
  if (bulletMatch && bulletMatch[1]) {
    return {
      kind: 'question',
      question: {
        lineNumber,
        raw,
        title: bulletMatch[1].trim(),
        externalId: null,
        slug: null,
        canonicalUrl: null,
        confidence: 'title_only',
        warnings: [],
      },
    };
  }

  // 7. delimited line
  if (line.includes('\t') || line.includes(' | ')) {
    const sep = line.includes('\t') ? '\t' : ' | ';
    const parts = line
      .split(sep)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      let title = parts[0] ?? line;
      let externalId: string | null = null;
      let slug: string | null = null;
      let canonicalUrl: string | null = null;
      let confidence: ParsedQuestion['confidence'] = 'title_only';
      const warnings: ParseWarning[] = [];

      for (const part of parts) {
        const partUrl = part.match(URL_RE);
        if (partUrl && partUrl[0]) {
          const urlQ = extractUrlQuestion(part, partUrl[0], lineNumber, raw);
          slug = urlQ.slug;
          canonicalUrl = urlQ.canonicalUrl;
          if (urlQ.warnings.includes('unsupported_host')) {
            warnings.push('unsupported_host');
          } else {
            confidence = 'resolved_url';
          }
          if (title === part && urlQ.title) {
            title = urlQ.title;
          }
        } else if (/^\d{1,5}$/.test(part)) {
          externalId = part;
          if (confidence === 'title_only') {
            confidence = 'id_and_title';
          }
        }
      }

      return {
        kind: 'question',
        question: {
          lineNumber,
          raw,
          title,
          externalId,
          slug,
          canonicalUrl,
          confidence,
          warnings,
        },
      };
    }
  }

  // 8. implicit heading
  if (
    line.length <= 60 &&
    !/[.!?]$/.test(line) &&
    nextNonBlankLines.slice(0, 3).some((l) => isLikelyQuestionLine(l))
  ) {
    return {
      kind: 'topic',
      topicName: line.replace(/\s*\(\d+\)\s*$/, '').trim(),
    };
  }

  // 9. question by title
  return {
    kind: 'question',
    question: {
      lineNumber,
      raw,
      title: line,
      externalId: null,
      slug: null,
      canonicalUrl: null,
      confidence: 'title_only',
      warnings: [],
    },
  };
}
