# Könyvtáram – Saját Könyvnyilvántartó PWA

Offline-first, szervermentes Progressive Web App (PWA) saját könyvek nyilvántartásához és gyors könyvesbolti kereséséhez Android telefonon.

## Főbb funkciók

- **Gyorskeresés („Könyvesbolt mód”):** ékezet- és kis/nagybetű-független keresés címre, szerzőre és ISBN-re; szűrés olvasási állapotra és szerzőre.
- **Kamera alapú ISBN vonalkódolvasó:** natív `BarcodeDetector` API + `@zxing/browser` fallback, azonnali *„Megvan”* / *„Nincs meg”* visszajelzéssel.
- **Online ISBN adatlekérés + magyar boltok:** Google Books → Open Library fallback, valamint 1 koppintásos gyorskereső linkek (**Libri**, **Líra**, **Bookline**, **Moly.hu**).
- **3. normálformájú helyi adatbázis (IndexedDB):** `books`, `authors`, `book_authors`, `reading_logs` (több szerző és többszöri olvasás rugalmas dátummal: `ÉÉÉÉ`, `ÉÉÉÉ-HH`, `ÉÉÉÉ-HH-NN`).
- **CSV Export / Import:** UTF-8 BOM (Excel-kompatibilis), előnézetes import (`csak újak` vagy `összefésülés`).
- **Biztonságos Reset:** teljes adattörlés kiemelt CSV mentés felajánlással és 4 jegyű megerősítő kóddal.

## Dokumentáció

A tervezési és fejlesztési dokumentumok a `docs/` mappában találhatók:
- [Specifikáció](./docs/SPECIFICATION.md)
- [Fejlesztési terv és feladatlista](./docs/TASKS.md)

## Helyi fejlesztés, tesztelés és build

```bash
npm install
npm run dev       # fejlesztői szerver
npm test          # egységtesztek (Vitest + fake-indexeddb)
npm run build     # TypeScript ellenőrzés + production PWA build (dist/)
npm run preview   # production build helyi előnézete
```

## Tömeges első feltöltés (több száz könyvhöz)

1. A telefonon nyisd meg: **Adatkezelés → Tömeges ISBN gyűjtő → Folyamatos gyorsszkenner indítása**, és csipogd végig a polcot (a lista folyamatosan mentődik).
2. Kattints az **ISBN lista letöltése (.txt)** gombra (pl. `isbn-lista-2026-12-14.txt`), és másold át a gépedre.
3. A gépeden futtasd a kíméletes, folytatható gazdagító scriptet (Google Books → Open Library → Moly.hu):
   ```bash
   npm run enrich -- isbn-lista-2026-12-14.txt --batch 50 --delay 1800
   ```
   - Kis csomagokban (`--batch 50`) és lassított ütemben (`--delay 1800` ms) fut, hogy ne terhelje a szervereket.
   - Ha a kimeneti CSV (`isbn-lista-...-kesz.csv`) már létezik, automatikusan kihagyja a már feldolgozott ISBN-eket, így bármikor megállítható és folytatható.
4. Az elkészült CSV fájlt az **Adatkezelés → CSV Import** menüben 1 kattintással beimportálhatod a telefonba.

## Közzététel GitHub Pages-re (ingyenes HTTPS)

A kamera (`getUserMedia`) és a PWA telepítés HTTPS kapcsolatot igényel. A repó tartalmaz egy kész GitHub Actions workflow-t (`.github/workflows/deploy.yml`).

1. Hozz létre egy új repót a GitHubon (pl. `book-inventory`).
2. Inicializáld a helyi repót és töltsd fel a kódot:
   ```bash
   git init -b main
   git add .
   git commit -m "Initial commit: Könyvtáram PWA"
   git remote add origin https://github.com/<felhasznalonev>/book-inventory.git
   git push -u origin main
   ```
3. A GitHub repóban nyisd meg: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. A `Deploy PWA to GitHub Pages` workflow lefutása után az alkalmazás elérhető lesz a `https://<felhasznalonev>.github.io/book-inventory/` címen.

## Telepítés Android telefonra

1. Nyisd meg az alkalmazás HTTPS címét **Android Chrome**-ban.
2. Koppints a jobb felső menüre (`⋮`) → **Alkalmazás telepítése** / **Hozzáadás a kezdőképernyőhöz**.
3. Az első megnyitás után az alkalmazás teljes felülete és adatbázisa **offline is elindul**; internet kizárólag új könyvek online ISBN lekérdezéséhez szükséges.
4. Minden adat kizárólag a telefonodon tárolódik – időnként érdemes az **Adatkezelés** fülön **CSV biztonsági mentést** letölteni.

## Telepítés iOS (iPhone / iPad) készülékre

1. Nyisd meg az alkalmazás HTTPS címét **Safariban**.
2. Koppints alul a **Megosztás** ikonra (`□↑`) → **Főképernyőhöz adás** (*Add to Home Screen*) → **Hozzáadás**.
3. A főképernyőre kitett ikonból teljes képernyős, offline-képes alkalmazásként indul (a kamera alapú vonalkódolvasó automatikusan a beépített ZXing motort használja).
4. **Fontos:** iOS-en a Safari böngészőfül és a főképernyőre kitett app külön helyi tárhelyet használ, ezért érdemes közvetlenül a főképernyőre kitett alkalmazásban rögzíteni a könyveket (és időnként az **Adatkezelés** fülön **CSV biztonsági mentést** letölteni).
