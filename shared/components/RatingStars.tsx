import React from 'react';
import { Star } from 'lucide-react';

interface RatingStarsProps {
  value: number;
  onChange?: (rating: number) => void;
  size?: 'sm' | 'md';
}

export const RatingStars: React.FC<RatingStarsProps> = ({ value, onChange, size = 'sm' }) => {
  const iconCls = size === 'md' ? 'w-6 h-6' : 'w-4 h-4';

  if (onChange) {
    return (
      <div className="inline-flex items-center gap-1" role="radiogroup" aria-label="Rating out of 5 stars">
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= value;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={value === star}
              aria-label={`Rate ${star} out of 5 stars`}
              onClick={() => onChange(star)}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] hover:bg-amber-50 transition-colors"
            >
              <Star
                className={`${iconCls} ${
                  active ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                }`}
                aria-hidden
              />
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`Rated ${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${iconCls} ${
            star <= Math.round(value) ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
          }`}
          aria-hidden
        />
      ))}
    </div>
  );
};
