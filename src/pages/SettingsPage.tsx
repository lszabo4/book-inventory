import { useCallback, useEffect, useState } from 'react';
import { LibraryBanner } from '../components/LibraryBanner';
import { bookRepository } from '../db/repository';
import {
  getThemeSettings,
  MAX_LIBRARY_TITLE_LENGTH,
  resetThemeSettings,
  setBirthday,
  setDefaultSortOption,
  setLibraryTitle,
  setThemeSettings,
} from '../db/settings';
import { getStoragePersistenceStatus, requestPersistentStorage } from '../db/storage';
import {
  applyThemeColors,
  DEFAULT_THEME,
  getContrastTextColor,
  THEME_PRESETS,
  type ThemeSettings,
} from '../utils/theme';
import {
  downloadCsvFile,
  exportLibraryToCsv,
  importCsvIntoLibrary,
  previewCsvImport,
  type CsvImportMode,
  type CsvImportPreview,
  type CsvImportResult,
} from '../services/csv';
import type { BookSortOption, LibraryStats, StoragePersistenceStatus } from '../types/book';
import { BOOK_SORT_LABELS, BOOK_SORT_OPTIONS } from '../utils/status';

interface SettingsPageProps {
  libraryTitle: string;
  onLibraryTitleChange: (title: string) => void;
  birthday: string;
  onBirthdayChange: (birthday: string) => void;
  defaultSort: BookSortOption;
  onDefaultSortChange: (sort: BookSortOption) => void;
  onThemeChange: (theme: ThemeSettings) => void;
  onOpenBulkImport: () => void;
  onOpenReset: () => void;
  onLibraryChanged: () => void;
  refreshToken: number;
}

export function SettingsPage({
  libraryTitle,
  onLibraryTitleChange,
  birthday,
  onBirthdayChange,
  defaultSort,
  onDefaultSortChange,
  onThemeChange,
  onOpenBulkImport,
  onOpenReset,
  onLibraryChanged,
  refreshToken,
}: SettingsPageProps) {
  const [titleDraft, setTitleDraft] = useState(libraryTitle);
  const [titleSaved, setTitleSaved] = useState(false);
  const [birthdayDraft, setBirthdayDraft] = useState(birthday);
  const [birthdaySaved, setBirthdaySaved] = useState(false);
  const [birthdayError, setBirthdayError] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeSettings>(() => getThemeSettings());
  const [stats, setStats] = useState<LibraryStats | null>(null);
  const [storageStatus, setStorageStatus] = useState<StoragePersistenceStatus>({
    supported: false,
    persisted: false,
  });

  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<CsvImportPreview | null>(null);
  const [importMode, setImportMode] = useState<CsvImportMode>('add_only');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<CsvImportResult | null>(null);

  const loadInfo = useCallback(async () => {
    const [currentStats, persistence] = await Promise.all([
      bookRepository.getLibraryStats(),
      getStoragePersistenceStatus(),
    ]);
    setStats(currentStats);
    setStorageStatus(persistence);
  }, []);

  useEffect(() => {
    void loadInfo();
  }, [loadInfo, refreshToken]);

  async function handleExport() {
    const csv = await exportLibraryToCsv();
    downloadCsvFile(csv);
    setExportMessage('A CSV biztonsági mentés letöltése elindult.');
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setImportResult(null);
    if (!file) {
      setImportPreview(null);
      return;
    }
    const text = await file.text();
    const preview = await previewCsvImport(text);
    setImportPreview(preview);
    e.target.value = '';
  }

  async function handleRunImport() {
    if (!importPreview) return;
    setImporting(true);
    try {
      const result = await importCsvIntoLibrary(importPreview, importMode);
      setImportResult(result);
      setImportPreview(null);
      onLibraryChanged();
      await loadInfo();
    } finally {
      setImporting(false);
    }
  }

  async function handleRequestPersist() {
    const updated = await requestPersistentStorage();
    setStorageStatus(updated);
  }

  function handleSaveLibraryTitle(e: React.FormEvent) {
    e.preventDefault();
    const saved = setLibraryTitle(titleDraft);
    setTitleDraft(saved);
    onLibraryTitleChange(saved);
    setTitleSaved(true);
  }

  function handleSaveBirthday(e: React.FormEvent) {
    e.preventDefault();
    setBirthdayError(null);
    try {
      const saved = setBirthday(birthdayDraft);
      setBirthdayDraft(saved);
      onBirthdayChange(saved);
      setBirthdaySaved(true);
    } catch (err) {
      setBirthdaySaved(false);
      setBirthdayError(err instanceof Error ? err.message : 'Érvénytelen születésnap.');
    }
  }

  function updateTheme(next: ThemeSettings) {
    const saved = setThemeSettings(next);
    setTheme(saved);
    applyThemeColors(saved);
    onThemeChange(saved);
  }

  function handleSelectPreset(presetTheme: ThemeSettings) {
    setCustomThemeOpen(false);
    updateTheme(presetTheme);
  }

  function handleSelectCustomTheme() {
    setCustomThemeOpen(true);
    if (theme.specialTheme) {
      updateTheme({
        primaryColor: theme.primaryColor,
        accentColor: theme.accentColor,
      });
    }
  }

  function handleResetTheme() {
    setCustomThemeOpen(false);
    const defaults = resetThemeSettings();
    setTheme(defaults);
    applyThemeColors(defaults);
    onThemeChange(defaults);
  }

  const activePreset = THEME_PRESETS.find(
    (preset) =>
      preset.theme.primaryColor === theme.primaryColor &&
      preset.theme.accentColor === theme.accentColor &&
      preset.theme.specialTheme === theme.specialTheme,
  );
  const [customThemeOpen, setCustomThemeOpen] = useState<boolean>(() => !activePreset);
  const isCustomTheme = customThemeOpen || !activePreset;

  const isDefaultTheme =
    theme.primaryColor === DEFAULT_THEME.primaryColor &&
    theme.accentColor === DEFAULT_THEME.accentColor &&
    !theme.specialTheme;
  const contrastLabel =
    getContrastTextColor(theme.primaryColor) === '#ffffff' ? 'Fehér' : 'Sötét';

  return (
    <div className="page">
      <header className="page-header">
        <h1>Adatkezelés és beállítások</h1>
      </header>

      <div className="form-stack">
        <section className="card form-section">
          <h2>Megjelenítés</h2>
          <form className="field-group" onSubmit={handleSaveLibraryTitle}>
            <div className="label-with-counter">
              <label className="field-label" htmlFor="library-title-input">
                Főoldali felirat (opcionális)
              </label>
              <span className="char-counter">
                {titleDraft.length}/{MAX_LIBRARY_TITLE_LENGTH}
              </span>
            </div>
            <div className="input-row">
              <input
                id="library-title-input"
                type="text"
                maxLength={MAX_LIBRARY_TITLE_LENGTH}
                className="text-input"
                placeholder="pl. Tabi könyvtára (üresen nem jelenik meg)"
                value={titleDraft}
                onChange={(e) => {
                  setTitleDraft(e.target.value);
                  setTitleSaved(false);
                }}
              />
              <button type="submit" className="btn btn-primary">
                Mentés
              </button>
            </div>
            {titleSaved && (
              <p className="notice notice-success">
                {titleDraft
                  ? 'A főoldali felirat elmentve.'
                  : 'A főoldali felirat törölve (nem foglal helyet).'}
              </p>
            )}
          </form>

          <form className="field-group" onSubmit={handleSaveBirthday}>
            <label className="field-label" htmlFor="birthday-input">
              Születésnap – HH-NN (opcionális)
            </label>
            <div className="input-row">
              <input
                id="birthday-input"
                type="text"
                inputMode="numeric"
                maxLength={5}
                className="text-input"
                placeholder="pl. 05-14"
                value={birthdayDraft}
                onChange={(e) => {
                  setBirthdayDraft(e.target.value);
                  setBirthdaySaved(false);
                  setBirthdayError(null);
                }}
              />
              <button type="submit" className="btn btn-secondary">
                Mentés
              </button>
            </div>
            {birthdayError && <p className="field-error">{birthdayError}</p>}
            {birthdaySaved && (
              <p className="notice notice-success">
                {birthdayDraft ? 'Születésnap elmentve.' : 'Születésnap törölve.'}
              </p>
            )}
          </form>

          <hr className="section-divider" />

          <div className="field-group">
            <span className="field-label">Színtéma</span>
            <div className="preset-row" aria-label="Színtémák">
              {THEME_PRESETS.map((preset) => {
                const isActive = !isCustomTheme && activePreset?.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`preset-chip ${isActive ? 'preset-chip-active' : ''}`}
                    onClick={() => handleSelectPreset(preset.theme)}
                  >
                    <span
                      className="preset-dot"
                      style={{
                        background: `linear-gradient(135deg, ${preset.theme.primaryColor} 60%, ${preset.theme.accentColor} 60%)`,
                      }}
                    />
                    {preset.name}
                  </button>
                );
              })}

              <button
                type="button"
                className={`preset-chip ${isCustomTheme ? 'preset-chip-active' : ''}`}
                onClick={handleSelectCustomTheme}
              >
                <span
                  className="preset-dot"
                  style={{
                    background:
                      'conic-gradient(#ef4444, #f59e0b, #22c55e, #3b82f6, #a855f7, #ef4444)',
                  }}
                />
                Egyedi
              </button>
            </div>

            {isCustomTheme && (
              <div className="color-picker-grid">
                <label className="color-picker-item">
                  <input
                    type="color"
                    className="color-swatch-input"
                    value={theme.primaryColor}
                    onChange={(e) =>
                      updateTheme({
                        primaryColor: e.target.value,
                        accentColor: theme.accentColor,
                      })
                    }
                  />
                  <span>
                    <strong>Fő szín</strong>
                    <small className="color-hex">
                      {theme.primaryColor} · Betű: {contrastLabel}
                    </small>
                  </span>
                </label>

                <label className="color-picker-item">
                  <input
                    type="color"
                    className="color-swatch-input"
                    value={theme.accentColor}
                    onChange={(e) =>
                      updateTheme({
                        primaryColor: theme.primaryColor,
                        accentColor: e.target.value,
                      })
                    }
                  />
                  <span>
                    <strong>Kiemelő szín</strong>
                    <small className="color-hex">{theme.accentColor}</small>
                  </span>
                </label>
              </div>
            )}

            <LibraryBanner title={titleDraft.trim() || 'Előnézet – Könyvtáram'} />

            <p className="muted">
              Az alkalmazás ikonja is felveszi a fő színt. A már kitett kezdőképernyős ikon
              frissítéséhez Androidon tedd ki újra az appot a Chrome-ból (az adatok megmaradnak);
              iOS-en a Safari külön tárhelyet használ, ezért újrakitétel előtt érdemes CSV mentést
              készíteni.
            </p>

            {!isDefaultTheme && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ alignSelf: 'flex-start' }}
                onClick={handleResetTheme}
              >
                Alapértelmezett színek visszaállítása
              </button>
            )}
          </div>

          <hr className="section-divider" />

          <div className="field-group">
            <label className="field-label" htmlFor="default-sort-select">
              Alapértelmezett rendezés a főoldalon
            </label>
            <select
              id="default-sort-select"
              className="text-input"
              value={defaultSort}
              onChange={(e) => {
                const saved = setDefaultSortOption(e.target.value as BookSortOption);
                onDefaultSortChange(saved);
              }}
            >
              {BOOK_SORT_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {BOOK_SORT_LABELS[opt]}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className="card form-section">
          <h2>Könyvtár áttekintés</h2>
          {stats && (
            <div className="stats-grid">
              <div className="stat-box">
                <span className="stat-value">{stats.bookCount}</span>
                <span className="stat-label">Könyv</span>
              </div>
              <div className="stat-box">
                <span className="stat-value">{stats.authorCount}</span>
                <span className="stat-label">Szerző</span>
              </div>
              <div className="stat-box">
                <span className="stat-value">{stats.readingLogCount}</span>
                <span className="stat-label">Elolvasás</span>
              </div>
            </div>
          )}

          <div className="storage-row">
            <div>
              <strong>Helyi tartós tárhely:</strong>{' '}
              {!storageStatus.supported
                ? 'A böngésző nem jelzi külön'
                : storageStatus.persisted
                  ? 'Aktív (védett az automatikus törléstől)'
                  : 'Nincs még engedélyezve'}
            </div>
            {storageStatus.supported && !storageStatus.persisted && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void handleRequestPersist()}
              >
                Engedélyezés kérése
              </button>
            )}
          </div>
        </section>

        <section className="card form-section">
          <h2>Tömeges ISBN gyűjtő (első feltöltéshez)</h2>
          <p className="muted">
            Folyamatos vonalkód-beolvasással percek alatt összegyűjthetsz több száz ISBN-t, majd
            helyben vagy a gépoldali CSV-gazdagító scripttel feltöltheted őket.
          </p>
          <button type="button" className="btn btn-primary" onClick={onOpenBulkImport}>
            📷 Tömeges ISBN gyűjtő megnyitása
          </button>
        </section>

        <section className="card form-section">
          <h2>CSV Export (Biztonsági mentés)</h2>
          <p className="muted">
            Minden könyv, szerző, értékelés és olvasási dátum letöltése Excel-kompatibilis (UTF-8
            BOM) CSV fájlba. Gyorsmentésként az alsó sáv <strong>Export</strong> gombjával is
            bármikor elérhető.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleExport()}
            disabled={!stats || stats.bookCount === 0}
          >
            CSV letöltése
          </button>
          {exportMessage && <p className="notice notice-success">{exportMessage}</p>}
        </section>

        <section className="card form-section">
          <h2>CSV Import</h2>
          <p className="muted">
            Válassz ki egy korábban exportált CSV fájlt. Importálás előtt látni fogod az
            előnézetet.
          </p>
          <label className="btn btn-secondary file-picker-btn">
            CSV fájl kiválasztása
            <input
              type="file"
              accept=".csv,text/csv"
              className="visually-hidden"
              onChange={(e) => void handleFileSelected(e)}
            />
          </label>

          {importPreview && (
            <div className="import-preview">
              <h3>Import előnézet</h3>
              <ul className="compact-list">
                <li>Összes adat-sor: {importPreview.totalRows}</li>
                <li>Új könyvek: {importPreview.newRows.length}</li>
                <li>Már létező ISBN-ek: {importPreview.existingRows.length}</li>
                <li>Hibás / kihagyott sorok: {importPreview.errors.length}</li>
              </ul>

              {importPreview.errors.length > 0 && (
                <div className="notice notice-warning">
                  <strong>Hibás sorok:</strong>
                  <ul className="compact-list">
                    {importPreview.errors.slice(0, 8).map((err, idx) => (
                      <li key={`${err.rowNumber}-${idx}`}>
                        {err.rowNumber}. sor: {err.message}
                      </li>
                    ))}
                    {importPreview.errors.length > 8 && (
                      <li>...és még {importPreview.errors.length - 8} hiba</li>
                    )}
                  </ul>
                </div>
              )}

              {importPreview.existingRows.length > 0 && (
                <div className="radio-stack">
                  <label className="radio-option">
                    <input
                      type="radio"
                      name="import-mode"
                      checked={importMode === 'add_only'}
                      onChange={() => setImportMode('add_only')}
                    />
                    <span>Csak az új könyvek hozzáadása (meglévők kihagyása)</span>
                  </label>
                  <label className="radio-option">
                    <input
                      type="radio"
                      name="import-mode"
                      checked={importMode === 'merge'}
                      onChange={() => setImportMode('merge')}
                    />
                    <span>Meglévők frissítése és olvasási dátumok összefésülése</span>
                  </label>
                </div>
              )}

              <div className="inline-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={
                    importing ||
                    (importPreview.newRows.length === 0 &&
                      (importMode === 'add_only' || importPreview.existingRows.length === 0))
                  }
                  onClick={() => void handleRunImport()}
                >
                  {importing ? 'Importálás...' : 'Importálás végrehajtása'}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setImportPreview(null)}
                >
                  Mégse
                </button>
              </div>
            </div>
          )}

          {importResult && (
            <p className="notice notice-success">
              Import kész: {importResult.added} új hozzáadva, {importResult.updated} frissítve,{' '}
              {importResult.skipped} kihagyva.
            </p>
          )}
        </section>

        <section className="card form-section danger-card">
          <h2>Veszélyzóna – Adatbázis nullázása</h2>
          <p className="muted">
            Teszteléshez vagy újrakezdéshez kiürítheted a telefonon tárolt teljes könyvtárat.
          </p>
          <button type="button" className="btn btn-danger-outline" onClick={onOpenReset}>
            Reset (Teljes adattörlés) megnyitása
          </button>
        </section>

        <footer className="app-dedication app-dedication-stack">
          <span>JT &amp; SzL</span>
          <span className="app-version">
            v{__APP_VERSION__} · {__BUILD_DATE__}
          </span>
        </footer>
      </div>
    </div>
  );
}
