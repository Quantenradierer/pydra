import { describe, expect, it } from 'vitest';
import { DAYS } from './calendar.ts';
import { branch, children } from './lights.ts';
import { TREE_ROWS, treeNodes } from './tree.ts';

describe('the doors as a binary fir', () => {
  const nodes = treeNodes();
  const byDay = new Map(nodes.map((n) => [n.day, n]));

  it('has every day once, door 11 alone on top', () => {
    expect(nodes.map((n) => n.day)).toEqual(Array.from({ length: DAYS }, (_, i) => i + 1));
    expect(nodes.filter((n) => n.row === 0)).toEqual([{ day: 11, row: 0, x: 0 }]);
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

  it('the rows, left to right: 1 at the bottom left, 24 at the bottom right', () => {
    const rows = TREE_ROWS.map((_, r) => nodes.filter((n) => n.row === r).sort((a, b) => a.x - b.x).map((n) => n.day));
    expect(rows).toEqual([[11], [10, 16], [6, 15, 20], [3, 7, 12, 17, 21], [2, 5, 9, 14, 19, 23], [1, 4, 8, 13, 18, 22, 24]]);
  });

  it('the door numbers form a search tree: left branch smaller, right branch bigger at every door', () => {
    for (const [d, k] of children()) {
      if (k.left) for (const x of branch(k.left)) expect(x).toBeLessThan(d);
      if (k.right) for (const x of branch(k.right)) expect(x).toBeGreaterThan(d);
    }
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
