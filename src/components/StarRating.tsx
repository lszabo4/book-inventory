import { useId } from 'react';

const STAR_PATH =
  'M12 2.25l2.92 5.91 6.53.95-4.72 4.6 1.11 6.5L12 17.14 6.16 20.21l1.11-6.5-4.72-4.6 6.53-.95L12 2.25z';

const STARS = [1, 2, 3, 4, 5] as const;

export function formatRating(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace('.', ',');
}

function getStarFillMode(starIndex: number, rating: number): 'full' | 'half' | 'empty' {
  if (rating >= starIndex) return 'full';
  if (rating >= starIndex - 0.5) return 'half';
  return 'empty';
}

function StarGlyph({
  mode,
  size,
  gradientId,
}: {
  mode: 'full' | 'half' | 'empty';
  size: number;
  gradientId: string;
}) {
  const fill =
    mode === 'full' ? '#f59e0b' : mode === 'half' ? `url(#${gradientId})` : '#e2e8f0';
  const stroke = mode === 'empty' ? '#cbd5e1' : '#d97706';

  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      className="star-svg"
    >
      {mode === 'half' && (
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="50%" stopColor="#e2e8f0" />
          </linearGradient>
        </defs>
      )}
      <path
        d={STAR_PATH}
        fill={fill}
        stroke={stroke}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface StarRatingInputProps {
  value: number;
  onChange: (nextValue: number) => void;
}

export function StarRatingInput({ value, onChange }: StarRatingInputProps) {
  const idPrefix = useId();

  function handleSelect(target: number) {
    onChange(value === target ? 0 : target);
  }

  return (
    <div className="star-rating-input-row">
      <div className="star-rating-stars" role="group" aria-label="Könyv értékelése">
        {STARS.map((star) => {
          const halfVal = star - 0.5;
          const fullVal = star;
          const mode = getStarFillMode(star, value);

          return (
            <div key={star} className="star-slot">
              <StarGlyph
                mode={mode}
                size={32}
                gradientId={`${idPrefix}-half-${star}`}
              />
              <button
                type="button"
                className="star-hit star-hit-left"
                aria-label={`${formatRating(halfVal)} csillag`}
                aria-pressed={value === halfVal}
                title={`${formatRating(halfVal)} / 5`}
                onClick={() => handleSelect(halfVal)}
              />
              <button
                type="button"
                className="star-hit star-hit-right"
                aria-label={`${formatRating(fullVal)} csillag`}
                aria-pressed={value === fullVal}
                title={`${formatRating(fullVal)} / 5`}
                onClick={() => handleSelect(fullVal)}
              />
            </div>
          );
        })}
      </div>

      <span className="star-rating-value">
        {value > 0 ? `${formatRating(value)} / 5` : 'Nincs értékelve'}
      </span>

      {value > 0 && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onChange(0)}
          aria-label="Értékelés törlése"
        >
          Törlés
        </button>
      )}
    </div>
  );
}

interface StarRatingDisplayProps {
  rating: number;
}

export function StarRatingDisplay({ rating }: StarRatingDisplayProps) {
  const idPrefix = useId();
  const formatted = formatRating(rating);

  return (
    <span
      className="meta-pill rating-pill"
      aria-label={`Értékelés: ${formatted} / 5`}
      title={`Értékelés: ${formatted} / 5`}
    >
      <span className="rating-pill-stars" aria-hidden="true">
        {STARS.map((star) => (
          <StarGlyph
            key={star}
            mode={getStarFillMode(star, rating)}
            size={13}
            gradientId={`${idPrefix}-disp-${star}`}
          />
        ))}
      </span>
      <span className="rating-pill-num">{formatted}</span>
    </span>
  );
}
