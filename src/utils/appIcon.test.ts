import { describe, expect, it } from 'vitest';
import {
  buildAppIconSvg,
  buildDynamicManifestDataUrl,
  buildSvgDataUrl,
  getPresetManifestHref,
} from './appIcon';
import { DEFAULT_THEME, THEME_PRESETS } from './theme';

describe('Alkalmazás ikon és manifest témázás', () => {
  it('a választott főszínt beleírja a generált SVG ikonba', () => {
    const svg = buildAppIconSvg('#7f1d1d');
    expect(svg).toContain('<svg ');
    expect(svg).toContain('fill="#7f1d1d"');
    expect(svg).not.toContain('fill="#1e3a5f"');
  });

  it('érvénytelen szín esetén az alapértelmezett főszínt használja', () => {
    const svg = buildAppIconSvg('ervenytelen');
    expect(svg).toContain(`fill="${DEFAULT_THEME.primaryColor}"`);
  });

  it('data URL-t készít az SVG-ből', () => {
    const url = buildSvgDataUrl('<svg></svg>');
    expect(url.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    expect(decodeURIComponent(url.split(',')[1])).toBe('<svg></svg>');
  });

  it('az alapértelmezett presethez a fő manifestet, a többi presethez saját manifestet ad', () => {
    expect(getPresetManifestHref(DEFAULT_THEME.primaryColor)).toBe('./manifest.webmanifest');
    expect(getPresetManifestHref('#14532D')).toBe('./manifest-erdozold.webmanifest');
    expect(getPresetManifestHref('#7f1d1d')).toBe('./manifest-bordo.webmanifest');
    expect(getPresetManifestHref('#f59e0b')).toBe('./manifest-borostyan.webmanifest');
    expect(getPresetManifestHref('#18181b')).toBe('./manifest-the-cure.webmanifest');
    expect(getPresetManifestHref('#3f5a46')).toBe('./manifest-pride-prejudice.webmanifest');
  });

  it('minden presetnek egyedi id-ja van', () => {
    const ids = THEME_PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('egyedi szín esetén null-t ad a preset manifestre', () => {
    expect(getPresetManifestHref('#123456')).toBeNull();
  });

  it('dinamikus manifest data URL abszolút start_url és scope értékeket tartalmaz', () => {
    const dataUrl = buildDynamicManifestDataUrl(
      '#123456',
      'https://example.com/book-inventory/index.html',
      'data:image/png;base64,AAA',
      'data:image/png;base64,BBB',
    );
    expect(dataUrl.startsWith('data:application/manifest+json;charset=utf-8,')).toBe(true);
    const parsed = JSON.parse(decodeURIComponent(dataUrl.split(',')[1]));
    expect(parsed.theme_color).toBe('#123456');
    expect(parsed.start_url).toBe('https://example.com/book-inventory/');
    expect(parsed.scope).toBe('https://example.com/book-inventory/');
    expect(parsed.icons).toHaveLength(2);
    expect(parsed.icons[0].src).toBe('data:image/png;base64,AAA');
    expect(parsed.icons[1].src).toBe('data:image/png;base64,BBB');
  });
});
