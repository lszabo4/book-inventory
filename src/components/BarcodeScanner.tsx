import { useCallback, useEffect, useRef, useState } from 'react';
import { bookRepository } from '../db/repository';
import type { BookWithDetails } from '../types/book';
import { isValidIsbn, normalizeIsbn } from '../utils/normalize';
import { STATUS_LABELS } from '../utils/status';

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<Array<{ rawValue?: string }>>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
  getSupportedFormats?: () => Promise<string[]>;
}

declare global {
  interface Window {
    BarcodeDetector?: BarcodeDetectorConstructor;
  }
}

export type BarcodeScannerProps =
  | {
      mode: 'search';
      onClose: () => void;
      onOpenBook: (bookId: string) => void;
      onAddBookWithIsbn: (isbn: string) => void;
    }
  | {
      mode: 'pick';
      onClose: () => void;
      onDetected: (isbn: string) => void;
    }
  | {
      mode: 'batch';
      collectedIsbns: string[];
      onBatchAdd: (isbn: string) => void;
      onClose: () => void;
    };

type SearchScanResult =
  | { status: 'found'; isbn: string; book: BookWithDetails }
  | { status: 'not_found'; isbn: string };

interface BatchFeedback {
  tone: 'success' | 'warning' | 'info';
  text: string;
}

export function BarcodeScanner(props: BarcodeScannerProps) {
  const { mode, onClose } = props;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const handledRef = useRef(false);
  const lastBatchCodeRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const collectedSetRef = useRef<Set<string>>(
    new Set(props.mode === 'batch' ? props.collectedIsbns : []),
  );

  useEffect(() => {
    if (props.mode === 'batch') {
      collectedSetRef.current = new Set(props.collectedIsbns);
    }
  }, [props]);

  const [engineLabel, setEngineLabel] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [searchResult, setSearchResult] = useState<SearchScanResult | null>(null);
  const [batchFeedback, setBatchFeedback] = useState<BatchFeedback | null>(null);
  const [scanAttempt, setScanAttempt] = useState(0);

  const stopCamera = useCallback(() => {
    cleanupRef.current?.();
    cleanupRef.current = null;
  }, []);

  const handleRawCode = useCallback(
    async (rawValue: string) => {
      const cleaned = normalizeIsbn(rawValue);
      if (!cleaned || !isValidIsbn(cleaned)) {
        return;
      }

      if (props.mode === 'batch') {
        const now = Date.now();
        if (
          lastBatchCodeRef.current.code === cleaned &&
          now - lastBatchCodeRef.current.at < 2000
        ) {
          return;
        }
        lastBatchCodeRef.current = { code: cleaned, at: now };

        if (collectedSetRef.current.has(cleaned)) {
          setBatchFeedback({ tone: 'info', text: `Már a listában van: ${cleaned}` });
          return;
        }

        const existing = await bookRepository.findBookByIsbn(cleaned);
        if (existing) {
          setBatchFeedback({
            tone: 'warning',
            text: `Már megvan a könyvtárban: ${existing.title}`,
          });
          return;
        }

        collectedSetRef.current.add(cleaned);
        props.onBatchAdd(cleaned);
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(50);
        }
        setBatchFeedback({
          tone: 'success',
          text: `✓ Felvéve: ${cleaned}`,
        });
        return;
      }

      if (handledRef.current) return;
      handledRef.current = true;
      stopCamera();

      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(60);
      }

      if (props.mode === 'pick') {
        props.onDetected(cleaned);
        return;
      }

      const existing = await bookRepository.findBookByIsbn(cleaned);
      if (existing) {
        setSearchResult({ status: 'found', isbn: cleaned, book: existing });
      } else {
        setSearchResult({ status: 'not_found', isbn: cleaned });
      }
    },
    [props, stopCamera],
  );

  useEffect(() => {
    if (searchResult) return;

    let cancelled = false;
    handledRef.current = false;
    setError(null);

    async function startScanning() {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setError(
          'A böngésző nem engedélyezi a kamera elérését (győződj meg róla, hogy HTTPS kapcsolaton nyitottad meg az alkalmazást).',
        );
        return;
      }

      const video = videoRef.current;
      if (!video) return;

      let canUseNative = false;
      if (typeof window !== 'undefined' && window.BarcodeDetector) {
        try {
          if (typeof window.BarcodeDetector.getSupportedFormats === 'function') {
            const formats = await window.BarcodeDetector.getSupportedFormats();
            canUseNative = formats.includes('ean_13');
          } else {
            canUseNative = true;
          }
        } catch {
          canUseNative = false;
        }
      }

      if (cancelled) return;

      if (canUseNative && window.BarcodeDetector) {
        setEngineLabel('Natív vonalkódolvasó');
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });

          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }

          video.srcObject = stream;
          await video.play();

          const detector = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8'] });
          let rafId = 0;
          let active = true;
          let lastDetectAt = 0;

          const loop = async (now: number) => {
            if (!active || cancelled || handledRef.current) return;
            if (now - lastDetectAt >= 180 && video.readyState >= 2) {
              lastDetectAt = now;
              try {
                const barcodes = await detector.detect(video);
                for (const code of barcodes) {
                  if (code.rawValue) {
                    await handleRawCode(code.rawValue);
                    if (handledRef.current) return;
                  }
                }
              } catch {
                // Egyedi képkocka dekódolási hiba figyelmen kívül hagyható
              }
            }
            if (active && !cancelled && !handledRef.current) {
              rafId = requestAnimationFrame((ts) => void loop(ts));
            }
          };

          cleanupRef.current = () => {
            active = false;
            cancelAnimationFrame(rafId);
            stream.getTracks().forEach((t) => t.stop());
            if (video.srcObject === stream) {
              video.srcObject = null;
            }
          };

          rafId = requestAnimationFrame((ts) => void loop(ts));
          return;
        } catch (err) {
          if (!cancelled) {
            setError(formatCameraError(err));
          }
          return;
        }
      }

      // Fallback: @zxing/browser
      setEngineLabel('ZXing vonalkódolvasó');
      try {
        const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] =
          await Promise.all([import('@zxing/browser'), import('@zxing/library')]);

        if (cancelled) return;

        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [
          BarcodeFormat.EAN_13,
          BarcodeFormat.EAN_8,
        ]);

        const reader = new BrowserMultiFormatReader(hints);
        const controls = await reader.decodeFromConstraints(
          {
            video: {
              facingMode: { ideal: 'environment' },
            },
            audio: false,
          },
          video,
          (result) => {
            if (result && !handledRef.current) {
              void handleRawCode(result.getText());
            }
          },
        );

        if (cancelled) {
          controls.stop();
          return;
        }

        cleanupRef.current = () => {
          controls.stop();
          const currentStream = video.srcObject as MediaStream | null;
          currentStream?.getTracks().forEach((t) => t.stop());
          video.srcObject = null;
        };
      } catch (err) {
        if (!cancelled) {
          setError(formatCameraError(err));
        }
      }
    }

    void startScanning();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [handleRawCode, scanAttempt, searchResult, stopCamera]);

  function handleRescan() {
    setSearchResult(null);
    setScanAttempt((n) => n + 1);
  }

  return (
    <div className="scanner-overlay" role="dialog" aria-modal="true" aria-label="ISBN vonalkódolvasó">
      <div className="scanner-header">
        <div>
          <strong>
            {mode === 'search'
              ? 'Könyvesbolt kereső'
              : mode === 'batch'
                ? `Gyorsszkenner (${props.collectedIsbns.length} db)`
                : 'ISBN beolvasása'}
          </strong>
          {engineLabel && <div className="scanner-engine">{engineLabel}</div>}
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            stopCamera();
            onClose();
          }}
        >
          {mode === 'batch' ? `Kész (${props.collectedIsbns.length})` : 'Bezárás ×'}
        </button>
      </div>

      {!searchResult ? (
        <div className="scanner-viewport">
          <video ref={videoRef} className="scanner-video" playsInline muted autoPlay />
          <div className="scanner-reticle" aria-hidden="true">
            <div className="scanner-reticle-box" />
            <p className="scanner-hint">
              {mode === 'batch'
                ? 'Húzd végig egymás után a könyvek vonalkódjain'
                : 'Irányítsd a kamerát a könyv hátoldalán lévő ISBN vonalkódra'}
            </p>
          </div>

          {mode === 'batch' && batchFeedback && (
            <div
              className={`scanner-batch-toast scanner-batch-${batchFeedback.tone}`}
              role="status"
              aria-live="polite"
            >
              {batchFeedback.text}
            </div>
          )}

          {error && (
            <div className="scanner-error-card card" role="alert">
              <p className="notice notice-error">{error}</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  stopCamera();
                  onClose();
                }}
              >
                Vissza
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="scanner-result-wrap">
          {searchResult.status === 'found' ? (
            <div className="card scanner-result-card scanner-result-found">
              <div className="scanner-result-badge scanner-badge-found">
                ✓ MEGVAN A KÖNYVTÁRADBAN
              </div>
              <h2 className="scanner-result-title">{searchResult.book.title}</h2>
              {searchResult.book.authors.length > 0 && (
                <p className="muted">
                  {searchResult.book.authors.map((a) => a.name).join(', ')}
                </p>
              )}
              <div className="book-meta">
                <span className={`status-badge status-${searchResult.book.status}`}>
                  {STATUS_LABELS[searchResult.book.status]}
                </span>
                <span className="meta-pill">ISBN: {searchResult.isbn}</span>
                {searchResult.book.readingLogs.length > 0 && (
                  <span className="meta-pill">
                    Utolsó olvasás: {searchResult.book.readingLogs[0].finishedAt}
                  </span>
                )}
              </div>
              <div className="scanner-result-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={() => {
                    if (props.mode === 'search') {
                      props.onOpenBook(searchResult.book.id);
                    }
                  }}
                >
                  Könyv megnyitása
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-lg"
                  onClick={handleRescan}
                >
                  Újabb vonalkód beolvasása
                </button>
              </div>
            </div>
          ) : (
            <div className="card scanner-result-card scanner-result-missing">
              <div className="scanner-result-badge scanner-badge-missing">
                Nincs még meg a könyvtáradban
              </div>
              <p className="muted">Beolvasott ISBN: {searchResult.isbn}</p>
              <div className="scanner-result-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={() => {
                    if (props.mode === 'search') {
                      props.onAddBookWithIsbn(searchResult.isbn);
                    }
                  }}
                >
                  + Hozzáadás a könyvtárhoz
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-lg"
                  onClick={handleRescan}
                >
                  Újabb vonalkód beolvasása
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function formatCameraError(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      return 'A kamera hozzáférés meg lett tagadva. Engedélyezd a kamerát a böngésző beállításaiban.';
    }
    if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      return 'Nem található elérhető kamera ezen az eszközön.';
    }
    if (err.name === 'NotReadableError') {
      return 'A kamera jelenleg egy másik alkalmazás által foglalt.';
    }
  }
  return 'Nem sikerült elindítani a kamerát. Próbáld újra vagy add meg kézzel az ISBN-t.';
}
