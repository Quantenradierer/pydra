/**
 * T14 "Die Kapelle bis zur Christmette": the rules (pure); the screen is chapel-view.ts.
 *
 * Irmgard's thirteen tablets: what to do, how many weeks, what must be finished first. A row of tablets is the order
 * in which work is taken up. With one crew it is built tablet by tablet; with several crews (`schedule`) each crew,
 * as soon as it is free, takes the first tablet of the row whose needs are finished (and waits when there is none).
 * Weeks are whole: a work that starts in week s+1 and takes w weeks is done at the end of week s+w (`end`).
 *
 * The Christmette is in week 16: the chapel must be finished by the end of week 15 (`DEADLINE`).
 */

export type Work =
  | 'fundament'
  | 'giessen'
  | 'mauern'
  | 'turm'
  | 'geruest'
  | 'rahmen'
  | 'dachstuhl'
  | 'dach'
  | 'gewoelbe'
  | 'glas'
  | 'boden'
  | 'altar'
  | 'haengen';

export interface Tablet {
  id: Work;
  /** What is written on the tablet. */
  name: string;
  /** A short name for bubbles and the chalk marks. */
  short: string;
  weeks: number;
  needs: readonly Work[];
}

export const TABLETS: readonly Tablet[] = [
  { id: 'fundament', name: 'Fundament legen', short: 'Fundament', weeks: 2, needs: [] },
  { id: 'giessen', name: 'Glocke gießen', short: 'Glocke gießen', weeks: 3, needs: [] },
  { id: 'mauern', name: 'Mauern hochziehen', short: 'Mauern', weeks: 4, needs: ['fundament'] },
  { id: 'turm', name: 'Turm mauern', short: 'Turm', weeks: 5, needs: ['fundament'] },
  { id: 'geruest', name: 'Lehrgerüst bauen', short: 'Lehrgerüst', weeks: 1, needs: ['mauern'] },
  { id: 'rahmen', name: 'Fensterrahmen aus Stein', short: 'Fensterrahmen', weeks: 1, needs: ['mauern'] },
  { id: 'dachstuhl', name: 'Dachstuhl zimmern', short: 'Dachstuhl', weeks: 2, needs: ['mauern'] },
  { id: 'dach', name: 'Dach decken', short: 'Dach', weeks: 2, needs: ['dachstuhl'] },
  { id: 'gewoelbe', name: 'Gewölbe mauern', short: 'Gewölbe', weeks: 3, needs: ['dach', 'geruest'] },
  { id: 'glas', name: 'Glas einsetzen', short: 'Glas', weeks: 1, needs: ['rahmen', 'gewoelbe'] },
  { id: 'boden', name: 'Boden pflastern', short: 'Boden', weeks: 1, needs: ['gewoelbe'] },
  { id: 'altar', name: 'Altar aufstellen', short: 'Altar', weeks: 1, needs: ['boden'] },
  { id: 'haengen', name: 'Glocke aufhängen', short: 'Glocke aufhängen', weeks: 1, needs: ['turm', 'giessen'] },
];

export const WORKS: readonly Work[] = TABLETS.map((t) => t.id);
const BY_ID = new Map(TABLETS.map((t) => [t.id, t]));
export const tablet = (w: Work): Tablet => BY_ID.get(w)!;

/** The Christmette is in week 16: the chapel must stand at the end of week 15. */
export const CHRISTMETTE = 16;
export const DEADLINE = CHRISTMETTE - 1;

/** The longest chain, from the foundation to the altar: 15 weeks. */
export const CHAIN: readonly Work[] = ['fundament', 'mauern', 'dachstuhl', 'dach', 'gewoelbe', 'boden', 'altar'];

/** How long each work takes, with some works changed (a week longer, the rain, the Fürst's money). */
export type Weeks = Partial<Record<Work, number>>;
const weeksOf = (w: Work, changed: Weeks = {}) => changed[w] ?? tablet(w).weeks;

/** All the work together, one tablet after the other: 27 weeks. */
export const totalWeeks = (changed: Weeks = {}) => WORKS.reduce((s, w) => s + weeksOf(w, changed), 0);

/** Jost's row: the tablets by the alphabet. */
export const JOST_ROW: readonly Work[] = [...WORKS].sort((a, b) => tablet(a).name.localeCompare(tablet(b).name, 'de'));

/** What a work needs that is not finished yet. */
export const missing = (w: Work, done: Iterable<Work>): Work[] => {
  const d = new Set(done);
  return tablet(w).needs.filter((n) => !d.has(n));
};

/** The works whose needs are all done and which are not done themselves. */
export const free = (done: Iterable<Work>): Work[] => {
  const d = new Set(done);
  return WORKS.filter((w) => !d.has(w) && missing(w, d).length === 0);
};

/** Building a row tablet by tablet: where it first goes wrong (the index and what was missing), or undefined. */
export function firstFault(row: readonly Work[]): { at: number; work: Work; missing: Work[] } | undefined {
  const done: Work[] = [];
  for (const [at, w] of row.entries()) {
    const m = missing(w, done);
    if (m.length) return { at, work: w, missing: m };
    done.push(w);
  }
  return undefined;
}

/** "Altar aufstellen braucht: Boden" (the needs it lacks, or all). */
export const needsText = (w: Work, needs: readonly Work[] = tablet(w).needs) =>
  `${tablet(w).name} braucht: ${needs.map((n) => tablet(n).short).join(' und ')}`;

// ------------------------------------------------------------------ crews

export interface Job {
  work: Work;
  crew: number;
  /** Weeks before it starts (it is worked on in weeks start+1 … end). */
  start: number;
  end: number;
}

export interface Plan {
  jobs: Job[];
  /** The week in which the last work is finished. */
  finish: number;
  crews: number;
  /** For every crew, the weeks it stood around before the finish. */
  idle: number[];
}

/**
 * Several crews work through a row: whenever a crew is free (lowest number first), it takes the first tablet of the
 * row that is not taken and whose needs are finished; if there is none, it waits until the next work is finished.
 * Tablets not in the row are taken after it, in the tablets' order.
 */
export function schedule(row: readonly Work[], crews: number, changed: Weeks = {}): Plan {
  const order = [...row, ...WORKS.filter((w) => !row.includes(w))];
  const freeAt = Array.from({ length: crews }, () => 0);
  const end = new Map<Work, number>();
  const jobs: Job[] = [];
  let t = 0;
  while (jobs.length < order.length) {
    for (let c = 0; c < crews; c++) {
      if (freeAt[c]! > t) continue;
      const w = order.find((x) => !end.has(x) && tablet(x).needs.every((n) => (end.get(n) ?? Infinity) <= t));
      if (!w) break;
      const e = t + weeksOf(w, changed);
      end.set(w, e);
      jobs.push({ work: w, crew: c, start: t, end: e });
      freeAt[c] = e;
    }
    // On to the next moment something is finished (and a crew is free).
    const next = [...end.values()].filter((e) => e > t);
    if (!next.length) break;
    t = Math.min(...next);
  }
  const finish = Math.max(...jobs.map((j) => j.end));
  const idle = Array.from({ length: crews }, (_, c) => finish - jobs.filter((j) => j.crew === c).reduce((s, j) => s + j.end - j.start, 0));
  return { jobs, finish, crews, idle };
}

/** The week the chapel would be finished if every work began as soon as its needs are done (as many crews as wanted). */
export function earliest(changed: Weeks = {}): number {
  const end = new Map<Work, number>();
  const of = (w: Work): number => {
    if (!end.has(w)) end.set(w, Math.max(0, ...tablet(w).needs.map(of)) + weeksOf(w, changed));
    return end.get(w)!;
  };
  return Math.max(...WORKS.map(of));
}

/** Who works on what in a week (1-based): crew → work, or undefined while the crew stands around. */
export function weekOf(plan: Plan, week: number): (Work | undefined)[] {
  return Array.from({ length: plan.crews }, (_, c) => plan.jobs.find((j) => j.crew === c && j.start < week && week <= j.end)?.work);
}

/** The works that were done by the end of a week. */
export const doneBy = (plan: Plan, week: number): Work[] => plan.jobs.filter((j) => j.end <= week).map((j) => j.work);

/**
 * Irmgard's row for the later steps: the work with the longest chain behind it first. Three crews finish it in
 * week 15 (and a week more anywhere off the chain changes nothing).
 */
export const IRMGARD_ROW: readonly Work[] = ['fundament', 'giessen', 'mauern', 'turm', 'dachstuhl', 'geruest', 'dach', 'rahmen', 'gewoelbe', 'boden', 'glas', 'altar', 'haengen'];

/** One work a week longer: in which week the chapel is finished then (with this row and these crews). */
export const longer = (row: readonly Work[], w: Work, crews = 3, changed: Weeks = {}) =>
  schedule(row, crews, { ...changed, [w]: weeksOf(w, changed) + 1 }).finish;

/** The works where every week late makes the whole chapel late. */
export const holdsUp = (row: readonly Work[], crews = 3, changed: Weeks = {}): Work[] => {
  const base = schedule(row, crews, changed).finish;
  return WORKS.filter((w) => longer(row, w, crews, changed) > base);
};

// ------------------------------------------------------------------ Neue Lage: the rain and the Fürst's money

/** Three weeks of rain in November: the vault takes two weeks longer. */
export const RAIN: Weeks = { gewoelbe: 5 };

export type Speedup = 'turm' | 'giessen' | 'dachstuhl' | 'dach' | 'crew';

export const SPEEDUPS: readonly { id: Speedup; text: string; weeks?: Weeks }[] = [
  { id: 'turm', text: 'Mehr Maurer am Turm: 3 statt 5 Wochen', weeks: { turm: 3 } },
  { id: 'giessen', text: 'Den Glockengießer drängen: 2 statt 3 Wochen', weeks: { giessen: 2 } },
  { id: 'dachstuhl', text: 'Fertigen Dachstuhl vom Zimmermann aus Lindau: 1 statt 2 Wochen', weeks: { dachstuhl: 1 } },
  { id: 'dach', text: 'Ein zweiter Dachdecker-Trupp aufs Dach: 1 statt 2 Wochen', weeks: { dach: 1 } },
  { id: 'crew', text: 'Einen vierten Bautrupp holen' },
];

/** The weeks and crews with the rain and the chosen speedups. */
export function withSpeedups(picked: readonly Speedup[]): { changed: Weeks; crews: number } {
  const changed: Weeks = { ...RAIN };
  for (const s of SPEEDUPS) if (picked.includes(s.id) && s.weeks) Object.assign(changed, s.weeks);
  return { changed, crews: picked.includes('crew') ? 4 : 3 };
}

export function rainPlan(picked: readonly Speedup[], row: readonly Work[] = IRMGARD_ROW): Plan {
  const { changed, crews } = withSpeedups(picked);
  return schedule(row, crews, changed);
}

/**
 * Why a plan is late: the first work of the chain that could have begun earlier than it did (its needs were done),
 * and what the crews took up instead in that week.
 */
export function waitedOnChain(plan: Plan): { work: Work; ready: number; start: number; instead: Work[] } | undefined {
  const end = new Map(plan.jobs.map((j) => [j.work, j.end]));
  for (const w of CHAIN) {
    const job = plan.jobs.find((j) => j.work === w)!;
    const ready = Math.max(0, ...tablet(w).needs.map((n) => end.get(n)!));
    if (job.start > ready) return { work: w, ready, start: job.start, instead: plan.jobs.filter((j) => j.start === ready && j.work !== w).map((j) => j.work) };
  }
  return undefined;
}

/** A row with one tablet taken to the front. */
export const toFront = (row: readonly Work[], w: Work): Work[] => [w, ...row.filter((x) => x !== w)];
