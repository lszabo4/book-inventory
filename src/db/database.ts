import Dexie, { type Table } from 'dexie';
import type {
  AuthorRecord,
  BookAuthorRecord,
  BookRecord,
  ReadingLogRecord,
} from '../types/book';

export class BookInventoryDatabase extends Dexie {
  books!: Table<BookRecord, string>;
  authors!: Table<AuthorRecord, string>;
  book_authors!: Table<BookAuthorRecord, [string, string]>;
  reading_logs!: Table<ReadingLogRecord, string>;

  constructor(name = 'BookInventoryDB') {
    super(name);

    this.version(1).stores({
      books: 'id, &isbn, titleNormalized, status, createdAt, updatedAt',
      authors: 'id, &nameNormalized',
      book_authors: '[bookId+authorId], bookId, authorId',
      reading_logs: 'id, bookId, finishedAt',
    });
  }
}

export const db = new BookInventoryDatabase();
