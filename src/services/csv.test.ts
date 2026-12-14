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
      authors: ['Szabó Magda'],
      publisher: 'Európa Könyvkiadó',
      publishedYear: 2020,
      acquiredAt: '2021-05',
      infoUrl: 'https://moly.hu/konyvek/szabo-magda-az-ajto',
      coverUrl: 'https://example.com/az-ajto.jpg',
      status: 'read',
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
    expect(ajto?.publisher).toBe('Európa Könyvkiadó');
    expect(ajto?.publishedYear).toBe(2020);
    expect(ajto?.acquiredAt).toBe('2021-05');
    expect(ajto?.infoUrl).toBe('https://moly.hu/konyvek/szabo-magda-az-ajto');
    expect(ajto?.coverUrl).toBe('https://example.com/az-ajto.jpg');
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
});
