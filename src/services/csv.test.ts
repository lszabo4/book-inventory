import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BookInventoryDatabase } from '../db/database';
import { createBookRepository } from '../db/repository';
import {
  buildExportFilename,
  exportLibraryToCsv,
  importCsvIntoLibrary,
  parseCsvRecords,
  previewCsvImport,
  UTF8_BOM,
} from './csv';

describe('CSV Export / Import és round-trip (3NF)', () => {
  let testDb: BookInventoryDatabase;
  let repo: ReturnType<typeof createBookRepository>;

  beforeEach(() => {
    testDb = new BookInventoryDatabase(`TestCsvDB_${Math.random().toString(36).slice(2)}`);
    repo = createBookRepository(testDb);
  });

  afterEach(async () => {
    await testDb.delete();
  });

  it('helyesen kezeli az RFC 4180 idézőjeleket, vesszőket és sortöréseket', () => {
    const csv =
      UTF8_BOM +
      'isbn,title,authors,status,readDates,notes,createdAt\r\n' +
      '9789634791234,"Az ""ajtó"", javított","Szabó Magda",read,"2020; 2024-08","Első sor\nMásodik sor",2024-08-12T10:15:00.000Z\r\n';

    const parsed = parseCsvRecords(csv);
    expect(parsed).toHaveLength(2);
    expect(parsed[1][1]).toBe('Az "ajtó", javított');
    expect(parsed[1][5]).toBe('Első sor\nMásodik sor');
  });

  it('veszteségmentes export -> reset -> import round-trip magyar ékezetekkel, több szerzővel és több olvasással', async () => {
    await repo.createBook({
      isbn: '978-963-479-123-4',
      title: 'Az ajtó',
      originalTitle: 'The Door',
      authors: ['Szabó Magda'],
      publisher: 'Európa Könyvkiadó',
      publishedYear: 2020,
      acquiredAt: '2021-05',
      infoUrl: 'https://moly.hu/konyvek/szabo-magda-az-ajto',
      coverUrl: 'https://example.com/az-ajto.jpg',
      status: 'read',
      rating: 4.5,
      notes: 'Kölcsönadva, "óvatosan" kezelni',
      readingLogs: [
        { finishedAt: '2020' },
        { finishedAt: '2024-08-12', note: 'Újraolvasva, még jobb volt' },
      ],
    });

    await repo.createBook({
      isbn: '9780060853983',
      title: 'Elveszett próféciák',
      authors: ['Terry Pratchett', 'Neil Gaiman'],
      status: 'reading',
      notes: 'Őrült űrhajós jegyzet',
    });

    await repo.createBook({
      title: 'Abigél',
      authors: ['Szabó Magda'],
      status: 'unread',
    });

    const csv = await exportLibraryToCsv(repo);
    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    expect(csv).toContain('Szabó Magda');
    expect(csv).toContain('Terry Pratchett; Neil Gaiman');
    expect(csv).toContain('2020; 2024-08-12 | Újraolvasva, még jobb volt');

    await repo.resetDatabase();
    expect((await repo.getLibraryStats()).bookCount).toBe(0);

    const preview = await previewCsvImport(csv, repo);
    expect(preview.errors).toEqual([]);
    expect(preview.newRows).toHaveLength(3);
    expect(preview.existingRows).toHaveLength(0);

    const result = await importCsvIntoLibrary(preview, 'add_only', repo);
    expect(result).toEqual({ added: 3, updated: 0, skipped: 0 });

    const stats = await repo.getLibraryStats();
    expect(stats.bookCount).toBe(3);
    expect(stats.authorCount).toBe(3); // Szabó Magda deduplikálva
    expect(stats.readingLogCount).toBe(2);

    const ajto = await repo.findBookByIsbn('9789634791234');
    expect(ajto?.title).toBe('Az ajtó');
    expect(ajto?.originalTitle).toBe('The Door');
    expect(ajto?.publisher).toBe('Európa Könyvkiadó');
    expect(ajto?.publishedYear).toBe(2020);
    expect(ajto?.acquiredAt).toBe('2021-05');
    expect(ajto?.infoUrl).toBe('https://moly.hu/konyvek/szabo-magda-az-ajto');
    expect(ajto?.coverUrl).toBe('https://example.com/az-ajto.jpg');
    expect(ajto?.rating).toBe(4.5);
    expect(ajto?.notes).toBe('Kölcsönadva, "óvatosan" kezelni');
    expect(ajto?.readingLogs.map((l) => l.finishedAt)).toEqual(['2024-08-12', '2020']);
    expect(ajto?.readingLogs[0].note).toBe('Újraolvasva, még jobb volt');
    expect(ajto?.readingLogs[1].note).toBe('');
  });

  it('elkülöníti az új, meglévő és hibás sorokat, és támogatja az add_only és merge módokat', async () => {
    await repo.createBook({
      isbn: '9789634791234',
      title: 'Az ajtó',
      authors: ['Szabó Magda'],
      status: 'unread',
      readingLogs: [{ finishedAt: '2020' }],
    });

    const incomingCsv = [
      'isbn,title,authors,status,readDates,notes,createdAt',
      '9789634791234,"Az ajtó (új kiadás)","Szabó Magda",read,"2024-09","Frissített",',
      '9780060853983,"Dűne","Frank Herbert",unread,"","",',
      '9780000000001,"","Ismeretlen",unread,"","",',
      '9780000000002,"Rossz dátum","Valaki",read,"2024-99","",',
    ].join('\n');

    const preview = await previewCsvImport(incomingCsv, repo);
    expect(preview.totalRows).toBe(4);
    expect(preview.newRows).toHaveLength(1);
    expect(preview.existingRows).toHaveLength(1);
    expect(preview.errors).toHaveLength(2);

    const addOnlyRes = await importCsvIntoLibrary(preview, 'add_only', repo);
    expect(addOnlyRes).toEqual({ added: 1, updated: 0, skipped: 1 });
    expect((await repo.findBookByIsbn('9789634791234'))?.status).toBe('unread');

    const previewForMerge = await previewCsvImport(incomingCsv, repo);
    const mergeRes = await importCsvIntoLibrary(previewForMerge, 'merge', repo);
    expect(mergeRes.updated).toBe(2);

    const mergedAjto = await repo.findBookByIsbn('9789634791234');
    expect(mergedAjto?.status).toBe('read');
    expect(mergedAjto?.title).toBe('Az ajtó (új kiadás)');
    expect(mergedAjto?.readingLogs.map((l) => l.finishedAt)).toEqual(['2024-09', '2020']);
  });

  it('dátumozott export fájlnevet generál', () => {
    expect(buildExportFilename(new Date(2026, 11, 14))).toBe('konyvtar-2026-12-14.csv');
  });

  it('visszafelé kompatibilisen importálja a régi, rating és originalTitle oszlop nélküli CSV-t és merge esetén megőrzi a meglévő adatokat', async () => {
    await repo.createBook({
      isbn: '9789634791234',
      title: 'Az ajtó',
      originalTitle: 'The Door',
      authors: ['Szabó Magda'],
      status: 'read',
      rating: 4.5,
    });

    const legacyCsv = [
      'isbn,title,authors,publisher,publishedYear,acquiredAt,status,readDates,infoUrl,coverUrl,notes,createdAt',
      '9789634791234,"Az ajtó","Szabó Magda","Európa",2020,2021,read,"2022",,,"Régi export megjegyzés",2024-01-01T00:00:00.000Z',
      '9780060853983,"Elveszett próféciák","Terry Pratchett; Neil Gaiman",,,,unread,,,,,',
    ].join('\n');

    const preview = await previewCsvImport(legacyCsv, repo);
    expect(preview.errors).toEqual([]);
    expect(preview.newRows).toHaveLength(1);
    expect(preview.existingRows).toHaveLength(1);

    const res = await importCsvIntoLibrary(preview, 'merge', repo);
    expect(res).toEqual({ added: 1, updated: 1, skipped: 0 });

    const ajto = await repo.findBookByIsbn('9789634791234');
    expect(ajto?.rating).toBe(4.5);
    expect(ajto?.originalTitle).toBe('The Door');
    expect(ajto?.notes).toBe('Régi export megjegyzés');

    const elveszett = await repo.findBookByIsbn('9780060853983');
    expect(elveszett?.rating).toBeUndefined();
    expect(elveszett?.originalTitle).toBeUndefined();
  });

  it('exportálja és visszatölti a read_other_edition állapotot és az originalTitle mezőt', async () => {
    await repo.createBook({
      isbn: '9780141439518',
      title: 'Pride and Prejudice',
      authors: ['Jane Austen'],
      status: 'read_other_edition',
    });
    await repo.createBook({
      isbn: '9789630799999',
      title: 'Büszkeség és balítélet',
      originalTitle: 'Pride and Prejudice',
      authors: ['Jane Austen'],
      status: 'read',
    });

    const csv = await exportLibraryToCsv(repo);
    expect(csv).toContain('originalTitle');
    expect(csv).toContain('read_other_edition');

    await repo.resetDatabase();
    const preview = await previewCsvImport(csv, repo);
    expect(preview.errors).toEqual([]);
    await importCsvIntoLibrary(preview, 'add_only', repo);

    const eng = await repo.findBookByIsbn('9780141439518');
    expect(eng?.status).toBe('read_other_edition');
    const hu = await repo.findBookByIsbn('9789630799999');
    expect(hu?.originalTitle).toBe('Pride and Prejudice');
  });

  it('hibát jelez érvénytelen rating oszlopérték esetén', async () => {
    const badCsv = [
      'isbn,title,authors,status,rating',
      '9789634791234,"Az ajtó","Szabó Magda",read,4.3',
    ].join('\n');

    const preview = await previewCsvImport(badCsv, repo);
    expect(preview.errors).toHaveLength(1);
    expect(preview.errors[0].message).toContain('Érvénytelen értékelés');
  });
});
