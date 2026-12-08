import { describe, expect, it } from 'vitest';
import { RATING_OPTIONS, ratingIntToLabel, ratingLabelToInt } from './ratingAdapter';

describe('ratingAdapter', () => {
  it('exposes all four ratings with distinct db values and meanings', () => {
    expect(RATING_OPTIONS).toHaveLength(4);
    expect(RATING_OPTIONS.map((o) => o.label)).toEqual(['Again', 'Hard', 'Good', 'Easy']);
  });

  it('converts between UI labels and DB integers', () => {
    expect(ratingLabelToInt('Again')).toBe(1);
    expect(ratingLabelToInt('Hard')).toBe(2);
    expect(ratingLabelToInt('Good')).toBe(3);
    expect(ratingLabelToInt('Easy')).toBe(4);

    expect(ratingIntToLabel(1)).toBe('Again');
    expect(ratingIntToLabel(2)).toBe('Hard');
    expect(ratingIntToLabel(3)).toBe('Good');
    expect(ratingIntToLabel(4)).toBe('Easy');
  });
});
