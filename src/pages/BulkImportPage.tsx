import { useEffect, useRef, useState } from 'react';
import { BarcodeScanner } from '../components/BarcodeScanner';
import { bookRepository, DuplicateIsbnError } from '../db/repository';
import { lookupBookByIsbn } from '../services/isbnLookup';
import type { ReadingStatus } from '../types/book';
import { isValidIsbn, normalizeIsbn } from '../utils/normalize';
import { unlockScannerAudio } from '../utils/scannerAudio';
import { ALL_STATUSES, STATUS_LABELS } from '../utils/status';

const BULK_QUEUE_STORAGE_KEY = 'book-inventory:bulk-isbns';
const REQUEST_DELAY_MS = 1500;

interface BulkImportPageProps {
  onBack: () => void;
  onLibraryChanged: () => void;
}

function loadSavedQueue(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(BULK_QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveQueue(list: string[]) {
  if (typeof window === 'undefined') return;
  try {
    if (list.length === 0) {
      window.localStorage.removeItem(BULK_QUEUE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(BULK_QUEUE_STORAGE_KEY, JSON.stringify(list));
    }
  } catch {
    // ignore storage errors
  }
}

function buildIsbnListFilename(date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `isbn-lista-${yyyy}-${mm}-${dd}.txt`;
}

function downloadTextFile(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function BulkImportPage({ onBack, onLibraryChanged }: BulkImportPageProps) {
  const [queue, setQueue] = useState<string[]>(() => loadSavedQueue());
  const [scannerOpen, setScannerOpen] = useState(false);
  const [pasteInput, setPasteInput] = useState('');
  const [pasteSummary, setPasteSummary] = useState<string | null>(null);
  const [defaultStatus, setDefaultStatus] = useState<ReadingStatus>('unread');

  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState<{
    current: number;
    total: number;
    saved: number;
    notFound: number;
    skipped: number;
  } | null>(null);

  const cancelRef = useRef(false);

  useEffect(() => {
    saveQueue(queue);
  }, [queue]);

  function addIsbnToQueue(isbn: string) {
    setQueue((prev) => (prev.includes(isbn) ? prev : [...prev, isbn]));
  }

  function removeIsbnFromQueue(isbn: string) {
    setQueue((prev) => prev.filter((item) => item !== isbn));
  }

  async function handleAddPastedIsbns() {
    const tokens = pasteInput.split(/[\s,;]+/).filter(Boolean);
    if (tokens.length === 0) return;

    const existingBooks = await bookRepository.searchBooks();
    const existingIsbns = new Set(
      existingBooks.map((b) => b.isbn).filter((x): x is string => Boolean(x)),
    );
    const currentQueueSet = new Set(queue);

    const added: string[] = [];
    let invalidCount = 0;
    let duplicateCount = 0;

    for (const token of tokens) {
      const cleaned = normalizeIsbn(token);
      if (!cleaned || !isValidIsbn(cleaned)) {
        invalidCount += 1;
        continue;
      }
      if (existingIsbns.has(cleaned) || currentQueueSet.has(cleaned)) {
        duplicateCount += 1;
        continue;
      }
      currentQueueSet.add(cleaned);
      added.push(cleaned);
    }

    if (added.length > 0) {
      setQueue((prev) => [...prev, ...added]);
    }
    setPasteInput('');
    setPasteSummary(
      `Hozzáadva: ${added.length} db` +
        (duplicateCount > 0 ? `, kihagyva (már létezik): ${duplicateCount}` : '') +
        (invalidCount > 0 ? `, érvénytelen: ${invalidCount}` : ''),
    );
  }

  function handleDownloadTxt() {
    if (queue.length === 0) return;
    downloadTextFile(`${queue.join('\n')}\n`, buildIsbnListFilename());
  }

  async function handleRunLocalEnrich() {
    if (queue.length === 0 || processing) return;

    cancelRef.current = false;
    setProcessing(true);
    const snapshot = [...queue];
    let saved = 0;
    let notFound = 0;
    let skipped = 0;

    setProgress({ current: 0, total: snapshot.length, saved: 0, notFound: 0, skipped: 0 });

    for (let i = 0; i < snapshot.length; i++) {
      if (cancelRef.current) break;

      const isbn = snapshot[i];
      const existing = await bookRepository.findBookByIsbn(isbn);
      if (existing) {
        skipped += 1;
        removeIsbnFromQueue(isbn);
        setProgress({
          current: i + 1,
          total: snapshot.length,
          saved,
          notFound,
          skipped,
        });
        continue;
      }

      const result = await lookupBookByIsbn(isbn);
      if (result.status === 'found') {
        try {
          await bookRepository.createBook({
            isbn: result.data.isbn,
            title: result.data.title,
            authors: result.data.authors,
            publisher: result.data.publisher,
            publishedYear: result.data.publishedYear,
            infoUrl: result.data.infoUrl,
            coverUrl: result.data.coverUrl,
            status: defaultStatus,
          });
          saved += 1;
          removeIsbnFromQueue(isbn);
        } catch (err) {
          if (err instanceof DuplicateIsbnError) {
            skipped += 1;
            removeIsbnFromQueue(isbn);
          } else {
            notFound += 1;
          }
        }
      } else {
        notFound += 1;
      }

      setProgress({
        current: i + 1,
        total: snapshot.length,
        saved,
        notFound,
        skipped,
      });

      if (i < snapshot.length - 1 && !cancelRef.current) {
        await sleep(REQUEST_DELAY_MS);
      }
    }

    setProcessing(false);
    if (saved > 0) {
      onLibraryChanged();
    }
  }

  const sampleFilename = buildIsbnListFilename();

  return (
    <div className="page">
      <header className="subpage-header">
        <button
          type="button"
          className="btn btn-ghost"
          disabled={processing}
          onClick={onBack}
        >
          ← Vissza
        </button>
        <h1>Tömeges ISBN gyűjtő</h1>
        <div className="header-spacer" />
      </header>

      <div className="form-stack">
        <section className="card form-section">
          <h2>1. ISBN-ek begyűjtése</h2>
          <p className="muted">
            Folyamatos gyorsszkennerrel végighúzhatod a kamerát a polcon, vagy beilleszthetsz egy
            ISBN listát. A lista automatikusan mentésre kerül, így bármikor folytatható.
          </p>

          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={processing}
            onClick={() => {
              unlockScannerAudio();
              setScannerOpen(true);
            }}
          >
            📷 Folyamatos gyorsszkenner indítása
          </button>

          <div className="field-group">
            <label className="field-label" htmlFor="bulk-paste-input">
              Vagy ISBN-ek beillesztése (soronként / szóközzel elválasztva)
            </label>
            <textarea
              id="bulk-paste-input"
              className="text-input textarea"
              rows={3}
              placeholder={'9789638852465\n9789634791234'}
              value={pasteInput}
              disabled={processing}
              onChange={(e) => setPasteInput(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-secondary"
              disabled={processing || !pasteInput.trim()}
              onClick={() => void handleAddPastedIsbns()}
            >
              Hozzáadás a listához
            </button>
            {pasteSummary && <p className="notice notice-info">{pasteSummary}</p>}
          </div>
        </section>

        <section className="card form-section">
          <div className="label-with-counter">
            <h2>2. Begyűjtött ISBN lista ({queue.length} db)</h2>
            {queue.length > 0 && !processing && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setQueue([])}
              >
                Lista ürítése
              </button>
            )}
          </div>

          {queue.length === 0 ? (
            <p className="muted">Még nincs összegyűjtött ISBN a várólistán.</p>
          ) : (
            <div className="chip-list">
              {queue.map((isbn) => (
                <span key={isbn} className="chip">
                  {isbn}
                  {!processing && (
                    <button
                      type="button"
                      className="chip-remove"
                      aria-label={`${isbn} eltávolítása`}
                      onClick={() => removeIsbnFromQueue(isbn)}
                    >
                      ×
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}
        </section>

        <section className="card form-section">
          <h2>3A. Exportálás (magyar könyvekhez ajánlott)</h2>
          <p className="muted">
            Töltsd le az ISBN listát, majd a gépeden futtasd a megfelelő scriptet (Google
            Books + Open Library + Moly.hu), amely elkészíti az importálható CSV fájlt:
          </p>
          <code className="code-snippet">
            npm run enrich -- {sampleFilename} --batch 50
          </code>
          <button
            type="button"
            className="btn btn-primary"
            disabled={queue.length === 0 || processing}
            onClick={handleDownloadTxt}
          >
            ISBN lista letöltése (.txt)
          </button>
        </section>

        <section className="card form-section">
          <h2>3B. Helyben betöltés a telefonon (Google Books / Open Library / Moly.hu)</h2>
          <p className="muted">
            Kíméletes, ~1,5 mp/könyv ütemben lekéri az adatokat (a magyar Moly.hu-val együtt). A
            megtalált könyvek mentődnek, a nem találtak a listában maradnak.
          </p>

          <div className="field-group">
            <label className="field-label" htmlFor="bulk-default-status">
              Alapértelmezett olvasási állapot
            </label>
            <select
              id="bulk-default-status"
              className="text-input"
              value={defaultStatus}
              disabled={processing}
              onChange={(e) => setDefaultStatus(e.target.value as ReadingStatus)}
            >
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          <div className="inline-actions">
            {!processing ? (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={queue.length === 0}
                onClick={() => void handleRunLocalEnrich()}
              >
                Helyben lekérdezés indítása ({queue.length} db)
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  cancelRef.current = true;
                }}
              >
                Megállítás
              </button>
            )}
          </div>

          {progress && (
            <div className="notice notice-info" role="status" aria-live="polite">
              <strong>
                Folyamat: {progress.current} / {progress.total}
              </strong>
              <span>
                Mentve: {progress.saved} · Nem található: {progress.notFound}
                {progress.skipped > 0 ? ` · Már megvolt: ${progress.skipped}` : ''}
              </span>
            </div>
          )}
        </section>
      </div>

      {scannerOpen && (
        <BarcodeScanner
          mode="batch"
          collectedIsbns={queue}
          onBatchAdd={addIsbnToQueue}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </div>
  );
}
