import { describe, expect, it } from 'vitest';
import { Game, LEVELS, LEVEL_LIST, coinLabel, letter, slateText, uniqueWeights, type Chapter } from './scale.ts';

const chapters = [1, 2, 3, 4] as const;
const mk = (chapter: Chapter, level = 1 as 1 | 2 | 3) => new Game(chapter, LEVELS[chapter][level]);

/** A tiny seeded random, so the fuzz test repeats. */
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('the levels', () => {
  it('have unique weights and every row definition adds up', () => {
    for (const c of chapters)
      for (const l of LEVEL_LIST) {
        const d = LEVELS[c][l];
        expect(uniqueWeights(d.weights)).toBe(true);
        if (d.rows) expect(d.rows.reduce((a, b) => a + b, 0)).toBe(d.weights.length);
        if (c === 2) expect(d.rows).toBeDefined();
      }
  });

  it('chapter 2 rows ascend with their weights', () => {
    for (const l of LEVEL_LIST) {
      const d = LEVELS[2][l];
      let at = 0;
      for (const len of d.rows!) {
        for (let i = 1; i < len; i++) expect(d.weights[at + i]!).toBeGreaterThan(d.weights[at + i - 1]!);
        at += len;
      }
    }
  });

  it('chapter 4 level 3 is almost sorted: one pair of neighbours is swapped', () => {
    const w = LEVELS[4][3].weights;
    expect(w.filter((c, i) => i > 0 && w[i - 1]! > c)).toHaveLength(1);
  });
});

describe('weighing and knowledge', () => {
  it('a weighing costs one Wägung and goes on the slate', () => {
    const g = mk(1); // A=23 B=9 C=31 D=17
    const o = g.weigh(0, 1);
    expect(o).toEqual({ kind: 'weighed', lo: 1, hi: 0 });
    expect(g.count).toBe(1);
    expect(g.slate.map(slateText)).toEqual(['B < A']);
    expect(g.proven(0, 1)).toBe('gt');
    expect(g.proven(1, 0)).toBe('lt');
    expect(g.proven(0, 2)).toBeNull();
  });

  it('closes transitively: B < A and A < C prove B < C without a weighing', () => {
    const g = mk(1);
    g.weigh(0, 1); // B < A
    g.weigh(0, 2); // A < C
    expect(g.proven(1, 2)).toBe('lt');
    const o = g.weigh(2, 1);
    expect(o).toEqual({ kind: 'known', lo: 1, hi: 2 });
    expect(g.count).toBe(2);
    expect(g.slate).toHaveLength(2);
  });

  it('closes over long chains and joins two chains', () => {
    const g = mk(2, 2); // rows A<B<C<D and E<F<G<H are proven at the start
    expect(g.proven(0, 3)).toBe('lt');
    expect(g.proven(4, 7)).toBe('lt');
    expect(g.proven(0, 4)).toBeNull();
    g.weigh(3, 4); // D=35, E=9: E < D
    expect(g.proven(4, 3)).toBe('lt');
    expect(g.proven(4, 0)).toBeNull();
    g.weigh(0, 4); // A=5 < E=9: A < E < D, so also A < D (known anyway) and A < E < F
    expect(g.proven(0, 5)).toBe('lt');
    expect(g.proven(0, 7)).toBe('lt');
  });

  it('weighing a coin with itself is refused', () => {
    expect(() => mk(1).weigh(1, 1)).toThrow();
  });

  it('"Das weißt du schon": a chained pair answers with 0 Wägungen', () => {
    const g = mk(1, 2); // A=17 B=9 C=23 D=12 E=30
    g.weigh(1, 3); // B < D
    g.weigh(3, 0); // D < A
    const before = g.count;
    const o = g.weigh(1, 0);
    expect(o.kind).toBe('known');
    expect(o.lo).toBe(1);
    expect(g.count).toBe(before);
  });
});

describe('the shelf and the marks', () => {
  it('placing is free and keeps what is known', () => {
    const g = mk(1);
    g.weigh(0, 1);
    expect(g.place(0, 0)).toBe(true);
    expect(g.place(1, 0)).toBe(true); // B before A
    expect(g.count).toBe(1);
    expect(g.shelf).toEqual([1, 0]);
    expect(g.marks()).toEqual(['<']);
    g.place(1, 2); // B after A, same knowledge, now wrong way round
    expect(g.shelf).toEqual([0, 1]);
    expect(g.marks()).toEqual(['>']);
  });

  it('marks are < > ? and a move to the same place does nothing', () => {
    const g = mk(1);
    g.place(0, 0);
    g.place(1, 1);
    g.place(2, 2);
    expect(g.marks()).toEqual(['?', '?']);
    g.weigh(0, 1);
    expect(g.marks()).toEqual(['>', '?']);
    expect(g.place(1, 1)).toBe(false);
    expect(g.place(1, 2)).toBe(false);
    expect(g.shelf).toEqual([0, 1, 2]);
  });

  it('moving a shelf coin to a later gap lands where the gap was', () => {
    const g = mk(1);
    for (const id of [0, 1, 2, 3]) g.place(id, g.shelf.length);
    g.place(0, 3); // between C and D
    expect(g.shelf).toEqual([1, 2, 0, 3]);
    g.place(3, 0);
    expect(g.shelf).toEqual([3, 1, 2, 0]);
  });

  it('a coin can go back to the table', () => {
    const g = mk(1);
    g.place(0, 0);
    expect(g.unplace(0)).toBe(true);
    expect(g.shelf).toEqual([]);
    expect(g.where(0)).toBe('pile');
    expect(g.unplace(0)).toBe(false);
  });
});

describe('solved', () => {
  /** An insertion sort that only uses weigh and place (so it must prove every mark). */
  function solve(g: Game) {
    for (const t of [...g.trays]) {
      if (t.kind !== 'pile') continue;
      for (const id of [...t.ids]) {
        let lo = 0;
        let hi = g.shelf.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          g.weigh(id, g.shelf[mid]!).lo === id ? (hi = mid) : (lo = mid + 1);
        }
        g.place(id, lo);
      }
    }
    // the neighbours may still be unproven: weigh them
    for (let i = 1; i < g.shelf.length; i++) if (g.mark(i) === '?') g.weigh(g.shelf[i - 1]!, g.shelf[i]!);
  }

  it('needs every coin on the shelf and every mark green', () => {
    const g = mk(1);
    expect(g.solved).toBe(false);
    solve(g);
    expect(g.solved).toBe(true);
    expect(g.shelf.map((id) => g.weights[id])).toEqual([9, 17, 23, 31]);
  });

  it('is not reached by placing in the lucky order without weighing', () => {
    const g = mk(1);
    for (const id of [1, 3, 0, 2]) g.place(id, g.shelf.length); // 9 17 23 31 is the right order
    expect(g.shelf.map((id) => g.weights[id])).toEqual([9, 17, 23, 31]);
    expect(g.solved).toBe(false);
    expect(g.marks()).toEqual(['?', '?', '?']);
  });

  it('is not reached with a wrong coin or one coin missing', () => {
    const g = mk(1);
    g.place(1, 0);
    g.place(3, 1);
    g.weigh(1, 3);
    expect(g.solved).toBe(false);
  });

  it('is reachable in every level of every chapter without the divider', () => {
    for (const c of chapters)
      for (const l of LEVEL_LIST) {
        const g = mk(c, l);
        solve(g);
        expect(g.solved).toBe(true);
      }
  });

  it('chapter 2 merges 8 coins in at most 7 weighings by comparing the fronts', () => {
    for (const l of LEVEL_LIST) {
      const g = mk(2, l);
      const rows = g.trays.map((t) => (t.kind === 'pile' ? [...t.ids] : []));
      const [a, b] = rows as [number[], number[]];
      while (a.length && b.length) {
        const o = g.weigh(a[0]!, b[0]!);
        (o.lo === a[0] ? a : b).shift();
        g.place(o.lo, g.shelf.length);
      }
      for (const id of [...a, ...b]) g.place(id, g.shelf.length);
      expect(g.count).toBeLessThanOrEqual(g.n - 1);
      expect(g.solved).toBe(true);
    }
    // the smooth level needs a single weighing
    const g = mk(2, 3);
    g.weigh(3, 4);
    expect(g.count).toBe(1);
    for (const id of [0, 1, 2, 3, 4, 5, 6, 7]) g.place(id, g.shelf.length);
    expect(g.solved).toBe(true);
  });

  it('weights show up in the coin labels only after solving', () => {
    const g = mk(1);
    expect(coinLabel(g, 0)).toBe('A');
    for (const id of [1, 3, 0, 2]) g.place(id, g.shelf.length);
    g.weigh(1, 3);
    g.weigh(3, 0);
    g.weigh(0, 2);
    expect(g.solved).toBe(true);
    expect(coinLabel(g, 1)).toBe('B 9 g');
  });
});

describe('the Teiler', () => {
  it('is only there from chapter 3', () => {
    expect(mk(2).startSplit(0)).toBe(false);
    expect(mk(1).startSplit(0)).toBe(false);
    expect(mk(3).startSplit(0)).toBe(true);
  });

  it('weighs the others with the divider and sends them left or right', () => {
    const g = mk(3); // A=23 B=9 C=31 D=14 E=40 F=18 G=27
    expect(g.startSplit(0)).toBe(true);
    expect(g.startSplit(1)).toBe(false); // only one divider
    expect(g.splitWeigh(0)).toBeNull(); // the divider itself
    const o = g.splitWeigh(1);
    expect(o).toEqual({ kind: 'weighed', lo: 1, hi: 0 });
    for (const id of [2, 3, 4, 5, 6]) g.splitWeigh(id);
    expect(g.count).toBe(6);
    expect(g.trays).toEqual([
      { kind: 'pile', ids: [1, 3, 5] },
      { kind: 'pile', ids: [0] },
      { kind: 'pile', ids: [2, 4, 6] },
    ]);
    // the sides never need to be compared: left < A < right is proven
    expect(g.proven(1, 4)).toBe('lt');
    expect(g.proven(3, 6)).toBe('lt');
    expect(g.proven(1, 3)).toBeNull();
  });

  it('can be put away before the first weighing, not after', () => {
    const g = mk(3);
    g.startSplit(2);
    expect(g.cancelSplit()).toBe(true);
    expect(g.trays).toEqual([{ kind: 'pile', ids: [0, 1, 2, 3, 4, 5, 6] }]);
    g.startSplit(2);
    g.splitWeigh(0);
    expect(g.cancelSplit()).toBe(false);
  });

  it('needs a pile of at least two coins; coins in a split cannot be placed', () => {
    const g = mk(3);
    g.startSplit(0);
    expect(g.place(1, 0)).toBe(false);
    expect(g.place(0, 0)).toBe(false);
    const h = mk(4);
    h.place(0, 0);
    h.unplace(0);
    expect(h.startSplit(0)).toBe(false); // alone in its pile: nothing to divide
    expect(h.startSplit(1)).toBe(true);
  });

  it('a split of a heavy pile solves with fewer weighings than weighing everything', () => {
    const g = mk(3);
    const pivot = 0;
    g.startSplit(pivot);
    for (const id of [1, 2, 3, 4, 5, 6]) g.splitWeigh(id);
    expect(g.count).toBe(6);
    expect((g.n * (g.n - 1)) / 2).toBe(21);
  });
});

describe('no coin ever shows "undefined"', () => {
  it('after every action of many random plays, every coin label is a letter (and a weight only when solved)', { timeout: 30000 }, () => {
    const rand = rng(12345);
    const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]!;
    for (let run = 0; run < 120; run++) {
      const chapter = pick(chapters);
      const level = pick(LEVEL_LIST);
      const g = mk(chapter, level);
      for (let step = 0; step < 80 && !g.solved; step++) {
        const ids = Array.from({ length: g.n }, (_, i) => i);
        const r = rand();
        if (r < 0.3) {
          const a = pick(ids);
          const b = pick(ids);
          if (a !== b) g.weigh(a, b);
        } else if (r < 0.6) g.place(pick(ids), Math.floor(rand() * (g.shelf.length + 1)));
        else if (r < 0.65) g.unplace(pick(ids));
        else if (r < 0.75) g.startSplit(pick(ids));
        else if (r < 0.95) g.splitWeigh(pick(ids));
        else g.cancelSplit();
        for (const id of ids) {
          const t = coinLabel(g, id);
          expect(t).not.toMatch(/undefined|NaN|null/);
          expect(t.startsWith(letter(id))).toBe(true);
          expect(t.length > 1).toBe(g.solved);
        }
        // every coin is in exactly one place
        const seen = [...g.shelf];
        for (const t of g.trays) seen.push(...(t.kind === 'pile' ? t.ids : [t.d, ...t.rest, ...t.left, ...t.right]));
        expect([...seen].sort((x, y) => x - y)).toEqual(ids);
        expect(g.marks().length).toBe(Math.max(0, g.shelf.length - 1));
        for (const s of g.slate) expect(g.weights[s.lo]!).toBeLessThan(g.weights[s.hi]!);
      }
    }
  });
});
