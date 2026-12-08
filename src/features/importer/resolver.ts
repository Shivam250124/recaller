import { normalizeLeetCodeUrl } from '@/lib/validation';
import { slugToTitleCase } from './classify';

export interface ResolvedProblem {
  platform: 'leetcode';
  externalId: string | null;
  title: string;
  slug: string | null;
  canonicalUrl: string | null;
  source: 'user_input' | 'licensed_dataset' | 'approved_provider';
}

export interface ProblemResolver {
  resolveByUrl(url: string, fallbackTitle?: string): Promise<ResolvedProblem | null>;
  resolveBySlug(slug: string): Promise<ResolvedProblem | null>;
  resolveById(externalId: string): Promise<ResolvedProblem | null>;
  resolveByTitle(title: string): Promise<ResolvedProblem[]>;
}

export class UserInputResolver implements ProblemResolver {
  async resolveByUrl(url: string, fallbackTitle?: string): Promise<ResolvedProblem | null> {
    const normalized = normalizeLeetCodeUrl(url);
    if (!normalized) return null;
    return {
      platform: 'leetcode',
      externalId: null,
      title: fallbackTitle?.trim() || slugToTitleCase(normalized.slug),
      slug: normalized.slug,
      canonicalUrl: normalized.canonicalUrl,
      source: 'user_input',
    };
  }

  async resolveBySlug(slug: string): Promise<ResolvedProblem | null> {
    const clean = slug.trim().toLowerCase();
    if (!/^[a-z0-9-]{1,120}$/.test(clean)) return null;
    return {
      platform: 'leetcode',
      externalId: null,
      title: slugToTitleCase(clean),
      slug: clean,
      canonicalUrl: `https://leetcode.com/problems/${clean}/`,
      source: 'user_input',
    };
  }

  async resolveById(_externalId: string): Promise<ResolvedProblem | null> {
    return null;
  }

  async resolveByTitle(_title: string): Promise<ResolvedProblem[]> {
    return [];
  }
}

export const defaultProblemResolver = new UserInputResolver();
