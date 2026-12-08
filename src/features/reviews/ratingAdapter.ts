import type { RatingInt, RatingLabel } from '@/types/domain';

export interface RatingOption {
  label: RatingLabel;
  dbValue: RatingInt;
  meaning: string;
  shortcut: string;
}

export const RATING_OPTIONS: readonly RatingOption[] = [
  {
    label: 'Again',
    dbValue: 1,
    meaning: 'Could not recall the approach, or needed the solution',
    shortcut: '1',
  },
  {
    label: 'Hard',
    dbValue: 2,
    meaning: 'Recalled part of it; needed a hint or struggled',
    shortcut: '2',
  },
  {
    label: 'Good',
    dbValue: 3,
    meaning: 'Solved independently with reasonable effort',
    shortcut: '3',
  },
  {
    label: 'Easy',
    dbValue: 4,
    meaning: 'Recalled and solved confidently',
    shortcut: '4',
  },
] as const;

export function ratingLabelToInt(label: RatingLabel): RatingInt {
  const found = RATING_OPTIONS.find((o) => o.label === label);
  return found ? found.dbValue : 3;
}

export function ratingIntToLabel(value: number): RatingLabel {
  const found = RATING_OPTIONS.find((o) => o.dbValue === value);
  return found ? found.label : 'Good';
}
