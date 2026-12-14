import { getHungarianStoreLinks } from '../services/storeLinks';

interface StoreLinksBarProps {
  query: string;
  label?: string;
}

export function StoreLinksBar({ query, label }: StoreLinksBarProps) {
  const links = getHungarianStoreLinks(query);
  if (links.length === 0) return null;

  return (
    <div className="store-links-box">
      <div className="store-links-label">
        {label ?? 'Keresés magyar könyvesboltokban (új lapon):'}
      </div>
      <div className="store-links-row">
        {links.map((store) => (
          <a
            key={store.id}
            href={store.url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline btn-sm"
          >
            {store.name} ↗
          </a>
        ))}
      </div>
    </div>
  );
}
