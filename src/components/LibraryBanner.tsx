import type { SeasonalEvent } from '../utils/seasonal';
import { isTopCornerSeasonal, SeasonalIcon } from './SeasonalIcon';

interface LibraryBannerProps {
  title: string;
  seasonalEvent?: SeasonalEvent | null;
}

export function LibraryBanner({ title, seasonalEvent }: LibraryBannerProps) {
  const seasonalClass = !seasonalEvent
    ? ''
    : isTopCornerSeasonal(seasonalEvent)
      ? 'library-banner-seasonal-left'
      : 'library-banner-seasonal-right';

  return (
    <div className={`library-banner ${seasonalClass}`}>
      <span className="library-banner-title">{title}</span>
      {seasonalEvent && <SeasonalIcon event={seasonalEvent} placement="banner" />}
    </div>
  );
}
