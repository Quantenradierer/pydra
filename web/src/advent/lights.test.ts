import { describe, expect, it } from 'vitest';
import { GREETING, LETTERS, branch, children, isComplete, judge, order, reads, ruleKind, wishes, type Part, type Rule } from './lights.ts';

const K: Part = 'self';
const L: Part = 'left';
const R: Part = 'right';

const ALL: Rule[] = [[K, L, R], [K, R, L], [L, K, R], [R, K, L], [L, R, K], [R, L, K]];

describe('the Lichterkette on the 24-door fir', () => {
  it('knows left and right: of two children the one further left, a single child by where it hangs', () => {
    const kids = children();
    expect(kids.get(24)).toEqual({ left: 22, right: 23 });
    expect(kids.get(22)).toEqual({ left: 19 });
    expect(kids.get(20)).toEqual({ left: 16 }); // straight below
    expect(kids.get(15)).toEqual({ right: 10 });
    expect(kids.get(13)).toEqual({ left: 6, right: 7 });
    expect(kids.get(1)).toEqual({});
  });

  it('a branch is a candle and all that hangs below it', () => {
    expect(branch(22).sort((a, b) => a - b)).toEqual([1, 2, 3, 8, 9, 10, 14, 15, 19, 22]);
    expect(branch(23)).toHaveLength(13);
  });

  it('candle first, then left, then right', () => {
    expect(order([K, L, R])).toEqual([24, 22, 19, 14, 8, 1, 9, 2, 15, 10, 3, 23, 20, 16, 11, 4, 21, 17, 12, 5, 18, 13, 6, 7]);
  });

  it('candle first, then right, then left', () => {
    expect(order([K, R, L])).toEqual([24, 23, 21, 18, 13, 7, 6, 17, 12, 5, 20, 16, 11, 4, 22, 19, 15, 10, 3, 14, 9, 2, 8, 1]);
  });

  it('left, candle, right: left to right as the candles hang', () => {
    expect(order([L, K, R])).toEqual([1, 8, 14, 2, 9, 19, 15, 3, 10, 22, 24, 16, 4, 11, 20, 23, 17, 5, 12, 21, 18, 6, 13, 7]);
    expect(order([R, K, L])).toEqual([...order([L, K, R])].reverse());
  });

  it('both branches first, the candle last: the top candle comes last and lights the star', () => {
    expect(order([L, R, K])).toEqual([1, 8, 2, 9, 14, 3, 10, 15, 19, 22, 4, 11, 16, 20, 5, 12, 17, 6, 7, 13, 18, 21, 23, 24]);
    expect(order([R, L, K])).toEqual([7, 6, 13, 18, 5, 12, 17, 21, 4, 11, 16, 20, 23, 3, 10, 15, 2, 9, 1, 8, 14, 19, 22, 24]);
  });

  it('the Küster: row by row from the top', () => {
    expect(order('rows')).toEqual([24, 22, 23, 19, 20, 21, 14, 15, 16, 17, 18, 8, 9, 10, 11, 12, 13, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('every rule passes all 24 candles once', () => {
    for (const r of [...ALL, 'rows' as const]) expect([...order(r)].sort((a, b) => a - b)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
  });

  it('a rule needs each part once', () => {
    expect(isComplete([K, L, R])).toBe(true);
    expect(isComplete([K, L])).toBe(false);
    expect(isComplete([K, L, L])).toBe(false);
  });

  it('each wish has exactly one rule that fulfils it (the first: two), and the Küster’s rows fail the first', () => {
    const fits = (w: ReturnType<typeof wishes>[number]) => ALL.filter((r) => { const o = judge(r, w); return o.startOk && o.endOk && o.spellOk; });
    for (const firstStart of [1, 7]) {
      const [a, b, c, d] = wishes(firstStart);
      expect(fits(d)).toEqual([[L, K, R]]);
      expect(fits(a)).toEqual([[L, R, K], [R, L, K]]);
      expect(judge('rows', a)).toMatchObject({ first: 24, last: 7, endOk: false, starLit: false });
      expect(fits(b)).toEqual([firstStart === 1 ? [R, L, K] : [L, R, K]]);
      expect(fits(c)).toEqual([firstStart === 1 ? [K, L, R] : [K, R, L]]);
    }
  });

  it('the greeting: one letter per candle, read only by left branch, candle, right branch', () => {
    expect(LETTERS.size).toBe(24);
    expect(GREETING.replace(/ /g, '')).toHaveLength(24);
    expect(reads([L, K, R])).toBe('SCHÖNEWEIHNACHTEUCHALLEN');
    for (const r of ALL.filter((r) => (r as Part[]).join() !== [L, K, R].join())) expect(reads(r)).not.toBe(reads([L, K, R]));
    expect(reads('rows')).not.toBe(reads([L, K, R]));
    expect(judge([L, K, R], { spell: GREETING })).toMatchObject({ spellOk: true, startOk: true, endOk: true });
    expect(judge([L, R, K], { spell: GREETING })).toMatchObject({ spellOk: false, read: reads([L, R, K]) });
  });

  it('a search tree: at every candle its left branch comes earlier in the greeting, its right branch later', () => {
    const pos = new Map(order([L, K, R]).map((d, i) => [d, i]));
    const kids = children();
    for (const [d, k] of kids) {
      if (k.left) for (const x of branch(k.left)) expect(pos.get(x)!).toBeLessThan(pos.get(d)!);
      if (k.right) for (const x of branch(k.right)) expect(pos.get(x)!).toBeGreaterThan(pos.get(d)!);
    }
  });

  it('names the rules: where the candle stands decides pre-, in- or post-order', () => {
    expect(ruleKind([K, L, R])).toBe('pre');
    expect(ruleKind([R, K, L])).toBe('in');
    expect(ruleKind([R, L, K])).toBe('post');
    expect(ruleKind('rows')).toBe('rows');
  });
});
