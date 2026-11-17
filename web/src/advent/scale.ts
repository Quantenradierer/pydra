/**
 * Der Geldwechsler (door G1), version 2: the rules of the sorting game, without any view. The coins look alike, their
 * weights are hidden until the level is solved; the only truth is a weighing (a comparison). The game remembers every
 * weighing as "a < b" and closes it transitively (a < b and b < c prove a < c), so a pair that follows from earlier
 * weighings answers "Das weißt du schon" and costs nothing.
 *
 * The table holds trays (piles of coins not yet on the shelf), the shelf is the row to be sorted. Two verbs: weigh two
 * coins (1 Wägung), place a coin in a gap of the shelf (free). From chapter 3 on there is also the Teiler: a coin picked
 * as divider, against which every other coin of its pile is weighed and sent left (lighter) or right (heavier).
 * The level is solved when all coins are on the shelf and every neighbouring pair is proven in order.
 */

export type Chapter = 1 | 2 | 3 | 4;
export type Level = 1 | 2 | 3;
export type Mark = '<' | '>' | '?';

export interface LevelDef {
  label: string;
  /** Hidden weight of coin A, B, C, ... (unique). */
  weights: readonly number[];
  /** Chapter 2: the coins that start as rows, already in order (ids; lengths add up to the number of coins). */
  rows?: readonly number[];
}

/** Weights are not in the order of the letters (except where a level says "fast sortiert"), so the letter tells nothing. */
export const LEVELS: Readonly<Record<Chapter, Readonly<Record<Level, LevelDef>>>> = {
  1: {
    1: { label: '4 Münzen', weights: [23, 9, 31, 17] },
    2: { label: '5 Münzen', weights: [17, 9, 23, 12, 30] },
    3: { label: '6 Münzen', weights: [21, 8, 34, 15, 27, 11] },
  },
  // Rows: coins 0..k-1 are the first row, the rest the second; each row ascends with its letters.
  2: {
    1: { label: '3 + 3', weights: [12, 31, 47, 9, 25, 38], rows: [3, 3] },
    2: {
      label: '4 + 4',
      weights: [5, 14, 22, 35, 9, 18, 27, 41],
      rows: [4, 4],
    },
    3: {
      label: '4 + 4, glatt',
      weights: [4, 9, 13, 17, 21, 26, 30, 34],
      rows: [4, 4],
    },
  },
  3: {
    1: { label: '7 Münzen', weights: [23, 9, 31, 14, 40, 18, 27] },
    2: { label: '8 Münzen', weights: [21, 8, 34, 15, 27, 11, 38, 19] },
    3: { label: '9 Münzen', weights: [33, 12, 45, 21, 8, 39, 17, 28, 50] },
  },
  4: {
    1: { label: '8 Münzen', weights: [19, 44, 7, 31, 26, 52, 13, 38] },
    2: { label: '10 Münzen', weights: [33, 12, 45, 21, 8, 39, 17, 28, 50, 24] },
    3: { label: '8, fast sortiert', weights: [9, 12, 11, 17, 20, 24, 27, 31] },
  },
};

export const LEVEL_LIST: readonly Level[] = [1, 2, 3];
export const CHAPTER_NAME: Readonly<Record<Chapter, string>> = {
  1: 'Die Waage',
  2: 'Zwei Lehrlinge',
  3: 'Der Teiler',
  4: 'Der große Beutel',
};

export const letter = (id: number): string => String.fromCharCode(65 + id);

/** Weights are unique in every level (so a weighing always has a winner). */
export const uniqueWeights = (w: readonly number[]) => new Set(w).size === w.length;

export type Tray =
  | { kind: 'pile'; ids: number[] }
  | {
      kind: 'split';
      d: number;
      rest: number[];
      left: number[];
      right: number[];
      orig: number[];
    };

/** What a weighing said: `lo` is the lighter coin. `known`: it followed from earlier weighings, no Wägung used. */
export interface Outcome {
  kind: 'weighed' | 'known';
  lo: number;
  hi: number;
}

export class Game {
  readonly n: number;
  readonly weights: readonly number[];
  readonly hasDivider: boolean;
  /** lt[a][b]: a is proven lighter than b. */
  private lt: boolean[][];
  shelf: number[] = [];
  trays: Tray[] = [];
  count = 0;
  /** Real weighings, oldest first. */
  slate: { lo: number; hi: number }[] = [];

  constructor(
    readonly chapter: Chapter,
    def: LevelDef,
  ) {
    this.weights = def.weights;
    this.n = def.weights.length;
    this.hasDivider = chapter >= 3;
    this.lt = Array.from({ length: this.n }, () => Array<boolean>(this.n).fill(false));
    if (def.rows) {
      let at = 0;
      for (const len of def.rows) {
        const ids = Array.from({ length: len }, (_, i) => at + i);
        for (let i = 1; i < ids.length; i++) this.link(ids[i - 1]!, ids[i]!);
        this.trays.push({ kind: 'pile', ids });
        at += len;
      }
    } else
      this.trays.push({
        kind: 'pile',
        ids: Array.from({ length: this.n }, (_, i) => i),
      });
  }

  /** Records lo < hi and everything that follows. */
  private link(lo: number, hi: number) {
    for (let x = 0; x < this.n; x++) {
      if (x !== lo && !this.lt[x]![lo]) continue;
      for (let y = 0; y < this.n; y++) if (y === hi || this.lt[hi]![y]) this.lt[x]![y] = true;
    }
  }

  /** Is the order of a and b proven (by a weighing or by a chain of them)? */
  proven(a: number, b: number): 'lt' | 'gt' | null {
    return this.lt[a]![b] ? 'lt' : this.lt[b]![a] ? 'gt' : null;
  }

  /** Weigh two different coins. A pair that is proven already is answered for free. */
  weigh(a: number, b: number): Outcome {
    if (a === b) throw new Error('a coin cannot be weighed with itself');
    const p = this.proven(a, b);
    if (p) return { kind: 'known', lo: p === 'lt' ? a : b, hi: p === 'lt' ? b : a };
    const [lo, hi] = this.weights[a]! < this.weights[b]! ? [a, b] : [b, a];
    this.link(lo, hi);
    this.count++;
    this.slate.push({ lo, hi });
    return { kind: 'weighed', lo, hi };
  }

  // ---------------------------------------------------------------- where the coins are

  where(id: number): 'shelf' | 'pile' | 'split' {
    if (this.shelf.includes(id)) return 'shelf';
    return this.trays.some((t) => t.kind === 'split' && (t.d === id || t.rest.includes(id) || t.left.includes(id) || t.right.includes(id)))
      ? 'split'
      : 'pile';
  }

  get splitting(): Extract<Tray, { kind: 'split' }> | null {
    return (this.trays.find((t) => t.kind === 'split') as Extract<Tray, { kind: 'split' }> | undefined) ?? null;
  }

  private takeOut(id: number) {
    const p = this.shelf.indexOf(id);
    if (p >= 0) this.shelf.splice(p, 1);
    else
      for (const t of this.trays)
        if (t.kind === 'pile') {
          const i = t.ids.indexOf(id);
          if (i >= 0) t.ids.splice(i, 1);
        }
    this.trays = this.trays.filter((t) => t.kind === 'split' || t.ids.length > 0);
  }

  /** Put a coin into gap `gap` (0 = before the first shelf coin, shelf.length = after the last). Free. */
  place(id: number, gap: number): boolean {
    if (this.where(id) === 'split' || gap < 0 || gap > this.shelf.length) return false;
    const p = this.shelf.indexOf(id);
    if (p >= 0 && (gap === p || gap === p + 1)) return false;
    this.takeOut(id);
    this.shelf.splice(p >= 0 && p < gap ? gap - 1 : gap, 0, id);
    return true;
  }

  /** Take a coin off the shelf and put it back on the table. */
  unplace(id: number): boolean {
    if (this.where(id) !== 'shelf') return false;
    this.takeOut(id);
    this.trays.push({ kind: 'pile', ids: [id] });
    return true;
  }

  // ---------------------------------------------------------------- the Teiler

  /** Pick coin `id` of a pile (with at least one other coin) as the divider. Only one divider at a time. */
  startSplit(id: number): boolean {
    if (!this.hasDivider || this.splitting) return false;
    const at = this.trays.findIndex((t) => t.kind === 'pile' && t.ids.includes(id) && t.ids.length >= 2);
    if (at < 0) return false;
    const t = this.trays[at] as Extract<Tray, { kind: 'pile' }>;
    this.trays[at] = {
      kind: 'split',
      d: id,
      rest: t.ids.filter((x) => x !== id),
      left: [],
      right: [],
      orig: [...t.ids],
    };
    return true;
  }

  /** Put the divider away again, as long as nothing was weighed with it. */
  cancelSplit(): boolean {
    const s = this.splitting;
    if (!s || s.left.length || s.right.length) return false;
    this.trays[this.trays.indexOf(s)] = { kind: 'pile', ids: [...s.orig] };
    return true;
  }

  /** Weigh `id` (still unsorted in the divider's pile) with the divider and send it left (lighter) or right. */
  splitWeigh(id: number): Outcome | null {
    const s = this.splitting;
    if (!s || !s.rest.includes(id)) return null;
    const o = this.weigh(id, s.d);
    (o.lo === id ? s.left : s.right).push(id);
    s.rest.splice(s.rest.indexOf(id), 1);
    if (s.rest.length === 0) {
      const at = this.trays.indexOf(s);
      const parts: Tray[] = [];
      if (s.left.length) parts.push({ kind: 'pile', ids: s.left });
      parts.push({ kind: 'pile', ids: [s.d] });
      if (s.right.length) parts.push({ kind: 'pile', ids: s.right });
      this.trays.splice(at, 1, ...parts);
    }
    return o;
  }

  // ---------------------------------------------------------------- the goal

  /** The mark between shelf coin i-1 and i, i = 1 .. shelf.length-1. */
  mark(i: number): Mark {
    const p = this.proven(this.shelf[i - 1]!, this.shelf[i]!);
    return p === 'lt' ? '<' : p === 'gt' ? '>' : '?';
  }

  marks(): Mark[] {
    return this.shelf.slice(1).map((_, i) => this.mark(i + 1));
  }

  get solved(): boolean {
    return this.trays.length === 0 && this.shelf.length === this.n && this.marks().every((m) => m === '<');
  }
}

/** The text on a coin: its letter, and its weight once the level is solved. Never anything else. */
export function coinLabel(game: Game, id: number): string {
  return game.solved ? `${letter(id)} ${game.weights[id]} g` : letter(id);
}

export const slateText = (s: { lo: number; hi: number }) => `${letter(s.lo)} < ${letter(s.hi)}`;
