import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookCoverThumb } from '../components/BookCoverThumb';
import { LibraryBanner } from '../components/LibraryBanner';
import { SeasonalIcon } from '../components/SeasonalIcon';
import { getSpecialThemeWhisper } from '../components/SpecialThemeLayer';
import { StarRatingDisplay } from '../components/StarRating';
import { bookRepository } from '../db/repository';
import type {
  AuthorRecord,
  BookSortOption,
  BookWithDetails,
  LibraryStats,
  ReadingStatus,
} from '../types/book';
import { copyToClipboard } from '../utils/clipboard';
import { getSeasonalEvent } from '../utils/seasonal';
import type { SpecialThemeId } from '../utils/theme';
import {
  ALL_STATUSES,
  BOOK_SORT_LABELS,
  BOOK_SORT_OPTIONS,
  STATUS_LABELS,
} from '../utils/status';

const PAGE_SIZE = 40;
const LONG_PRESS_MS = 500;
const MOVE_CANCEL_PX = 10;

interface LibraryPageProps {
  libraryTitle: string;
  birthday: string;
  defaultSort: BookSortOption;
  specialTheme?: SpecialThemeId;
  themeVariant: number;
  onAddBook: (prefillIsbn?: string) => void;
  onEditBook: (bookId: string) => void;
  onOpenScanner?: () => void;
  refreshToken: number;
}

export function LibraryPage({
  libraryTitle,
  birthday,
  defaultSort,
  specialTheme,
  themeVariant,
  onAddBook,
  onEditBook,
  onOpenScanner,
  refreshToken,
}: LibraryPageProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ReadingStatus | 'all'>('all');
  const [selectedAuthor, setSelectedAuthor] = useState<AuthorRecord | null>(null);
  const [selectedPublisher, setSelectedPublisher] = useState<string | null>(null);
  const [selectedOriginalTitle, setSelectedOriginalTitle] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<BookSortOption>(defaultSort);

  useEffect(() => {
    setSortBy(defaultSort);
  }, [defaultSort]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [books, setBooks] = useState<BookWithDetails[]>([]);
  const [stats, setStats] = useState<LibraryStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [previewCover, setPreviewCover] = useState<{ url: string; title: string } | null>(null);

  useEffect(() => {
    if (!previewCover) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewCover(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewCover]);

  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextCardClickRef = useRef(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2200);
  }, []);

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressStartRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      clearLongPress();
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, [clearLongPress]);

  function getLongPressHandlers(valueToCopy: string, label: string) {
    return {
      onPointerDown: (e: React.PointerEvent) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        clearLongPress();
        longPressStartRef.current = { x: e.clientX, y: e.clientY };
        longPressTimerRef.current = setTimeout(() => {
          longPressTimerRef.current = null;
          suppressNextCardClickRef.current = true;
          setTimeout(() => {
            suppressNextCardClickRef.current = false;
          }, 400);
          void copyToClipboard(valueToCopy).then((ok) => {
            if (ok) {
              if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                navigator.vibrate(40);
              }
              showToast(`${label} vágólapra másolva`);
            }
          });
        }, LONG_PRESS_MS);
      },
      onPointerMove: (e: React.PointerEvent) => {
        const start = longPressStartRef.current;
        if (!start) return;
        const dx = Math.abs(e.clientX - start.x);
        const dy = Math.abs(e.clientY - start.y);
        if (dx > MOVE_CANCEL_PX || dy > MOVE_CANCEL_PX) {
          clearLongPress();
        }
      },
      onPointerUp: clearLongPress,
      onPointerCancel: clearLongPress,
      onPointerLeave: clearLongPress,
      onContextMenu: (e: React.MouseEvent) => {
        e.preventDefault();
      },
    };
  }

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [foundBooks, currentStats] = await Promise.all([
        bookRepository.searchBooks({
          query,
          status: statusFilter,
          authorId: selectedAuthor?.id,
          publisher: selectedPublisher ?? undefined,
          originalTitle: selectedOriginalTitle ?? undefined,
          sortBy,
        }),
        bookRepository.getLibraryStats(),
      ]);
      setBooks(foundBooks);
      setStats(currentStats);
    } finally {
      setLoading(false);
    }
  }, [query, statusFilter, selectedAuthor, selectedPublisher, selectedOriginalTitle, sortBy]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, statusFilter, selectedAuthor, selectedPublisher, selectedOriginalTitle, sortBy]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshToken]);

  const hasActiveFilters =
    query.trim().length > 0 ||
    statusFilter !== 'all' ||
    selectedAuthor !== null ||
    selectedPublisher !== null ||
    selectedOriginalTitle !== null;

  const visibleBooks = books.slice(0, visibleCount);
  const remainingCount = Math.max(0, books.length - visibleCount);
  const seasonalEvent = useMemo(
    () => getSeasonalEvent(new Date(), { libraryTitle, birthday }),
    [libraryTitle, birthday],
  );

  return (
    <div className="page library-page">
      <header className="sticky-search-header">
        {libraryTitle && (
          <LibraryBanner title={libraryTitle} seasonalEvent={seasonalEvent} />
        )}
        <div className="search-bar">
          <input
            type="search"
            className="search-input"
            placeholder="Keresés cím, szerző vagy ISBN alapján..."
            aria-label="Keresés cím, szerző vagy ISBN alapján"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              className="icon-btn"
              aria-label="Keresés törlése"
              onClick={() => setQuery('')}
            >
              ×
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary btn-scan"
            onClick={() => onOpenScanner?.()}
            disabled={!onOpenScanner}
            title={
              onOpenScanner
                ? 'Vonalkód beolvasása kamerával'
                : 'A kamera alapú vonalkódolvasó a 6. fázisban aktiválódik'
            }
          >
            📷 ISBN
          </button>
        </div>

        <div className="filter-row" role="tablist" aria-label="Olvasási állapot szűrő">
          <button
            type="button"
            role="tab"
            aria-selected={statusFilter === 'all'}
            className={`filter-chip ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            Mind {stats ? `(${stats.bookCount})` : ''}
          </button>
          {ALL_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              role="tab"
              aria-selected={statusFilter === st}
              className={`filter-chip ${statusFilter === st ? 'active' : ''}`}
              onClick={() => setStatusFilter(st)}
            >
              {STATUS_LABELS[st]} {stats ? `(${stats.byStatus[st]})` : ''}
            </button>
          ))}
        </div>

        {(selectedAuthor || selectedPublisher || selectedOriginalTitle) && (
          <div className="active-filters-stack">
            {selectedAuthor && (
              <div className="active-author-bar">
                <span>
                  Szerző: <strong>{selectedAuthor.name}</strong>
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSelectedAuthor(null)}
                >
                  Törlés ×
                </button>
              </div>
            )}
            {selectedPublisher && (
              <div className="active-author-bar">
                <span>
                  Kiadó: <strong>{selectedPublisher}</strong>
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSelectedPublisher(null)}
                >
                  Törlés ×
                </button>
              </div>
            )}
            {selectedOriginalTitle && (
              <div className="active-author-bar">
                <span>
                  Eredeti cím: <strong>{selectedOriginalTitle}</strong>
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSelectedOriginalTitle(null)}
                >
                  Törlés ×
                </button>
              </div>
            )}
          </div>
        )}

        {stats && stats.bookCount > 0 && (
          <div className="list-toolbar">
            <span className="result-count">
              {books.length} {books.length === 1 ? 'könyv' : 'könyv'}
            </span>
            <label className="sort-control">
              <span className="visually-hidden">Rendezés</span>
              <select
                className="sort-select"
                aria-label="Rendezés"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as BookSortOption)}
              >
                {BOOK_SORT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {BOOK_SORT_LABELS[opt]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </header>

      <section className="book-list-section" aria-live="polite">
        {loading ? (
          <p className="muted-center">Betöltés...</p>
        ) : books.length === 0 ? (
          <div className="empty-state card">
            {hasActiveFilters ? (
              <>
                <h2>Nincs találat</h2>
                <p>A megadott keresési feltételekkel nem található könyv a könyvtáradban.</p>
                <div className="empty-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setQuery('');
                      setStatusFilter('all');
                      setSelectedAuthor(null);
                      setSelectedPublisher(null);
                      setSelectedOriginalTitle(null);
                    }}
                  >
                    Szűrők törlése
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onAddBook(/^\d[\d\s-]{8,}$/.test(query.trim()) ? query.trim() : undefined)}
                  >
                    + Könyv hozzáadása
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2>Még üres a könyvtárad</h2>
                <p>
                  Adj hozzá könyveket ISBN vonalkóddal vagy kézzel, illetve importálj egy meglévő
                  CSV fájlt az Adatkezelés fülön.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onAddBook()}
                >
                  + Első könyv hozzáadása
                </button>
              </>
            )}
          </div>
        ) : (
          <>
            <ul className="book-list">
              {visibleBooks.map((book) => {
                const latestRead = book.readingLogs[0]?.finishedAt;
                const readCount = book.readingLogs.length;

                return (
                  <li key={book.id} className="book-card card">
                    <div
                      className="book-card-main"
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        if (suppressNextCardClickRef.current) {
                          suppressNextCardClickRef.current = false;
                          return;
                        }
                        onEditBook(book.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onEditBook(book.id);
                        }
                      }}
                    >
                      <div className="book-card-row">
                        <BookCoverThumb
                          coverUrl={book.coverUrl}
                          title={book.title}
                          onPreview={(url) => setPreviewCover({ url, title: book.title })}
                        />
                        <div className="book-card-content">
                          <div className="book-card-top">
                            <h3
                              className="book-title copyable-target"
                              title="Hosszú nyomással másolható a cím"
                              {...getLongPressHandlers(book.title, 'Cím')}
                            >
                              {book.title}
                            </h3>
                            <span className={`status-badge status-${book.status}`}>
                              {STATUS_LABELS[book.status]}
                            </span>
                          </div>

                          {book.originalTitle && (
                            <div className="book-original-title">
                              <button
                                type="button"
                                className="meta-pill meta-pill-btn"
                                title="Azonos eredeti című kiadások szűrése"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedOriginalTitle(book.originalTitle!);
                                }}
                              >
                                Eredeti: {book.originalTitle}
                              </button>
                            </div>
                          )}

                          {book.authors.length > 0 && (
                            <div className="book-authors">
                              {book.authors.map((author, idx) => (
                                <span key={author.id}>
                                  <button
                                    type="button"
                                    className="author-link"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedAuthor(author);
                                    }}
                                  >
                                    {author.name}
                                  </button>
                                  {idx < book.authors.length - 1 ? ', ' : ''}
                                </span>
                              ))}
                            </div>
                          )}

                          {book.rating !== undefined && book.rating > 0 && (
                            <div className="book-rating-row">
                              <StarRatingDisplay rating={book.rating} />
                            </div>
                          )}

                          <div className="book-meta">
                            {book.publisher && (
                              <button
                                type="button"
                                className="meta-pill meta-pill-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedPublisher(book.publisher!);
                                }}
                              >
                                {book.publisher}
                              </button>
                            )}
                            {book.publishedYear !== undefined && (
                              <span className="meta-pill">{book.publishedYear}</span>
                            )}
                            {book.acquiredAt && (
                              <span className="meta-pill">Beszerezve: {book.acquiredAt}</span>
                            )}
                            {book.isbn && (
                              <span
                                className="meta-pill copyable-target"
                                title="Hosszú nyomással másolható az ISBN szám"
                                {...getLongPressHandlers(book.isbn, `ISBN (${book.isbn})`)}
                              >
                                ISBN: {book.isbn}
                              </span>
                            )}
                            {readCount > 0 && (
                              <span className="meta-pill">
                                Elolvasva: {latestRead}
                                {readCount > 1 ? ` (${readCount}×)` : ''}
                              </span>
                            )}
                            {book.infoUrl && (
                              <a
                                href={book.infoUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="meta-pill meta-link"
                                onClick={(e) => e.stopPropagation()}
                              >
                                Adatlap ↗
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {remainingCount > 0 && (
              <div className="load-more-box">
                <span className="muted">
                  {visibleBooks.length} / {books.length} könyv megjelenítve
                </span>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                >
                  További {Math.min(PAGE_SIZE, remainingCount)} megjelenítése
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <footer className="app-dedication app-dedication-stack" aria-label="JT és SzL">
        {specialTheme && (
          <span className="special-theme-whisper">
            {getSpecialThemeWhisper(specialTheme, themeVariant)}
          </span>
        )}
        <div className="app-dedication-row">
          <span>JT &amp; SzL</span>
          {!libraryTitle && seasonalEvent && <SeasonalIcon event={seasonalEvent} />}
        </div>
      </footer>

      {toastMessage && (
        <div className="toast-banner" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}

      {previewCover && (
        <div
          className="cover-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${previewCover.title} borítókép`}
          onClick={() => setPreviewCover(null)}
        >
          <div className="cover-lightbox-content" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="cover-lightbox-close"
              aria-label="Borítókép bezárása"
              onClick={() => setPreviewCover(null)}
            >
              ×
            </button>
            <img
              src={previewCover.url}
              alt={previewCover.title}
              className="cover-lightbox-img"
              onClick={() => setPreviewCover(null)}
            />
            <div className="cover-lightbox-caption">{previewCover.title}</div>
          </div>
        </div>
      )}

      <button
        type="button"
        className="fab"
        aria-label="Új könyv hozzáadása"
        onClick={() => onAddBook()}
      >
        +
      </button>
    </div>
  );
}
