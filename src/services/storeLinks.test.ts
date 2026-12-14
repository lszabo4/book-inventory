import { describe, expect, it } from 'vitest';
import { getHungarianStoreLinks } from './storeLinks';

describe('getHungarianStoreLinks', () => {
  it('legenerálja mind a 4 magyar bolt kereső URL-jét ISBN alapján', () => {
    const links = getHungarianStoreLinks('978-963-885-246-5');
    expect(links.map((l) => l.id)).toEqual(['libri', 'lira', 'bookline', 'moly']);
    expect(links[0].url).toBe('https://www.libri.hu/talalatok/?autocomplete=1&text=9789638852465');
    expect(links[1].url).toContain('https://www.lira.hu/hu/reszletes_kereso?');
    expect(links[1].url).toContain('detaled_search_isbn=9789638852465');
    expect(links[1].url).toContain('detaled_search_title=&');
    expect(links[2].url).toBe('https://bookline.hu/search/search.action?searchfield=9789638852465');
    expect(links[3].url).toBe('https://moly.hu/kereses?utf8=%E2%9C%93&query=9789638852465');
  });

  it('helyesen URL-kódolja a magyar ékezetes könyvcímet (Líránál cím mezőbe kerül)', () => {
    const links = getHungarianStoreLinks('Szabó Magda Az ajtó');
    expect(links[1].url).toContain('detaled_search_title=Szab%C3%B3%20Magda%20Az%20ajt%C3%B3');
    expect(links[1].url).toContain('detaled_search_isbn=&');
    expect(links[3].url).toBe(
      'https://moly.hu/kereses?utf8=%E2%9C%93&query=Szab%C3%B3%20Magda%20Az%20ajt%C3%B3',
    );
  });

  it('üres keresőszóra üres listát ad vissza', () => {
    expect(getHungarianStoreLinks('   ')).toEqual([]);
  });
});
