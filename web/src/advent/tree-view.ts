/**
 * The calendar's doors drawn as a fir (the binary tree in tree.ts): a star on top, the branches from each door to its
 * children as fir twigs, the tiers of needles behind, trunk and a wooden tub with snow below. The doors themselves are
 * the calendar's buttons, laid over the drawing at the same coordinates.
 */
import { h, svg } from '../dom.ts';
import { TREE_ROWS, treeNodes, type TreeNode } from './tree.ts';

/** Drawing units: doors 20 apart, 17.5 wide, rows 27 apart. */
const W = 150;
const H = 212;
const CX = W / 2;
const PX = 20;
const PY = 27;
const S = 17.5;
const TOP = 27;

const cx = (n: Pick<TreeNode, 'x'>) => CX + n.x * PX;
const top = (row: number) => TOP + row * PY;
const f = (v: number) => Math.round(v * 10) / 10;
const pct = (v: number, of: number) => `${f((v / of) * 100 * 100) / 100}%`;

/** The drawing's size and where things are in it (drawing units), for layers laid over the tree (the Lichterkette). */
export const TREE_SIZE = { w: W, h: H } as const;
export const STAR_AT = { x: CX, y: 12 } as const;
/** A door's box: centre and half size. */
export function doorBox(day: number): { x: number; y: number; half: number } {
  const n = treeNodes().find((t) => t.day === day)!;
  return { x: cx(n), y: top(n.row) + S / 2, half: S / 2 };
}
/** A drawing point as `left`/`top` percentages of the tree. */
export const placeAt = (x: number, y: number) => `left:${pct(x, W)};top:${pct(y, H)}`;

/** The tiers of needles: out and down along each row, mirrored. */
function firOutline(): string {
  const left: string[] = [`${CX},${f(TOP - 16)}`];
  TREE_ROWS.forEach((width, r) => {
    const hw = (width * PX) / 2;
    left.push(`${f(CX - hw + 7)},${f(top(r) - 3)}`, `${f(CX - hw - 3)},${f(top(r) + S + 4)}`);
  });
  const right = left.slice(1).reverse().map((p) => {
    const [x, y] = p.split(',').map(Number);
    return `${f(2 * CX - x!)},${y}`;
  });
  return [...left, ...right].join(' ');
}

function star(x: number, y: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(`${f(x + rr * Math.cos(a))},${f(y + rr * Math.sin(a))}`);
  }
  return pts.join(' ');
}

/** The drawing behind the doors. `starLit`: the star shines (door 24 is open). */
function drawing(nodes: TreeNode[], starLit: boolean): SVGSVGElement {
  const byDay = new Map(nodes.map((n) => [n.day, n]));
  const branches = nodes
    .filter((n) => n.parent !== undefined)
    .map((n) => {
      const p = byDay.get(n.parent!)!;
      const [x1, y1, x2, y2] = [cx(p), top(p.row) + S / 2, cx(n), top(n.row) + S / 2];
      const d = `M${f(x1)} ${f(y1)} C${f(x1)} ${f(y1 + PY * 0.55)} ${f(x2)} ${f(y2 - PY * 0.55)} ${f(x2)} ${f(y2)}`;
      return `<path class="at-needles" d="${d}"/><path class="at-twig" d="${d}"/>`;
    })
    .join('');
  const bottom = top(TREE_ROWS.length - 1) + S + 4;
  return svg(`<svg class="advent-tree-art" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">
    <ellipse class="at-snow" cx="${CX}" cy="${H - 6}" rx="${W / 2 - 24}" ry="5"/>
    <rect class="at-trunk" x="${CX - 6}" y="${bottom - 4}" width="12" height="${H - 22 - bottom + 4}"/>
    <path class="at-tub" d="M${CX - 17} ${H - 22} h34 l-3 15 h-28 Z"/>
    <path class="at-tub-band" d="M${CX - 16.2} ${H - 18} h32.4 M${CX - 14.8} ${H - 11} h29.6"/>
    <polygon class="at-fir" points="${firOutline()}"/>
    <g class="at-branches">${branches}</g>
    <g class="at-star${starLit ? ' lit' : ''}"><polygon points="${star(CX, 12, 11)}"/></g>
  </svg>`);
}

/**
 * The tree: `door(day)` gives each day's button (the list items are in day order for screen readers; the drawing
 * places them).
 */
export function doorTree(
  door: (day: number) => HTMLElement,
  opts: { starLit: boolean; label: string; className?: string; extras?: readonly Node[] },
): HTMLElement {
  const nodes = treeNodes();
  const items = nodes.map((n) =>
    h(
      'li',
      {
        class: 'advent-tree-node',
        'data-row': n.row,
        'data-day': n.day,
        style: `left:${pct(cx(n) - S / 2, W)};top:${pct(top(n.row), H)};width:${pct(S, W)};height:${pct(S, H)}`,
      },
      door(n.day),
    ),
  );
  return h(
    'div',
    { class: `advent-tree${opts.className ? ` ${opts.className}` : ''}`, 'data-testid': 'advent-tree', style: `aspect-ratio:${W} / ${H}` },
    drawing(nodes, opts.starLit),
    h('ol', { class: 'advent-tree-doors', 'data-testid': 'advent-grid', 'aria-label': opts.label }, ...items),
    ...(opts.extras ?? []),
  );
}
