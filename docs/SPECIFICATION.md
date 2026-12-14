# Saját Könyvnyilvántartó PWA – Célok és Specifikáció

## 1. Cél és alapelvek

A cél egy gyors, mobilra optimalizált (Android) **saját könyvnyilvántartó és kereső alkalmazás**, amellyel akár egy könyvesboltban állva, másodpercek alatt ellenőrizhető, hogy egy adott könyv megvan-e már otthon – akkor is, ha még olvasatlan.

### Alapelvek
- **PWA (Progressive Web App):** Android telefonon böngészőből a kezdőképernyőre telepíthető, natív alkalmazásként használható.
- **Teljesen szervermentes:** nincs backend, nincs regisztráció, nincs Google Drive / felhő szinkron, nincs havidíj, nincs reklám.
- **Offline-first működés:** a teljes adatbázis a telefonon (helyben) tárolódik; keresni, böngészni, állapotot módosítani és kézzel rögzíteni internet nélkül is lehet.
- **Internet csak adatlekéréshez:** kizárólag új könyv ISBN alapú metaadatainak lekérdezéséhez (és opcionálisan külső bolti keresőlinkek megnyitásához) szükséges.
- **Adatmentés és hordozhatóság:** teljes értékű CSV export és import.

---

## 2. Funkcionális követelmények

### 2.1. Keresés („Könyvesbolt mód”)
- **Szöveges keresés:** azonnali szűrés **cím**, **szerző** és **ISBN** alapján.
  - Ékezet- és kis/nagybetű-független (pl. `szabo` → *Szabó Magda*).
  - Fóliázott / csomagolt könyvek esetén is gyorsan használható.
- **Vonalkód alapú keresés (kamera):**
  - ISBN-13 (EAN-13) vonalkód beolvasása telefon kamerával.
  - Azonnali, egyértelmű visszajelzés:
    - **Megvan:** kiemelt jelzés a könyv adataival és aktuális olvasási állapotával (pl. *Olvasatlan*).
    - **Nincs meg:** egyértelmű jelzés + 1 gombos átugrás a *Könyv hozzáadása* űrlapra a már beolvasott ISBN-nel.
- **Szűrés:**
  - Olvasási állapot szerint (`Mind`, `Olvasatlan`, `Olvasom`, `Elolvastam`).
  - Szerzőre koppintva az adott szerző összes saját könyvének listázása.

### 2.2. Könyv hozzáadása és szerkesztése
- **ISBN vonalkóddal (vagy kézi ISBN beírással):**
  1. Normalizálás (kötőjelek, szóközök eltávolítása) és azonnali duplikáció-ellenőrzés.
  2. Online adatlekérés sorrendben: **Google Books API** → ha nincs találat, **Open Library API**.
  3. **Magyar könyvesbolti gyorskereső linkek (100% szerver nélkül):** ha az API-k nem találják a magyar kiadást vagy hiányos az adat, az űrlapról 1 érintéssel megnyitható új lapon az adott ISBN (vagy cím) keresése a következő oldalakon:
     - **Libri**
     - **Líra**
     - **Bookline**
     - **Moly.hu**
- **Kézi hozzáadás:**
  - Cím (kötelező), egy vagy több szerző (meglévő szerzők automatikus ajánlásával / autocomplete), opcionális ISBN, olvasási állapot, megjegyzés.
- **Duplikáció-ellenőrzés:**
  - **ISBN alapján (szigorú):** azonos ISBN nem vehető fel kétszer; felajánlja a meglévő könyv megnyitását.
  - **Cím + szerző alapján (lágy figyelmeztetés):** ha eltérő kiadás (másik ISBN) miatt a cím és szerző már szerepel, mentés előtt figyelmeztet, de engedi a rögzítést.

### 2.3. Olvasási állapot és olvasási napló (többszöri olvasás)
- **Aktuális olvasási állapot (3 állapot):**
  - `Olvasatlan`
  - `Olvasom`
  - `Elolvastam`
- **Olvasási dátumok / újraolvasások kezelése:**
  - Egy könyvhöz **0, 1 vagy több elolvasási bejegyzés** rögzíthető (így az újraolvasások is visszakereshetők).
  - **Rugalmas dátumpontosság:** nem kötelező pontos napot megadni; támogatott formátumok:
    - csak év: `2021`
    - év-hónap: `2024-06`
    - pontos dátum: `2024-06-15`
  - **Kényelmi működés:** amikor egy könyv állapota `Elolvastam`-ra vált, az app felajánlja az aktuális hónap/dátum felvételét az olvasási naplóba (de üresen is hagyható).
  - Opcionálisan minden olvasási bejegyzéshez fűzhető rövid megjegyzés.

### 2.4. Adattárolás és CSV Export / Import
- **Helyi adattárolás:** IndexedDB a telefonon, 3. normálformában.
  - Tartós tárolás kérése (`navigator.storage.persist()`), hogy a rendszer ne törölje automatikusan az adatokat.
- **CSV Export:**
  - UTF-8 BOM (`\uFEFF`) kódolással, hogy Excelben megnyitva is hibátlanok maradjanak a magyar ékezetek (`ő, ű`).
  - Ember által olvasható, lapos táblázat (1 sor = 1 könyv).
- **CSV Import:**
  - Fájl beolvasása után előnézet: hány új könyv, hány már létező ISBN található a fájlban.
  - Választható mód: *csak az újak hozzáadása* vagy *meglévők frissítése/összefésülése*.
  - Importálás közben az app automatikusan visszaépíti a normálformájú táblákat (szerzők deduplikálása, kapcsolatok és olvasási napló helyreállítása).

### 2.5. Teljes adattörlés (Reset)
- A teszteléshez és újrakezdéshez elérhető egy **Adatbázis nullázása (Reset)** funkció, amely kiüríti a helyi IndexedDB összes tábláját (`books`, `authors`, `book_authors`, `reading_logs`).
- **Biztonsági lépések véletlen törlés ellen:**
  - A reset oldalon/párbeszédablakban első lépésként kiemelten felajánlja a **CSV exportálást** (biztonsági mentés készítése törlés előtt).
  - A törlés gomb csak akkor aktiválódik, ha a felhasználó tudatosan beírja a képernyőn megjelenített **megerősítő számot** (pl. egy véletlenszerű 4 jegyű kódot).

---

## 3. Adatmodell (3. normálforma – IndexedDB)

### `books`
| Mező | Típus | Index / Megjegyzés |
| --- | --- | --- |
| `id` | `string` (UUID) | Elsődleges kulcs |
| `isbn` | `string \| undefined` | Egyedi index (ha megadva), normalizált számjegyek |
| `title` | `string` | Könyv címe |
| `titleNormalized` | `string` | Index; kisbetűs, ékezetmentes keresőmező |
| `publisher` | `string \| undefined` | Opcionális kiadó |
| `publishedYear` | `number \| undefined` | Opcionális kiadási év (4 jegyű) |
| `acquiredAt` | `string \| undefined` | Opcionális beszerzési dátum (`YYYY`, `YYYY-MM`, `YYYY-MM-DD`) |
| `infoUrl` | `string \| undefined` | Opcionális link a könyv oldalához / leírásához (`http://` vagy `https://`) |
| `coverUrl` | `string \| undefined` | Opcionális borítókép URL (`http://` vagy `https://`) |
| `status` | `'unread' \| 'reading' \| 'read'` | Index; aktuális olvasási állapot |
| `notes` | `string` | Opcionális megjegyzés |
| `createdAt` | `string` (ISO) | Létrehozás ideje |
| `updatedAt` | `string` (ISO) | Utolsó módosítás ideje |

### `authors`
| Mező | Típus | Index / Megjegyzés |
| --- | --- | --- |
| `id` | `string` (UUID) | Elsődleges kulcs |
| `name` | `string` | Megjelenített név (pl. `Szabó Magda`) |
| `nameNormalized` | `string` | Egyedi index; kisbetűs, ékezetmentes (pl. `szabo magda`) |

### `book_authors` (N:M kapcsolótábla)
| Mező | Típus | Index / Megjegyzés |
| --- | --- | --- |
| `bookId` | `string` | Összetett elsődleges kulcs része + index |
| `authorId` | `string` | Összetett elsődleges kulcs része + index |
| `position` | `number` | Szerzők megjelenítési sorrendje |

### `reading_logs` (1:N olvasási napló)
| Mező | Típus | Index / Megjegyzés |
| --- | --- | --- |
| `id` | `string` (UUID) | Elsődleges kulcs |
| `bookId` | `string` | Index (`books.id` hivatkozás) |
| `finishedAt` | `string` | Rugalmas dátum: `YYYY`, `YYYY-MM` vagy `YYYY-MM-DD` |
| `note` | `string` | Opcionális megjegyzés az adott olvasáshoz |
| `createdAt` | `string` (ISO) | Rögzítés ideje |

---

## 4. CSV formátum

Oszlopok:
`isbn,title,authors,publisher,publishedYear,acquiredAt,status,readDates,infoUrl,coverUrl,notes,createdAt`

- `authors`: több szerző esetén `; `-vel elválasztva (pl. `Terry Pratchett; Neil Gaiman`).
- `status`: `unread` | `reading` | `read`.
- `readDates`: több olvasás esetén `; `-vel elválasztva; opcionális megjegyzés ` | ` elválasztóval (pl. `2019-05; 2024-11-03 | Másodszorra még jobb`).
- `publisher`, `publishedYear`, `infoUrl`, `coverUrl`: opcionális mezők (régebbi, ezeket nem tartalmazó CSV-k is hiba nélkül importálhatók).

Példa:
```csv
isbn,title,authors,publisher,publishedYear,status,readDates,infoUrl,coverUrl,notes,createdAt
9789634791234,"Az ajtó","Szabó Magda","Európa",2020,read,"2020; 2024-08","https://moly.hu/konyvek/szabo-magda-az-ajto","","",2024-08-12T10:15:00.000Z
```

---

## 5. Képernyők vázlata

1. **Könyvtár & Kereső (Főképernyő):** rögzített keresősáv + kamera gomb, állapot-szűrők, aktív szerző-szűrő, könyvkártyák listája, lebegő `+` (Hozzáadás) gomb.
2. **Vonalkódolvasó nézet (Modal / teljes képernyős kamera):** élő kamerakép, célkeret, azonnali találati kártya (*Megvan* / *Nincs meg*).
3. **Könyv részletei / Szerkesztés / Hozzáadás:** ISBN + online lekérés + Libri/Líra/Bookline/Moly gyorsgombok, cím, szerző(k) autocomplete-tel, állapotválasztó, olvasási dátumok listája (hozzáadás/törlés), megjegyzés.
4. **Adatkezelés & Beállítások:** opcionális főoldali felirat (max. 40 karakter, pl. *„XY könyvtára”* – üresen nem foglal helyet), CSV Export, CSV Import (előnézettel), statisztika (könyvek/szerzők/olvasások száma), tartós tárhely állapota, valamint külön **Reset (Teljes adattörlés)** nézet/szekció export-felajánlással és számkódos megerősítéssel.

---

## 6. Technikai keretek

- **Frontend:** Vite + React + TypeScript (mobil-első, reszponzív kialakítás).
- **Helyi adatbázis:** IndexedDB (`Dexie.js`).
- **PWA / Offline:** `vite-plugin-pwa` (Service Worker, Web App Manifest, ikonok).
- **Vonalkódolvasás:** elsődlegesen natív böngésző `BarcodeDetector` API, fallbackként `@zxing/browser`.
- **Közzététel (HTTPS):** GitHub Pages (ingyenes, statikus tárhely).

---

## 7. Későbbi bővítési ötletek (nem része az 1. verziónak)

- Könyv kölcsönadásának nyilvántartása (kinek, mikor).
- Egyszerű olvasási statisztikák (évenként elolvasott könyvek száma a `reading_logs` alapján).
- Helyszín / polc jelölés (pl. nappali, dolgozószoba, doboz).
