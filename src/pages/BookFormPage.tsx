import { useEffect, useMemo, useState } from 'react';
import { AuthorInput } from '../components/AuthorInput';
import { StarRatingInput } from '../components/StarRating';
import { StoreLinksBar } from '../components/StoreLinksBar';
import { bookRepository, DuplicateIsbnError } from '../db/repository';
import { lookupBookByIsbn } from '../services/isbnLookup';
import type {
  AuthorRecord,
  DuplicateCheckResult,
  ReadingLogInput,
  ReadingStatus,
} from '../types/book';
import { isValidHttpUrl, isValidReadDate, normalizeIsbn } from '../utils/normalize';
import { ALL_STATUSES, STATUS_LABELS } from '../utils/status';

interface BookFormPageProps {
  bookId?: string;
  initialIsbn?: string;
  autoLookupOnMount?: boolean;
  onCancel: () => void;
  onSaved: () => void;
  onOpenExistingBook: (bookId: string) => void;
  onOpenScannerForForm?: (onDetected: (isbn: string) => void) => void;
}

function getTodayStrings() {
  const now = new Date();
  const yyyy = String(now.getFullYear());
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return {
    yearMonth: `${yyyy}-${mm}`,
    fullDate: `${yyyy}-${mm}-${dd}`,
  };
}

export function BookFormPage({
  bookId,
  initialIsbn,
  autoLookupOnMount,
  onCancel,
  onSaved,
  onOpenExistingBook,
  onOpenScannerForForm,
}: BookFormPageProps) {
  const isEditing = Boolean(bookId);

  const [isbn, setIsbn] = useState(initialIsbn ?? '');
  const [title, setTitle] = useState('');
  const [originalTitle, setOriginalTitle] = useState('');
  const [authors, setAuthors] = useState<string[]>([]);
  const [authorDraft, setAuthorDraft] = useState('');
  const [publisher, setPublisher] = useState('');
  const [publishedYear, setPublishedYear] = useState('');
  const [acquiredAt, setAcquiredAt] = useState('');
  const [infoUrl, setInfoUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [coverPreviewFailed, setCoverPreviewFailed] = useState(false);
  const [status, setStatus] = useState<ReadingStatus>('unread');
  const [rating, setRating] = useState<number>(0);
  const [notes, setNotes] = useState('');
  const [readingLogs, setReadingLogs] = useState<ReadingLogInput[]>([]);

  const [newReadDate, setNewReadDate] = useState('');
  const [newReadNote, setNewReadNote] = useState('');
  const [readDateError, setReadDateError] = useState<string | null>(null);
  const [suggestReadDatePrompt, setSuggestReadDatePrompt] = useState(false);

  const [existingAuthors, setExistingAuthors] = useState<AuthorRecord[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateCheckResult>({
    isbnMatch: null,
    similarMatches: [],
  });

  const [lookupState, setLookupState] = useState<{
    loading: boolean;
    message: string | null;
    tone: 'info' | 'success' | 'warning' | 'error';
  }>({ loading: false, message: null, tone: 'info' });

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    void bookRepository.listAuthors().then(setExistingAuthors);
  }, []);

  useEffect(() => {
    if (!bookId) {
      setIsbn(initialIsbn ?? '');
      setTitle('');
      setOriginalTitle('');
      setAuthors([]);
      setAuthorDraft('');
      setPublisher('');
      setPublishedYear('');
      setAcquiredAt('');
      setInfoUrl('');
      setCoverUrl('');
      setCoverPreviewFailed(false);
      setStatus('unread');
      setRating(0);
      setNotes('');
      setReadingLogs([]);
      setSuggestReadDatePrompt(false);
      setConfirmDelete(false);
      if (autoLookupOnMount && initialIsbn) {
        void runIsbnLookup(initialIsbn);
      }
      return;
    }

    let cancelled = false;
    void bookRepository.getBookById(bookId).then((book) => {
      if (cancelled || !book) return;
      setIsbn(book.isbn ?? '');
      setTitle(book.title);
      setOriginalTitle(book.originalTitle ?? '');
      setAuthors(book.authors.map((a) => a.name));
      setAuthorDraft('');
      setPublisher(book.publisher ?? '');
      setPublishedYear(book.publishedYear !== undefined ? String(book.publishedYear) : '');
      setAcquiredAt(book.acquiredAt ?? '');
      setInfoUrl(book.infoUrl ?? '');
      setCoverUrl(book.coverUrl ?? '');
      setCoverPreviewFailed(false);
      setStatus(book.status);
      setRating(book.rating ?? 0);
      setNotes(book.notes);
      setReadingLogs(
        book.readingLogs.map((l) => ({
          finishedAt: l.finishedAt,
          note: l.note,
        })),
      );
      setSuggestReadDatePrompt(false);
      setConfirmDelete(false);
    });

    return () => {
      cancelled = true;
    };
  }, [bookId, initialIsbn]);

  const effectiveAuthors = useMemo(() => {
    const trimmedDraft = authorDraft.trim();
    return trimmedDraft ? [...authors, trimmedDraft] : authors;
  }, [authors, authorDraft]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void bookRepository
        .checkDuplicates({
          isbn,
          title,
          authors: effectiveAuthors,
          excludeBookId: bookId,
        })
        .then(setDuplicates);
    }, 200);

    return () => clearTimeout(timer);
  }, [isbn, title, effectiveAuthors, bookId]);

  async function runIsbnLookup(targetIsbn = isbn) {
    const cleaned = normalizeIsbn(targetIsbn);
    if (!cleaned) {
      setLookupState({
        loading: false,
        message: 'Adj meg egy ISBN számot a lekérdezéshez.',
        tone: 'warning',
      });
      return;
    }

    setLookupState({
      loading: true,
      message: 'Könyvadatok lekérdezése (Google Books / Open Library / Moly.hu)...',
      tone: 'info',
    });

    const result = await lookupBookByIsbn(cleaned);
    if (result.status === 'found') {
      if (!title.trim()) {
        setTitle(result.data.title);
      }
      if (authors.length === 0 && result.data.authors.length > 0) {
        setAuthors(result.data.authors);
      }
      if (!publisher.trim() && result.data.publisher) {
        setPublisher(result.data.publisher);
      }
      if (!publishedYear.trim() && result.data.publishedYear !== undefined) {
        setPublishedYear(String(result.data.publishedYear));
      }
      if (!infoUrl.trim() && result.data.infoUrl) {
        setInfoUrl(result.data.infoUrl);
      }
      if (!coverUrl.trim() && result.data.coverUrl) {
        setCoverUrl(result.data.coverUrl);
        setCoverPreviewFailed(false);
      }
      const sourceLabel =
        result.data.source === 'google-books'
          ? 'Google Books'
          : result.data.source === 'open-library'
            ? 'Open Library'
            : 'Moly.hu';
      setLookupState({
        loading: false,
        message: `Adatok betöltve (${sourceLabel}).`,
        tone: 'success',
      });
    } else if (result.status === 'not_found') {
      setLookupState({
        loading: false,
        message:
          'Nem található találat a nemzetközi API-kban. Használd az alábbi magyar bolti gyorskeresőket vagy töltsd ki kézzel!',
        tone: 'warning',
      });
    } else if (result.status === 'offline') {
      setLookupState({
        loading: false,
        message: result.message,
        tone: 'warning',
      });
    } else {
      setLookupState({
        loading: false,
        message: result.message,
        tone: 'error',
      });
    }
  }

  function handleStatusChange(nextStatus: ReadingStatus) {
    setStatus(nextStatus);
    if (nextStatus === 'read') {
      const { yearMonth } = getTodayStrings();
      const alreadyHasCurrent = readingLogs.some((l) => l.finishedAt.startsWith(yearMonth));
      if (!alreadyHasCurrent) {
        setSuggestReadDatePrompt(true);
      }
    } else {
      setSuggestReadDatePrompt(false);
    }
  }

  function addReadingLogEntry(finishedAt: string, note = '') {
    const trimmed = finishedAt.trim();
    if (!isValidReadDate(trimmed)) {
      setReadDateError('Érvénytelen dátum. Használd az ÉÉÉÉ, ÉÉÉÉ-HH vagy ÉÉÉÉ-HH-NN formátumot.');
      return;
    }
    setReadDateError(null);
    setReadingLogs((prev) => [{ finishedAt: trimmed, note: note.trim() }, ...prev]);
    setNewReadDate('');
    setNewReadNote('');
    setSuggestReadDatePrompt(false);
  }

  function removeReadingLogEntry(index: number) {
    setReadingLogs((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError('A könyv címe kötelező.');
      return;
    }
    if (duplicates.isbnMatch) {
      setFormError('Ez az ISBN már szerepel a könyvtárban.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        isbn,
        title,
        originalTitle,
        authors: effectiveAuthors,
        publisher,
        publishedYear,
        acquiredAt,
        infoUrl,
        coverUrl,
        status,
        rating: rating > 0 ? rating : undefined,
        notes,
        readingLogs,
      };

      if (bookId) {
        await bookRepository.updateBook(bookId, payload);
      } else {
        await bookRepository.createBook(payload);
      }
      onSaved();
    } catch (err) {
      if (err instanceof DuplicateIsbnError) {
        setFormError(err.message);
      } else if (err instanceof Error) {
        setFormError(err.message);
      } else {
        setFormError('Váratlan hiba történt mentés közben.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!bookId) return;
    setSaving(true);
    try {
      await bookRepository.deleteBook(bookId);
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  const today = getTodayStrings();
  const storeSearchQuery = normalizeIsbn(isbn) ?? title.trim();

  const saveLabel = saving
    ? 'Mentés...'
    : isEditing
      ? 'Változások mentése'
      : 'Könyv mentése';

  return (
    <div className="page">
      <header className="subpage-header">
        <button
          type="button"
          className="btn btn-ghost header-icon-btn"
          onClick={onCancel}
          aria-label="Vissza"
          title="Vissza"
        >
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M19 12H5" />
            <path d="M12 19l-7-7 7-7" />
          </svg>
        </button>
        <h1>{isEditing ? 'Könyv szerkesztése' : 'Új könyv hozzáadása'}</h1>
        <button
          type="submit"
          form="book-form"
          className="btn btn-primary header-icon-btn"
          disabled={saving || Boolean(duplicates.isbnMatch)}
          aria-label={saveLabel}
          title={saveLabel}
        >
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
            <polyline points="17 21 17 13 7 13 7 21" />
            <polyline points="7 3 7 8 15 8" />
          </svg>
        </button>
      </header>

      <form id="book-form" className="form-stack" onSubmit={handleSubmit}>
        <section className="card form-section">
          <label className="field-label" htmlFor="isbn-input">
            ISBN (opcionális)
          </label>
          <div className="input-row">
            <input
              id="isbn-input"
              type="text"
              inputMode="numeric"
              className="text-input"
              placeholder="pl. 9789634791234"
              value={isbn}
              onChange={(e) => setIsbn(e.target.value)}
            />
            {onOpenScannerForForm && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  onOpenScannerForForm((detectedIsbn) => {
                    setIsbn(detectedIsbn);
                    void runIsbnLookup(detectedIsbn);
                  })
                }
                aria-label="ISBN beolvasása kamerával"
              >
                📷
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void runIsbnLookup()}
              disabled={lookupState.loading || !isbn.trim()}
            >
              {lookupState.loading ? 'Keresés...' : 'Lekérés'}
            </button>
          </div>

          {lookupState.message && (
            <p className={`notice notice-${lookupState.tone}`}>{lookupState.message}</p>
          )}

          {duplicates.isbnMatch && (
            <div className="notice notice-error" role="alert">
              <div>
                <strong>Ez az ISBN már megvan a könyvtáradban:</strong>{' '}
                {duplicates.isbnMatch.title} ({STATUS_LABELS[duplicates.isbnMatch.status]})
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => onOpenExistingBook(duplicates.isbnMatch!.id)}
              >
                Meglévő könyv megnyitása
              </button>
            </div>
          )}

          {storeSearchQuery && (
            <StoreLinksBar
              query={storeSearchQuery}
              label={
                normalizeIsbn(isbn)
                  ? 'Gyorskeresés magyar boltokban az ISBN alapján:'
                  : 'Gyorskeresés magyar boltokban a cím alapján:'
              }
            />
          )}
        </section>

        <section className="card form-section">
          <div className="field-group">
            <label className="field-label" htmlFor="title-input">
              Könyv címe *
            </label>
            <input
              id="title-input"
              type="text"
              className="text-input"
              placeholder="pl. Az ajtó"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="original-title-input">
              Eredeti cím (opcionális)
            </label>
            <input
              id="original-title-input"
              type="text"
              className="text-input"
              placeholder="pl. Pride and Prejudice (több kiadás összekötéséhez)"
              value={originalTitle}
              onChange={(e) => setOriginalTitle(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="author-draft-input">
              Szerző(k)
            </label>
            <AuthorInput
              value={authors}
              onChange={setAuthors}
              existingAuthors={existingAuthors}
              draft={authorDraft}
              onDraftChange={setAuthorDraft}
            />
          </div>

          {duplicates.similarMatches.length > 0 && (
            <div className="notice notice-warning" role="status">
              <div>
                <strong>Hasonló könyv már szerepel a könyvtáradban</strong> (másik kiadás / eltérő
                ISBN):
                <ul className="compact-list">
                  {duplicates.similarMatches.map((match) => (
                    <li key={match.id}>
                      <button
                        type="button"
                        className="inline-link"
                        onClick={() => onOpenExistingBook(match.id)}
                      >
                        {match.title}
                        {match.isbn ? ` (${match.isbn})` : ''} – {STATUS_LABELS[match.status]}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </section>

        <section className="card form-section">
          <div className="two-col-row">
            <div className="field-group">
              <label className="field-label" htmlFor="publisher-input">
                Kiadó (opcionális)
              </label>
              <input
                id="publisher-input"
                type="text"
                className="text-input"
                placeholder="pl. Európa Könyvkiadó"
                value={publisher}
                onChange={(e) => setPublisher(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="published-year-input">
                Kiadás éve
              </label>
              <input
                id="published-year-input"
                type="text"
                inputMode="numeric"
                maxLength={4}
                className="text-input"
                placeholder="pl. 2020"
                value={publishedYear}
                onChange={(e) => setPublishedYear(e.target.value)}
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="acquired-at-input">
              Beszerzés ideje (opcionális)
            </label>
            <div className="input-row">
              <input
                id="acquired-at-input"
                type="text"
                className="text-input"
                placeholder="ÉÉÉÉ, ÉÉÉÉ-HH vagy ÉÉÉÉ-HH-NN"
                value={acquiredAt}
                onChange={(e) => setAcquiredAt(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setAcquiredAt(today.yearMonth)}
              >
                E hónap
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setAcquiredAt(today.fullDate)}
              >
                Ma
              </button>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="info-url-input">
              Könyv adatlap link (opcionális)
            </label>
            <div className="input-row">
              <input
                id="info-url-input"
                type="url"
                className="text-input"
                placeholder="https://moly.hu/konyvek/..."
                value={infoUrl}
                onChange={(e) => setInfoUrl(e.target.value)}
              />
              {isValidHttpUrl(infoUrl) && (
                <a
                  href={infoUrl.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline btn-sm"
                >
                  Megnyitás ↗
                </a>
              )}
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="cover-url-input">
              Borítókép URL (opcionális)
            </label>
            <input
              id="cover-url-input"
              type="url"
              className="text-input"
              placeholder="https://.../borito.jpg"
              value={coverUrl}
              onChange={(e) => {
                setCoverUrl(e.target.value);
                setCoverPreviewFailed(false);
              }}
            />
            {isValidHttpUrl(coverUrl) && !coverPreviewFailed && (
              <div className="cover-preview-wrap">
                <img
                  src={coverUrl.trim()}
                  alt={`${title || 'Könyv'} borító előnézet`}
                  className="cover-preview"
                  loading="lazy"
                  onError={() => setCoverPreviewFailed(true)}
                />
              </div>
            )}
          </div>
        </section>

        <section className="card form-section">
          <span className="field-label">Olvasási állapot</span>
          <div className="segmented-control" role="radiogroup" aria-label="Olvasási állapot">
            {ALL_STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                role="radio"
                aria-checked={status === st}
                className={`segment-btn ${status === st ? 'active' : ''}`}
                onClick={() => handleStatusChange(st)}
              >
                {STATUS_LABELS[st]}
              </button>
            ))}
          </div>

          {suggestReadDatePrompt && (
            <div className="notice notice-info">
              <div>Rögzíted az elolvasás dátumát a naplóba?</div>
              <div className="inline-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => addReadingLogEntry(today.yearMonth)}
                >
                  + {today.yearMonth}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => addReadingLogEntry(today.fullDate)}
                >
                  + {today.fullDate}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSuggestReadDatePrompt(false)}
                >
                  Most nem
                </button>
              </div>
            </div>
          )}

          <div className="field-group">
            <span className="field-label">Értékelés (opcionális)</span>
            <StarRatingInput value={rating} onChange={setRating} />
          </div>

          <div className="field-group">
            <span className="field-label">
              Olvasási napló / újraolvasások ({readingLogs.length})
            </span>

            {readingLogs.length > 0 && (
              <ul className="reading-log-list">
                {readingLogs.map((log, idx) => (
                  <li key={`${log.finishedAt}-${idx}`} className="reading-log-item">
                    <div>
                      <strong>{log.finishedAt}</strong>
                      {log.note && <span className="muted"> – {log.note}</span>}
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      aria-label={`${log.finishedAt} olvasás törlése`}
                      onClick={() => removeReadingLogEntry(idx)}
                    >
                      Törlés
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="read-log-adder">
              <input
                type="text"
                className="text-input"
                placeholder="ÉÉÉÉ, ÉÉÉÉ-HH vagy ÉÉÉÉ-HH-NN"
                value={newReadDate}
                onChange={(e) => {
                  setNewReadDate(e.target.value);
                  setReadDateError(null);
                }}
              />
              <input
                type="text"
                className="text-input"
                placeholder="Megjegyzés (opcionális)"
                value={newReadNote}
                onChange={(e) => setNewReadNote(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-secondary"
                disabled={!newReadDate.trim()}
                onClick={() => addReadingLogEntry(newReadDate, newReadNote)}
              >
                + Dátum
              </button>
            </div>
            {readDateError && <p className="field-error">{readDateError}</p>}
          </div>
        </section>

        <section className="card form-section">
          <label className="field-label" htmlFor="notes-input">
            Megjegyzés (opcionális)
          </label>
          <textarea
            id="notes-input"
            className="text-input textarea"
            rows={3}
            placeholder="pl. hol van a polcon, kinek adtam kölcsön..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </section>

        {formError && (
          <p className="notice notice-error" role="alert">
            {formError}
          </p>
        )}

        <div className="form-actions">
          <button
            type="submit"
            className="btn btn-primary btn-lg"
            disabled={saving || Boolean(duplicates.isbnMatch)}
          >
            {saveLabel}
          </button>

          {isEditing && (
            <div className="delete-zone">
              {!confirmDelete ? (
                <button
                  type="button"
                  className="btn btn-danger-outline"
                  onClick={() => setConfirmDelete(true)}
                >
                  Könyv törlése
                </button>
              ) : (
                <div className="confirm-delete-row">
                  <span>Biztosan törlöd ezt a könyvet?</span>
                  <div className="inline-actions">
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={saving}
                      onClick={() => void handleDelete()}
                    >
                      Igen, törlés
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setConfirmDelete(false)}
                    >
                      Mégse
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
