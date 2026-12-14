import type { SeasonalEvent } from '../utils/seasonal';
import { SeasonalIcon } from './SeasonalIcon';

interface LibraryBannerProps {
  title: string;
  seasonalEvent?: SeasonalEvent | null;
}

export function LibraryBanner({ title, seasonalEvent }: LibraryBannerProps) {
  return (
    <div className={`library-banner ${seasonalEvent ? 'library-banner-has-seasonal' : ''}`}>
      <span className="library-banner-title">{title}</span>
      {seasonalEvent && <SeasonalIcon event={seasonalEvent} placement="banner" />}
    </div>
  );
}
