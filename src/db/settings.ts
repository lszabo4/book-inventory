import type { BookSortOption } from '../types/book';
import { isValidMonthDay } from '../utils/seasonal';
import { BOOK_SORT_OPTIONS } from '../utils/status';
import {
  DEFAULT_THEME,
  isValidSpecialTheme,
  normalizeHexColor,
  type ThemeSettings,
} from '../utils/theme';

const LIBRARY_TITLE_STORAGE_KEY = 'book-inventory:library-title';
const THEME_STORAGE_KEY = 'book-inventory:theme';
const DEFAULT_SORT_STORAGE_KEY = 'book-inventory:default-sort';
const BIRTHDAY_STORAGE_KEY = 'book-inventory:birthday';
const SCANNER_SOUND_STORAGE_KEY = 'book-inventory:scanner-sound';

export const MAX_LIBRARY_TITLE_LENGTH = 40;
export const FALLBACK_SORT_OPTION: BookSortOption = 'updated_desc';

export function getLibraryTitle(): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = window.localStorage.getItem(LIBRARY_TITLE_STORAGE_KEY) ?? '';
    return raw.trim().slice(0, MAX_LIBRARY_TITLE_LENGTH);
  } catch {
    return '';
  }
}

export function setLibraryTitle(value: string): string {
  const cleaned = value.replace(/\s+/g, ' ').trim().slice(0, MAX_LIBRARY_TITLE_LENGTH);
  if (typeof window !== 'undefined') {
    try {
      if (cleaned) {
        window.localStorage.setItem(LIBRARY_TITLE_STORAGE_KEY, cleaned);
      } else {
        window.localStorage.removeItem(LIBRARY_TITLE_STORAGE_KEY);
      }
    } catch {
      // localStorage írási hiba esetén is visszaadjuk a tisztított értéket
    }
  }
  return cleaned;
}

export function getThemeSettings(): ThemeSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_THEME };
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_THEME };
    const parsed = JSON.parse(raw) as Partial<ThemeSettings>;
    return {
      primaryColor: normalizeHexColor(
        parsed.primaryColor ?? '',
        DEFAULT_THEME.primaryColor,
      ),
      accentColor: normalizeHexColor(
        parsed.accentColor ?? '',
        DEFAULT_THEME.accentColor,
      ),
      ...(isValidSpecialTheme(parsed.specialTheme)
        ? { specialTheme: parsed.specialTheme }
        : {}),
    };
  } catch {
    return { ...DEFAULT_THEME };
  }
}

export function setThemeSettings(theme: ThemeSettings): ThemeSettings {
  const normalized: ThemeSettings = {
    primaryColor: normalizeHexColor(theme.primaryColor, DEFAULT_THEME.primaryColor),
    accentColor: normalizeHexColor(theme.accentColor, DEFAULT_THEME.accentColor),
    ...(isValidSpecialTheme(theme.specialTheme)
      ? { specialTheme: theme.specialTheme }
      : {}),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // ignore storage quota errors
    }
  }
  return normalized;
}

export function resetThemeSettings(): ThemeSettings {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return { ...DEFAULT_THEME };
}

export function getDefaultSortOption(): BookSortOption {
  if (typeof window === 'undefined') return FALLBACK_SORT_OPTION;
  try {
    const raw = window.localStorage.getItem(DEFAULT_SORT_STORAGE_KEY);
    if (raw && (BOOK_SORT_OPTIONS as string[]).includes(raw)) {
      return raw as BookSortOption;
    }
    return FALLBACK_SORT_OPTION;
  } catch {
    return FALLBACK_SORT_OPTION;
  }
}

export function setDefaultSortOption(sort: BookSortOption): BookSortOption {
  const valid = (BOOK_SORT_OPTIONS as string[]).includes(sort)
    ? sort
    : FALLBACK_SORT_OPTION;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DEFAULT_SORT_STORAGE_KEY, valid);
    } catch {
      // ignore
    }
  }
  return valid;
}

export function getBirthday(): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = window.localStorage.getItem(BIRTHDAY_STORAGE_KEY) ?? '';
    return isValidMonthDay(raw) ? raw.trim() : '';
  } catch {
    return '';
  }
}

export function setBirthday(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(BIRTHDAY_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
    return '';
  }
  if (!isValidMonthDay(trimmed)) {
    throw new Error('Érvénytelen dátum. Használd a HH-NN formátumot (pl. 05-14).');
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(BIRTHDAY_STORAGE_KEY, trimmed);
    } catch {
      // ignore
    }
  }
  return trimmed;
}

export function getScannerSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SCANNER_SOUND_STORAGE_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function setScannerSoundEnabled(enabled: boolean): boolean {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SCANNER_SOUND_STORAGE_KEY, String(enabled));
    } catch {
      // ignore
    }
  }
  return enabled;
}
