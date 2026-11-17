import { describe, expect, it } from 'vitest';
import { LEVELS, SELECT_LEVELS, Table, isSorted, mergeSorted, mulberry32, type Chapter, type Level } from './scale.ts';

const levels = [1, 2, 3] as const;

describe('the levels', () => {
  it('have unique weights, 5 / 8 / 8 coins, and level 3 is two neighbours swapped', () => {
    for (const l of levels) expect(new Set(LEVELS[l]).size).toBe(LEVELS[l].length);
    expect(LEVELS[1]).toHaveLength(5);
    expect(LEVELS[2]).toHaveLength(8);
    const l3 = LEVELS[3];
    const wrong = l3.filter((c, i) => i > 0 && l3[i - 1]! > c);
    expect(wrong).toHaveLength(1);
    const swapped = [...l3];
    const k = l3.findIndex((c, i) => i > 0 && l3[i - 1]! > c);
    [swapped[k - 1], swapped[k]] = [swapped[k]!, swapped[k - 1]!];
    expect(isSorted(swapped)).toBe(true);
  });
});

describe('merging', () => {
  it('costs at most a + b - 1 weighings and gives a sorted stack', () => {
    const rand = mulberry32(7);
    for (let n = 0; n < 200; n++) {
      const pool = Array.from({ length: 30 }, (_, i) => i).sort(() => rand() - 0.5);
      const a = pool.slice(0, 1 + Math.floor(rand() * 8)).sort((x, y) => x - y);
      const b = pool.slice(10, 11 + Math.floor(rand() * 8)).sort((x, y) => x - y);
      const { merged, steps } = mergeSorted(a, b);
      expect(isSorted(merged)).toBe(true);
      expect(merged).toHaveLength(a.length + b.length);
      expect(steps.length).toBeLessThanOrEqual(a.length + b.length - 1);
    }
  });
  it('is cheap when one stack is entirely lighter than the other, and a+b-1 when they interleave', () => {
    expect(mergeSorted([1], [2, 3, 4, 5]).steps).toHaveLength(1);
    expect(mergeSorted([1, 3, 5, 7], [2, 4, 6, 8]).steps).toHaveLength(7);
  });
});

/** Plays chapter 1 or 2 with a simple rule: weigh with the first stack's top, else start a new stack; merge the first two. */
function playSimple(chapter: 1 | 2, coins: readonly number[]): Table {
  const t = new Table(chapter, coins);
  while (t.phase !== 'done') {
    if (t.phase === 'take') t.take();
    else if (t.phase === 'hold') {
      if (t.subs.length === 0 || !t.weighTop(0)) {
        if (chapter === 2 && t.subs.length > 0 && t.weighBottom(0)) continue;
        t.newSub();
      }
    } else if (t.phase === 'merge') t.merge(0, 1);
  }
  return t;
}

describe('chapters 1 and 2', () => {
  it('take is free; weighing counts; a lighter coin goes on top, a heavier one stays in the hand', () => {
    const t = new Table(1, [5, 3, 9]);
    expect(t.take()).toBe(true);
    expect(t.hand).toBe(5);
    expect(t.comparisons).toBe(0);
    expect(t.newSub()).toBe(true);
    t.take();
    expect(t.weighTop(0)).toBe(true);
    expect(t.subs[0]).toEqual([3, 5]);
    expect(t.comparisons).toBe(1);
    t.take();
    expect(t.weighTop(0)).toBe(false);
    expect(t.hand).toBe(9);
    expect(t.comparisons).toBe(2);
    expect(t.last).toEqual({ a: 9, b: 3, lighter: false });
    t.newSub();
    expect(t.phase).toBe('merge');
    expect(t.comparisons).toBe(2);
  });
  it('chapter 2 weighs with the bottom: heavier goes underneath; chapter 1 has no bottom move', () => {
    const t = new Table(2, [5, 9, 7]);
    t.take();
    t.newSub();
    t.take();
    expect(t.weighBottom(0)).toBe(true);
    expect(t.subs[0]).toEqual([5, 9]);
    t.take();
    expect(t.weighBottom(0)).toBe(false);
    expect(t.hand).toBe(7);
    expect(t.comparisons).toBe(2);
    const one = new Table(1, [5, 9]);
    one.take();
    one.newSub();
    one.take();
    expect(one.weighBottom(0)).toBe(false);
    expect(one.comparisons).toBe(0);
  });
  it('merging waits for an empty old stack and an empty hand, and counts every weighing', () => {
    const t = new Table(1, [4, 2, 8, 6]);
    t.take();
    t.newSub();
    expect(t.merge(0, 0)).toBeNull();
    t.take();
    expect(t.merge(0, 0)).toBeNull();
    t.newSub();
    t.take();
    t.newSub();
    t.take();
    t.newSub();
    expect(t.phase).toBe('merge');
    const steps = t.merge(0, 1)!;
    expect(steps).toHaveLength(1);
    expect(t.subs).toEqual([[2, 4], [8], [6]]);
    expect(t.comparisons).toBe(1);
  });
  it('are solved with every level, the result is sorted, and nothing is lost', () => {
    for (const c of [1, 2] as const)
      for (const l of levels) {
        const t = playSimple(c, LEVELS[l]);
        expect(t.result).toEqual([...LEVELS[l]].sort((x, y) => x - y));
        expect(t.comparisons).toBeGreaterThan(0);
      }
  });
  it('a stack that ends up as one substack needs no merge', () => {
    const t = new Table(1, [9, 7, 5]);
    t.take();
    t.newSub();
    t.take();
    t.weighTop(0);
    t.take();
    t.weighTop(0);
    expect(t.phase).toBe('done');
    expect(t.result).toEqual([5, 7, 9]);
    expect(t.comparisons).toBe(2);
  });
  it('merging similar sizes is cheaper than merging one big stack with the small ones', () => {
    const cost = (x: number[], y: number[]) => mergeSorted(x, y).steps.length;
    // eight single coins, merged in pairs (4+2+1 merges) or one after the other onto a growing stack
    const m = (x: number[], y: number[]) => mergeSorted(x, y).merged;
    const c = [5, 1, 7, 3, 8, 2, 6, 4].map((w) => [w]);
    const pairs = [0, 2, 4, 6].map((k) => [m(c[k]!, c[k + 1]!), cost(c[k]!, c[k + 1]!)] as const);
    const quads = [0, 2].map((k) => [m(pairs[k]![0], pairs[k + 1]![0]), cost(pairs[k]![0], pairs[k + 1]![0])] as const);
    const balanced = pairs.reduce((s, p) => s + p[1], 0) + quads.reduce((s, p) => s + p[1], 0) + cost(quads[0]![0], quads[1]![0]);
    let chain = c[0]!;
    let lopsided = 0;
    for (const k of c.slice(1)) {
      lopsided += cost(chain, k);
      chain = m(chain, k);
    }
    expect(balanced).toBeLessThan(lopsided);
  });
});

/** Chapter 3 played fully: every coin is weighed with the divider; piles of more than one coin are opened again. */
function playQuick(coins: readonly number[], seed: number): Table {
  const t = new Table(3, coins, mulberry32(seed));
  let guard = 0;
  while (t.phase !== 'done' && guard++ < 500) {
    if (t.phase === 'draw') t.drawDivider();
    else if (t.phase === 'take') t.take();
    else if (t.phase === 'hold') t.weighDivider();
    else if (t.phase === 'pick') t.openPile(t.row.findIndex((s) => s.kind === 'pile'));
  }
  return t;
}

describe('chapter 3', () => {
  it('takes only after a divider is drawn; weighing sends lighter left and heavier right', () => {
    const t = new Table(3, [5, 3, 9, 1], mulberry32(1));
    expect(t.take()).toBe(false);
    expect(t.phase).toBe('draw');
    t.drawDivider();
    const d = t.divider!;
    expect(t.old).toHaveLength(3);
    expect(t.comparisons).toBe(0);
    t.take();
    const coin = t.hand!;
    expect(t.weighDivider()).toBe(coin < d ? 'left' : 'right');
    expect(t.comparisons).toBe(1);
    expect(t.last).toEqual({ a: coin, b: d, lighter: coin < d });
  });
  it('a seeded random draws the same dividers again', () => {
    const run = () => {
      const t = new Table(3, LEVELS[2], mulberry32(42));
      t.drawDivider();
      return t.divider;
    };
    expect(run()).toBe(run());
  });
  it('builds the row left pile, divider, right pile; only piles of two or more can be opened', () => {
    const t = new Table(3, [5, 3, 9, 1, 7], mulberry32(3));
    t.drawDivider();
    while (t.old.length > 0 || t.hand !== null) t.hand === null ? t.take() : t.weighDivider();
    expect(t.phase === 'pick' || t.phase === 'done').toBe(true);
    const row = t.row.map((s) => (s.kind === 'pile' ? s.coins.length : s.kind === 'coin' ? 1 : 0));
    expect(row.reduce((x, y) => x + y, 0)).toBe(5);
    const dividerAt = t.row.findIndex((s) => s.kind === 'coin' && s.divider);
    for (const s of t.row.slice(0, dividerAt))
      expect(s.kind === 'pile' ? Math.max(...s.coins) : (s as { coin: number }).coin).toBeLessThan((t.row[dividerAt] as { coin: number }).coin);
    const single = t.row.findIndex((s) => s.kind === 'coin');
    expect(t.openPile(single)).toBe(false);
  });
  it('ends with a sorted row on every level and every seed; the count is the weighings only', () => {
    for (let seed = 1; seed <= 30; seed++)
      for (const l of levels) {
        const t = playQuick(LEVELS[l], seed);
        expect(t.result).toEqual([...LEVELS[l]].sort((x, y) => x - y));
        const n = LEVELS[l].length;
        expect(t.comparisons).toBeGreaterThanOrEqual(n - 1);
        expect(t.comparisons).toBeLessThanOrEqual((n * (n - 1)) / 2);
      }
  });
  it('a lucky divider is cheap, the lightest coin as divider splits nothing', () => {
    // Force the divider by a random that picks the first / the last coin of the stack.
    const play = (pick: number) => {
      const t = new Table(3, [4, 2, 6, 1, 3, 5, 7], () => pick);
      let guard = 0;
      while (t.phase !== 'done' && guard++ < 200) {
        if (t.phase === 'draw') t.drawDivider();
        else if (t.phase === 'take') t.take();
        else if (t.phase === 'hold') t.weighDivider();
        else if (t.phase === 'pick') t.openPile(t.row.findIndex((s) => s.kind === 'pile'));
      }
      return t.comparisons;
    };
    expect(play(0.99)).toBeGreaterThan(0);
    // sorted stack with always the first coin as divider: the worst case n(n-1)/2
    const worst = new Table(3, [1, 2, 3, 4, 5, 6, 7, 8], () => 0);
    let guard = 0;
    while (worst.phase !== 'done' && guard++ < 200) {
      if (worst.phase === 'draw') worst.drawDivider();
      else if (worst.phase === 'take') worst.take();
      else if (worst.phase === 'hold') worst.weighDivider();
      else if (worst.phase === 'pick') worst.openPile(worst.row.findIndex((s) => s.kind === 'pile'));
    }
    expect(worst.comparisons).toBe(28);
  });
  it('type check helpers exist', () => {
    const c: Chapter = 1;
    const l: Level = 2;
    expect([c, l]).toEqual([1, 2]);
  });
});

describe('chapter 4: only the middle', () => {
  const find = (l: Level, seed: number) => {
    const { coins, place } = SELECT_LEVELS[l];
    const t = new Table(4, coins, mulberry32(seed), place);
    let guard = 0;
    while (t.phase !== 'done' && guard++ < 500) {
      if (t.phase === 'draw') t.drawDivider();
      else if (t.phase === 'take') t.take();
      else if (t.phase === 'hold') t.weighDivider();
      else if (t.phase === 'pick') {
        expect(t.openPile(t.targetIndex())).toBe(true);
      }
    }
    return t;
  };
  it('has unique weights and a place inside the bag', () => {
    for (const l of levels) {
      const { coins, place } = SELECT_LEVELS[l];
      expect(new Set(coins).size).toBe(coins.length);
      expect(place).toBeGreaterThanOrEqual(1);
      expect(place).toBeLessThanOrEqual(coins.length);
    }
  });
  it('finds the coin of the wanted place on every level and seed', () => {
    for (let seed = 1; seed <= 30; seed++)
      for (const l of levels) {
        const { coins, place } = SELECT_LEVELS[l];
        const t = find(l, seed);
        expect(t.result).toEqual([[...coins].sort((x, y) => x - y)[place - 1]]);
      }
  });
  it('only the pile that holds the place may be opened, and usually less is weighed than for sorting', () => {
    let wins = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const { coins, place } = SELECT_LEVELS[3];
      const t = new Table(4, coins, mulberry32(seed), place);
      t.drawDivider();
      while (t.phase === 'take') {
        t.take();
        t.weighDivider();
      }
      const piles = t.row.map((s, i) => (s.kind === 'pile' ? i : -1)).filter((i) => i >= 0);
      const other = piles.find((i) => i !== t.targetIndex());
      if (other !== undefined) expect(t.openPile(other)).toBe(false);
      const sorted = playQuick(coins, seed).comparisons;
      if (find(3, seed).comparisons < sorted) wins++;
    }
    expect(wins).toBeGreaterThan(20);
  });
});
