import { normalizeIsbn } from '../utils/normalize';

export type HungarianStoreId = 'libri' | 'lira' | 'bookline' | 'moly';

export interface StoreSearchLink {
  id: HungarianStoreId;
  name: string;
  url: string;
}

function isIsbnQuery(rawQuery: string): boolean {
  const cleaned = normalizeIsbn(rawQuery);
  return Boolean(cleaned && /^(\d{13}|\d{9}[\dX])$/.test(cleaned));
}

function buildLiraUrl(encodedQuery: string, isIsbn: boolean): string {
  const titleParam = isIsbn ? '' : encodedQuery;
  const isbnParam = isIsbn ? encodedQuery : '';
  return (
    'https://www.lira.hu/hu/reszletes_kereso' +
    '?listorder=release_date&listdirection=desc&listpagenumber=50&listcurrentpage=0' +
    `&detaled_search_category=&detaled_search_title=${titleParam}` +
    `&detaled_search_isbn=${isbnParam}` +
    '&detaled_search_year=&detaled_search_price1=&detaled_search_price2=' +
    '&detaled_search_author=&detaled_search_publisher=&detaled_search_publisher_id=' +
    '&detaled_search_description=&detaled_search_labels=&detaled_search_series=' +
    '&detaled_search_series_id=&detaled_search_preorder=1&detaled_search_type=AND'
  );
}

const STORES: Array<{
  id: HungarianStoreId;
  name: string;
  buildUrl: (encodedQuery: string, isIsbn: boolean) => string;
}> = [
  {
    id: 'libri',
    name: 'Libri',
    buildUrl: (q) => `https://www.libri.hu/talalatok/?autocomplete=1&text=${q}`,
  },
  {
    id: 'lira',
    name: 'Líra',
    buildUrl: buildLiraUrl,
  },
  {
    id: 'bookline',
    name: 'Bookline',
    buildUrl: (q) => `https://bookline.hu/search/search.action?searchfield=${q}`,
  },
  {
    id: 'moly',
    name: 'Moly.hu',
    buildUrl: (q) => `https://moly.hu/kereses?utf8=%E2%9C%93&query=${q}`,
  },
];

/**
 * Gyorskereső linkeket generál a 4 ismert magyar könyvesbolt / adatbázis oldalára
 * ISBN vagy cím alapján (100% szerver nélkül, új lapon megnyitható).
 */
export function getHungarianStoreLinks(rawQuery: string): StoreSearchLink[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];

  const isIsbn = isIsbnQuery(trimmed);
  const queryValue = isIsbn ? (normalizeIsbn(trimmed) ?? trimmed) : trimmed;
  const encoded = encodeURIComponent(queryValue);

  return STORES.map((store) => ({
    id: store.id,
    name: store.name,
    url: store.buildUrl(encoded, isIsbn),
  }));
}
