import type { BookSortOption, ReadingStatus } from '../types/book';

export const STATUS_LABELS: Record<ReadingStatus, string> = {
  unread: 'Olvasatlan',
  reading: 'Olvasom',
  read: 'Elolvastam',
  read_other_edition: 'Más kiadásban olvastam',
};

export const ALL_STATUSES: ReadingStatus[] = [
  'unread',
  'reading',
  'read',
  'read_other_edition',
];

export const BOOK_SORT_LABELS: Record<BookSortOption, string> = {
  reading_priority: 'Állapot szerint',
  updated_desc: 'Legutóbb módosított',
  rating_desc: 'Értékelés (legjobb elöl)',
  title_asc: 'Cím (A–Z)',
  author_asc: 'Szerző (A–Z)',
  year_desc: 'Kiadás éve (újabb elöl)',
};

export const BOOK_SORT_OPTIONS: BookSortOption[] = [
  'reading_priority',
  'updated_desc',
  'rating_desc',
  'title_asc',
  'author_asc',
  'year_desc',
];
