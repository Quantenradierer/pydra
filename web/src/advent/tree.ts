/**
 * The calendar's 24 doors as a binary tree shaped like a fir: door 24 is the top node under the star, days 1 to 23 fill
 * the rows from the bottom up (left to right), so opening the calendar grows the tree upward. Every door has at most two
 * children, and each child hangs under its parent, at most one door to the side.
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
  /** Row from the top (0: door 24). */
  row: number;
  /** Across, in doors from the middle (-3 … 3; half doors on rows of even width). */
  x: number;
  /** The day of the door above it (none for the top). */
  parent?: number;
}

/** The nodes in day order (1 … 24). */
export function treeNodes(): TreeNode[] {
  // Day numbers: the bottom row is 1 … 7, the top door is the last.
  const dayAt: number[][] = [];
  for (let r = 0; r < TREE_ROWS.length; r++) {
    const width = TREE_ROWS[r]!;
    // Days count bottom-up, left to right: a row starts after all the doors below it.
    const below = TREE_ROWS.slice(r + 1).reduce((a, b) => a + b, 0);
    dayAt.push(Array.from({ length: width }, (_, i) => below + i + 1));
  }
  const nodes: TreeNode[] = [];
  TREE_ROWS.forEach((width, row) => {
    for (let i = 0; i < width; i++) {
      const parentIndex = row === 0 ? undefined : PARENTS[row - 1]![i]!;
      nodes.push({
        day: dayAt[row]![i]!,
        row,
        x: i - (width - 1) / 2,
        ...(parentIndex === undefined ? {} : { parent: dayAt[row - 1]![parentIndex]! }),
      });
    }
  });
  return nodes.sort((a, b) => a.day - b.day);
}
