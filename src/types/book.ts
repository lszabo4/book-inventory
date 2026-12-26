export type ReadingStatus = 'unread' | 'reading' | 'read' | 'read_other_edition';

export interface BookRecord {
  id: string;
  /** Normalizált (kötőjel és szóköz nélküli) ISBN. Ha nincs megadva, undefined (hogy az egyedi index csak valós ISBN-eket tartalmazzon). */
  isbn?: string;
  title: string;
  titleNormalized: string;
  originalTitle?: string;
  publisher?: string;
  publishedYear?: number;
  /** Rugalmas beszerzési dátum: YYYY, YYYY-MM vagy YYYY-MM-DD */
  acquiredAt?: string;
  infoUrl?: string;
  coverUrl?: string;
  status: ReadingStatus;
  /** Értékelés 0.5 és 5 között fél csillagos lépésekben; ha nincs értékelve, undefined. */
  rating?: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthorRecord {
  id: string;
  name: string;
  nameNormalized: string;
}

export interface BookAuthorRecord {
  bookId: string;
  authorId: string;
  position: number;
}

export interface ReadingLogRecord {
  id: string;
  bookId: string;
  /** Rugalmas dátum: YYYY, YYYY-MM vagy YYYY-MM-DD */
  finishedAt: string;
  note: string;
  createdAt: string;
}

export interface BookWithDetails extends BookRecord {
  authors: AuthorRecord[];
  readingLogs: ReadingLogRecord[];
}

export interface ReadingLogInput {
  finishedAt: string;
  note?: string;
}

export interface BookInput {
  isbn?: string;
  title: string;
  originalTitle?: string;
  authors: string[];
  publisher?: string;
  publishedYear?: number | string;
  acquiredAt?: string;
  infoUrl?: string;
  coverUrl?: string;
  status: ReadingStatus;
  rating?: number | string;
  notes?: string;
  readingLogs?: ReadingLogInput[];
}

export type BookSortOption =
  | 'reading_priority'
  | 'updated_desc'
  | 'rating_desc'
  | 'title_asc'
  | 'author_asc'
  | 'year_desc';

export interface BookSearchFilter {
  query?: string;
  status?: ReadingStatus | 'all';
  authorId?: string;
  publisher?: string;
  originalTitle?: string;
  sortBy?: BookSortOption;
}

export interface DuplicateCheckResult {
  isbnMatch: BookWithDetails | null;
  similarMatches: BookWithDetails[];
}

export interface LibraryStats {
  bookCount: number;
  authorCount: number;
  readingLogCount: number;
  byStatus: Record<ReadingStatus, number>;
}

export interface StoragePersistenceStatus {
  supported: boolean;
  persisted: boolean;
}
