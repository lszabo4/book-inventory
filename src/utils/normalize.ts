/**
 * Ékezet- és kis/nagybetű-független normalizálás kereséshez és deduplikáláshoz.
 * Pl. "  Szabó   Magda " -> "szabo magda"
 */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * ISBN tisztítása: kötőjelek, szóközök eltávolítása, X nagybetűsítése.
 * Üres érték esetén undefined-ot ad vissza.
 */
export function normalizeIsbn(value?: string | null): string | undefined {
  if (!value) return undefined;
  const cleaned = value.replace(/[\s-]+/g, '').toUpperCase();
  return cleaned.length > 0 ? cleaned : undefined;
}

export function isValidIsbn10(isbn: string): boolean {
  if (!/^\d{9}[\dX]$/.test(isbn)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const ch = isbn[i];
    const digit = ch === 'X' ? 10 : Number(ch);
    sum += digit * (10 - i);
  }
  return sum % 11 === 0;
}

export function isValidIsbn13(isbn: string): boolean {
  if (!/^\d{13}$/.test(isbn)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = Number(isbn[i]);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return checkDigit === Number(isbn[12]);
}

export function isValidIsbn(value?: string | null): boolean {
  const normalized = normalizeIsbn(value);
  if (!normalized) return false;
  return isValidIsbn13(normalized) || isValidIsbn10(normalized);
}

/**
 * Rugalmas olvasási dátum validálása: YYYY, YYYY-MM vagy YYYY-MM-DD.
 */
export function isValidReadDate(value: string): boolean {
  const trimmed = value.trim();
  if (/^\d{4}$/.test(trimmed)) {
    const year = Number(trimmed);
    return year >= 1900 && year <= 2100;
  }

  const ymMatch = /^(\d{4})-(\d{2})$/.exec(trimmed);
  if (ymMatch) {
    const year = Number(ymMatch[1]);
    const month = Number(ymMatch[2]);
    return year >= 1900 && year <= 2100 && month >= 1 && month <= 12;
  }

  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
      return false;
    }
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }

  return false;
}

export function normalizeReadDate(value: string): string {
  const trimmed = value.trim();
  if (!isValidReadDate(trimmed)) {
    throw new Error(`Érvénytelen dátum: "${value}". Elvárt formátum: ÉÉÉÉ, ÉÉÉÉ-HH vagy ÉÉÉÉ-HH-NN.`);
  }
  return trimmed;
}

export function normalizeOptionalFlexibleDate(value?: string | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return normalizeReadDate(trimmed);
}

/**
 * Szerzőnevek listájának tisztítása (üres nevek kiszűrése, duplikációk eltávolítása sorrend megtartásával).
 */
export function cleanAuthorNames(names: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of names) {
    const trimmed = raw.replace(/\s+/g, ' ').trim();
    if (!trimmed) continue;
    const normalized = normalizeText(trimmed);
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(trimmed);
  }

  return result;
}

export function isValidPublishedYear(value?: number | string | null): boolean {
  if (value === undefined || value === null) return false;
  const str = String(value).trim();
  if (!/^\d{4}$/.test(str)) return false;
  const year = Number(str);
  return year >= 1400 && year <= 2100;
}

export function normalizePublishedYear(value?: number | string | null): number | undefined {
  if (value === undefined || value === null) return undefined;
  const str = String(value).trim();
  if (!str) return undefined;
  if (!isValidPublishedYear(str)) {
    throw new Error(`Érvénytelen kiadási év: "${str}". 4 jegyű évszámot adj meg (1400–2100).`);
  }
  return Number(str);
}

/**
 * 4 jegyű évszám kinyerése tetszőleges API dátumszövegből (pl. "2018-05-12" vagy "May 2018").
 */
export function extractYearFromDateString(raw?: string | null): number | undefined {
  if (!raw) return undefined;
  const match = /\b(1[4-9]\d{2}|20\d{2}|2100)\b/.exec(raw);
  return match ? Number(match[1]) : undefined;
}

export function isValidHttpUrl(value?: string | null): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function normalizeHttpUrl(value?: string | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (!isValidHttpUrl(trimmed)) {
    throw new Error(`Érvénytelen URL: "${trimmed}". Csak http:// vagy https:// cím adható meg.`);
  }
  return trimmed;
}

function parseRatingNumber(value?: number | string | null): number | null {
  if (value === undefined || value === null) return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : Number.NaN;
  }
  const trimmed = value.trim().replace(',', '.');
  if (!trimmed) return null;
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return Number.NaN;
  return Number(trimmed);
}

/**
 * Értékelés validálása: 0 és 5 közötti szám, 0.5-ös lépésekben (0, 0.5, 1, ..., 5).
 */
export function isValidRating(value?: number | string | null): boolean {
  const num = parseRatingNumber(value);
  if (num === null || Number.isNaN(num)) return false;
  return num >= 0 && num <= 5 && Math.round(num * 2) === num * 2;
}

export function normalizeRating(value?: number | string | null): number | undefined {
  const num = parseRatingNumber(value);
  if (num === null) return undefined;
  if (Number.isNaN(num) || num < 0 || num > 5 || Math.round(num * 2) !== num * 2) {
    throw new Error(
      `Érvénytelen értékelés: "${String(value)}". 0 és 5 közötti érték adható meg, 0.5-ös lépésekben.`,
    );
  }
  return num === 0 ? undefined : num;
}
