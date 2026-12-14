# Fejlesztési terv és feladatbontás

A [SPECIFICATION.md](./SPECIFICATION.md) alapján összeállított, egymásra épülő fejlesztési fázisok és feladatok.

---

## Tervezett könyvtárstruktúra

A tervezési dokumentumok elkülönülnek a forráskódtól:

```text
book-inventory/
├── docs/
│   ├── SPECIFICATION.md      # Funkcionális és technikai specifikáció
│   └── TASKS.md              # Fejlesztési fázisok és feladatlista
├── public/
│   └── icons/                # PWA alkalmazás ikonok (192x192, 512x512)
├── src/
│   ├── components/           # Újrafelhasználható UI komponensek (pl. BarcodeScanner, AuthorInput)
│   ├── pages/                # Képernyők (LibraryPage, BookFormPage, SettingsPage, ResetPage)
│   ├── db/                   # IndexedDB (Dexie) séma és repository műveletek
│   ├── services/             # Külső ISBN lookup, magyar bolti linkek, CSV export/import
│   ├── utils/                # Szöveg/ISBN normalizálás, dátum validálás
│   ├── types/                # TypeScript típusdefiníciók
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── .gitignore
└── README.md
```

---

## 1. fázis – Könyvtárstruktúra és projekt alapok
- [x] **1.1. Dokumentáció és könyvtárstruktúra rendezése:** `docs/` mappa létrehozása, `SPECIFICATION.md` és `TASKS.md` áthelyezése a `docs/` mappába, alap `.gitignore` és `README.md` létrehozása.
- [x] **1.2. Projekt inicializálása:** Vite + React + TypeScript alap létrehozása, függőségek telepítése (`dexie`, `vite-plugin-pwa`, `@zxing/browser`, tesztekhez `vitest` és `fake-indexeddb`).
- [x] **1.3. PWA alapkonfiguráció:** `vite-plugin-pwa` beállítása (manifest, magyar nyelvű app név, offline cache stratégia, alap ikonok, GitHub Pages kompatibilis `base` útvonal).

**Kész, ha:** a `npm run dev` és `npm run build` hiba nélkül lefut, a böngészőben betölt az alap PWA keret.

---

## 2. fázis – Helyi adatbázis (IndexedDB – 3NF) és üzleti logika
- [x] **2.1. Normalizáló segédfüggvények (`src/utils/`):**
  - Ékezet- és kis/nagybetű-független szövegnormalizálás.
  - ISBN tisztítás (kötőjelek/szóközök eltávolítása) és alap validálás (ISBN-10 / ISBN-13).
  - Rugalmas olvasási dátum validálás (`YYYY`, `YYYY-MM`, `YYYY-MM-DD`).
- [x] **2.2. Adatbázis séma (`src/db/`):** Dexie adatbázis létrehozása a 4 táblával (`books`, `authors`, `book_authors`, `reading_logs`) és a megfelelő indexekkel.
- [x] **2.3. Adatbázis műveletek (repository réteg):**
  - Könyv létrehozása, módosítása, törlése tranzakcióban (szerzők deduplikálása és bekötése, árva szerzők takarítása).
  - Szigorú duplikáció-ellenőrzés ISBN alapján + lágy figyelmeztetés azonos cím + szerző esetén.
  - Olvasási napló (`reading_logs`) hozzáadása és törlése.
  - Gyors keresés (cím, szerző, ISBN) és szűrés (állapot, szerző).
  - `navigator.storage.persist()` kérése és állapot lekérdezése.
- [x] **2.4. Egységtesztek:** normalizálás, duplikáció-ellenőrzés, 3NF műveletek és keresés tesztelése Vitesttel.

**Kész, ha:** minden adatbázis- és keresési teszt zöld.

---

## 3. fázis – Online ISBN lekérdezés és magyar bolti gyorslinkek
- [x] **3.1. ISBN metaadat lekérő (`src/services/isbnLookup.ts`):**
  - Elsődlegesen **Google Books API**, sikertelenség esetén fallback **Open Library API**.
  - Egységesített válasz (cím, szerzők listája, forrás), offline / időtúllépés elegáns kezelése.
- [x] **3.2. Magyar könyvesbolti gyorskereső linkek (`src/services/storeLinks.ts`):**
  - URL-generálás ISBN (vagy cím) alapján: **Libri**, **Líra**, **Bookline**, **Moly.hu**.

**Kész, ha:** egy valós ISBN lekérdezése visszaadja a címet/szerzőt, és a 4 magyar bolti link helyes keresési oldalra mutat.

---

## 4. fázis – CSV Export, Import és Reset
- [x] **4.1. CSV parser és serializer (`src/services/csv.ts`):**
  - RFC 4180 kompatibilis kezelés (idézőjelek, vesszők, sortörések).
  - UTF-8 BOM (`\uFEFF`) exportnál a hibátlan Excel-megnyitáshoz.
  - Több szerző és több olvasási dátum `; `-vel elválasztva.
- [x] **4.2. CSV Export:** a teljes adatbázis exportálása dátumozott fájlba (pl. `konyvtar-YYYY-MM-DD.csv`).
- [x] **4.3. CSV Import:** fájl elemzése előnézettel (új könyvek, meglévő ISBN-ek, hibás sorok), választás *csak újak* vagy *összefésülés* mód között, 3NF táblák visszaépítése.
- [x] **4.4. Adatbázis Reset szolgáltatás:** mind a 4 tábla biztonságos kiürítése tranzakcióban.
- [x] **4.5. Egységtesztek:** export → reset → import (round-trip) teszt magyar ékezetekkel, több szerzővel és többszöri olvasással.

**Kész, ha:** a CSV export/import veszteségmentesen működik és a tesztek zöldek.

---

## 5. fázis – Felhasználói felület (Mobil-első UI)
- [x] **5.1. Alap elrendezés és navigáció:** letisztult, egykezes telefonos használatra tervezett elrendezés (Könyvtár / Adatkezelés & Beállítások).
- [x] **5.2. Főképernyő („Könyvesbolt mód”):**
  - Rögzített keresősáv + kamera gomb.
  - Állapot-szűrő chipek (`Mind`, `Olvasatlan`, `Olvasom`, `Elolvastam`) és aktív szerző-szűrő.
  - Könyvkártyák (cím, szerzők, ISBN, állapot jelvény, olvasások száma/utolsó dátuma), lebegő `+` gomb.
- [x] **5.3. Könyv hozzáadása / szerkesztése / részletei:**
  - ISBN bevitel + online lekérés + Libri/Líra/Bookline/Moly gyorsgombok.
  - Több szerző megadása meglévő szerzők automatikus ajánlásával (autocomplete).
  - Duplikáció-figyelmeztetések (ISBN és hasonló cím+szerző).
  - Olvasási állapot választó + olvasási napló kezelése (`Elolvastam` váltáskor aktuális hónap/dátum felajánlása).
- [x] **5.4. Adatkezelés, Beállítások és Reset oldal:**
  - Könyvek/szerzők/olvasások száma, tartós tárhely státusza.
  - CSV Export és CSV Import (előnézettel).
  - Külön **Reset** szekció/oldal: kiemelt CSV export felajánlás + 4 jegyű véletlen megerősítő szám begépelése a törlés gomb aktiválásához.

**Kész, ha:** a teljes alkalmazás kézi bevitel, keresés, szűrés, CSV és Reset ágon végigkattintható és működik.

---

## 6. fázis – Kamera alapú vonalkódolvasó
- [x] **6.1. Vonalkódolvasó komponens (`src/components/BarcodeScanner.tsx`):**
  - Natív `BarcodeDetector` (EAN-13) elsődlegesen, `@zxing/browser` fallback.
  - Kamera engedélykérés, hibakezelés, kamera stream tiszta leállítása bezáráskor.
- [x] **6.2. Kereső és Hozzáadás mód bekötése:**
  - Főképernyőről indítva: azonnali **„MEGVAN”** (állapottal) vagy **„Nincs meg”** (+ 1 gombos hozzáadás) kártya.
  - Űrlapról indítva: ISBN kitöltése, duplikáció-ellenőrzés és online lekérés automatikus indítása.

**Kész, ha:** telefon kamerával EAN-13 könyv-vonalkód megbízhatóan beolvasható mindkét módban.

---

## 7. fázis – Tesztelés, offline ellenőrzés és közzététel
- [x] **7.1. Offline és PWA ellenőrzés:** production build, Service Worker gyorsítótár, offline indulás és keresés tesztelése.
- [x] **7.2. GitHub Pages közzététel előkészítése:** GitHub Actions deploy workflow (`.github/workflows/deploy.yml`) és telepítési útmutató (`README.md`) elkészítése (a valós Android Chrome teszt a GitHub Pages publikálás után végezhető el).

**Kész, ha:** a PWA HTTPS-en elérhető, Android kezdőképernyőre telepíthető és offline is használható.
