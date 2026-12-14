import { describe, expect, it } from 'vitest';
import { getEasterSunday, getSeasonalEvent } from './seasonal';

describe('Ünnepi (seasonal) ikon logika', () => {
  it('pontosan kiszámítja a húsvétvasárnap dátumát', () => {
    expect(getEasterSunday(2026)).toEqual({ month: 4, day: 5 });
    expect(getEasterSunday(2027)).toEqual({ month: 3, day: 28 });
    expect(getEasterSunday(2028)).toEqual({ month: 4, day: 16 });
  });

  it('karácsony körül Mikulás sapkát ad vissza', () => {
    expect(getSeasonalEvent(new Date(2026, 11, 14))?.id).toBe('christmas');
    expect(getSeasonalEvent(new Date(2026, 11, 24))?.id).toBe('christmas');
    expect(getSeasonalEvent(new Date(2026, 11, 28))?.id).toBe('christmas');
    expect(getSeasonalEvent(new Date(2026, 11, 13))).toBeNull();
  });

  it('újév körül újévi ikont ad vissza', () => {
    expect(getSeasonalEvent(new Date(2026, 11, 31))?.id).toBe('new-year');
    expect(getSeasonalEvent(new Date(2027, 0, 1))?.id).toBe('new-year');
    expect(getSeasonalEvent(new Date(2027, 0, 11))?.id).toBe('new-year');
    expect(getSeasonalEvent(new Date(2027, 0, 12))).toBeNull();
  });

  it('húsvét ±10 napon belül nyuszit ad vissza', () => {
    expect(getSeasonalEvent(new Date(2026, 2, 26))?.id).toBe('easter');
    expect(getSeasonalEvent(new Date(2026, 3, 5))?.id).toBe('easter');
    expect(getSeasonalEvent(new Date(2026, 3, 15))?.id).toBe('easter');
    expect(getSeasonalEvent(new Date(2026, 3, 16))).toBeNull();
  });

  it('hétköznapi napokon null-t ad vissza', () => {
    expect(getSeasonalEvent(new Date(2026, 6, 15))).toBeNull();
    expect(getSeasonalEvent(new Date(2026, 10, 10))).toBeNull();
  });

  it('felismeri a Könyv világnapját (ápr. 23.) és a Halloweent (okt. 31.)', () => {
    expect(getSeasonalEvent(new Date(2026, 3, 23))?.id).toBe('book-day');
    expect(getSeasonalEvent(new Date(2026, 9, 31))?.id).toBe('halloween');
  });

  it('automatikusan felismeri a magyar névnapot (becenévvel is) ±3 napon belül', () => {
    const bela = getSeasonalEvent(new Date(2026, 3, 25), {
      libraryTitle: 'Béla könyvtára',
    });
    expect(bela).toEqual({ id: 'nameday', label: 'Boldog névnapot, Béla!' });

    const laci = getSeasonalEvent(new Date(2026, 5, 25), {
      libraryTitle: 'Laci könyvei',
    });
    expect(laci).toEqual({ id: 'nameday', label: 'Boldog névnapot, Laci!' });
  });

  it('a születésnap (±3 nap, évváltáson át is) elsőbbséget élvez más ünnepekkel szemben', () => {
    const bdayOnXmas = getSeasonalEvent(new Date(2026, 11, 24), {
      birthday: '12-25',
    });
    expect(bdayOnXmas).toEqual({ id: 'birthday', label: 'Boldog születésnapot!' });

    const bdayYearWrap = getSeasonalEvent(new Date(2026, 11, 30), {
      birthday: '01-01',
    });
    expect(bdayYearWrap?.id).toBe('birthday');
  });
});
