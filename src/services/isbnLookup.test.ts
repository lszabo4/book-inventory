import { describe, expect, it, vi } from 'vitest';
import { lookupBookByIsbn } from './isbnLookup';

function mockJsonResponse(body: unknown, ok = true): Response {
  return {
    ok,
    json: async () => body,
  } as Response;
}

function mockTextResponse(body: string, ok = true): Response {
  return {
    ok,
    text: async () => body,
  } as Response;
}

describe('lookupBookByIsbn', () => {
  it('visszaadja a Google Books találatot, ha elérhető', async () => {
    const fetchFn = vi.fn().mockResolvedValueOnce(
      mockJsonResponse({
        items: [
          {
            volumeInfo: {
              title: 'Az ajtó',
              authors: ['Szabó Magda'],
              publisher: 'Európa',
              publishedDate: '2020-04-01',
              canonicalVolumeLink: 'https://books.google.com/books?id=123',
              imageLinks: {
                thumbnail: 'http://books.google.com/books/content?id=123',
              },
            },
          },
        ],
      }),
    );

    const result = await lookupBookByIsbn('978-963-479-123-4', { fetchFn });

    expect(result).toEqual({
      status: 'found',
      data: {
        isbn: '9789634791234',
        title: 'Az ajtó',
        authors: ['Szabó Magda'],
        publisher: 'Európa',
        publishedYear: 2020,
        infoUrl: 'https://books.google.com/books?id=123',
        coverUrl: 'https://books.google.com/books/content?id=123',
        source: 'google-books',
      },
    });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('Open Library-re vált, ha a Google Books nem találja a könyvet', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(mockJsonResponse({ items: [] }))
      .mockResolvedValueOnce(
        mockJsonResponse({
          'ISBN:9780060853983': {
            title: 'Good Omens',
            authors: [{ name: 'Terry Pratchett' }, { name: 'Neil Gaiman' }],
          },
        }),
      );

    const result = await lookupBookByIsbn('9780060853983', { fetchFn });

    expect(result).toEqual({
      status: 'found',
      data: {
        isbn: '9780060853983',
        title: 'Good Omens',
        authors: ['Terry Pratchett', 'Neil Gaiman'],
        source: 'open-library',
      },
    });
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('Moly.hu-ra vált, ha sem a Google Books, sem az Open Library nem találja a könyvet', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(mockJsonResponse({ items: [] }))
      .mockResolvedValueOnce(mockJsonResponse({}))
      .mockResolvedValueOnce(
        mockTextResponse('<a href="/konyvek/richard-carman-robert-smith-the-cure">Találat</a>'),
      )
      .mockResolvedValueOnce(
        mockTextResponse(
          '<meta content="Robert Smith &amp; The Cure · Richard Carman · Könyv" property="og:title" />' +
            '<meta content="https://assets.moly.hu/covers/1.jpg" property="og:image" />' +
            '<meta content="https://moly.hu/konyvek/richard-carman-robert-smith-the-cure" property="og:url" />' +
            '<div><a href="/kiadok/silenos">Silenos</a>, Budapest, 2010</div><strong>ISBN</strong>: 9789638852465',
        ),
      );

    const result = await lookupBookByIsbn('9789638852465', { fetchFn });
    expect(result).toEqual({
      status: 'found',
      data: {
        isbn: '9789638852465',
        title: 'Robert Smith & The Cure',
        authors: ['Richard Carman'],
        publisher: 'Silenos',
        publishedYear: 2010,
        infoUrl: 'https://moly.hu/konyvek/richard-carman-robert-smith-the-cure',
        coverUrl: 'https://assets.moly.hu/covers/1.jpg',
        source: 'moly',
      },
    });
    expect(fetchFn).toHaveBeenCalledTimes(4);
  });

  it('not_found választ ad, ha egyik API-ban sincs találat', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(mockJsonResponse({}))
      .mockResolvedValueOnce(mockJsonResponse({}))
      .mockResolvedValueOnce(mockTextResponse('<html><body>Nincs találat</body></html>'));

    const result = await lookupBookByIsbn('9789630000000', { fetchFn });
    expect(result).toEqual({ status: 'not_found', isbn: '9789630000000' });
  });

  it('error választ ad, ha mindkét API elérhetetlen', async () => {
    const fetchFn = vi.fn().mockRejectedValue(new Error('Network error'));

    const result = await lookupBookByIsbn('9789630000000', { fetchFn });
    expect(result.status).toBe('error');
  });

  it('üres ISBN esetén nem indít hálózati kérést', async () => {
    const fetchFn = vi.fn();
    const result = await lookupBookByIsbn('   ', { fetchFn });
    expect(result).toEqual({ status: 'not_found', isbn: '' });
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
