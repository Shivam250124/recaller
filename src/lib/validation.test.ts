import { describe, expect, it } from 'vitest';
import {
  leetcodeUrlSchema,
  normalizeLeetCodeUrl,
  passwordSchema,
  roadmapNameSchema,
} from './validation';

describe('validation schemas', () => {
  it('upgrades http to https for valid leetcode problem URLs and rejects javascript:', () => {
    expect(normalizeLeetCodeUrl('http://www.leetcode.com/problems/two-sum')).toEqual({
      slug: 'two-sum',
      canonicalUrl: 'https://leetcode.com/problems/two-sum/',
    });
    expect(normalizeLeetCodeUrl('HTTPS://LeetCode.com/Problems/Two-Sum/')).toEqual({
      slug: 'two-sum',
      canonicalUrl: 'https://leetcode.com/problems/two-sum/',
    });
    expect(normalizeLeetCodeUrl('javascript:alert(1)')).toBeNull();
    expect(leetcodeUrlSchema.safeParse('https://evil.com/problems/two-sum').success).toBe(false);
    expect(leetcodeUrlSchema.safeParse('https://leetcode.com/problems/two-sum/').success).toBe(
      true,
    );
  });

  it('enforces password minimum rules', () => {
    expect(passwordSchema.safeParse('short1').success).toBe(false);
    expect(passwordSchema.safeParse('onlyletters').success).toBe(false);
    expect(passwordSchema.safeParse('12345678').success).toBe(false);
    expect(passwordSchema.safeParse('Test1234!').success).toBe(true);
  });

  it('rejects whitespace-only roadmap names', () => {
    expect(roadmapNameSchema.safeParse('   ').success).toBe(false);
    expect(roadmapNameSchema.safeParse('Blind 75').success).toBe(true);
  });
});
