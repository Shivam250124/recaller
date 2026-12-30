import { z } from 'zod';

export const LEETCODE_PROBLEM_URL_RE =
  /^https?:\/\/(?:www\.)?leetcode\.com(?:\/[a-z]{2})?\/problems\/([a-z0-9-]+)\/?/i;

export const GEEKSFORGEEKS_URL_RE =
  /^https?:\/\/(?:www\.)?geeksforgeeks\.org\/([^\s?#]+)(?:\?[^\s#]*)?(?:#[^\s]*)?$/i;

export type QuestionPlatform = 'leetcode' | 'geeksforgeeks';

export function normalizeLeetCodeUrl(raw: string): { slug: string; canonicalUrl: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return null;
  const match = trimmed.match(LEETCODE_PROBLEM_URL_RE);
  if (!match || !match[1]) return null;
  const slug = match[1].toLowerCase();
  return {
    slug,
    canonicalUrl: `https://leetcode.com/problems/${slug}/`,
  };
}

export function normalizeQuestionUrl(raw: string): {
  platform: QuestionPlatform;
  slug: string | null;
  canonicalUrl: string;
} | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return null;

  const lc = normalizeLeetCodeUrl(trimmed);
  if (lc) {
    return { platform: 'leetcode', slug: lc.slug, canonicalUrl: lc.canonicalUrl };
  }

  const gfgMatch = trimmed.match(GEEKSFORGEEKS_URL_RE);
  if (gfgMatch && gfgMatch[1]) {
    const cleanPath = gfgMatch[1].replace(/^\/+/, '');
    if (!cleanPath) return null;
    return {
      platform: 'geeksforgeeks',
      slug: null,
      canonicalUrl: `https://www.geeksforgeeks.org/${cleanPath}`,
    };
  }

  return null;
}

export function detectQuestionPlatform(url: string | null | undefined): QuestionPlatform | null {
  if (!url) return null;
  if (LEETCODE_PROBLEM_URL_RE.test(url)) return 'leetcode';
  if (GEEKSFORGEEKS_URL_RE.test(url)) return 'geeksforgeeks';
  return null;
}

export function stripLeadingQuestionNumber(title: string): string {
  const stripped = title.replace(/^\s*\d+\.\s+/, '').trim();
  return stripped || title.trim();
}

export function resolveQuestionDisplayTitle(params: {
  title: string;
  customTitle?: string | null;
}): string {
  const raw = params.customTitle?.trim() ? params.customTitle : params.title;
  return stripLeadingQuestionNumber(raw);
}

export function resolveQuestionDisplayUrl(params: {
  canonicalUrl?: string | null;
  customUrl?: string | null;
}): string | null {
  if (params.customUrl !== undefined && params.customUrl !== null) {
    return params.customUrl === '' ? null : params.customUrl;
  }
  return params.canonicalUrl ?? null;
}

export function formatNumberedQuestionTitle(params: {
  title: string;
  customTitle?: string | null;
  roadmapNumber?: number | null;
}): string {
  const cleanTitle = resolveQuestionDisplayTitle(params);
  return params.roadmapNumber != null && params.roadmapNumber > 0
    ? `${params.roadmapNumber}. ${cleanTitle}`
    : cleanTitle;
}

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .max(254, 'Email must be at most 254 characters')
  .email('Enter a valid email address');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .refine((v) => /[a-zA-Z]/.test(v) && /[0-9]/.test(v), {
    message: 'Password must include at least one letter and one digit',
  });

export const displayNameSchema = z
  .string()
  .trim()
  .max(80, 'Display name must be at most 80 characters');

export const roadmapNameSchema = z
  .string()
  .trim()
  .min(1, 'Roadmap name is required')
  .max(120, 'Roadmap name must be at most 120 characters');

export const roadmapDescriptionSchema = z
  .string()
  .trim()
  .max(1000, 'Description must be at most 1000 characters');

export const topicNameSchema = z
  .string()
  .trim()
  .min(1, 'Topic name is required')
  .max(120, 'Topic name must be at most 120 characters');

export const questionTitleSchema = z
  .string()
  .trim()
  .min(1, 'Question title is required')
  .max(200, 'Question title must be at most 200 characters');

export const externalIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{1,5}$/, 'External ID must be 1 to 5 digits')
  .nullable()
  .or(z.literal(''));

export const leetcodeUrlSchema = z
  .string()
  .trim()
  .refine((v) => v === '' || normalizeLeetCodeUrl(v) !== null, {
    message: 'Enter a valid LeetCode problem URL (https://leetcode.com/problems/...)',
  });

export const questionUrlSchema = z
  .string()
  .trim()
  .refine((v) => v === '' || normalizeQuestionUrl(v) !== null, {
    message: 'Enter a valid LeetCode or GeeksforGeeks URL',
  });

export const userSettingsSchema = z.object({
  display_name: displayNameSchema,
  timezone: z.string().trim().min(1, 'Timezone is required'),
  max_new_per_day: z.coerce.number().int().min(0).max(100),
  max_reviews_per_day: z.coerce.number().int().min(0).max(500),
  workload_mode: z.enum(['standard', 'light', 'bare_minimum']),
  desired_retention: z.coerce.number().min(0.7).max(0.98),
});

export const submitReviewFormSchema = z.object({
  rating: z.enum(['Again', 'Hard', 'Good', 'Easy']),
  elapsedMinutes: z.union([z.coerce.number().min(0).max(600), z.literal('')]).optional(),
  usedHint: z.boolean().default(false),
  viewedSolution: z.boolean().default(false),
  notes: z.string().max(2000, 'Notes must be at most 2000 characters').optional(),
});

export const questionNoteSchema = z.object({
  body: z.string().max(20000, 'Note must be at most 20,000 characters'),
});
