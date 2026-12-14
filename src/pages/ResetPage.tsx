import { useEffect, useState } from 'react';
import { bookRepository } from '../db/repository';
import { downloadCsvFile, exportLibraryToCsv } from '../services/csv';
import type { LibraryStats } from '../types/book';

interface ResetPageProps {
  onBack: () => void;
  onResetCompleted: () => void;
}

function generateConfirmationCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function ResetPage({ onBack, onResetCompleted }: ResetPageProps) {
  const [stats, setStats] = useState<LibraryStats | null>(null);
  const [confirmationCode, setConfirmationCode] = useState<string>(() =>
    generateConfirmationCode(),
  );
  const [typedCode, setTypedCode] = useState('');
  const [exported, setExported] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    void bookRepository.getLibraryStats().then(setStats);
  }, []);

  async function handleExportBackup() {
    const csv = await exportLibraryToCsv();
    downloadCsvFile(csv);
    setExported(true);
  }

  const isCodeMatching = typedCode.trim() === confirmationCode;

  async function handleReset() {
    if (!isCodeMatching) return;
    setResetting(true);
    try {
      await bookRepository.resetDatabase();
      setCompleted(true);
      setTypedCode('');
      setConfirmationCode(generateConfirmationCode());
      setStats(await bookRepository.getLibraryStats());
      onResetCompleted();
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="page">
      <header className="subpage-header">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          ← Vissza
        </button>
        <h1>Adatbázis nullázása (Reset)</h1>
        <div className="header-spacer" />
      </header>

      <div className="form-stack">
        {completed ? (
          <section className="card form-section">
            <h2>A helyi adatbázis kiürült</h2>
            <p className="muted">
              Minden könyv, szerző és olvasási bejegyzés törlődött erről a készülékről.
            </p>
            <button type="button" className="btn btn-primary" onClick={onBack}>
              Vissza a beállításokhoz
            </button>
          </section>
        ) : (
          <>
            <section className="card form-section">
              <h2>1. lépés – Biztonsági mentés (ajánlott)</h2>
              <p className="muted">
                A teljes törlés nem visszavonható. Törlés előtt érdemes letölteni a jelenlegi
                könyvtáradat CSV fájlba
                {stats ? ` (${stats.bookCount} könyv, ${stats.authorCount} szerző)` : ''}.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void handleExportBackup()}
                disabled={!stats || stats.bookCount === 0}
              >
                CSV biztonsági mentés exportálása
              </button>
              {exported && (
                <p className="notice notice-success">
                  A CSV biztonsági mentés letöltése elindult.
                </p>
              )}
            </section>

            <section className="card form-section danger-card">
              <h2>2. lépés – Törlés megerősítése</h2>
              <p className="muted">
                A teljes helyi adatbázis végleges törléséhez írd be az alábbi 4 jegyű megerősítő
                számot:
              </p>

              <div className="reset-code-box" aria-label="Megerősítő szám">
                {confirmationCode}
              </div>

              <label className="field-label" htmlFor="reset-code-input">
                Megerősítő szám beírása
              </label>
              <input
                id="reset-code-input"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                className="text-input"
                placeholder={`Írd be: ${confirmationCode}`}
                value={typedCode}
                onChange={(e) => setTypedCode(e.target.value)}
              />

              <button
                type="button"
                className="btn btn-danger btn-lg"
                disabled={!isCodeMatching || resetting}
                onClick={() => void handleReset()}
              >
                {resetting ? 'Törlés folyamatban...' : 'Minden adat végleges törlése'}
              </button>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
