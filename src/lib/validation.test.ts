import { describe, expect, it } from 'vitest';
import {
  detectQuestionPlatform,
  formatNumberedQuestionTitle,
  leetcodeUrlSchema,
  normalizeLeetCodeUrl,
  normalizeQuestionUrl,
  passwordSchema,
  questionUrlSchema,
  resolveQuestionDisplayTitle,
  resolveQuestionDisplayUrl,
  roadmapNameSchema,
  stripLeadingQuestionNumber,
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

  it('supports LeetCode and GeeksforGeeks URLs and rejects invalid URLs', () => {
    expect(
      normalizeQuestionUrl('https://www.geeksforgeeks.org/problems/reverse-a-linked-list/1'),
    ).toEqual({
      platform: 'geeksforgeeks',
      slug: null,
      canonicalUrl: 'https://www.geeksforgeeks.org/problems/reverse-a-linked-list/1',
    });
    expect(normalizeQuestionUrl('http://geeksforgeeks.org/dsa/reverse-a-linked-list/')).toEqual({
      platform: 'geeksforgeeks',
      slug: null,
      canonicalUrl: 'https://www.geeksforgeeks.org/dsa/reverse-a-linked-list/',
    });
    expect(
      detectQuestionPlatform('https://www.geeksforgeeks.org/problems/reverse-a-linked-list/1'),
    ).toBe('geeksforgeeks');
    expect(detectQuestionPlatform('https://leetcode.com/problems/two-sum/')).toBe('leetcode');
    expect(questionUrlSchema.safeParse('https://evil.com/problems/two-sum').success).toBe(false);
    expect(
      questionUrlSchema.safeParse('https://www.geeksforgeeks.org/dsa/reverse-a-linked-list/')
        .success,
    ).toBe(true);
  });

  it('strips legacy leading question numbers without altering clean titles', () => {
    expect(stripLeadingQuestionNumber('50. Reverse Linked List')).toBe('Reverse Linked List');
    expect(stripLeadingQuestionNumber('62. Balanced Strings —')).toBe('Balanced Strings —');
    expect(stripLeadingQuestionNumber('Two Sum')).toBe('Two Sum');
  });

  it('resolves custom title, custom URL (3-state), and roadmap numbering consistently', () => {
    expect(
      formatNumberedQuestionTitle({
        title: '51. Cycle Detection —',
        customTitle: 'Linked List Cycle - Hash Table',
        roadmapNumber: 49,
      }),
    ).toBe('49. Linked List Cycle - Hash Table');

    expect(
      formatNumberedQuestionTitle({
        title: '47. Insertion',
        customTitle: null,
        roadmapNumber: null,
      }),
    ).toBe('Insertion');

    expect(
      resolveQuestionDisplayTitle({
        title: '50. Reverse Linked List —',
        customTitle: null,
      }),
    ).toBe('Reverse Linked List —');

    expect(
      resolveQuestionDisplayUrl({
        canonicalUrl: 'https://leetcode.com/problems/two-sum/',
        customUrl: null,
      }),
    ).toBe('https://leetcode.com/problems/two-sum/');

    expect(
      resolveQuestionDisplayUrl({
        canonicalUrl: 'https://leetcode.com/problems/two-sum/',
        customUrl: '',
      }),
    ).toBeNull();

    expect(
      resolveQuestionDisplayUrl({
        canonicalUrl: null,
        customUrl: 'https://www.geeksforgeeks.org/problems/merge-sort/1',
      }),
    ).toBe('https://www.geeksforgeeks.org/problems/merge-sort/1');
  });
});
