#!/usr/bin/env node
/**
 * Kíméletes, folytatható (resume) tömeges ISBN-gazdagító CLI script.
 *
 * Használat:
 *   npm run enrich -- isbn-lista.txt
 *   npm run enrich -- isbn-lista.txt --out konyvek.csv --delay 1800 --batch 50 --status unread
 */
import fs from 'node:fs';
import path from 'node:path';

const UTF8_BOM = '\uFEFF';
const CSV_HEADER =
  'isbn,title,authors,publisher,publishedYear,acquiredAt,status,readDates,infoUrl,coverUrl,notes,createdAt';
const USER_AGENT = 'BookInventoryCLI/1.0 (+personal-offline-library)';

function parseArgs(argv) {
  const args = {
    input: '',
    out: '',
    missing: '',
    delay: 1800,
    batch: 0,
    status: 'unread',
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') {
      args.help = true;
    } else if (a === '--out' && argv[i + 1]) {
      args.out = argv[++i];
    } else if (a === '--missing' && argv[i + 1]) {
      args.missing = argv[++i];
    } else if (a === '--delay' && argv[i + 1]) {
      args.delay = Math.max(500, Number(argv[++i]) || 1800);
    } else if (a === '--batch' && argv[i + 1]) {
      args.batch = Math.max(0, Number(argv[++i]) || 0);
    } else if (a === '--status' && argv[i + 1]) {
      const s = argv[++i];
      if (['unread', 'reading', 'read'].includes(s)) {
        args.status = s;
      }
    } else if (!a.startsWith('-') && !args.input) {
      args.input = a;
    }
  }

  return args;
}

function normalizeIsbn(raw) {
  const cleaned = String(raw || '')
    .replace(/[\s-]+/g, '')
    .toUpperCase();
  return /^(\d{13}|\d{9}[\dX])$/.test(cleaned) ? cleaned : null;
}

function decodeHtmlEntities(str) {
  if (!str) return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractYear(raw) {
  const match = /\b(1[4-9]\d{2}|20\d{2}|2100)\b/.exec(String(raw || ''));
  return match ? Number(match[1]) : undefined;
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatCsvRow(book, status) {
  const row = [
    book.isbn,
    book.title,
    (book.authors || []).join('; '),
    book.publisher || '',
    book.publishedYear !== undefined ? String(book.publishedYear) : '',
    '',
    status,
    '',
    book.infoUrl || '',
    book.coverUrl || '',
    '',
    new Date().toISOString(),
  ];
  return row.map(escapeCsvCell).join(',');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function lookupGoogleBooks(isbn) {
  try {
    const res = await fetchWithTimeout(
      `https://www.googleapis.com/books/v1/volumes?q=isbn:${encodeURIComponent(isbn)}`,
    );
    if (!res.ok) return null;
    const data = await res.json();
    const info = data.items?.[0]?.volumeInfo;
    if (!info?.title) return null;

    const title =
      info.subtitle && !info.title.toLowerCase().includes(info.subtitle.toLowerCase())
        ? `${info.title}: ${info.subtitle}`
        : info.title;
    const rawCover = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || '';
    const coverUrl = rawCover ? rawCover.replace(/^http:\/\//i, 'https://') : '';
    const infoUrl = (info.canonicalVolumeLink || info.infoLink || '').replace(/^http:\/\//i, 'https://');

    return {
      isbn,
      title: title.trim(),
      authors: Array.isArray(info.authors) ? info.authors.map((a) => a.trim()).filter(Boolean) : [],
      publisher: info.publisher?.trim() || '',
      publishedYear: extractYear(info.publishedDate),
      infoUrl,
      coverUrl,
      source: 'Google Books',
    };
  } catch {
    return null;
  }
}

async function lookupOpenLibrary(isbn) {
  try {
    const key = `ISBN:${isbn}`;
    const res = await fetchWithTimeout(
      `https://openlibrary.org/api/books?bibkeys=${encodeURIComponent(key)}&format=json&jscmd=data`,
    );
    if (!res.ok) return null;
    const data = await res.json();
    const entry = data[key];
    if (!entry?.title) return null;

    return {
      isbn,
      title: entry.title.trim(),
      authors: (entry.authors || []).map((a) => a.name?.trim()).filter(Boolean),
      publisher: entry.publishers?.[0]?.name?.trim() || '',
      publishedYear: extractYear(entry.publish_date),
      infoUrl: entry.url || '',
      coverUrl: entry.cover?.medium || entry.cover?.small || '',
      source: 'Open Library',
    };
  } catch {
    return null;
  }
}

function getMetaContent(html, propName) {
  const re1 = new RegExp(
    `<meta[^>]+(?:property|name)="${propName}"[^>]+content="([^"]+)"`,
    'i',
  );
  const re2 = new RegExp(
    `<meta[^>]+content="([^"]+)"[^>]+(?:property|name)="${propName}"`,
    'i',
  );
  const raw = re1.exec(html)?.[1] || re2.exec(html)?.[1] || '';
  return decodeHtmlEntities(raw);
}

async function lookupMoly(isbn, delayMs) {
  try {
    const searchRes = await fetchWithTimeout(
      `https://moly.hu/kereses?utf8=%E2%9C%93&query=${encodeURIComponent(isbn)}`,
    );
    if (!searchRes.ok) return null;
    const searchHtml = await searchRes.text();
    const linkMatch = searchHtml.match(/href="(\/konyvek\/[^"#?]+)"/);
    if (!linkMatch?.[1]) return null;

    // Kíméletes szünet a kereső és a könyv adatlap lekérése között is
    await sleep(Math.max(800, Math.round(delayMs / 2)));

    const bookUrl = `https://moly.hu${linkMatch[1]}`;
    const pageRes = await fetchWithTimeout(bookUrl);
    if (!pageRes.ok) return null;
    const html = await pageRes.text();

    const ogTitle = getMetaContent(html, 'og:title');
    if (!ogTitle) return null;

    // Formátum: "Könyv címe · Szerző 1, Szerző 2 · Könyv"
    const parts = ogTitle.split(' · ').map((p) => p.trim()).filter(Boolean);
    const title = parts[0] || '';
    if (!title) return null;

    const rawAuthors = parts.length >= 2 && parts[1] !== 'Könyv' ? parts[1] : '';
    const authors = rawAuthors
      ? rawAuthors
          .split(/\s*[–—]\s*|\s*,\s*/)
          .map((a) => a.trim())
          .filter(Boolean)
      : [];

    const coverUrl = getMetaContent(html, 'og:image');
    const infoUrl = getMetaContent(html, 'og:url') || bookUrl;

    let publisher = '';
    let publishedYear;
    const isbnIdx = html.indexOf(isbn);
    if (isbnIdx !== -1) {
      const snippet = html.slice(Math.max(0, isbnIdx - 450), isbnIdx + 120);
      const pubMatch = snippet.match(/href="\/kiadok\/[^"]+"[^>]*>([^<]+)<\/a>([^<]*)/i);
      if (pubMatch) {
        publisher = decodeHtmlEntities(pubMatch[1]);
        publishedYear = extractYear(pubMatch[2]);
      }
    }

    return {
      isbn,
      title,
      authors,
      publisher,
      publishedYear,
      infoUrl,
      coverUrl,
      source: 'Moly.hu',
    };
  } catch {
    return null;
  }
}

function readExistingIsbnsFromCsv(csvPath) {
  const existing = new Set();
  if (!fs.existsSync(csvPath)) return existing;
  const content = fs.readFileSync(csvPath, 'utf8');
  for (const line of content.split(/\r?\n/).slice(1)) {
    const firstCell = line.split(',')[0]?.replace(/^"|"$/g, '').trim();
    const isbn = normalizeIsbn(firstCell);
    if (isbn) existing.add(isbn);
  }
  return existing;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.input) {
    console.log(`
Tömeges, kíméletes ISBN -> CSV gazdagító (Google Books -> Open Library -> Moly.hu)

Használat:
  npm run enrich -- <isbn-lista.txt> [opciók]

Opciók:
  --out <fajl.csv>      Kimeneti CSV fájl (alapértelmezett: <input>-kesz.csv)
  --missing <fajl.txt>  Nem talált ISBN-ek fájlja (alapértelmezett: <input>-nem-talalt.txt)
  --delay <ms>          Szünet kérésenként ms-ban (alapértelmezett: 1800, min: 500)
  --batch <N>           Max ennyi új ISBN feldolgozása egy futásban (0 = mind)
  --status <st>         Alapértelmezett állapot: unread | reading | read (alapértelmezett: unread)

Folytathatóság:
  Ha a kimeneti CSV már létezik, a benne szereplő ISBN-eket automatikusan kihagyja,
  így kis csomagokban (--batch 50) vagy megszakítás után is pontosan folytatható.
`);
    process.exit(args.help ? 0 : 1);
  }

  if (!fs.existsSync(args.input)) {
    console.error(`Hiba: a bemeneti fájl nem található: ${args.input}`);
    process.exit(1);
  }

  const parsedPath = path.parse(args.input);
  const outPath = args.out || path.join(parsedPath.dir, `${parsedPath.name}-kesz.csv`);
  const missingPath =
    args.missing || path.join(parsedPath.dir, `${parsedPath.name}-nem-talalt.txt`);

  const rawText = fs.readFileSync(args.input, 'utf8');
  const tokens = rawText.split(/[\s,;]+/).filter(Boolean);
  const allIsbns = [];
  const seen = new Set();
  for (const token of tokens) {
    const isbn = normalizeIsbn(token);
    if (isbn && !seen.has(isbn)) {
      seen.add(isbn);
      allIsbns.push(isbn);
    }
  }

  const alreadyProcessed = readExistingIsbnsFromCsv(outPath);
  const pending = allIsbns.filter((isbn) => !alreadyProcessed.has(isbn));
  const toProcess = args.batch > 0 ? pending.slice(0, args.batch) : pending;

  if (!fs.existsSync(outPath)) {
    fs.writeFileSync(outPath, `${UTF8_BOM}${CSV_HEADER}\r\n`, 'utf8');
  }

  console.log(`Összes egyedi ISBN: ${allIsbns.length}`);
  console.log(`Már a CSV-ben lévő: ${alreadyProcessed.size}`);
  console.log(`Most feldolgozásra kerül: ${toProcess.length} (szünet: ${args.delay} ms)`);
  console.log('---');

  let foundCount = 0;
  const missingIsbns = [];

  for (let i = 0; i < toProcess.length; i++) {
    const isbn = toProcess[i];
    process.stdout.write(`[${i + 1}/${toProcess.length}] ${isbn} ... `);

    let book = await lookupGoogleBooks(isbn);
    if (!book) {
      book = await lookupOpenLibrary(isbn);
    }
    if (!book) {
      book = await lookupMoly(isbn, args.delay);
    }

    if (book) {
      fs.appendFileSync(outPath, `${formatCsvRow(book, args.status)}\r\n`, 'utf8');
      foundCount += 1;
      console.log(`OK (${book.source}): ${book.title}`);
    } else {
      missingIsbns.push(isbn);
      console.log('NINCS TALÁLAT');
    }

    if (i < toProcess.length - 1) {
      await sleep(args.delay);
    }
  }

  if (missingIsbns.length > 0) {
    const existingMissing = fs.existsSync(missingPath)
      ? new Set(
          fs
            .readFileSync(missingPath, 'utf8')
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean),
        )
      : new Set();
    for (const m of missingIsbns) existingMissing.add(m);
    fs.writeFileSync(missingPath, `${[...existingMissing].join('\n')}\n`, 'utf8');
  }

  console.log('---');
  console.log(`Kész! Megtalálva: ${foundCount}, nem található: ${missingIsbns.length}`);
  console.log(`CSV kimenet: ${outPath}`);
  if (missingIsbns.length > 0) {
    console.log(`Nem talált ISBN-ek: ${missingPath}`);
  }
  if (pending.length > toProcess.length) {
    console.log(
      `Hátralévő ISBN-ek a következő csomaghoz: ${pending.length - toProcess.length}`,
    );
  }
}

main().catch((err) => {
  console.error('Váratlan hiba:', err);
  process.exit(1);
});
