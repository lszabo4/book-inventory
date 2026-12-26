import { describe, expect, it } from 'vitest';
import {
  cleanAuthorNames,
  extractYearFromDateString,
  isValidHttpUrl,
  isValidIsbn,
  isValidPublishedYear,
  isValidRating,
  isValidReadDate,
  normalizeHttpUrl,
  normalizeIsbn,
  normalizePublishedYear,
  normalizeRating,
  normalizeReadDate,
  normalizeText,
} from './normalize';

describe('normalizeText', () => {
  it('eltávolítja a magyar ékezeteket, kisbetűsít és összehúzza a szóközöket', () => {
    expect(normalizeText('  Szabó   Magda  ')).toBe('szabo magda');
    expect(normalizeText('Őrült Űrhajós Árvíztűrő')).toBe('orult urhajos arvizturo');
  });
});

describe('ISBN normalizálás és validálás', () => {
  it('tisztítja a kötőjeleket és szóközöket', () => {
    expect(normalizeIsbn('978-963-479-123-4')).toBe('9789634791234');
    expect(normalizeIsbn(' 0-306-40615-2 ')).toBe('0306406152');
    expect(normalizeIsbn('   ')).toBeUndefined();
    expect(normalizeIsbn(null)).toBeUndefined();
  });

  it('helyesen validálja az ISBN-13 és ISBN-10 kódokat', () => {
    expect(isValidIsbn('978-0-306-40615-7')).toBe(true);
    expect(isValidIsbn('9780306406158')).toBe(false);
    expect(isValidIsbn('0-306-40615-2')).toBe(true);
    expect(isValidIsbn('0-8044-2957-X')).toBe(true);
    expect(isValidIsbn('0-8044-2957-9')).toBe(false);
  });
});

describe('Rugalmas olvasási dátum validálás', () => {
  it('elfogadja a YYYY, YYYY-MM és YYYY-MM-DD formátumokat', () => {
    expect(isValidReadDate('2021')).toBe(true);
    expect(isValidReadDate('2024-06')).toBe(true);
    expect(isValidReadDate('2024-02-29')).toBe(true);
    expect(normalizeReadDate(' 2024-06 ')).toBe('2024-06');
  });

  it('elutasítja a hibás dátumokat', () => {
    expect(isValidReadDate('2024-13')).toBe(false);
    expect(isValidReadDate('2023-02-29')).toBe(false);
    expect(isValidReadDate('24-06')).toBe(false);
    expect(() => normalizeReadDate('invalid')).toThrow();
  });
});

describe('cleanAuthorNames', () => {
  it('eltávolítja az üres és ékezet-függetlenül duplikált szerzőket', () => {
    expect(cleanAuthorNames(['  Szabó Magda ', '', 'szabo magda', 'Kosztolányi Dezső'])).toEqual([
      'Szabó Magda',
      'Kosztolányi Dezső',
    ]);
  });
});

describe('Kiadás éve és URL validálás', () => {
  it('validálja és normalizálja a 4 jegyű kiadási évet', () => {
    expect(isValidPublishedYear('2020')).toBe(true);
    expect(isValidPublishedYear(1987)).toBe(true);
    expect(isValidPublishedYear('99')).toBe(false);
    expect(normalizePublishedYear(' 2024 ')).toBe(2024);
    expect(normalizePublishedYear('')).toBeUndefined();
    expect(() => normalizePublishedYear('202')).toThrow();
    expect(extractYearFromDateString('May 2018')).toBe(2018);
    expect(extractYearFromDateString('2021-03-14')).toBe(2021);
  });

  it('csak http:// és https:// URL-eket engedélyez', () => {
    expect(isValidHttpUrl('https://moly.hu/konyvek/az-ajto')).toBe(true);
    expect(isValidHttpUrl('javascript:alert(1)')).toBe(false);
    expect(normalizeHttpUrl('  ')).toBeUndefined();
    expect(() => normalizeHttpUrl('ftp://example.com')).toThrow();
  });

  it('validálja és normalizálja az értékelést 0–5 között fél csillagos lépésekben', () => {
    expect(isValidRating(0)).toBe(true);
    expect(isValidRating(0.5)).toBe(true);
    expect(isValidRating(3.5)).toBe(true);
    expect(isValidRating(5)).toBe(true);
    expect(isValidRating('4,5')).toBe(true);
    expect(isValidRating(3.3)).toBe(false);
    expect(isValidRating(-0.5)).toBe(false);
    expect(isValidRating(5.5)).toBe(false);
    expect(isValidRating('abc')).toBe(false);

    expect(normalizeRating(0)).toBeUndefined();
    expect(normalizeRating('')).toBeUndefined();
    expect(normalizeRating(undefined)).toBeUndefined();
    expect(normalizeRating('4,5')).toBe(4.5);
    expect(normalizeRating(2.5)).toBe(2.5);
    expect(() => normalizeRating(4.2)).toThrow();
  });
});
