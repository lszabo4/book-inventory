import { useEffect, useRef, useState } from 'react';
import { BarcodeScanner } from './components/BarcodeScanner';
import {
  pickRandomVariantIndex,
  SpecialThemeLayer,
} from './components/SpecialThemeLayer';
import { bookRepository } from './db/repository';
import {
  getBirthday,
  getDefaultSortOption,
  getLibraryTitle,
  getThemeSettings,
} from './db/settings';
import { requestPersistentStorage } from './db/storage';
import { BookFormPage } from './pages/BookFormPage';
import { BulkImportPage } from './pages/BulkImportPage';
import { LibraryPage } from './pages/LibraryPage';
import { ResetPage } from './pages/ResetPage';
import { SettingsPage } from './pages/SettingsPage';
import {
  buildExportFilename,
  downloadCsvFile,
  exportLibraryToCsv,
} from './services/csv';
import type { BookSortOption } from './types/book';
import { unlockScannerAudio } from './utils/scannerAudio';
import type { ThemeSettings } from './utils/theme';

type ViewState =
  | { name: 'library' }
  | { name: 'settings' }
  | { name: 'reset' }
  | { name: 'bulk' }
  | { name: 'book-form'; bookId?: string; initialIsbn?: string; autoLookupOnMount?: boolean };

type ScannerState =
  | { open: false }
  | { open: true; mode: 'search' }
  | { open: true; mode: 'pick'; onDetected: (isbn: string) => void };

export function App() {
  const [view, setView] = useState<ViewState>({ name: 'library' });
  const [scanner, setScanner] = useState<ScannerState>({ open: false });
  const [refreshToken, setRefreshToken] = useState(0);
  const [libraryTitle, setLibraryTitleState] = useState<string>(() => getLibraryTitle());
  const [birthday, setBirthdayState] = useState<string>(() => getBirthday());
  const [defaultSort, setDefaultSortState] = useState<BookSortOption>(() =>
    getDefaultSortOption(),
  );
  const [themeSettings, setThemeSettingsState] = useState<ThemeSettings>(() =>
    getThemeSettings(),
  );
  const [themeVariant, setThemeVariant] = useState<number>(() =>
    pickRandomVariantIndex(),
  );
  const [exporting, setExporting] = useState(false);
  const [exportToast, setExportToast] = useState<string | null>(null);
  const exportToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showExportToast(message: string) {
    setExportToast(message);
    if (exportToastTimerRef.current) {
      clearTimeout(exportToastTimerRef.current);
    }
    exportToastTimerRef.current = setTimeout(() => {
      setExportToast(null);
    }, 2800);
  }

  useEffect(() => {
    return () => {
      if (exportToastTimerRef.current) {
        clearTimeout(exportToastTimerRef.current);
      }
    };
  }, []);

  async function handleQuickExport() {
    if (exporting) return;
    setExporting(true);
    try {
      const stats = await bookRepository.getLibraryStats();
      if (stats.bookCount === 0) {
        showExportToast('Nincs exportálható könyv a könyvtárban.');
        return;
      }
      const csv = await exportLibraryToCsv();
      const filename = buildExportFilename();
      downloadCsvFile(csv, filename);
      showExportToast(`Mentés letöltve: ${filename}`);
    } finally {
      setExporting(false);
    }
  }

  function handleThemeChanged(nextTheme: ThemeSettings) {
    setThemeSettingsState(nextTheme);
    if (nextTheme.specialTheme) {
      setThemeVariant((prev) => pickRandomVariantIndex(prev, nextTheme.specialTheme));
    }
  }

  useEffect(() => {
    void requestPersistentStorage();
  }, []);

  function bumpRefresh() {
    setRefreshToken((n) => n + 1);
  }

  const showBottomNav = view.name === 'library' || view.name === 'settings';

  return (
    <div className={`app-container ${showBottomNav ? 'with-bottom-nav' : ''}`}>
      <SpecialThemeLayer
        specialTheme={themeSettings.specialTheme}
        variantIndex={themeVariant}
      />
      <main className="app-shell">
        {view.name === 'library' && (
          <LibraryPage
            libraryTitle={libraryTitle}
            birthday={birthday}
            defaultSort={defaultSort}
            specialTheme={themeSettings.specialTheme}
            themeVariant={themeVariant}
            refreshToken={refreshToken}
            onAddBook={(prefillIsbn) =>
              setView({ name: 'book-form', initialIsbn: prefillIsbn })
            }
            onEditBook={(bookId) => setView({ name: 'book-form', bookId })}
            onOpenScanner={() => {
              unlockScannerAudio();
              setScanner({ open: true, mode: 'search' });
            }}
          />
        )}

        {view.name === 'book-form' && (
          <BookFormPage
            bookId={view.bookId}
            initialIsbn={view.initialIsbn}
            autoLookupOnMount={view.autoLookupOnMount}
            onCancel={() => setView({ name: 'library' })}
            onSaved={() => {
              bumpRefresh();
              setView({ name: 'library' });
            }}
            onOpenExistingBook={(existingId) =>
              setView({ name: 'book-form', bookId: existingId })
            }
            onOpenScannerForForm={(onDetected) => {
              unlockScannerAudio();
              setScanner({ open: true, mode: 'pick', onDetected });
            }}
          />
        )}

        {view.name === 'settings' && (
          <SettingsPage
            libraryTitle={libraryTitle}
            onLibraryTitleChange={setLibraryTitleState}
            birthday={birthday}
            onBirthdayChange={setBirthdayState}
            defaultSort={defaultSort}
            onDefaultSortChange={setDefaultSortState}
            onThemeChange={handleThemeChanged}
            refreshToken={refreshToken}
            onOpenBulkImport={() => setView({ name: 'bulk' })}
            onOpenReset={() => setView({ name: 'reset' })}
            onLibraryChanged={bumpRefresh}
          />
        )}

        {view.name === 'bulk' && (
          <BulkImportPage
            onBack={() => setView({ name: 'settings' })}
            onLibraryChanged={bumpRefresh}
          />
        )}

        {view.name === 'reset' && (
          <ResetPage
            onBack={() => setView({ name: 'settings' })}
            onResetCompleted={bumpRefresh}
          />
        )}
      </main>

      {showBottomNav && (
        <nav className="bottom-nav" aria-label="Fő navigáció">
          <button
            type="button"
            className={`bottom-nav-item ${view.name === 'library' ? 'active' : ''}`}
            onClick={() => setView({ name: 'library' })}
          >
            <span className="nav-icon" aria-hidden="true">
              📚
            </span>
            <span>Könyvtár</span>
          </button>
          <button
            type="button"
            className="bottom-nav-item"
            disabled={exporting}
            onClick={() => void handleQuickExport()}
          >
            <span className="nav-icon" aria-hidden="true">
              💾
            </span>
            <span>{exporting ? 'Mentés...' : 'Export'}</span>
          </button>
          <button
            type="button"
            className={`bottom-nav-item ${view.name === 'settings' ? 'active' : ''}`}
            onClick={() => setView({ name: 'settings' })}
          >
            <span className="nav-icon" aria-hidden="true">
              ⚙️
            </span>
            <span>Beállítások</span>
          </button>
        </nav>
      )}

      {exportToast && (
        <div className="toast-banner" role="status" aria-live="polite">
          {exportToast}
        </div>
      )}

      {scanner.open && scanner.mode === 'search' && (
        <BarcodeScanner
          mode="search"
          onClose={() => setScanner({ open: false })}
          onOpenBook={(bookId) => {
            setScanner({ open: false });
            setView({ name: 'book-form', bookId });
          }}
          onAddBookWithIsbn={(isbn) => {
            setScanner({ open: false });
            setView({
              name: 'book-form',
              initialIsbn: isbn,
              autoLookupOnMount: true,
            });
          }}
        />
      )}

      {scanner.open && scanner.mode === 'pick' && (
        <BarcodeScanner
          mode="pick"
          onClose={() => setScanner({ open: false })}
          onDetected={(isbn) => {
            const callback = scanner.onDetected;
            setScanner({ open: false });
            callback(isbn);
          }}
        />
      )}
    </div>
  );
}

export default App;
