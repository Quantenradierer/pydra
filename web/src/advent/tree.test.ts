import { describe, expect, it } from 'vitest';
import { DAYS } from './calendar.ts';
import { TREE_ROWS, treeNodes } from './tree.ts';

describe('the doors as a binary fir', () => {
  const nodes = treeNodes();
  const byDay = new Map(nodes.map((n) => [n.day, n]));

  it('has every day once, door 24 alone on top', () => {
    expect(nodes.map((n) => n.day)).toEqual(Array.from({ length: DAYS }, (_, i) => i + 1));
    expect(nodes.filter((n) => n.row === 0)).toEqual([{ day: 24, row: 0, x: 0 }]);
    expect(nodes.filter((n) => n.parent === undefined)).toHaveLength(1);
  });

  it('is a fir: symmetric rows, narrow on top, each row at most twice the one above', () => {
    TREE_ROWS.forEach((w, r) => {
      const xs = nodes.filter((n) => n.row === r).map((n) => n.x);
      expect(xs).toHaveLength(w);
      expect(xs.reduce((a, b) => a + b, 0)).toBe(0);
      if (r > 0) {
        expect(w).toBeGreaterThan(TREE_ROWS[r - 1]!);
        expect(w).toBeLessThanOrEqual(2 * TREE_ROWS[r - 1]!);
      }
    });
  });

  it('grows upward: rows from the bottom hold 1 … 7, 8 … 13 and so on, left to right', () => {
    const rows = TREE_ROWS.map((_, r) => nodes.filter((n) => n.row === r).sort((a, b) => a.x - b.x).map((n) => n.day));
    expect(rows).toEqual([[24], [22, 23], [19, 20, 21], [14, 15, 16, 17, 18], [8, 9, 10, 11, 12, 13], [1, 2, 3, 4, 5, 6, 7]]);
  });

  it('is binary: at most two children, each under its parent (at most one door to the side), one row up', () => {
    for (const n of nodes) {
      expect(nodes.filter((c) => c.parent === n.day).length).toBeLessThanOrEqual(2);
      if (n.parent === undefined) continue;
      const p = byDay.get(n.parent)!;
      expect(p.row).toBe(n.row - 1);
      expect(Math.abs(p.x - n.x)).toBeLessThanOrEqual(1);
    }
  });
});
