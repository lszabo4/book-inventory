import { extractFirstNameCandidate } from './hungarianNamedays';

export type SeasonalEventId =
  | 'birthday'
  | 'nameday'
  | 'christmas'
  | 'new-year'
  | 'easter'
  | 'book-day'
  | 'halloween';

export interface SeasonalEvent {
  id: SeasonalEventId;
  label: string;
}

export interface SeasonalContext {
  libraryTitle?: string;
  /** Opcionális születésnap HH-NN formátumban (pl. "05-14") */
  birthday?: string;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const PERSONAL_WINDOW_DAYS = 3;

function toUtcMidnightMs(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day);
}

/**
 * Évváltást is kezelő napkülönbség egy adott (month, day) évforduló és a `date` között.
 */
function isWithinMonthDayWindow(
  year: number,
  todayMs: number,
  targetMonth: number,
  targetDay: number,
  windowDays: number,
): boolean {
  for (const candidateYear of [year - 1, year, year + 1]) {
    const targetMs = toUtcMidnightMs(candidateYear, targetMonth, targetDay);
    const diffDays = Math.abs(Math.round((todayMs - targetMs) / MS_PER_DAY));
    if (diffDays <= windowDays) {
      return true;
    }
  }
  return false;
}

export function isValidMonthDay(value?: string | null): boolean {
  if (!value) return false;
  const match = /^(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const month = Number(match[1]);
  const day = Number(match[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  // Szökőévvel (2024) ellenőrizzük, hogy a 02-29 is érvényes legyen
  const d = new Date(Date.UTC(2024, month - 1, day));
  return d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

/**
 * Gregorián húsvétvasárnap kiszámítása (Meeus/Jones/Butcher algoritmus).
 * Visszatérés: { month: 1..12, day: 1..31 }.
 */
export function getEasterSunday(year: number): { month: number; day: number } {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}

export function getSeasonalEvent(
  date: Date = new Date(),
  context: SeasonalContext = {},
): SeasonalEvent | null {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const todayMs = toUtcMidnightMs(year, month, day);

  // 1. Születésnap (±3 nap) – személyes ünnep elsőbbséget élvez
  if (context.birthday && isValidMonthDay(context.birthday)) {
    const [bMonth, bDay] = context.birthday.trim().split('-').map(Number);
    if (isWithinMonthDayWindow(year, todayMs, bMonth, bDay, PERSONAL_WINDOW_DAYS)) {
      return { id: 'birthday', label: 'Boldog születésnapot!' };
    }
  }

  // 2. Magyar névnap (±3 nap) a fejléc első szava alapján
  const nameMatch = extractFirstNameCandidate(context.libraryTitle);
  if (nameMatch) {
    const matchesNameday = nameMatch.dates.some(([nMonth, nDay]) =>
      isWithinMonthDayWindow(year, todayMs, nMonth, nDay, PERSONAL_WINDOW_DAYS),
    );
    if (matchesNameday) {
      return {
        id: 'nameday',
        label: `Boldog névnapot, ${nameMatch.displayName}!`,
      };
    }
  }

  // 3. Karácsony: dec. 24-25 ±10 nap (dec. 14 – dec. 28, hogy ne ütközzön az újévvel)
  const christmasStart = toUtcMidnightMs(year, 12, 14);
  const christmasEnd = toUtcMidnightMs(year, 12, 28);
  if (todayMs >= christmasStart && todayMs <= christmasEnd) {
    return { id: 'christmas', label: 'Boldog karácsonyt!' };
  }

  // 4. Újév: jan. 1 ±10 nap (dec. 29 – jan. 11)
  const newYearPrevDec = toUtcMidnightMs(year, 12, 29);
  const newYearJanEnd = toUtcMidnightMs(year, 1, 11);
  if (todayMs >= newYearPrevDec || todayMs <= newYearJanEnd) {
    return { id: 'new-year', label: 'Boldog új évet!' };
  }

  // 5. Húsvét: húsvétvasárnap ±10 nap
  const easter = getEasterSunday(year);
  const easterMs = toUtcMidnightMs(year, easter.month, easter.day);
  const diffDays = Math.round((todayMs - easterMs) / MS_PER_DAY);
  if (diffDays >= -10 && diffDays <= 10) {
    return { id: 'easter', label: 'Kellemes húsvéti ünnepeket!' };
  }

  // 6. Könyv világnapja: április 23. ±3 nap
  if (isWithinMonthDayWindow(year, todayMs, 4, 23, 3)) {
    return { id: 'book-day', label: 'Boldog Könyv világnapját!' };
  }

  // 7. Halloween: október 31. ±5 nap
  if (isWithinMonthDayWindow(year, todayMs, 10, 31, 5)) {
    return { id: 'halloween', label: 'Kellemes Halloweent!' };
  }

  return null;
}
