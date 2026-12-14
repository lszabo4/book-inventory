import { describe, expect, it } from 'vitest';
import { getContrastTextColor, normalizeHexColor } from './theme';

describe('Témaszín és automatikus kontraszt', () => {
  it('sötét színekhez fehér betűszínt választ', () => {
    expect(getContrastTextColor('#1e3a5f')).toBe('#ffffff');
    expect(getContrastTextColor('#000000')).toBe('#ffffff');
    expect(getContrastTextColor('#7f1d1d')).toBe('#ffffff');
    expect(getContrastTextColor('#14532d')).toBe('#ffffff');
  });

  it('világos színekhez sötét betűszínt választ', () => {
    expect(getContrastTextColor('#ffffff')).toBe('#0f172a');
    expect(getContrastTextColor('#facc15')).toBe('#0f172a');
    expect(getContrastTextColor('#a7f3d0')).toBe('#0f172a');
    expect(getContrastTextColor('#f59e0b')).toBe('#0f172a');
  });

  it('érvénytelen hex esetén az alapértelmezett színt adja vissza', () => {
    expect(normalizeHexColor('nem-szin', '#1e3a5f')).toBe('#1e3a5f');
    expect(normalizeHexColor('#ABC123', '#1e3a5f')).toBe('#abc123');
  });
});
