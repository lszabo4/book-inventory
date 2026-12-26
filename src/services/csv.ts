import { bookRepository, type createBookRepository } from '../db/repository';
import type { BookInput, BookWithDetails, ReadingStatus } from '../types/book';
import {
  cleanAuthorNames,
  isValidHttpUrl,
  isValidPublishedYear,
  isValidRating,
  isValidReadDate,
  normalizeIsbn,
  normalizeRating,
  normalizeText,
} from '../utils/normalize';

export const UTF8_BOM = '\uFEFF';

export const CSV_HEADERS = [
  'isbn',
  'title',
  'originalTitle',
  'authors',
  'publisher',
  'publishedYear',
  'acquiredAt',
  'status',
  'rating',
  'readDates',
  'infoUrl',
  'coverUrl',
  'notes',
  'createdAt',
] as const;

export type CsvImportMode = 'add_only' | 'merge';

export interface ParsedCsvBookRow {
  rowNumber: number;
  input: BookInput;
  createdAt?: string;
}

export interface CsvImportRowError {
  rowNumber: number;
  message: string;
}

export interface CsvImportPreview {
  totalRows: number;
  newRows: ParsedCsvBookRow[];
  existingRows: Array<ParsedCsvBookRow & { existingBookId: string; existingTitle: string }>;
  errors: CsvImportRowError[];
}

export interface CsvImportResult {
  added: number;
  updated: number;
  skipped: number;
}

type BookRepo = ReturnType<typeof createBookRepository>;

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * RFC 4180 kompatibilis CSV parser, amely kezeli a BOM-ot, az idézőjeles mezőket,
 * a dupla idézőjeleket és a mezőn belüli sortöréseket.
 */
export function parseCsvRecords(rawText: string, delimiter = ','): string[][] {
  const text = rawText.startsWith(UTF8_BOM) ? rawText.slice(1) : rawText;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i += 1;
      }
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

function parseStatus(raw: string): ReadingStatus | null {
  const normalized = normalizeText(raw);
  if (!normalized || normalized === 'unread' || normalized === 'olvasatlan') return 'unread';
  if (normalized === 'reading' || normalized === 'olvasom') return 'reading';
  if (normalized === 'read' || normalized === 'elolvastam') return 'read';
  if (
    normalized === 'read_other_edition' ||
    normalized === 'mas kiadasban' ||
    normalized === 'mas kiadasban olvastam' ||
    normalized === 'mas kiadasban olvasva'
  ) {
    return 'read_other_edition';
  }
  return null;
}

export function serializeBooksToCsv(books: BookWithDetails[]): string {
  const lines: string[] = [CSV_HEADERS.join(',')];

  for (const book of books) {
    const authors = book.authors.map((a) => a.name).join('; ');
    // Időrendi sorrendben exportáljuk az olvasási dátumokat, hogy emberileg is szép legyen
    const readDates = [...book.readingLogs]
      .sort((a, b) => a.finishedAt.localeCompare(b.finishedAt))
      .map((l) => {
        const cleanNote = l.note.replace(/[;\r\n]+/g, ' ').trim();
        return cleanNote ? `${l.finishedAt} | ${cleanNote}` : l.finishedAt;
      })
      .join('; ');

    const row = [
      book.isbn ?? '',
      book.title,
      book.originalTitle ?? '',
      authors,
      book.publisher ?? '',
      book.publishedYear !== undefined ? String(book.publishedYear) : '',
      book.acquiredAt ?? '',
      book.status,
      book.rating !== undefined ? String(book.rating) : '',
      readDates,
      book.infoUrl ?? '',
      book.coverUrl ?? '',
      book.notes,
      book.createdAt,
    ];

    lines.push(row.map(escapeCsvCell).join(','));
  }

  return UTF8_BOM + lines.join('\r\n') + '\r\n';
}

export function buildExportFilename(date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `konyvtar-${yyyy}-${mm}-${dd}.csv`;
}

export async function exportLibraryToCsv(repo: BookRepo = bookRepository): Promise<string> {
  const books = await repo.searchBooks();
  return serializeBooksToCsv(books);
}

export function downloadCsvFile(csvContent: string, filename = buildExportFilename()): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function previewCsvImport(
  csvText: string,
  repo: BookRepo = bookRepository,
): Promise<CsvImportPreview> {
  const records = parseCsvRecords(csvText);
  if (records.length === 0) {
    return {
      totalRows: 0,
      newRows: [],
      existingRows: [],
      errors: [{ rowNumber: 1, message: 'A CSV fájl üres.' }],
    };
  }

  const headerMap = new Map<string, number>();
  records[0].forEach((col, idx) => {
    headerMap.set(normalizeText(col), idx);
  });

  if (!headerMap.has('title')) {
    return {
      totalRows: Math.max(0, records.length - 1),
      newRows: [],
      existingRows: [],
      errors: [
        {
          rowNumber: 1,
          message: 'Hiányzik a kötelező "title" oszlop a CSV fejlécből.',
        },
      ],
    };
  }

  const getCell = (row: string[], colName: string): string => {
    const idx = headerMap.get(normalizeText(colName));
    if (idx === undefined || idx >= row.length) return '';
    return row[idx].trim();
  };

  const existingBooks = await repo.searchBooks();
  const existingByIsbn = new Map<string, BookWithDetails>();
  for (const book of existingBooks) {
    if (book.isbn) {
      existingByIsbn.set(book.isbn, book);
    }
  }

  const seenIsbnInFile = new Set<string>();
  const newRows: ParsedCsvBookRow[] = [];
  const existingRows: Array<
    ParsedCsvBookRow & { existingBookId: string; existingTitle: string }
  > = [];
  const errors: CsvImportRowError[] = [];

  for (let i = 1; i < records.length; i++) {
    const rowNumber = i + 1;
    const row = records[i];

    const title = getCell(row, 'title');
    if (!title) {
      errors.push({ rowNumber, message: 'Hiányzó könyvcím.' });
      continue;
    }

    const rawStatus = getCell(row, 'status');
    const status = parseStatus(rawStatus);
    if (!status) {
      errors.push({
        rowNumber,
        message: `Ismeretlen olvasási állapot: "${rawStatus}".`,
      });
      continue;
    }

    const isbn = normalizeIsbn(getCell(row, 'isbn'));
    if (isbn) {
      if (seenIsbnInFile.has(isbn)) {
        errors.push({
          rowNumber,
          message: `Duplikált ISBN a CSV fájlon belül (${isbn}).`,
        });
        continue;
      }
      seenIsbnInFile.add(isbn);
    }

    const rawAuthors = getCell(row, 'authors');
    const authors = rawAuthors
      ? cleanAuthorNames(rawAuthors.split(';').map((a) => a.trim()))
      : [];

    const rawReadDates = getCell(row, 'readDates');
    const parsedReadLogs = rawReadDates
      ? rawReadDates
          .split(';')
          .map((entry) => entry.trim())
          .filter(Boolean)
          .map((entry) => {
            const sepIndex = entry.indexOf('|');
            if (sepIndex === -1) {
              return { finishedAt: entry, note: '' };
            }
            return {
              finishedAt: entry.slice(0, sepIndex).trim(),
              note: entry.slice(sepIndex + 1).trim(),
            };
          })
      : [];

    const invalidDate = parsedReadLogs.find((entry) => !isValidReadDate(entry.finishedAt));
    if (invalidDate) {
      errors.push({
        rowNumber,
        message: `Érvénytelen olvasási dátum: "${invalidDate.finishedAt}".`,
      });
      continue;
    }

    const originalTitle = getCell(row, 'originalTitle') || undefined;
    const publisher = getCell(row, 'publisher') || undefined;
    const rawPublishedYear = getCell(row, 'publishedYear');
    let publishedYear: number | undefined;
    if (rawPublishedYear) {
      if (!isValidPublishedYear(rawPublishedYear)) {
        errors.push({
          rowNumber,
          message: `Érvénytelen kiadási év: "${rawPublishedYear}".`,
        });
        continue;
      }
      publishedYear = Number(rawPublishedYear);
    }

    const rawAcquiredAt = getCell(row, 'acquiredAt');
    if (rawAcquiredAt && !isValidReadDate(rawAcquiredAt)) {
      errors.push({
        rowNumber,
        message: `Érvénytelen beszerzési dátum: "${rawAcquiredAt}".`,
      });
      continue;
    }

    const rawInfoUrl = getCell(row, 'infoUrl');
    if (rawInfoUrl && !isValidHttpUrl(rawInfoUrl)) {
      errors.push({
        rowNumber,
        message: `Érvénytelen könyv link URL: "${rawInfoUrl}".`,
      });
      continue;
    }

    const rawCoverUrl = getCell(row, 'coverUrl');
    if (rawCoverUrl && !isValidHttpUrl(rawCoverUrl)) {
      errors.push({
        rowNumber,
        message: `Érvénytelen borítókép URL: "${rawCoverUrl}".`,
      });
      continue;
    }

    const rawRating = getCell(row, 'rating');
    let rating: number | undefined;
    if (rawRating) {
      if (!isValidRating(rawRating)) {
        errors.push({
          rowNumber,
          message: `Érvénytelen értékelés: "${rawRating}" (0–5 között, 0.5-ös lépésekkel).`,
        });
        continue;
      }
      rating = normalizeRating(rawRating);
    }

    const notes = getCell(row, 'notes');
    const createdAtRaw = getCell(row, 'createdAt');
    const createdAt =
      createdAtRaw && !Number.isNaN(Date.parse(createdAtRaw)) ? createdAtRaw : undefined;

    const parsed: ParsedCsvBookRow = {
      rowNumber,
      createdAt,
      input: {
        isbn,
        title,
        originalTitle,
        authors,
        publisher,
        publishedYear,
        acquiredAt: rawAcquiredAt || undefined,
        infoUrl: rawInfoUrl || undefined,
        coverUrl: rawCoverUrl || undefined,
        status,
        rating,
        notes,
        readingLogs: parsedReadLogs,
      },
    };

    const existing = isbn ? existingByIsbn.get(isbn) : undefined;
    if (existing) {
      existingRows.push({
        ...parsed,
        existingBookId: existing.id,
        existingTitle: existing.title,
      });
    } else {
      newRows.push(parsed);
    }
  }

  return {
    totalRows: records.length - 1,
    newRows,
    existingRows,
    errors,
  };
}

export async function importCsvIntoLibrary(
  preview: CsvImportPreview,
  mode: CsvImportMode,
  repo: BookRepo = bookRepository,
): Promise<CsvImportResult> {
  let added = 0;
  let updated = 0;
  let skipped = 0;

  for (const row of preview.newRows) {
    await repo.createBook(
      row.input,
      row.createdAt ? { createdAt: row.createdAt, updatedAt: row.createdAt } : undefined,
    );
    added += 1;
  }

  if (mode === 'add_only') {
    skipped += preview.existingRows.length;
    return { added, updated, skipped };
  }

  for (const row of preview.existingRows) {
    const current = await repo.getBookById(row.existingBookId);
    if (!current) {
      await repo.createBook(
        row.input,
        row.createdAt ? { createdAt: row.createdAt, updatedAt: row.createdAt } : undefined,
      );
      added += 1;
      continue;
    }

    // Meglévő és importált olvasási dátumok összefésülése (meglévő megjegyzések megtartásával)
    const mergedLogsMap = new Map<string, { finishedAt: string; note: string }>();
    for (const log of current.readingLogs) {
      mergedLogsMap.set(log.finishedAt, { finishedAt: log.finishedAt, note: log.note });
    }
    for (const log of row.input.readingLogs ?? []) {
      const existingLog = mergedLogsMap.get(log.finishedAt);
      if (!existingLog) {
        mergedLogsMap.set(log.finishedAt, { finishedAt: log.finishedAt, note: log.note ?? '' });
      } else if (!existingLog.note && log.note) {
        mergedLogsMap.set(log.finishedAt, { finishedAt: log.finishedAt, note: log.note });
      }
    }

    await repo.updateBook(current.id, {
      ...row.input,
      originalTitle: row.input.originalTitle ?? current.originalTitle,
      publisher: row.input.publisher ?? current.publisher,
      publishedYear: row.input.publishedYear ?? current.publishedYear,
      acquiredAt: row.input.acquiredAt ?? current.acquiredAt,
      infoUrl: row.input.infoUrl ?? current.infoUrl,
      coverUrl: row.input.coverUrl ?? current.coverUrl,
      rating: row.input.rating ?? current.rating,
      notes: row.input.notes || current.notes,
      readingLogs: [...mergedLogsMap.values()],
    });
    updated += 1;
  }

  return { added, updated, skipped };
}
