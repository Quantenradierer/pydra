/**
 * The advent calendar: which door is behind which day, which days are open, and which doors the player has finished.
 *
 * Day d opens on December d. The season is the December of this year from November on, else last year's: in November
 * every door is shut, in December one more opens each day, from Christmas until the next November all are open.
 * "Today" is injected; the app reads it from `?heute=YYYY-MM-DD` (or `VITE_ADVENT_TODAY`) for dev and tests.
 */
import type { AppStorage } from '../storage.ts';
import type { Door } from './door.ts';
import { DOORS } from './doors/index.ts';

/**
 * Day → door (codes as in docs/advent-interactive.md). PROVISIONAL: the final order is still open. Rules kept: map days
 * (S3, S5, T6) and timeline days (C1, C2) not next to each other, S5 after S3. Only doors in `DOORS` are built yet.
 */
export const DAY_TO_DOOR: readonly string[] = [
  'T4', // 1  Das Gold des Drachen
  'S13', // 2  Das Postbuch
  'C2', // 3  Zwei Schreiber, ein Kassenbuch
  'N12', // 4  Der Löwe der Herzogin
  'S3', // 5  Das Schnappschloss
  'T14', // 6  Die Kapelle bis zur Christmette
  'N6', // 7  Die Kurzschrift des Mönchs
  'C7', // 8  Die Sanduhr der Audienz
  'T1', // 9  Das Klopfzeichen
  'S5', // 10 Der Räuber an der Furt
  'N10', // 11 Leuchtfeuer im Nebel
  'C1', // 12 Tintenfass und Feder
  'O5', // 13 Der Hafen von Lindau
  'T9', // 14 Die Gänge unter St. Gallus
  'S10', // 15 Die Hochzeitsbanner
  'N5', // 16 Der Brief im Fluss
  'T6', // 17 Der schnellste Weg zum Kloster
  'C8', // 18 Das Regal des Herolds
  'N11', // 19 Die Marktordnung
  'S12', // 20 Der Brief im Stiefel
  'T5', // 21 Die Urkunden nach dem Hochwasser
  'N7', // 22 Die Mühle läuft über
  'T13', // 23 Die Hochzeitstafel
  'O3', // 24 Die Liste am Stadttor
];

export const DAYS = DAY_TO_DOOR.length;

/** A calendar date without the time: year, month (1-12), day. */
export interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

export const dateOf = (d: Date): CalendarDate => ({ year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() });

/** The year whose December the calendar shows: from November on this year's, before that last year's. */
export const seasonYear = (today: CalendarDate): number => (today.month >= 11 ? today.year : today.year - 1);

/** Day `day` (1-24) is open on December `day` of the season and after. */
export function isDayOpen(day: number, today: CalendarDate): boolean {
  const year = seasonYear(today);
  const key = (d: CalendarDate) => d.year * 10000 + d.month * 100 + d.day;
  return key(today) >= key({ year, month: 12, day });
}

/** The highest open day (0 when none is open yet). */
export function openDays(today: CalendarDate): number {
  let n = 0;
  while (n < DAYS && isDayOpen(n + 1, today)) n++;
  return n;
}

/** Days until December 1 while it has not come yet (in November), else 0. */
export function daysUntilStart(today: CalendarDate): number {
  if (openDays(today) > 0) return 0;
  const start = Date.UTC(seasonYear(today), 11, 1);
  return Math.round((start - Date.UTC(today.year, today.month - 1, today.day)) / 86_400_000);
}

/** Reads a date override `YYYY-MM-DD`; undefined if missing or not a real date. */
export function parseDate(text: string | null | undefined): CalendarDate | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text?.trim() ?? '');
  if (!m) return undefined;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCMonth() === month - 1 && d.getUTCDate() === day ? { year, month, day } : undefined;
}

/** "Today" for the calendar: `?heute=YYYY-MM-DD` in the page's query, else the env override, else the clock. */
export function todayFrom(search: string, env: string | undefined, now: () => Date): () => CalendarDate {
  const fixed = parseDate(new URLSearchParams(search).get('heute')) ?? parseDate(env);
  return fixed ? () => fixed : () => dateOf(now());
}

export type DayStatus = 'locked' | 'open' | 'finished' | 'building';

export interface DayEntry {
  day: number;
  doorId: string;
  /** The door, if it is built. */
  door?: Door;
  /** locked: its date has not come; building: open by date but not built yet. */
  status: DayStatus;
}

export interface AdventProgress {
  /** Door codes played to the end (the Auflösung), in that order. */
  finished: string[];
}

export function parseProgress(raw: unknown): AdventProgress {
  const finished = typeof raw === 'object' && raw !== null && Array.isArray((raw as { finished?: unknown }).finished) ? (raw as { finished: unknown[] }).finished : [];
  return { finished: [...new Set(finished.filter((id): id is string => typeof id === 'string' && DAY_TO_DOOR.includes(id)))] };
}

export class AdventCalendar {
  constructor(
    private storage: AppStorage,
    readonly today: () => CalendarDate,
    private doors: Readonly<Record<string, Door>> = DOORS,
  ) {}

  progress(): AdventProgress {
    return parseProgress(this.storage.gameData('advent'));
  }

  door(id: string): Door | undefined {
    return this.doors[id];
  }

  days(): DayEntry[] {
    const today = this.today();
    const { finished } = this.progress();
    return DAY_TO_DOOR.map((doorId, i) => {
      const day = i + 1;
      const door = this.doors[doorId];
      const status: DayStatus = !isDayOpen(day, today) ? 'locked' : !door ? 'building' : finished.includes(doorId) ? 'finished' : 'open';
      return { day, doorId, ...(door ? { door } : {}), status };
    });
  }

  day(day: number): DayEntry | undefined {
    return this.days()[day - 1];
  }

  /** The door was played to the end. */
  finish(doorId: string) {
    const p = this.progress();
    if (!p.finished.includes(doorId)) this.storage.setGameData({ finished: [...p.finished, doorId] }, 'advent');
  }
}
