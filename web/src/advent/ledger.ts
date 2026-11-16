/**
 * C2 "Zwei Schreiber, ein Kassenbuch": the ledger and the people at it, as Zeitleiste scenarios (pure, no DOM).
 *
 * The book says 100 Taler. Arnold books 30 Taler Zoll in, Berthold 20 Taler for torches out; each reads the book onto
 * his wax tablet, reckons, and writes the tablet back. Whoever writes last wins. The Kämmerer's rules change the cards:
 *
 * - none:  Stand ablesen, Rechnen, Eintragen (20 orders: 2 give 110, 9 give 80, 9 give 130)
 * - quick: reckoning takes no time: Ablesen und rechnen, Eintragen (80 and 130 still happen)
 * - check: a fourth card "Nachsehen" before writing; if the book changed, start again (a writer still slips in between)
 * - lock:  who reads takes the book to his chamber and brings it back after writing; the other waits (always 110)
 *
 * With the Ratsherren (who only read), `council(access)`: Berthold and Ratsherr Gotthard and Ratsherr Lambert, where
 * "lock" makes everybody take the book, "free" lets the Ratsherren look whenever they want, and "rw" lets readers in
 * together but a writer only alone.
 */
import type { Card, Scenario } from './timeline.ts';

export const START = 100;

export interface Ledger {
  /** What the book says. */
  buch: number;
  /** Who has the book in his chamber (lock rules). */
  holder?: number;
  /** Ratsherren looking in right now (rules "free" and "rw"). */
  readers: readonly number[];
  /** Most Ratsherren that looked in at the same time. */
  mostReaders: number;
  /** Each one's wax tablet. */
  tafel: readonly (number | undefined)[];
  /** What each scribe read off the book (for "Nachsehen"). */
  alt: readonly (number | undefined)[];
  /** Scribes who have read and not yet written: the stand is being changed. */
  changing: readonly number[];
  /** What the Ratsherren read, and whether a scribe was changing the stand right then. */
  reads: readonly { who: number; value: number; stale: boolean }[];
}

export type Rule = 'none' | 'quick' | 'check' | 'lock';
export type Access = 'open' | 'lock' | 'free' | 'rw';

export const num = (n: number) => n.toLocaleString('de-DE');
const sign = (d: number) => (d >= 0 ? `+ ${d}` : `− ${-d}`);
const py = (d: number) => (d >= 0 ? `+ ${d}` : `- ${-d}`);
const put = <T>(xs: readonly T[], i: number, v: T): T[] => xs.map((x, k) => (k === i ? v : x));
const without = (xs: readonly number[], i: number) => xs.filter((x) => x !== i);

const startState = (people: number): Ledger => ({
  buch: START,
  readers: [],
  mostReaders: 0,
  tafel: Array.from({ length: people }, () => undefined),
  alt: Array.from({ length: people }, () => undefined),
  changing: [],
  reads: [],
});

/**
 * A scribe writing now would wipe out somebody else's entry: the book no longer says what he read, so what he has on
 * his tablet does not count the change made in between.
 */
export const overwrites = (s: Ledger, who: number): boolean => s.alt[who] !== undefined && s.buch !== s.alt[who];

/** May a scribe take the book (or, without a lock, simply read it) now? */
const writerMay = (access: Access) => (s: Ledger) =>
  access === 'open' ? true : access === 'rw' ? s.holder === undefined && s.readers.length === 0 : s.holder === undefined;

/** A scribe's cards. */
function scribe(name: string, delta: number, rule: Rule, access: Access): Card<Ledger>[] {
  const locked = access !== 'open';
  const quick = rule === 'quick';
  const take = access === 'rw' ? 'rw.acquire_write()\n' : locked ? 'sperre.acquire()\n' : '';
  const give = access === 'rw' ? '\nrw.release_write()' : locked ? '\nsperre.release()' : '';
  const read: Card<Ledger> = {
    label: locked ? 'Buch holen, ablesen' : quick ? 'Ablesen und rechnen' : 'Stand ablesen',
    python: take + (quick ? `tafel = buch ${py(delta)}` : rule === 'check' ? 'tafel = alt = buch' : 'tafel = buch'),
    ready: writerMay(access),
    run: (s, who) => ({
      ...s,
      tafel: put(s.tafel, who, quick ? s.buch + delta : s.buch),
      alt: put(s.alt, who, s.buch),
      changing: [...without(s.changing, who), who],
      ...(locked ? { holder: who } : {}),
    }),
    preview: (s) => ({ text: quick ? `${num(s.buch)} ${sign(delta)} = ${num(s.buch + delta)}` : `liest ${num(s.buch)}` }),
    says: (b, a, who) =>
      quick
        ? `${name} liest ${num(b.buch)} ab und rechnet sofort: ${num(b.buch)} ${sign(delta)} = ${num(a.tafel[who]!)}.`
        : `${name} ${locked ? 'holt das Buch und ' : ''}liest ab: ${num(b.buch)}.`,
  };
  const reckon: Card<Ledger> = {
    label: 'Rechnen',
    python: `tafel = tafel ${py(delta)}`,
    run: (s, who) => ({ ...s, tafel: put(s.tafel, who, s.tafel[who]! + delta) }),
    preview: (s, who) => ({ text: `${num(s.tafel[who]!)} ${sign(delta)} = ${num(s.tafel[who]! + delta)}` }),
    says: (b, a, who) => `${name} rechnet: ${num(b.tafel[who]!)} ${sign(delta)} = ${num(a.tafel[who]!)}.`,
  };
  const check: Card<Ledger> = {
    label: 'Nachsehen',
    python: 'if buch == alt:',
    pythonOf: (s, who) => (s.buch === s.alt[who] ? 'if buch == alt:' : 'if buch == alt:  # nein: von vorn'),
    run: (s, who) =>
      s.buch === s.alt[who] ? s : { state: { ...s, tafel: put(s.tafel, who, undefined), alt: put(s.alt, who, undefined), changing: without(s.changing, who) }, goto: 0 },
    preview: (s, who) => ({ text: `${num(s.alt[who]!)} = ${num(s.buch)}?` }),
    says: (b, _a, who) =>
      b.buch === b.alt[who] ? `${name} sieht nach: Es steht noch ${num(b.buch)} im Buch, alles stimmt.` : `${name} sieht nach: ${num(b.buch)} statt ${num(b.alt[who]!)}. Also von vorn.`,
  };
  const write: Card<Ledger> = {
    label: locked ? 'Eintragen, Buch zurück' : 'Eintragen',
    python: (rule === 'check' ? '    buch = tafel' : 'buch = tafel') + give,
    run: (s, who) => {
      const { holder: _, ...rest } = s;
      return { ...(locked ? rest : s), buch: s.tafel[who]!, changing: without(s.changing, who) };
    },
    preview: (s, who) => ({ text: `Buch ${num(s.buch)} → ${num(s.tafel[who]!)}`, warn: overwrites(s, who) }),
    says: (b, a) => `${name} trägt ein: ${num(a.buch)}${b.buch !== a.buch ? ` (vorher ${num(b.buch)})` : ''}${locked ? ' und bringt das Buch zurück' : ''}.`,
  };
  return [read, ...(quick ? [] : [reckon]), ...(rule === 'check' ? [check] : []), write];
}

/** A Ratsherr's cards: look in (read the stand), then go back to the council. */
function councillor(name: string, access: Access): Card<Ledger>[] {
  const own = access === 'lock';
  return [
    {
      label: own ? 'Buch holen, nachsehen' : 'Hineinsehen',
      python: (own ? 'sperre.acquire()\n' : access === 'rw' ? 'rw.acquire_read()\n' : '') + 'stand = buch',
      ready: (s) => (access === 'free' ? true : s.holder === undefined),
      run: (s, who) => {
        const readers = own ? s.readers : [...without(s.readers, who), who];
        return {
          ...s,
          ...(own ? { holder: who } : {}),
          readers,
          mostReaders: Math.max(s.mostReaders, readers.length),
          tafel: put(s.tafel, who, s.buch),
          reads: [...s.reads, { who, value: s.buch, stale: s.changing.length > 0 }],
        };
      },
      preview: (s) => ({ text: `liest ${num(s.buch)}`, warn: s.changing.length > 0 }),
      says: (b) =>
        `${name} ${own ? 'holt das Buch und ' : ''}sieht nach: ${num(b.buch)} Taler.${b.changing.length > 0 ? ' Dabei wird der Stand gerade geändert.' : ''}`,
    },
    {
      label: own ? 'Buch zurück' : 'Fertig gelesen',
      ...(own ? { python: 'sperre.release()' } : access === 'rw' ? { python: 'rw.release_read()' } : {}),
      run: (s, who) => {
        const { holder: _, ...rest } = s;
        return { ...(own ? rest : s), readers: without(s.readers, who) };
      },
      says: () => (own ? `${name} bringt das Buch zurück und geht in den Rat.` : `${name} geht in den Rat.`),
    },
  ];
}

export const ARNOLD = 0;
export const BERTHOLD = 1;

/** Arnold (+30) and Berthold (−20) at the book, under one of the Kämmerer's rules. */
export function ledger(rule: Rule = 'none'): Scenario<Ledger> {
  const access: Access = rule === 'lock' ? 'lock' : 'open';
  return {
    start: startState(2),
    actors: [
      { name: 'Arnold', cards: scribe('Arnold', 30, rule, access) },
      { name: 'Berthold', cards: scribe('Berthold', -20, rule, access) },
    ],
  };
}

/** The council: Berthold (−20, takes the book) and the Ratsherren Gotthard and Lambert (who only read). */
export const COUNCIL_SCRIBE = 0;
export const COUNCILLORS = [1, 2] as const;

export function council(access: 'lock' | 'free' | 'rw'): Scenario<Ledger> {
  return {
    start: startState(3),
    actors: [
      { name: 'Berthold', cards: scribe('Berthold', -20, 'none', access === 'rw' ? 'rw' : 'lock') },
      { name: 'Ratsherr Gotthard', cards: councillor('Gotthard', access) },
      { name: 'Ratsherr Lambert', cards: councillor('Lambert', access) },
    ],
  };
}

/** The right end: both bookings in the book. */
export const RIGHT = START + 30 - 20;
