/**
 * Die Lichterkette on the calendar's fir (the binary tree in tree.ts): a wick runs from candle to candle, and the rule
 * the player picks decides in which order. At every candle the rule says what comes first: the candle itself, its left
 * branch (everything hanging below on the left) or its right branch; the branches are laid by the same rule. Or the
 * Küster's way: row by row from the top. In computing: pre-, in- and post-order (depth first) and level order (breadth
 * first); the game names them only in "Was steckt dahinter?" after a wish.
 *
 * The wishes: where the flame must start (a candle) and where it must end (a candle, or the star: the wick's last
 * candle is 24, right under it), or which greeting the letters on the candles must read along the wick.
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

/** Where the flame must start (a candle; none: anywhere) and end (a candle or the star; none: anywhere), or what the
 * letters on the candles must read along the wick. */
export interface Wish {
  start?: number;
  end?: number | 'star';
  spell?: string;
}

/**
 * The children's greeting, one letter per candle. They hung it the way one reads: what comes earlier in the greeting
 * hangs further left. At every candle the letters of its left branch come before its own, those of its right branch
 * after it (a search tree, ordered by place in the greeting), so only "left branch, candle, right branch" reads it.
 */
export const GREETING = 'SCHÖNE WEIHNACHT EUCH ALLEN';
export const LETTERS: ReadonlyMap<number, string> = new Map([
  [1, 'S'], [8, 'C'], [14, 'H'], [2, 'Ö'], [9, 'N'], [19, 'E'], [15, 'W'], [3, 'E'], [10, 'I'], [22, 'H'], [24, 'N'], [16, 'A'],
  [4, 'C'], [11, 'H'], [20, 'T'], [23, 'E'], [17, 'U'], [5, 'C'], [12, 'H'], [21, 'A'], [18, 'L'], [6, 'L'], [13, 'E'], [7, 'N'],
]);
/** What the letters read along a rule's wick. */
export const reads = (rule: Rule): string => order(rule).map((d) => LETTERS.get(d)!).join('');

export interface Outcome {
  first: number;
  last: number;
  startOk: boolean;
  endOk: boolean;
  /** The last candle is the top one: its flame jumps to the star. */
  starLit: boolean;
  /** The letters along the wick (all 24). */
  read: string;
  spellOk: boolean;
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
    endOk: wish.end === undefined || (wish.end === 'star' ? starLit : wish.end === last),
    starLit,
    read: reads(rule),
    spellOk: wish.spell === undefined || reads(rule) === wish.spell.replace(/ /g, ''),
  };
}

/** The bottom corners, where the children can reach. */
export const BOTTOM_LEFT = 1;
export const BOTTOM_RIGHT = 7;

export type Wishes = [Wish, Wish, Wish, Wish];

/**
 * The four wishes. The star lights only when everything below it burns (both branches before the candle). The
 * children stand in the corner the player's first good wick did not start from, so the second wish needs the branches
 * the other way round. The Küster on the ladder: every candle passes its light on to its branches (the candle before
 * them), ending with the children. Then the children's greeting (left branch, candle, right branch).
 */
export function wishes(firstWinStart: number | undefined): Wishes {
  const kids = firstWinStart === BOTTOM_RIGHT ? BOTTOM_LEFT : BOTTOM_RIGHT;
  return [{ end: 'star' }, { start: kids, end: 'star' }, { start: TOP, end: kids }, { spell: GREETING }];
}

/** A rule's name in computing (for "Was steckt dahinter?"). */
export function ruleKind(rule: Rule): 'pre' | 'in' | 'post' | 'rows' {
  if (rule === 'rows') return 'rows';
  const i = rule.indexOf('self');
  return i === 0 ? 'pre' : i === 1 ? 'in' : 'post';
}

/** A candle and everything hanging below it (its branch). */
export function branch(day: number): number[] {
  const kids = KIDS.get(day) ?? {};
  return [day, ...(kids.left ? branch(kids.left) : []), ...(kids.right ? branch(kids.right) : [])];
}
