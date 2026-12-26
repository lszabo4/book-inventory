import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BookInventoryDatabase } from './database';
import { createBookRepository, DuplicateIsbnError } from './repository';

describe('BookRepository (IndexedDB 3NF)', () => {
  let testDb: BookInventoryDatabase;
  let repo: ReturnType<typeof createBookRepository>;

  beforeEach(() => {
    testDb = new BookInventoryDatabase(`TestBookInventoryDB_${Math.random().toString(36).slice(2)}`);
    repo = createBookRepository(testDb);
  });

  afterEach(async () => {
    await testDb.delete();
  });

  it('létrehoz könyveket 3NF-ben, deduplikálja a szerzőket és kezeli a több szerzőt', async () => {
    const first = await repo.createBook({
      isbn: '978-963-479-123-4',
      title: 'Az ajtó',
      authors: ['Szabó Magda'],
      status: 'read',
      readingLogs: [{ finishedAt: '2020' }, { finishedAt: '2024-08' }],
    });

    const second = await repo.createBook({
      title: 'Abigél',
      authors: ['szabo magda'],
      status: 'unread',
    });

    const coauthored = await repo.createBook({
      isbn: '9780060853983',
      title: 'Elveszett próféciák',
      authors: ['Terry Pratchett', 'Neil Gaiman'],
      status: 'reading',
    });

    expect(first.isbn).toBe('9789634791234');
    expect(first.readingLogs.map((l) => l.finishedAt)).toEqual(['2024-08', '2020']);
    expect(second.isbn).toBeUndefined();
    expect(second.authors[0].id).toBe(first.authors[0].id);
    expect(coauthored.authors.map((a) => a.name)).toEqual(['Terry Pratchett', 'Neil Gaiman']);

    const stats = await repo.getLibraryStats();
    expect(stats.bookCount).toBe(3);
    expect(stats.authorCount).toBe(3);
    expect(stats.readingLogCount).toBe(2);
    expect(stats.byStatus).toEqual({
      unread: 1,
      reading: 1,
      read: 1,
      read_other_edition: 0,
    });
  });

  it('megakadályozza az azonos ISBN felvételét, de engedi a több ISBN nélküli könyvet', async () => {
    const created = await repo.createBook({
      isbn: '978-0-306-40615-7',
      title: 'Első könyv',
      authors: ['Szerző A'],
      status: 'unread',
    });

    await expect(
      repo.createBook({
        isbn: '9780306406157',
        title: 'Duplikált ISBN',
        authors: ['Szerző B'],
        status: 'unread',
      }),
    ).rejects.toThrow(DuplicateIsbnError);

    const noIsbn1 = await repo.createBook({
      title: 'Régi könyv 1',
      authors: ['Ismeretlen'],
      status: 'unread',
    });
    const noIsbn2 = await repo.createBook({
      title: 'Régi könyv 2',
      authors: ['Ismeretlen'],
      status: 'unread',
    });

    expect(created.isbn).toBe('9780306406157');
    expect(noIsbn1.id).not.toBe(noIsbn2.id);
  });

  it('felismeri az ISBN-egyezést és a lágy (cím + szerző) duplikációt is', async () => {
    const existing = await repo.createBook({
      isbn: '9789630000001',
      title: 'Az ajtó',
      authors: ['Szabó Magda'],
      status: 'read',
    });

    const isbnDup = await repo.checkDuplicates({
      isbn: '978-963-000-000-1',
      title: 'Másik cím',
      authors: ['Másik szerző'],
    });
    expect(isbnDup.isbnMatch?.id).toBe(existing.id);

    const similarDup = await repo.checkDuplicates({
      isbn: '9789630000002',
      title: 'az ajto',
      authors: ['Szabo Magda'],
    });
    expect(similarDup.isbnMatch).toBeNull();
    expect(similarDup.similarMatches.map((b) => b.id)).toEqual([existing.id]);

    const excludedSelf = await repo.checkDuplicates({
      isbn: '9789630000001',
      title: 'Az ajtó',
      authors: ['Szabó Magda'],
      excludeBookId: existing.id,
    });
    expect(excludedSelf.isbnMatch).toBeNull();
    expect(excludedSelf.similarMatches).toEqual([]);
  });

  it('ékezet-függetlenül keres címre, szerzőre és ISBN-re, valamint szűr állapotra és szerzőre', async () => {
    const b1 = await repo.createBook({
      isbn: '978-963-479-123-4',
      title: 'Az ajtó',
      authors: ['Szabó Magda'],
      status: 'read',
    });
    await repo.createBook({
      isbn: '978-963-479-999-9',
      title: 'Für Elise',
      authors: ['Szabó Magda'],
      status: 'unread',
    });
    await repo.createBook({
      isbn: '978-0-060-85398-3',
      title: 'Dűne',
      authors: ['Frank Herbert'],
      status: 'unread',
    });

    expect((await repo.searchBooks({ query: 'szabo' })).length).toBe(2);
    expect((await repo.searchBooks({ query: 'dune' })).map((b) => b.title)).toEqual(['Dűne']);
    expect((await repo.searchBooks({ query: '479-123' })).map((b) => b.id)).toEqual([b1.id]);
    expect(
      (await repo.searchBooks({ authorId: b1.authors[0].id, status: 'unread' })).map((b) => b.title),
    ).toEqual(['Für Elise']);
  });

  it('frissítéskor és törléskor eltávolítja az árva szerzőket, és kezeli az olvasási naplót', async () => {
    const book = await repo.createBook({
      title: 'Próba könyv',
      authors: ['Régi Szerző'],
      status: 'unread',
    });

    const log = await repo.addReadingLog(book.id, {
      finishedAt: '2025-03',
      note: 'Nagyon tetszett',
    });
    expect((await repo.getBookById(book.id))?.readingLogs).toHaveLength(1);

    await repo.updateBook(book.id, {
      title: 'Próba könyv (javított)',
      authors: ['Új Szerző'],
      status: 'read',
    });

    const authorsAfterUpdate = await repo.listAuthors();
    expect(authorsAfterUpdate.map((a) => a.name)).toEqual(['Új Szerző']);

    await repo.deleteReadingLog(log.id);
    expect((await repo.getBookById(book.id))?.readingLogs).toHaveLength(0);

    await repo.deleteBook(book.id);
    expect(await repo.listAuthors()).toEqual([]);
    expect((await repo.getLibraryStats()).bookCount).toBe(0);
  });

  it('resetDatabase kiüríti az összes táblát', async () => {
    await repo.createBook({
      isbn: '9789634791234',
      title: 'Az ajtó',
      authors: ['Szabó Magda'],
      status: 'read',
      readingLogs: [{ finishedAt: '2024-08-12' }],
    });

    await repo.resetDatabase();
    const stats = await repo.getLibraryStats();
    expect(stats.bookCount).toBe(0);
    expect(stats.authorCount).toBe(0);
    expect(stats.readingLogCount).toBe(0);
  });

  it('elmenti, frissíti és keresi az opcionális kiadó, kiadási év, infoUrl és coverUrl mezőket', async () => {
    const book = await repo.createBook({
      isbn: '9789634791234',
      title: 'Az ajtó',
      authors: ['Szabó Magda'],
      publisher: 'Európa Könyvkiadó',
      publishedYear: '2020',
      infoUrl: 'https://moly.hu/konyvek/szabo-magda-az-ajto',
      coverUrl: 'https://example.com/az-ajto.jpg',
      status: 'read',
    });

    expect(book.publisher).toBe('Európa Könyvkiadó');
    expect(book.publishedYear).toBe(2020);
    expect(book.infoUrl).toBe('https://moly.hu/konyvek/szabo-magda-az-ajto');
    expect(book.coverUrl).toBe('https://example.com/az-ajto.jpg');

    const byPublisher = await repo.searchBooks({ query: 'europa' });
    expect(byPublisher.map((b) => b.id)).toEqual([book.id]);
  });

  it('szűr pontos kiadóra (ékezet-függetlenül) és támogatja a rendezési módokat', async () => {
    await repo.createBook({
      title: 'Cím Z',
      authors: ['Bálint'],
      publisher: 'Magvető',
      publishedYear: 2015,
      status: 'unread',
    });
    await repo.createBook({
      title: 'Cím A',
      authors: ['Ádám'],
      publisher: 'Európa',
      publishedYear: 2023,
      status: 'read',
    });
    await repo.createBook({
      title: 'Cím M',
      authors: [],
      publisher: 'Magvető',
      status: 'unread',
    });

    const magveto = await repo.searchBooks({ publisher: 'magveto' });
    expect(magveto).toHaveLength(2);

    const byTitle = await repo.searchBooks({ sortBy: 'title_asc' });
    expect(byTitle.map((b) => b.title)).toEqual(['Cím A', 'Cím M', 'Cím Z']);

    const byAuthor = await repo.searchBooks({ sortBy: 'author_asc' });
    expect(byAuthor.map((b) => b.title)).toEqual(['Cím A', 'Cím Z', 'Cím M']);

    const byYear = await repo.searchBooks({ sortBy: 'year_desc' });
    expect(byYear.map((b) => b.title)).toEqual(['Cím A', 'Cím Z', 'Cím M']);
  });

  it('reading_priority rendezés: elkezdett -> utoljára olvasott -> olvasatlan (beszerzés ideje szerint)', async () => {
    await repo.createBook({
      title: 'Olvasatlan régi',
      authors: ['X'],
      acquiredAt: '2022',
      status: 'unread',
    });
    await repo.createBook({
      title: 'Olvasatlan új',
      authors: ['X'],
      acquiredAt: '2025-11',
      status: 'unread',
    });
    await repo.createBook({
      title: 'Olvasott régebben',
      authors: ['X'],
      status: 'read',
      readingLogs: [{ finishedAt: '2023-04' }],
    });
    await repo.createBook({
      title: 'Olvasott frissen',
      authors: ['X'],
      status: 'read',
      readingLogs: [{ finishedAt: '2026-01-10' }],
    });
    await repo.createBook({
      title: 'Éppen olvasom',
      authors: ['X'],
      acquiredAt: '2024-05',
      status: 'reading',
    });

    const sorted = await repo.searchBooks({ sortBy: 'reading_priority' });
    expect(sorted.map((b) => b.title)).toEqual([
      'Éppen olvasom',
      'Olvasott frissen',
      'Olvasott régebben',
      'Olvasatlan új',
      'Olvasatlan régi',
    ]);
  });

  it('elmenti, frissíti és 0-val törli a könyv félcsillagos értékelését', async () => {
    const created = await repo.createBook({
      title: 'Dűne',
      authors: ['Frank Herbert'],
      status: 'read',
      rating: 4.5,
    });
    expect(created.rating).toBe(4.5);

    const updated = await repo.updateBook(created.id, {
      title: 'Dűne',
      authors: ['Frank Herbert'],
      status: 'read',
      rating: 3.5,
    });
    expect(updated.rating).toBe(3.5);

    const cleared = await repo.updateBook(created.id, {
      title: 'Dűne',
      authors: ['Frank Herbert'],
      status: 'read',
      rating: 0,
    });
    expect(cleared.rating).toBeUndefined();
  });

  it('rating_desc rendezés: legjobb értékelés elöl, azonos értékelésnél cím szerint ABC-ben, értékelés nélküliek hátul', async () => {
    await repo.createBook({ title: 'Zebra', authors: [], status: 'read', rating: 5 });
    await repo.createBook({ title: 'Abigél', authors: [], status: 'read', rating: 5 });
    await repo.createBook({ title: 'Az ajtó', authors: [], status: 'read', rating: 4.5 });
    await repo.createBook({ title: 'Bál', authors: [], status: 'unread' });
    await repo.createBook({ title: 'Alapítvány', authors: [], status: 'unread' });

    const sorted = await repo.searchBooks({ sortBy: 'rating_desc' });
    expect(sorted.map((b) => b.title)).toEqual([
      'Abigél',
      'Zebra',
      'Az ajtó',
      'Alapítvány',
      'Bál',
    ]);
  });

  it('támogatja a read_other_edition állapotot és az eredeti cím alapú szűrést/keresést', async () => {
    await repo.createBook({
      title: 'Pride and Prejudice',
      authors: ['Jane Austen'],
      status: 'read_other_edition',
    });
    await repo.createBook({
      title: 'Büszkeség és balítélet',
      originalTitle: 'Pride and Prejudice',
      authors: ['Jane Austen'],
      status: 'read',
    });
    await repo.createBook({
      title: 'Emma',
      authors: ['Jane Austen'],
      status: 'unread',
    });

    const stats = await repo.getLibraryStats();
    expect(stats.bookCount).toBe(3);
    expect(stats.byStatus.read).toBe(1);
    expect(stats.byStatus.unread).toBe(1);
    expect(stats.byStatus.read_other_edition).toBe(1);

    const byOriginal = await repo.searchBooks({ originalTitle: 'Pride and Prejudice' });
    expect(byOriginal.map((b) => b.title).sort()).toEqual([
      'Büszkeség és balítélet',
      'Pride and Prejudice',
    ]);

    const byQuery = await repo.searchBooks({ query: 'prejudice' });
    expect(byQuery).toHaveLength(2);
  });
});
