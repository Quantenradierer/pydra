/**
 * Die Lichterkette on the calendar's fir (the binary tree in tree.ts): a wick runs from candle to candle, and the rule
 * the player picks decides in which order. At every candle the rule says what comes first: the candle itself, its left
 * branch (everything hanging below on the left) or its right branch; the branches are laid by the same rule. Or the
 * Küster's way: row by row from the top. (In computing: pre-, in- and post-order and level order; the game never says so.)
 *
 * The wishes: where the flame must start (a candle) and where it must end (a candle, or the star: the wick's last
 * candle is 24, right under it).
 */
import { treeNodes } from './tree.ts';

export type Part = 'self' | 'left' | 'right';
/** An order of the three parts (each once), or the Küster's "row by row from the top". */
export type Rule = readonly Part[] | 'rows';

export const TOP = 24;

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

/** The candles in the order the wick passes them (all 24). */
export function order(rule: Rule): number[] {
  if (rule === 'rows') {
    const nodes = treeNodes();
    return [...nodes].sort((a, b) => a.row - b.row || a.x - b.x).map((n) => n.day);
  }
  const out: number[] = [];
  const visit = (day: number | undefined) => {
    if (day === undefined) return;
    for (const part of rule) {
      if (part === 'self') out.push(day);
      else visit(KIDS.get(day)![part]);
    }
  };
  visit(TOP);
  return out;
}

/** A complete rule: the three parts each once. */
export const isComplete = (parts: readonly Part[]): boolean => parts.length === 3 && new Set(parts).size === 3;

/** Where the flame must start (a candle; none: anywhere) and end (a candle or the star). */
export interface Wish {
  start?: number;
  end: number | 'star';
}

export interface Outcome {
  first: number;
  last: number;
  startOk: boolean;
  endOk: boolean;
  /** The last candle is the top one: its flame jumps to the star. */
  starLit: boolean;
}

export function judge(rule: Rule, wish: Wish): Outcome {
  const o = order(rule);
  const first = o[0]!;
  const last = o[o.length - 1]!;
  const starLit = last === TOP;
  return {
    first,
    last,
    startOk: wish.start === undefined || wish.start === first,
    endOk: wish.end === 'star' ? starLit : wish.end === last,
    starLit,
  };
}

/** The bottom corners, where the children can reach. */
export const BOTTOM_LEFT = 1;
export const BOTTOM_RIGHT = 7;

/**
 * The three wishes. The children stand in the corner the player's first good wick did not start from, so the second
 * wish needs the branches the other way round; the third (the Küster on the ladder) starts on top and ends with them.
 */
export function wishes(firstWinStart: number | undefined): [Wish, Wish, Wish] {
  const kids = firstWinStart === BOTTOM_RIGHT ? BOTTOM_LEFT : BOTTOM_RIGHT;
  return [{ end: 'star' }, { start: kids, end: 'star' }, { start: TOP, end: kids }];
}

/** A candle and everything hanging below it (its branch). */
export function branch(day: number): number[] {
  const kids = KIDS.get(day) ?? {};
  return [day, ...(kids.left ? branch(kids.left) : []), ...(kids.right ? branch(kids.right) : [])];
}
