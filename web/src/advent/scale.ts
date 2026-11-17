/**
 * Der Geldwechsler (door G1): the rules of the sorting game, without any view. Coins are plain weights (unique in a
 * level); a stack is an array with its top coin first. Three chapters share the same three levels:
 *
 *   1  Oben drauf:      take a coin, weigh it with the top of a substack (lighter: on top) or start a new substack;
 *                       then merge the substacks two at a time (merge sort).
 *   2  Oben oder unten: as 1, and a coin may also be weighed with the bottom of a substack (heavier: underneath).
 *   3  Der Teiler:      quicksort: draw a divider, weigh every coin with it (left or right), then open the piles again.
 *
 * Only a weighing ("Wägung") costs anything; every other move is free. Nothing here fails: any count is fine.
 */

export type Chapter = 1 | 2 | 3;
export type Level = 1 | 2 | 3;

/** The same three stacks in every chapter: 5 mixed, 8 mixed, 8 almost sorted (two neighbours swapped). */
export const LEVELS: Readonly<Record<Level, readonly number[]>> = {
  1: [17, 9, 23, 12, 30],
  2: [21, 8, 34, 15, 27, 11, 38, 19],
  3: [9, 12, 11, 17, 20, 24, 27, 31],
};

export const LEVEL_LABEL: Readonly<Record<Level, string>> = {
  1: '5 Münzen',
  2: '8 Münzen',
  3: '8, fast sortiert',
};

/** A small seeded random (mulberry32), so tests are repeatable. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const isSorted = (coins: readonly number[]) => coins.every((c, i) => i === 0 || coins[i - 1]! < c);

/** One weighing: the two coins on the scale, `a` the one that was in hand (or the top of the first stack). */
export interface Weighing {
  a: number;
  b: number;
}

/** Merging two sorted stacks like in merge sort: the two top coins are weighed, the lighter goes on, until one side is empty. */
export function mergeSorted(a: readonly number[], b: readonly number[]): { merged: number[]; steps: Weighing[] } {
  const merged: number[] = [];
  const steps: Weighing[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    steps.push({ a: a[i]!, b: b[j]! });
    merged.push(a[i]! < b[j]! ? a[i++]! : b[j++]!);
  }
  merged.push(...a.slice(i), ...b.slice(j));
  return { merged, steps };
}

/** Chapter 3's row: piles still to sort, single coins that have their place, and the pile being worked on. */
export type Seg = { kind: 'pile'; coins: number[] } | { kind: 'coin'; coin: number; divider: boolean } | { kind: 'open' };

export type Phase = 'take' | 'hold' | 'draw' | 'merge' | 'pick' | 'done';

export class Table {
  old: number[];
  hand: number | null = null;
  /** Chapters 1 and 2: the sorted substacks, in the order they were started. */
  subs: number[][] = [];
  /** Chapter 3: the divider of the pile being worked on, its two piles, and the row they will go into. */
  divider: number | null = null;
  left: number[] = [];
  right: number[] = [];
  row: Seg[] = [{ kind: 'open' }];
  comparisons = 0;
  last: (Weighing & { lighter: boolean }) | null = null;
  /** The new stack: set when everything is sorted. */
  result: number[] | null = null;

  constructor(
    readonly chapter: Chapter,
    coins: readonly number[],
    private random: () => number = Math.random,
  ) {
    this.old = [...coins];
  }

  get phase(): Phase {
    if (this.result) return 'done';
    if (this.chapter === 3) {
      if (this.row.some((s) => s.kind === 'open')) {
        if (this.divider === null) return 'draw';
        return this.hand === null ? 'take' : 'hold';
      }
      return 'pick';
    }
    if (this.hand !== null) return 'hold';
    return this.old.length > 0 ? 'take' : 'merge';
  }

  private weigh(a: number, b: number): boolean {
    this.comparisons++;
    this.last = { a, b, lighter: a < b };
    return a < b;
  }

  /** Take the top coin of the old stack into the hand (free). */
  take(): boolean {
    if (this.result || this.hand !== null || this.old.length === 0) return false;
    if (this.chapter === 3 && this.divider === null) return false;
    this.hand = this.old.shift()!;
    return true;
  }

  /** Chapters 1, 2: weigh the hand coin with the top of substack i; lighter goes on top. True if it was placed. */
  weighTop(i: number): boolean {
    const sub = this.subs[i];
    if (this.chapter === 3 || this.hand === null || !sub) return false;
    const placed = this.weigh(this.hand, sub[0]!);
    if (placed) {
      sub.unshift(this.hand);
      this.hand = null;
      this.settle();
    }
    return placed;
  }

  /** Chapter 2: weigh the hand coin with the bottom of substack i; heavier goes underneath. True if it was placed. */
  weighBottom(i: number): boolean {
    const sub = this.subs[i];
    if (this.chapter !== 2 || this.hand === null || !sub) return false;
    const bottom = sub[sub.length - 1]!;
    const placed = this.weigh(this.hand, bottom) === false;
    if (placed) {
      sub.push(this.hand);
      this.hand = null;
      this.settle();
    }
    return placed;
  }

  /** Chapters 1, 2: put the hand coin down as a substack of its own (free). */
  newSub(): boolean {
    if (this.chapter === 3 || this.hand === null) return false;
    this.subs.push([this.hand]);
    this.hand = null;
    this.settle();
    return true;
  }

  /** Chapters 1, 2: merge substacks i and j (when the old stack is empty); the result takes the place of the first. */
  merge(i: number, j: number): Weighing[] | null {
    if (this.chapter === 3 || this.result || this.old.length > 0 || this.hand !== null) return null;
    const a = this.subs[i];
    const b = this.subs[j];
    if (!a || !b || i === j) return null;
    const { merged, steps } = mergeSorted(a, b);
    this.comparisons += steps.length;
    const last = steps[steps.length - 1];
    if (last) this.last = { ...last, lighter: last.a < last.b };
    const lo = Math.min(i, j);
    this.subs[lo] = merged;
    this.subs.splice(Math.max(i, j), 1);
    this.settle();
    return steps;
  }

  /** Chapter 3: draw a random coin of the old stack as the divider (free). */
  drawDivider(): boolean {
    if (this.chapter !== 3 || this.result || this.divider !== null || this.old.length === 0) return false;
    this.divider = this.old.splice(Math.floor(this.random() * this.old.length), 1)[0]!;
    return true;
  }

  /** Chapter 3: weigh the hand coin with the divider; lighter goes left, heavier right. Returns the side. */
  weighDivider(): 'left' | 'right' | null {
    if (this.chapter !== 3 || this.hand === null || this.divider === null) return null;
    const side = this.weigh(this.hand, this.divider) ? 'left' : 'right';
    (side === 'left' ? this.left : this.right).unshift(this.hand);
    this.hand = null;
    this.settle();
    return side;
  }

  /** Chapter 3: a pile with more than one coin becomes the old stack again. */
  openPile(index: number): boolean {
    const seg = this.row[index];
    if (this.chapter !== 3 || this.result || this.phase !== 'pick' || seg?.kind !== 'pile') return false;
    this.old = [...seg.coins];
    this.row[index] = { kind: 'open' };
    return true;
  }

  /** After a move: finish a partition (chapter 3) or a whole level when nothing is left to do. */
  private settle(): void {
    if (this.chapter !== 3) {
      if (this.old.length === 0 && this.hand === null && this.subs.length === 1) {
        this.result = this.subs[0]!;
        this.subs = [];
      }
      return;
    }
    if (this.old.length > 0 || this.hand !== null || this.divider === null) return;
    const at = this.row.findIndex((s) => s.kind === 'open');
    const pile = (coins: number[]): Seg[] =>
      coins.length === 0 ? [] : coins.length === 1 ? [{ kind: 'coin', coin: coins[0]!, divider: false }] : [{ kind: 'pile', coins }];
    this.row.splice(at, 1, ...pile(this.left), { kind: 'coin', coin: this.divider, divider: true }, ...pile(this.right));
    this.divider = null;
    this.left = [];
    this.right = [];
    if (this.row.every((s) => s.kind === 'coin')) this.result = this.row.map((s) => (s as { coin: number }).coin);
  }
}
