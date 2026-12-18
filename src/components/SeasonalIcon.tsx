import type { SeasonalEvent } from '../utils/seasonal';

interface SeasonalIconProps {
  event: SeasonalEvent;
  placement?: 'banner' | 'footer';
}

export function isTopCornerSeasonal(event?: SeasonalEvent | null): boolean {
  return event?.id === 'christmas' || event?.id === 'new-year';
}

export function SeasonalIcon({ event, placement = 'footer' }: SeasonalIconProps) {
  const size = placement === 'banner' ? 30 : 22;
  const bannerPosClass = isTopCornerSeasonal(event)
    ? event.id === 'christmas'
      ? 'seasonal-icon-banner-hat'
      : 'seasonal-icon-banner-top-left'
    : 'seasonal-icon-banner-bottom-right';
  const className =
    placement === 'banner'
      ? `seasonal-icon seasonal-icon-banner ${bannerPosClass}`
      : 'seasonal-icon seasonal-icon-footer';

  if (event.id === 'birthday') {
    return (
      <span className={className} title={event.label} aria-label={event.label}>
        <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true">
          <rect x="4" y="13" width="20" height="11" rx="2.5" fill="#fde68a" stroke="#b45309" strokeWidth="1" />
          <path d="M4 16c2 1.8 4 1.8 5 0s3-1.8 5 0 4 1.8 5 0 3-1.8 5 0v-2.2A2 2 0 0 0 22 12H6a2 2 0 0 0-2 1.8V16z" fill="#f472b6" />
          <rect x="12.8" y="6.5" width="2.4" height="5.5" rx="0.8" fill="#38bdf8" stroke="#0369a1" strokeWidth="0.7" />
          <path d="M14 2.2c1.4 1.5 1.6 3.1 0 4.3-1.6-1.2-1.4-2.8 0-4.3z" fill="#f59e0b" />
        </svg>
      </span>
    );
  }

  if (event.id === 'nameday') {
    return (
      <span className={className} title={event.label} aria-label={event.label}>
        <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true">
          <circle cx="14" cy="7.5" r="4" fill="#f472b6" stroke="#be185d" strokeWidth="0.8" />
          <circle cx="20" cy="12" r="4" fill="#f472b6" stroke="#be185d" strokeWidth="0.8" />
          <circle cx="17.8" cy="19" r="4" fill="#f472b6" stroke="#be185d" strokeWidth="0.8" />
          <circle cx="10.2" cy="19" r="4" fill="#f472b6" stroke="#be185d" strokeWidth="0.8" />
          <circle cx="8" cy="12" r="4" fill="#f472b6" stroke="#be185d" strokeWidth="0.8" />
          <circle cx="14" cy="14" r="3.4" fill="#facc15" stroke="#ca8a04" strokeWidth="0.8" />
        </svg>
      </span>
    );
  }

  if (event.id === 'book-day') {
    return (
      <span className={className} title={event.label} aria-label={event.label}>
        <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true">
          <path
            d="M3 9.5A2.5 2.5 0 0 1 5.5 7H12a2 2 0 0 1 2 2v13a1.5 1.5 0 0 0-1.5-1.5H5.5A2.5 2.5 0 0 0 3 23V9.5z"
            fill="#ffffff"
            stroke="#475569"
            strokeWidth="1.2"
          />
          <path
            d="M25 9.5A2.5 2.5 0 0 0 22.5 7H16a2 2 0 0 0-2 2v13a1.5 1.5 0 0 1 1.5-1.5h7A2.5 2.5 0 0 1 25 23V9.5z"
            fill="#ffffff"
            stroke="#475569"
            strokeWidth="1.2"
          />
          <path
            d="M14 10.2c-.8-1.4-2.8-1.4-3.4.1-.6 1.4.4 2.9 3.4 4.7 3-1.8 4-3.3 3.4-4.7-.6-1.5-2.6-1.5-3.4-.1z"
            fill="#e11d48"
          />
        </svg>
      </span>
    );
  }

  if (event.id === 'halloween') {
    return (
      <span className={className} title={event.label} aria-label={event.label}>
        <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true">
          <path d="M13 4h2.2l.6 4.2h-3.4L13 4z" fill="#15803d" />
          <ellipse cx="14" cy="16" rx="10" ry="8" fill="#f97316" stroke="#c2410c" strokeWidth="1" />
          <polygon points="9.2,14.5 11.4,11.5 12.6,14.5" fill="#1e293b" />
          <polygon points="15.4,14.5 16.6,11.5 18.8,14.5" fill="#1e293b" />
          <path d="M9.5 18.2c1.6 1.8 7.4 1.8 9 0" fill="none" stroke="#1e293b" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </span>
    );
  }

  if (event.id === 'christmas') {
    return (
      <span className={className} title={event.label} aria-label={event.label}>
        <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true">
          <path
            d="M4 20c1.2-8.2 7-14 14-14 3.2 0 5.4 2 5.4 4.4-3-.6-5.2.7-6.4 3 1.8 1.2 3 3.4 3 6.6H4z"
            fill="#dc2626"
            stroke="#991b1b"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <rect
            x="2.5"
            y="18.5"
            width="18.5"
            height="4.4"
            rx="2.2"
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="0.9"
          />
          <circle
            cx="23.2"
            cy="11.2"
            r="2.7"
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="0.9"
          />
        </svg>
      </span>
    );
  }

  if (event.id === 'easter') {
    return (
      <span className={className} title={event.label} aria-label={event.label}>
        <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true">
          <ellipse cx="10.2" cy="7.5" rx="2.4" ry="5.5" fill="#ffffff" stroke="#64748b" strokeWidth="1.1" />
          <ellipse cx="10.2" cy="7.9" rx="1.1" ry="3.3" fill="#f9a8d4" />
          <ellipse cx="17.8" cy="7.5" rx="2.4" ry="5.5" fill="#ffffff" stroke="#64748b" strokeWidth="1.1" />
          <ellipse cx="17.8" cy="7.9" rx="1.1" ry="3.3" fill="#f9a8d4" />
          <circle cx="14" cy="17" r="6.2" fill="#ffffff" stroke="#64748b" strokeWidth="1.1" />
          <circle cx="11.8" cy="16.2" r="1" fill="#1e293b" />
          <circle cx="16.2" cy="16.2" r="1" fill="#1e293b" />
          <ellipse cx="14" cy="18.3" rx="1.3" ry="0.85" fill="#ec4899" />
        </svg>
      </span>
    );
  }

  // new-year: arany csillagszóró / tűzijáték
  return (
    <span className={className} title={event.label} aria-label={event.label}>
      <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true">
        <path
          d="M14 2.5l2 6.2 6.5-1.4-4.8 4.5 3.6 6.2-6.2-2.2-1.1 6.7-2.2-6.7-6.2 2.2 3.6-6.2-4.8-4.5 6.5 1.4L14 2.5z"
          fill="#f59e0b"
          stroke="#b45309"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <circle cx="23" cy="21" r="1.8" fill="#0ea5e9" />
        <circle cx="5.5" cy="21.5" r="1.4" fill="#e11d48" />
      </svg>
    </span>
  );
}
