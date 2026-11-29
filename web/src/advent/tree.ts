/**
 * The calendar's 24 doors as a binary tree shaped like a fir. The door numbers form a search tree: at every door the
 * doors on its left branch have smaller numbers and those on its right branch bigger ones, so reading "left branch,
 * door, right branch" gives 1 … 24. The middle number (11) sits on top under the star, 1 at the bottom left and 24 at the
 * bottom right. Every door has at most two children, and each child hangs under its parent, at most one door to the
 * side.
 */

/** Doors per row, from the top: narrow at the top, wider downward, every row at most twice the one above. */
export const TREE_ROWS: readonly number[] = [1, 2, 3, 5, 6, 7];

/**
 * For each row below the top, the parent (index in the row above) of each door, left to right. The rows alternate
 * which side gets the second child, so the branches look balanced although the doors cannot all pair up evenly.
 */
const PARENTS: readonly (readonly number[])[] = [
  [0, 0],
  [0, 1, 1],
  [0, 0, 1, 2, 2],
  [0, 0, 1, 2, 3, 4],
  [0, 1, 2, 3, 4, 5, 5],
];

export interface TreeNode {
  day: number;
  /** Row from the top (0: the top door, 11). */
  row: number;
  /** Across, in doors from the middle (-3 … 3; half doors on rows of even width). */
  x: number;
  /** The day of the door above it (none for the top). */
  parent?: number;
}

/** The nodes in day order (1 … 24). */
export function treeNodes(): TreeNode[] {
  // Positions row by row from the top, with the index of the parent position.
  const pos: { row: number; x: number; parent?: number }[] = [];
  let rowStart = 0;
  TREE_ROWS.forEach((width, row) => {
    const above = rowStart - (TREE_ROWS[row - 1] ?? 0);
    for (let i = 0; i < width; i++) {
      const p = row === 0 ? undefined : above + PARENTS[row - 1]![i]!;
      pos.push({ row, x: i - (width - 1) / 2, ...(p === undefined ? {} : { parent: p }) });
    }
    rowStart += width;
  });
  // Day numbers: in-order (left branch, door, right branch) counts 1 … 24. Of two children the one further left is the
  // left one; a single child is left or right by where it hangs (straight below counts as left).
  const dayAt: number[] = [];
  let next = 1;
  const visit = (i: number) => {
    const p = pos[i]!;
    const kids = pos.map((c, j) => ({ c, j })).filter(({ c }) => c.parent === i).sort((a, b) => a.c.x - b.c.x);
    const left = kids.length === 2 || (kids.length === 1 && kids[0]!.c.x <= p.x) ? kids[0]!.j : undefined;
    const right = kids.length === 2 ? kids[1]!.j : kids.length === 1 && left === undefined ? kids[0]!.j : undefined;
    if (left !== undefined) visit(left);
    dayAt[i] = next++;
    if (right !== undefined) visit(right);
  };
  visit(0);
  return pos
    .map((p, i) => ({ day: dayAt[i]!, row: p.row, x: p.x, ...(p.parent === undefined ? {} : { parent: dayAt[p.parent]! }) }))
    .sort((a, b) => a.day - b.day);
}
