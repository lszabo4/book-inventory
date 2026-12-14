import {
  cleanAuthorNames,
  extractYearFromDateString,
  isValidHttpUrl,
  normalizeIsbn,
} from '../utils/normalize';

export type IsbnLookupSource = 'google-books' | 'open-library' | 'moly';

export interface IsbnLookupBookData {
  isbn: string;
  title: string;
  authors: string[];
  publisher?: string;
  publishedYear?: number;
  infoUrl?: string;
  coverUrl?: string;
  source: IsbnLookupSource;
}

export type IsbnLookupResult =
  | { status: 'found'; data: IsbnLookupBookData }
  | { status: 'not_found'; isbn: string }
  | { status: 'offline'; isbn: string; message: string }
  | { status: 'error'; isbn: string; message: string };

export interface IsbnLookupOptions {
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

interface GoogleBooksResponse {
  items?: Array<{
    volumeInfo?: {
      title?: string;
      subtitle?: string;
      authors?: string[];
      publisher?: string;
      publishedDate?: string;
      infoLink?: string;
      canonicalVolumeLink?: string;
      imageLinks?: {
        thumbnail?: string;
        smallThumbnail?: string;
      };
    };
  }>;
}

interface OpenLibraryResponse {
  [key: string]:
    | {
        title?: string;
        subtitle?: string;
        authors?: Array<{ name?: string }>;
        publishers?: Array<{ name?: string }>;
        publish_date?: string;
        url?: string;
        cover?: {
          medium?: string;
          small?: string;
          large?: string;
        };
      }
    | undefined;
}

type ProviderResult =
  | { outcome: 'found'; data: IsbnLookupBookData }
  | { outcome: 'not_found' }
  | { outcome: 'failed' };

async function fetchJsonWithTimeout<T>(
  url: string,
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<{ ok: true; data: T } | { ok: false }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchFn(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      return { ok: false };
    }
    const data = (await response.json()) as T;
    return { ok: true, data };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

function combineTitle(title?: string, subtitle?: string): string {
  const main = title?.trim() ?? '';
  const sub = subtitle?.trim() ?? '';
  if (!main) return '';
  if (!sub || main.toLowerCase().includes(sub.toLowerCase())) return main;
  return `${main}: ${sub}`;
}

function sanitizeApiUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const upgraded = raw.trim().replace(/^http:\/\//i, 'https://');
  return isValidHttpUrl(upgraded) ? upgraded : undefined;
}

async function queryGoogleBooks(
  isbn: string,
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<ProviderResult> {
  const url = `https://www.googleapis.com/books/v1/volumes?q=isbn:${encodeURIComponent(isbn)}`;
  const res = await fetchJsonWithTimeout<GoogleBooksResponse>(url, fetchFn, timeoutMs);
  if (!res.ok) return { outcome: 'failed' };

  const info = res.data.items?.[0]?.volumeInfo;
  const title = combineTitle(info?.title, info?.subtitle);
  if (!title) return { outcome: 'not_found' };

  const publisher = info?.publisher?.trim() || undefined;
  const publishedYear = extractYearFromDateString(info?.publishedDate);
  const infoUrl = sanitizeApiUrl(info?.canonicalVolumeLink ?? info?.infoLink);
  const coverUrl = sanitizeApiUrl(
    info?.imageLinks?.thumbnail ?? info?.imageLinks?.smallThumbnail,
  );

  return {
    outcome: 'found',
    data: {
      isbn,
      title,
      authors: cleanAuthorNames(info?.authors ?? []),
      ...(publisher ? { publisher } : {}),
      ...(publishedYear !== undefined ? { publishedYear } : {}),
      ...(infoUrl ? { infoUrl } : {}),
      ...(coverUrl ? { coverUrl } : {}),
      source: 'google-books',
    },
  };
}

async function queryOpenLibrary(
  isbn: string,
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<ProviderResult> {
  const key = `ISBN:${isbn}`;
  const url = `https://openlibrary.org/api/books?bibkeys=${encodeURIComponent(key)}&format=json&jscmd=data`;
  const res = await fetchJsonWithTimeout<OpenLibraryResponse>(url, fetchFn, timeoutMs);
  if (!res.ok) return { outcome: 'failed' };

  const entry = res.data[key];
  const title = combineTitle(entry?.title, entry?.subtitle);
  if (!title) return { outcome: 'not_found' };

  const rawAuthors = (entry?.authors ?? [])
    .map((a) => a.name ?? '')
    .filter((name) => name.trim().length > 0);
  const publisher = entry?.publishers?.[0]?.name?.trim() || undefined;
  const publishedYear = extractYearFromDateString(entry?.publish_date);
  const infoUrl = sanitizeApiUrl(entry?.url);
  const coverUrl = sanitizeApiUrl(
    entry?.cover?.medium ?? entry?.cover?.small ?? entry?.cover?.large,
  );

  return {
    outcome: 'found',
    data: {
      isbn,
      title,
      authors: cleanAuthorNames(rawAuthors),
      ...(publisher ? { publisher } : {}),
      ...(publishedYear !== undefined ? { publishedYear } : {}),
      ...(infoUrl ? { infoUrl } : {}),
      ...(coverUrl ? { coverUrl } : {}),
      source: 'open-library',
    },
  };
}

async function fetchTextWithTimeout(
  url: string,
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<{ ok: true; text: string } | { ok: false }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    // Simple CORS kérés egyedi fejlécek nélkül (nincs preflight)
    const response = await fetchFn(url, { signal: controller.signal });
    if (!response.ok) {
      return { ok: false };
    }
    const text = await response.text();
    return { ok: true, text };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

function decodeHtmlEntities(str: string): string {
  if (!str) return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\s+/g, ' ')
    .trim();
}

function getMetaContent(html: string, propName: string): string {
  const re1 = new RegExp(
    `<meta[^>]+(?:property|name)="${propName}"[^>]+content="([^"]+)"`,
    'i',
  );
  const re2 = new RegExp(
    `<meta[^>]+content="([^"]+)"[^>]+(?:property|name)="${propName}"`,
    'i',
  );
  const raw = re1.exec(html)?.[1] ?? re2.exec(html)?.[1] ?? '';
  return decodeHtmlEntities(raw);
}

async function queryMoly(
  isbn: string,
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<ProviderResult> {
  const searchUrl = `https://moly.hu/kereses?utf8=%E2%9C%93&query=${encodeURIComponent(isbn)}`;
  const searchRes = await fetchTextWithTimeout(searchUrl, fetchFn, timeoutMs);
  if (!searchRes.ok) return { outcome: 'failed' };

  const linkMatch = searchRes.text.match(/href="(\/konyvek\/[^"#?]+)"/);
  if (!linkMatch?.[1]) return { outcome: 'not_found' };

  const bookUrl = `https://moly.hu${linkMatch[1]}`;
  const pageRes = await fetchTextWithTimeout(bookUrl, fetchFn, timeoutMs);
  if (!pageRes.ok) return { outcome: 'failed' };

  const html = pageRes.text;
  const ogTitle = getMetaContent(html, 'og:title');
  if (!ogTitle) return { outcome: 'not_found' };

  const parts = ogTitle
    .split(' · ')
    .map((p) => p.trim())
    .filter(Boolean);
  const title = parts[0] ?? '';
  if (!title) return { outcome: 'not_found' };

  const rawAuthors = parts.length >= 2 && parts[1] !== 'Könyv' ? parts[1] : '';
  const authors = rawAuthors
    ? cleanAuthorNames(rawAuthors.split(/\s*[–—]\s*|\s*,\s*/))
    : [];

  const coverUrl = sanitizeApiUrl(getMetaContent(html, 'og:image'));
  const infoUrl = sanitizeApiUrl(getMetaContent(html, 'og:url') || bookUrl);

  let publisher: string | undefined;
  let publishedYear: number | undefined;
  const isbnIdx = html.indexOf(isbn);
  if (isbnIdx !== -1) {
    const snippet = html.slice(Math.max(0, isbnIdx - 450), isbnIdx + 120);
    const pubMatch = snippet.match(/href="\/kiadok\/[^"]+"[^>]*>([^<]+)<\/a>([^<]*)/i);
    if (pubMatch) {
      publisher = decodeHtmlEntities(pubMatch[1]) || undefined;
      publishedYear = extractYearFromDateString(pubMatch[2]);
    }
  }

  return {
    outcome: 'found',
    data: {
      isbn,
      title,
      authors,
      ...(publisher ? { publisher } : {}),
      ...(publishedYear !== undefined ? { publishedYear } : {}),
      ...(infoUrl ? { infoUrl } : {}),
      ...(coverUrl ? { coverUrl } : {}),
      source: 'moly',
    },
  };
}

export async function lookupBookByIsbn(
  rawIsbn: string,
  options: IsbnLookupOptions = {},
): Promise<IsbnLookupResult> {
  const isbn = normalizeIsbn(rawIsbn);
  if (!isbn) {
    return { status: 'not_found', isbn: '' };
  }

  const timeoutMs = options.timeoutMs ?? 6000;
  const fetchFn = options.fetchFn ?? fetch;

  if (!options.fetchFn && typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      status: 'offline',
      isbn,
      message: 'Nincs internetkapcsolat. A könyv adatai kézzel is megadhatók.',
    };
  }

  const googleResult = await queryGoogleBooks(isbn, fetchFn, timeoutMs);
  if (googleResult.outcome === 'found') {
    return { status: 'found', data: googleResult.data };
  }

  const openLibraryResult = await queryOpenLibrary(isbn, fetchFn, timeoutMs);
  if (openLibraryResult.outcome === 'found') {
    return { status: 'found', data: openLibraryResult.data };
  }

  const molyResult = await queryMoly(isbn, fetchFn, timeoutMs);
  if (molyResult.outcome === 'found') {
    return { status: 'found', data: molyResult.data };
  }

  if (
    googleResult.outcome === 'failed' &&
    openLibraryResult.outcome === 'failed' &&
    molyResult.outcome === 'failed'
  ) {
    return {
      status: 'error',
      isbn,
      message:
        'A könyvadatbázisok jelenleg nem elérhetők. Próbáld a magyar bolti gyorskeresőket vagy a kézi kitöltést.',
    };
  }

  return { status: 'not_found', isbn };
}
