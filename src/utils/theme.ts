import { applyAppIconTheme } from './appIcon';

export type SpecialThemeId = 'the-cure' | 'pride-prejudice';

export interface ThemeSettings {
  primaryColor: string;
  accentColor: string;
  specialTheme?: SpecialThemeId;
}

export interface ThemePreset {
  id: string;
  name: string;
  theme: ThemeSettings;
}

export const DEFAULT_THEME: ThemeSettings = {
  primaryColor: '#1e3a5f',
  accentColor: '#38bdf8',
};

export const THEME_PRESETS: ThemePreset[] = [
  { id: 'tengerkek', name: 'Tengerkék', theme: { primaryColor: '#1e3a5f', accentColor: '#38bdf8' } },
  { id: 'erdozold', name: 'Erdőzöld', theme: { primaryColor: '#14532d', accentColor: '#4ade80' } },
  { id: 'bordo', name: 'Bordó', theme: { primaryColor: '#7f1d1d', accentColor: '#fbbf24' } },
  { id: 'borostyan', name: 'Borostyán', theme: { primaryColor: '#f59e0b', accentColor: '#1e3a5f' } },
  {
    id: 'the-cure',
    name: 'TC',
    theme: { primaryColor: '#18181b', accentColor: '#e11d48', specialTheme: 'the-cure' },
  },
  {
    id: 'pride-prejudice',
    name: 'P&P',
    theme: {
      primaryColor: '#3f5a46',
      accentColor: '#c49a6c',
      specialTheme: 'pride-prejudice',
    },
  },
];

export function isValidSpecialTheme(value: unknown): value is SpecialThemeId {
  return value === 'the-cure' || value === 'pride-prejudice';
}

export function isValidHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

export function normalizeHexColor(value: string, fallback: string): string {
  const trimmed = value.trim().toLowerCase();
  return isValidHexColor(trimmed) ? trimmed : fallback;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function srgbToLinear(channel: number): number {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/**
 * WCAG 2.1 relatív luminancia alapján kiválasztja a jobban olvasható betűszínt
 * (fehér vagy sötét palaszürke) a megadott háttérszínhez.
 */
export function getContrastTextColor(hex: string): '#ffffff' | '#0f172a' {
  const safeHex = normalizeHexColor(hex, DEFAULT_THEME.primaryColor);
  const { r, g, b } = hexToRgb(safeHex);
  const luminance =
    0.2126 * srgbToLinear(r) +
    0.7152 * srgbToLinear(g) +
    0.0722 * srgbToLinear(b);

  const contrastWithWhite = 1.05 / (luminance + 0.05);
  const contrastWithDark = (luminance + 0.05) / 0.05;
  return contrastWithWhite >= contrastWithDark ? '#ffffff' : '#0f172a';
}

export function mixHex(
  hex: string,
  target: { r: number; g: number; b: number },
  ratio: number,
): string {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex(
    r + (target.r - r) * ratio,
    g + (target.g - g) * ratio,
    b + (target.b - b) * ratio,
  );
}

export function applyThemeColors(theme: ThemeSettings): void {
  if (typeof document === 'undefined') return;

  const primary = normalizeHexColor(theme.primaryColor, DEFAULT_THEME.primaryColor);
  const accent = normalizeHexColor(theme.accentColor, DEFAULT_THEME.accentColor);
  const contrast = getContrastTextColor(primary);
  const hover = mixHex(primary, { r: 0, g: 0, b: 0 }, 0.16);
  const gradientEnd =
    contrast === '#ffffff'
      ? mixHex(primary, { r: 255, g: 255, b: 255 }, 0.14)
      : mixHex(primary, { r: 0, g: 0, b: 0 }, 0.08);
  const soft = mixHex(primary, { r: 255, g: 255, b: 255 }, 0.86);
  const bannerStart = mixHex(primary, { r: 255, g: 255, b: 255 }, 0.72);
  const bannerEnd = mixHex(primary, { r: 255, g: 255, b: 255 }, 0.93);
  const bannerText =
    contrast === '#ffffff'
      ? primary
      : mixHex(primary, { r: 15, g: 23, b: 42 }, 0.68);

  const root = document.documentElement;
  root.style.setProperty('--primary', primary);
  root.style.setProperty('--primary-hover', hover);
  root.style.setProperty('--primary-soft', soft);
  root.style.setProperty('--primary-contrast', contrast);
  root.style.setProperty('--primary-gradient-end', gradientEnd);
  root.style.setProperty('--banner-bg-start', bannerStart);
  root.style.setProperty('--banner-bg-end', bannerEnd);
  root.style.setProperty('--banner-text', bannerText);
  root.style.setProperty('--accent', accent);

  if (theme.specialTheme && isValidSpecialTheme(theme.specialTheme)) {
    root.dataset.specialTheme = theme.specialTheme;
  } else {
    delete root.dataset.specialTheme;
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', primary);
  }

  applyAppIconTheme(primary);
}
