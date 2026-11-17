/**
 * S13 "Das Postbuch" (docs/advent-interactive.md, "Ausgeschrieben"): the rules, pure.
 *
 * The Postbuch is eight days of letters: day, sender, receiver, never what is inside. Five of the ten people on the
 * board plot against King Balduin, led by Kämmerer Hartwig; the pattern is in *when* they write, not how much:
 * Hartwig writes the three lords on day 3, each of them writes the smith on day 4, the smith answers Hartwig on day 6,
 * then Hartwig fetches the captain of the guard (7) and he answers (8). Ruprecht the wine merchant writes the most,
 * Albrecht gets the most (his sister writes him all the time), Hartwig ↔ Irmgard is a bill and its payment.
 *
 * Also here: what happens to the book when the chancellor breaks a seal (the plotters fall silent), who the
 * chancellor would object to as the head or as a plotter, and the Neue Lage: what Hartwig, who reads the book
 * himself, sees after each way of writing to the king.
 */

export type Person = 'hartwig' | 'albrecht' | 'bertram' | 'konrad' | 'gerold' | 'ulrich' | 'ruprecht' | 'adelheid' | 'hildegard' | 'irmgard';
/** Who else appears in the book in the Neue Lage (not on the board). */
export type Party = Person | 'kanzler' | 'koenig';

export const PEOPLE: readonly Person[] = ['hartwig', 'albrecht', 'bertram', 'konrad', 'gerold', 'ulrich', 'ruprecht', 'adelheid', 'hildegard', 'irmgard'];

export const NAME: Record<Party, string> = {
  hartwig: 'Hartwig',
  albrecht: 'Albrecht',
  bertram: 'Bertram',
  konrad: 'Konrad',
  gerold: 'Gerold',
  ulrich: 'Ulrich',
  ruprecht: 'Ruprecht',
  adelheid: 'Adelheid',
  hildegard: 'Hildegard',
  irmgard: 'Irmgard',
  kanzler: 'Kanzler',
  koenig: 'König',
};

/** Name with office, as the chancellor would say it. */
export const TITLE: Record<Person, string> = {
  hartwig: 'Kämmerer Hartwig',
  albrecht: 'Fürst Albrecht',
  bertram: 'Fürst Bertram',
  konrad: 'Graf Konrad',
  gerold: 'Waffenschmied Gerold',
  ulrich: 'Hauptmann Ulrich von der Burgwache',
  ruprecht: 'Weinhändler Ruprecht',
  adelheid: 'Gräfin Adelheid, Albrechts Schwester',
  hildegard: 'Äbtissin Hildegard',
  irmgard: 'Baumeisterin Irmgard',
};

export const HEAD: Person = 'hartwig';
export const PLOTTERS: readonly Person[] = ['hartwig', 'albrecht', 'bertram', 'konrad', 'gerold', 'ulrich'];
export const isPlotter = (p: Party) => (PLOTTERS as readonly Party[]).includes(p);

export interface Letter {
  day: number;
  from: Party;
  to: Party;
}

export const DAYS = 8;

const book = (rows: readonly (readonly [number, string])[]): Letter[] =>
  rows.flatMap(([day, line]) =>
    line.split(',').map((pair) => {
      const [from, to] = pair.split('>').map((s) => s.trim()) as [Party, Party];
      return { day, from, to };
    }),
  );

/**
 * The doc's table, plus Adelheid → Albrecht on days 6 and 7: with the table alone Albrecht, Hartwig, Gerold and
 * Adelheid all get four letters, but the doc (and the chancellor) say Albrecht gets the most, because his sister
 * writes him all the time. With these two he gets six.
 */
export const LETTERS: readonly Letter[] = book([
  [1, 'ruprecht>albrecht, ruprecht>hildegard, adelheid>albrecht, irmgard>hartwig'],
  [2, 'ruprecht>konrad, ruprecht>bertram, hildegard>adelheid, albrecht>adelheid'],
  [3, 'hartwig>albrecht, hartwig>bertram, hartwig>konrad, ruprecht>irmgard'],
  [4, 'albrecht>gerold, bertram>gerold, konrad>gerold, ruprecht>ulrich, adelheid>albrecht'],
  [5, 'ruprecht>hartwig, hildegard>irmgard, ruprecht>adelheid'],
  [6, 'gerold>hartwig, hartwig>irmgard, ruprecht>gerold, adelheid>albrecht'],
  [7, 'hartwig>ulrich, ruprecht>bertram, adelheid>hildegard, adelheid>albrecht'],
  [8, 'ulrich>hartwig, ruprecht>konrad, albrecht>adelheid'],
]);

/** The letters of the plot, in the order they were sent: Hartwig → three lords → Gerold → Hartwig → Ulrich → Hartwig. */
export const CHAIN: readonly Letter[] = book([
  [3, 'hartwig>albrecht, hartwig>bertram, hartwig>konrad'],
  [4, 'albrecht>gerold, bertram>gerold, konrad>gerold'],
  [6, 'gerold>hartwig'],
  [7, 'hartwig>ulrich'],
  [8, 'ulrich>hartwig'],
]);

export const sameLetter = (a: Letter, b: Letter) => a.day === b.day && a.from === b.from && a.to === b.to;
export const inChain = (l: Letter) => CHAIN.some((c) => sameLetter(c, l));
/** A letter's key, e.g. "3:hartwig>albrecht" (one pair writes at most once a day). */
export const keyOf = (l: Letter) => `${l.day}:${l.from}>${l.to}`;

export const lettersOn = (day: number, letters: readonly Letter[] = LETTERS) => letters.filter((l) => l.day === day);
export const lettersUntil = (day: number, letters: readonly Letter[] = LETTERS) => letters.filter((l) => l.day <= day);
export const sent = (p: Party, letters: readonly Letter[]) => letters.filter((l) => l.from === p).length;
export const received = (p: Party, letters: readonly Letter[]) => letters.filter((l) => l.to === p).length;

/** Who got the most letters (all of them if tied). */
export function mostReceived(letters: readonly Letter[]): Person[] {
  const max = Math.max(...PEOPLE.map((p) => received(p, letters)));
  return PEOPLE.filter((p) => received(p, letters) === max);
}
export function mostSent(letters: readonly Letter[]): Person[] {
  const max = Math.max(...PEOPLE.map((p) => sent(p, letters)));
  return PEOPLE.filter((p) => sent(p, letters) === max);
}

// ------------------------------------------------------------------ Schritt 1: the broken seal

/** The day the chancellor breaks Albrecht's seal: on day 1 he has two letters, more than anyone. */
export const SEAL_DAY = 1;

/** The book if Albrecht's seal is broken on day `day`: from the next day on no plotter writes. */
export const silencedBook = (day = SEAL_DAY): Letter[] => LETTERS.filter((l) => l.day <= day || !isPlotter(l.from));

// ------------------------------------------------------------------ Schritt 2: who is the head?

export type Accusation = 'head' | 'busy' | 'albrecht' | 'gerold' | 'ulrich' | 'lord' | 'unrelated';

/** What the chancellor says when the player points at someone as the head. */
export function accuse(p: Person): Accusation {
  if (p === HEAD) return 'head';
  if (p === 'ruprecht') return 'busy';
  if (p === 'albrecht' || p === 'gerold' || p === 'ulrich') return p;
  if (p === 'bertram' || p === 'konrad') return 'lord';
  return 'unrelated';
}

// ------------------------------------------------------------------ Schritt 3: who belongs to it?

export type Objection = { who: Person; kind: 'innocent' | 'missing' };

/** What the chancellor objects to in a list of people to arrest (Hartwig is always on it). Empty: the list is right. */
export function arrestObjections(marked: ReadonlySet<Person>): Objection[] {
  const out: Objection[] = [];
  for (const p of PEOPLE) {
    if (p === HEAD) continue;
    if (marked.has(p) && !isPlotter(p)) out.push({ who: p, kind: 'innocent' });
    if (!marked.has(p) && isPlotter(p)) out.push({ who: p, kind: 'missing' });
  }
  return out;
}

// ------------------------------------------------------------------ Schritt 4: Neue Lage

/** How the chancellor tells the king in Lindau the day of the arrest. */
export type Plan = 'seal' | 'abbess' | 'none' | 'daily';
export const PLANS: readonly Plan[] = ['seal', 'abbess', 'none', 'daily'];

/** The days Hartwig reads after the first eight; the arrest is on the last. */
export const LATER_DAYS = [9, 10, 11, 12] as const;
export const ARREST_DAY = 12;
/** The day the chancellor has the news (the day of the arrest is fixed). */
export const NEWS_DAY = 10;

/** What else is in the book those days: the town writes on, the plotters wait quietly. */
const ROUTINE: readonly Letter[] = book([
  [9, 'ruprecht>irmgard, adelheid>albrecht'],
  [10, 'ruprecht>hildegard'],
  [11, 'adelheid>albrecht, hildegard>irmgard'],
  [12, 'ruprecht>adelheid'],
]);

export interface Outcome {
  /** The days Hartwig reads, each with its letters. */
  days: { day: number; letters: Letter[] }[];
  /** The day Hartwig notices something and flees in the night (undefined: he notices nothing). */
  fleesOn?: number;
  /** The king learns the day of the arrest. */
  kingKnows: boolean;
}

/** The Postbuch from day 9 on, as Hartwig reads it, for each way of writing to the king. */
export function hartwigReads(plan: Plan): Outcome {
  const extra: Letter[] =
    plan === 'seal'
      ? [{ day: NEWS_DAY, from: 'kanzler', to: 'koenig' }]
      : plan === 'abbess'
        ? [
            { day: NEWS_DAY, from: 'kanzler', to: 'hildegard' },
            { day: NEWS_DAY + 1, from: 'hildegard', to: 'koenig' },
          ]
        : plan === 'daily'
          ? LATER_DAYS.map((day) => ({ day, from: 'kanzler' as const, to: 'koenig' as const }))
          : [];
  const all = [...ROUTINE, ...extra];
  const fleesOn = plan === 'seal' ? NEWS_DAY : plan === 'abbess' ? NEWS_DAY + 1 : undefined;
  const days = LATER_DAYS.filter((d) => fleesOn === undefined || d <= fleesOn).map((day) => ({ day, letters: lettersOn(day, all) }));
  return { days, ...(fleesOn !== undefined ? { fleesOn } : {}), kingKnows: plan !== 'none' };
}

/** What the chancellor writes is the same every day: from the book alone no day stands out. */
export const kanzlerLines = (o: Outcome) => o.days.map((d) => d.letters.filter((l) => l.from === 'kanzler').map((l) => `${l.from}>${l.to}`).join(','));
