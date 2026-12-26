import { db, type BookInventoryDatabase } from './database';
import type {
  AuthorRecord,
  BookInput,
  BookRecord,
  BookSearchFilter,
  BookWithDetails,
  DuplicateCheckResult,
  LibraryStats,
  ReadingLogInput,
  ReadingLogRecord,
  ReadingStatus,
} from '../types/book';
import {
  cleanAuthorNames,
  normalizeHttpUrl,
  normalizeIsbn,
  normalizeOptionalFlexibleDate,
  normalizePublishedYear,
  normalizeRating,
  normalizeReadDate,
  normalizeText,
} from '../utils/normalize';

export class DuplicateIsbnError extends Error {
  readonly isbn: string;
  readonly existingBookId: string;

  constructor(isbn: string, existingBookId: string) {
    super(`Ez az ISBN (${isbn}) már szerepel a könyvtárban.`);
    this.name = 'DuplicateIsbnError';
    this.isbn = isbn;
    this.existingBookId = existingBookId;
  }
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

function sortReadingLogs(logs: ReadingLogRecord[]): ReadingLogRecord[] {
  return [...logs].sort((a, b) => {
    const byDate = b.finishedAt.localeCompare(a.finishedAt);
    if (byDate !== 0) return byDate;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function createBookRepository(database: BookInventoryDatabase = db) {
  async function cleanupOrphanAuthors(candidateAuthorIds: string[]): Promise<void> {
    const uniqueIds = [...new Set(candidateAuthorIds)];
    for (const authorId of uniqueIds) {
      const linkCount = await database.book_authors
        .where('authorId')
        .equals(authorId)
        .count();
      if (linkCount === 0) {
        await database.authors.delete(authorId);
      }
    }
  }

  async function upsertAuthorsForBook(bookId: string, rawAuthorNames: string[]): Promise<void> {
    const cleanedNames = cleanAuthorNames(rawAuthorNames);

    for (let position = 0; position < cleanedNames.length; position++) {
      const name = cleanedNames[position];
      const nameNormalized = normalizeText(name);

      let author = await database.authors
        .where('nameNormalized')
        .equals(nameNormalized)
        .first();

      if (!author) {
        author = {
          id: generateId(),
          name,
          nameNormalized,
        };
        await database.authors.add(author);
      }

      await database.book_authors.put({
        bookId,
        authorId: author.id,
        position,
      });
    }
  }

  async function hydrateBooks(books: BookRecord[]): Promise<BookWithDetails[]> {
    if (books.length === 0) return [];

    const bookIds = books.map((b) => b.id);
    const [links, logs] = await Promise.all([
      database.book_authors.where('bookId').anyOf(bookIds).toArray(),
      database.reading_logs.where('bookId').anyOf(bookIds).toArray(),
    ]);

    const authorIds = [...new Set(links.map((l) => l.authorId))];
    const authors =
      authorIds.length > 0
        ? await database.authors.where('id').anyOf(authorIds).toArray()
        : [];
    const authorById = new Map(authors.map((a) => [a.id, a]));

    const linksByBook = new Map<string, { author: AuthorRecord; position: number }[]>();
    for (const link of links) {
      const author = authorById.get(link.authorId);
      if (!author) continue;
      const list = linksByBook.get(link.bookId) ?? [];
      list.push({ author, position: link.position });
      linksByBook.set(link.bookId, list);
    }

    const logsByBook = new Map<string, ReadingLogRecord[]>();
    for (const log of logs) {
      const list = logsByBook.get(log.bookId) ?? [];
      list.push(log);
      logsByBook.set(log.bookId, list);
    }

    return books.map((book) => {
      const bookAuthors = (linksByBook.get(book.id) ?? [])
        .sort((a, b) => a.position - b.position)
        .map((entry) => entry.author);

      const bookLogs = sortReadingLogs(logsByBook.get(book.id) ?? []);

      return {
        ...book,
        authors: bookAuthors,
        readingLogs: bookLogs,
      };
    });
  }

  async function getBookById(id: string): Promise<BookWithDetails | null> {
    const book = await database.books.get(id);
    if (!book) return null;
    const [hydrated] = await hydrateBooks([book]);
    return hydrated ?? null;
  }

  async function findBookByIsbn(rawIsbn: string): Promise<BookWithDetails | null> {
    const isbn = normalizeIsbn(rawIsbn);
    if (!isbn) return null;
    const book = await database.books.where('isbn').equals(isbn).first();
    if (!book) return null;
    const [hydrated] = await hydrateBooks([book]);
    return hydrated ?? null;
  }

  async function createBook(
    input: BookInput,
    timestamps?: { createdAt?: string; updatedAt?: string },
  ): Promise<BookWithDetails> {
    const title = input.title.trim();
    if (!title) {
      throw new Error('A könyv címe kötelező.');
    }

    const isbn = normalizeIsbn(input.isbn);
    const originalTitle = input.originalTitle?.replace(/\s+/g, ' ').trim() || undefined;
    const publisher = input.publisher?.replace(/\s+/g, ' ').trim() || undefined;
    const publishedYear = normalizePublishedYear(input.publishedYear);
    const acquiredAt = normalizeOptionalFlexibleDate(input.acquiredAt);
    const infoUrl = normalizeHttpUrl(input.infoUrl);
    const coverUrl = normalizeHttpUrl(input.coverUrl);
    const rating = normalizeRating(input.rating);
    const now = new Date().toISOString();
    const createdAt = timestamps?.createdAt ?? now;
    const updatedAt = timestamps?.updatedAt ?? now;

    const preparedLogs = (input.readingLogs ?? []).map((log) => ({
      finishedAt: normalizeReadDate(log.finishedAt),
      note: (log.note ?? '').trim(),
    }));

    const bookId = generateId();

    await database.transaction(
      'rw',
      [database.books, database.authors, database.book_authors, database.reading_logs],
      async () => {
        if (isbn) {
          const existing = await database.books.where('isbn').equals(isbn).first();
          if (existing) {
            throw new DuplicateIsbnError(isbn, existing.id);
          }
        }

        const record: BookRecord = {
          id: bookId,
          ...(isbn ? { isbn } : {}),
          title,
          titleNormalized: normalizeText(title),
          ...(originalTitle ? { originalTitle } : {}),
          ...(publisher ? { publisher } : {}),
          ...(publishedYear !== undefined ? { publishedYear } : {}),
          ...(acquiredAt ? { acquiredAt } : {}),
          ...(infoUrl ? { infoUrl } : {}),
          ...(coverUrl ? { coverUrl } : {}),
          status: input.status,
          ...(rating !== undefined ? { rating } : {}),
          notes: (input.notes ?? '').trim(),
          createdAt,
          updatedAt,
        };

        await database.books.add(record);
        await upsertAuthorsForBook(bookId, input.authors);

        for (const log of preparedLogs) {
          await database.reading_logs.add({
            id: generateId(),
            bookId,
            finishedAt: log.finishedAt,
            note: log.note,
            createdAt: now,
          });
        }
      },
    );

    const created = await getBookById(bookId);
    if (!created) {
      throw new Error('A létrehozott könyv nem található.');
    }
    return created;
  }

  async function updateBook(bookId: string, input: BookInput): Promise<BookWithDetails> {
    const title = input.title.trim();
    if (!title) {
      throw new Error('A könyv címe kötelező.');
    }

    const isbn = normalizeIsbn(input.isbn);
    const originalTitle = input.originalTitle?.replace(/\s+/g, ' ').trim() || undefined;
    const publisher = input.publisher?.replace(/\s+/g, ' ').trim() || undefined;
    const publishedYear = normalizePublishedYear(input.publishedYear);
    const acquiredAt = normalizeOptionalFlexibleDate(input.acquiredAt);
    const infoUrl = normalizeHttpUrl(input.infoUrl);
    const coverUrl = normalizeHttpUrl(input.coverUrl);
    const rating = normalizeRating(input.rating);
    const now = new Date().toISOString();

    const preparedLogs =
      input.readingLogs !== undefined
        ? input.readingLogs.map((log) => ({
            finishedAt: normalizeReadDate(log.finishedAt),
            note: (log.note ?? '').trim(),
          }))
        : undefined;

    await database.transaction(
      'rw',
      [database.books, database.authors, database.book_authors, database.reading_logs],
      async () => {
        const existingBook = await database.books.get(bookId);
        if (!existingBook) {
          throw new Error('A módosítandó könyv nem található.');
        }

        if (isbn) {
          const sameIsbn = await database.books.where('isbn').equals(isbn).first();
          if (sameIsbn && sameIsbn.id !== bookId) {
            throw new DuplicateIsbnError(isbn, sameIsbn.id);
          }
        }

        const updatedRecord: BookRecord = {
          id: bookId,
          ...(isbn ? { isbn } : {}),
          title,
          titleNormalized: normalizeText(title),
          ...(originalTitle ? { originalTitle } : {}),
          ...(publisher ? { publisher } : {}),
          ...(publishedYear !== undefined ? { publishedYear } : {}),
          ...(acquiredAt ? { acquiredAt } : {}),
          ...(infoUrl ? { infoUrl } : {}),
          ...(coverUrl ? { coverUrl } : {}),
          status: input.status,
          ...(rating !== undefined ? { rating } : {}),
          notes: (input.notes ?? '').trim(),
          createdAt: existingBook.createdAt,
          updatedAt: now,
        };

        await database.books.put(updatedRecord);

        const oldLinks = await database.book_authors.where('bookId').equals(bookId).toArray();
        const oldAuthorIds = oldLinks.map((l) => l.authorId);

        await database.book_authors.where('bookId').equals(bookId).delete();
        await upsertAuthorsForBook(bookId, input.authors);
        await cleanupOrphanAuthors(oldAuthorIds);

        if (preparedLogs !== undefined) {
          await database.reading_logs.where('bookId').equals(bookId).delete();
          for (const log of preparedLogs) {
            await database.reading_logs.add({
              id: generateId(),
              bookId,
              finishedAt: log.finishedAt,
              note: log.note,
              createdAt: now,
            });
          }
        }
      },
    );

    const updated = await getBookById(bookId);
    if (!updated) {
      throw new Error('A frissített könyv nem található.');
    }
    return updated;
  }

  async function updateBookStatus(bookId: string, status: ReadingStatus): Promise<void> {
    const now = new Date().toISOString();
    const updatedCount = await database.books.update(bookId, {
      status,
      updatedAt: now,
    });
    if (updatedCount === 0) {
      throw new Error('A könyv nem található.');
    }
  }

  async function deleteBook(bookId: string): Promise<void> {
    await database.transaction(
      'rw',
      [database.books, database.authors, database.book_authors, database.reading_logs],
      async () => {
        const oldLinks = await database.book_authors.where('bookId').equals(bookId).toArray();
        const oldAuthorIds = oldLinks.map((l) => l.authorId);

        await database.book_authors.where('bookId').equals(bookId).delete();
        await database.reading_logs.where('bookId').equals(bookId).delete();
        await database.books.delete(bookId);
        await cleanupOrphanAuthors(oldAuthorIds);
      },
    );
  }

  async function addReadingLog(
    bookId: string,
    input: ReadingLogInput,
  ): Promise<ReadingLogRecord> {
    const finishedAt = normalizeReadDate(input.finishedAt);
    const now = new Date().toISOString();

    const record: ReadingLogRecord = {
      id: generateId(),
      bookId,
      finishedAt,
      note: (input.note ?? '').trim(),
      createdAt: now,
    };

    await database.transaction('rw', [database.books, database.reading_logs], async () => {
      const book = await database.books.get(bookId);
      if (!book) {
        throw new Error('A könyv nem található.');
      }
      await database.reading_logs.add(record);
      await database.books.update(bookId, { updatedAt: now });
    });

    return record;
  }

  async function deleteReadingLog(logId: string): Promise<void> {
    await database.transaction('rw', [database.books, database.reading_logs], async () => {
      const log = await database.reading_logs.get(logId);
      if (!log) return;
      await database.reading_logs.delete(logId);
      await database.books.update(log.bookId, { updatedAt: new Date().toISOString() });
    });
  }

  async function checkDuplicates(params: {
    isbn?: string;
    title?: string;
    authors?: string[];
    excludeBookId?: string;
  }): Promise<DuplicateCheckResult> {
    const normalizedIsbn = normalizeIsbn(params.isbn);
    let isbnMatch: BookWithDetails | null = null;

    if (normalizedIsbn) {
      const match = await database.books.where('isbn').equals(normalizedIsbn).first();
      if (match && match.id !== params.excludeBookId) {
        const [hydrated] = await hydrateBooks([match]);
        isbnMatch = hydrated ?? null;
      }
    }

    const titleNorm = params.title ? normalizeText(params.title) : '';
    let similarMatches: BookWithDetails[] = [];

    if (titleNorm) {
      const sameTitleBooks = await database.books
        .where('titleNormalized')
        .equals(titleNorm)
        .toArray();

      const candidates = sameTitleBooks.filter(
        (b) => b.id !== params.excludeBookId && b.id !== isbnMatch?.id,
      );

      if (candidates.length > 0) {
        const hydratedCandidates = await hydrateBooks(candidates);
        const inputAuthorNorms = new Set(
          cleanAuthorNames(params.authors ?? []).map((a) => normalizeText(a)),
        );

        similarMatches = hydratedCandidates.filter((candidate) => {
          if (inputAuthorNorms.size === 0) {
            return candidate.authors.length === 0;
          }
          return candidate.authors.some((a) => inputAuthorNorms.has(a.nameNormalized));
        });
      }
    }

    return { isbnMatch, similarMatches };
  }

  async function searchBooks(filter: BookSearchFilter = {}): Promise<BookWithDetails[]> {
    let candidateBookIds: Set<string> | null = null;

    if (filter.authorId) {
      const authorLinks = await database.book_authors
        .where('authorId')
        .equals(filter.authorId)
        .toArray();
      candidateBookIds = new Set(authorLinks.map((l) => l.bookId));
      if (candidateBookIds.size === 0) return [];
    }

    let books: BookRecord[];
    if (filter.status && filter.status !== 'all') {
      books = await database.books.where('status').equals(filter.status).toArray();
    } else if (candidateBookIds) {
      books = await database.books.where('id').anyOf([...candidateBookIds]).toArray();
    } else {
      books = await database.books.toArray();
    }

    if (candidateBookIds) {
      books = books.filter((b) => candidateBookIds.has(b.id));
    }

    const hydrated = await hydrateBooks(books);

    const publisherNorm = filter.publisher ? normalizeText(filter.publisher) : '';
    const publisherFiltered = publisherNorm
      ? hydrated.filter(
          (book) => book.publisher && normalizeText(book.publisher) === publisherNorm,
        )
      : hydrated;

    const workTitleNorm = filter.originalTitle ? normalizeText(filter.originalTitle) : '';
    const workFiltered = workTitleNorm
      ? publisherFiltered.filter(
          (book) =>
            book.titleNormalized === workTitleNorm ||
            (book.originalTitle !== undefined &&
              normalizeText(book.originalTitle) === workTitleNorm),
        )
      : publisherFiltered;

    const rawQuery = filter.query?.trim() ?? '';
    const queryNorm = normalizeText(rawQuery);
    const queryIsbn = normalizeIsbn(rawQuery);

    const filtered = queryNorm
      ? workFiltered.filter((book) => {
          if (book.titleNormalized.includes(queryNorm)) return true;
          if (book.originalTitle && normalizeText(book.originalTitle).includes(queryNorm)) {
            return true;
          }
          if (book.authors.some((a) => a.nameNormalized.includes(queryNorm))) return true;
          if (book.publisher && normalizeText(book.publisher).includes(queryNorm)) return true;
          if (queryIsbn && book.isbn && book.isbn.includes(queryIsbn)) return true;
          return false;
        })
      : workFiltered;

    const sortBy = filter.sortBy ?? 'updated_desc';
    const statusPriority: Record<ReadingStatus, number> = {
      reading: 0,
      read: 1,
      read_other_edition: 2,
      unread: 3,
    };

    const compareOptionalDateDesc = (aDate?: string, bDate?: string): number => {
      if (aDate && !bDate) return -1;
      if (!aDate && bDate) return 1;
      if (aDate && bDate) {
        const cmp = bDate.localeCompare(aDate);
        if (cmp !== 0) return cmp;
      }
      return 0;
    };

    return filtered.sort((a, b) => {
      if (sortBy === 'reading_priority') {
        const byStatus = statusPriority[a.status] - statusPriority[b.status];
        if (byStatus !== 0) return byStatus;

        if (a.status === 'read') {
          const byLastRead = compareOptionalDateDesc(
            a.readingLogs[0]?.finishedAt,
            b.readingLogs[0]?.finishedAt,
          );
          if (byLastRead !== 0) return byLastRead;
        }

        const byAcquired = compareOptionalDateDesc(a.acquiredAt, b.acquiredAt);
        if (byAcquired !== 0) return byAcquired;

        const byUpdated = b.updatedAt.localeCompare(a.updatedAt);
        if (byUpdated !== 0) return byUpdated;
        return a.titleNormalized.localeCompare(b.titleNormalized);
      }

      if (sortBy === 'title_asc') {
        return a.titleNormalized.localeCompare(b.titleNormalized);
      }

      if (sortBy === 'author_asc') {
        const aAuthor = a.authors[0]?.nameNormalized ?? '';
        const bAuthor = b.authors[0]?.nameNormalized ?? '';
        if (aAuthor && !bAuthor) return -1;
        if (!aAuthor && bAuthor) return 1;
        const byAuthor = aAuthor.localeCompare(bAuthor);
        if (byAuthor !== 0) return byAuthor;
        return a.titleNormalized.localeCompare(b.titleNormalized);
      }

      if (sortBy === 'rating_desc') {
        const aRating = a.rating ?? -1;
        const bRating = b.rating ?? -1;
        if (aRating !== bRating) return bRating - aRating;
        return a.titleNormalized.localeCompare(b.titleNormalized);
      }

      if (sortBy === 'year_desc') {
        const aYear = a.publishedYear ?? -1;
        const bYear = b.publishedYear ?? -1;
        if (aYear !== bYear) return bYear - aYear;
        return a.titleNormalized.localeCompare(b.titleNormalized);
      }

      const byUpdated = b.updatedAt.localeCompare(a.updatedAt);
      if (byUpdated !== 0) return byUpdated;
      return a.titleNormalized.localeCompare(b.titleNormalized);
    });
  }

  async function listAuthors(): Promise<AuthorRecord[]> {
    return database.authors.orderBy('nameNormalized').toArray();
  }

  async function getLibraryStats(): Promise<LibraryStats> {
    const [books, authorCount, readingLogCount] = await Promise.all([
      database.books.toArray(),
      database.authors.count(),
      database.reading_logs.count(),
    ]);

    const byStatus: Record<ReadingStatus, number> = {
      unread: 0,
      reading: 0,
      read: 0,
      read_other_edition: 0,
    };

    for (const book of books) {
      byStatus[book.status] += 1;
    }

    return {
      bookCount: books.length,
      authorCount,
      readingLogCount,
      byStatus,
    };
  }

  async function resetDatabase(): Promise<void> {
    await database.transaction(
      'rw',
      [database.books, database.authors, database.book_authors, database.reading_logs],
      async () => {
        await Promise.all([
          database.reading_logs.clear(),
          database.book_authors.clear(),
          database.books.clear(),
          database.authors.clear(),
        ]);
      },
    );
  }

  return {
    getBookById,
    findBookByIsbn,
    createBook,
    updateBook,
    updateBookStatus,
    deleteBook,
    addReadingLog,
    deleteReadingLog,
    checkDuplicates,
    searchBooks,
    listAuthors,
    getLibraryStats,
    resetDatabase,
  };
}

export const bookRepository = createBookRepository(db);
