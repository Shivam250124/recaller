import { RATING_OPTIONS } from './ratingAdapter';
import type { RatingLabel } from '@/types/domain';
import { cn } from '@/lib/utils';

interface RatingButtonsProps {
  value: RatingLabel | null;
  onChange: (rating: RatingLabel) => void;
  disabled?: boolean;
}

const VARIANT_CLASSES: Record<RatingLabel, string> = {
  Again:
    'border-danger/50 hover:bg-danger/10 data-[selected=true]:bg-danger data-[selected=true]:text-danger-fg',
  Hard: 'border-warning/50 hover:bg-warning/10 data-[selected=true]:bg-warning data-[selected=true]:text-warning-fg',
  Good: 'border-primary/50 hover:bg-primary/10 data-[selected=true]:bg-primary data-[selected=true]:text-primary-fg',
  Easy: 'border-success/50 hover:bg-success/10 data-[selected=true]:bg-success data-[selected=true]:text-success-fg',
};

export function RatingButtons({ value, onChange, disabled }: RatingButtonsProps) {
  return (
    <div role="radiogroup" aria-label="Recall rating" className="grid gap-2 sm:grid-cols-2">
      {RATING_OPTIONS.map((option) => {
        const selected = value === option.label;
        return (
          <button
            key={option.label}
            type="button"
            role="radio"
            aria-checked={selected}
            data-selected={selected}
            disabled={disabled}
            onClick={() => onChange(option.label)}
            className={cn(
              'flex flex-col items-start rounded-md border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50',
              VARIANT_CLASSES[option.label],
            )}
          >
            <span className="text-sm font-semibold">{option.label}</span>
            <span className={cn('mt-0.5 text-xs', selected ? 'opacity-90' : 'text-text-muted')}>
              {option.meaning}
            </span>
          </button>
        );
      })}
    </div>
  );
}
