/**
 * Die Lichterkette on the calendar's fir (the binary tree in tree.ts): the door numbers form a search tree, the player
 * names any number and the flame looks for it from the top candle, one branch at every candle: smaller goes left,
 * bigger goes right, until the number is found or the branch it needs is empty (then the number is not on the tree).
 * For comparison the same number is then searched one by one (linearSearch): door 1, 2, 3, … until it is found, or all
 * 24 when it is not on the tree (plain linear search; it does not use the order).
 */
import { treeNodes } from './tree.ts';

/** The top candle, right under the star (the middle number of the search tree). */
export const TOP = 11;

interface Kids {
  left?: number;
  right?: number;
}

/**
 * Left and right child of each door: of two children the one further left is the left one; a single child is left or
 * right by where it hangs (straight below counts as left).
 */
export function children(): Map<number, Kids> {
  const nodes = treeNodes();
  const out = new Map<number, Kids>(nodes.map((n) => [n.day, {}]));
  for (const p of nodes) {
    const kids = nodes.filter((c) => c.parent === p.day).sort((a, b) => a.x - b.x);
    if (kids.length === 2) out.set(p.day, { left: kids[0]!.day, right: kids[1]!.day });
    else if (kids.length === 1) out.set(p.day, kids[0]!.x > p.x ? { right: kids[0]!.day } : { left: kids[0]!.day });
  }
  return out;
}

const KIDS = children();

/** One candle the search looks at (its door number is what the search compares with), and where the search goes
 * from it ('here': found). */
export interface Look {
  day: number;
  go: 'here' | 'left' | 'right';
  /** The candle on that branch (none: the branch is empty, the number is not on the tree). */
  next?: number;
}

/** The search for a number from the top candle: smaller goes left, bigger goes right, until found or the branch is
 * empty. */
export function search(value: number): { looks: Look[]; found?: number } {
  const looks: Look[] = [];
  let day: number | undefined = TOP;
  while (day !== undefined) {
    if (value === day) {
      looks.push({ day, go: 'here' });
      return { looks, found: day };
    }
    const go: 'left' | 'right' = value < day ? 'left' : 'right';
    const next: number | undefined = KIDS.get(day)![go];
    looks.push({ day, go, ...(next === undefined ? {} : { next }) });
    day = next;
  }
  return { looks };
}

/** A candle and everything hanging below it (its branch). */
export function branch(day: number): number[] {
  const kids = KIDS.get(day) ?? {};
  return [day, ...(kids.left ? branch(kids.left) : []), ...(kids.right ? branch(kids.right) : [])];
}

/** The search one by one, in door-number order 1, 2, 3, …, 24: every candle checked until the number is found, all 24
 * when it is not on the tree. */
export function linearSearch(value: number): { looks: number[]; found?: number } {
  const looks: number[] = [];
  for (let d = 1; d <= 24; d++) {
    looks.push(d);
    if (d === value) return { looks, found: d };
  }
  return { looks };
}
