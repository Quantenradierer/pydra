/**
 * Das Fadenbrett, pure part: where pins sit on a board and how a thread hangs between two of them. Used by S13
 * (portraits on a corkboard, letters as threads); T13 can seat its knights the same way (feuds as threads).
 *
 * A thread is a quadratic curve that sags a little, like wool; several threads between the same two pins fan out by
 * `lane`, and a thread from b to a bends the other way than one from a to b, so both directions stay visible.
 */

export interface Point {
  x: number;
  y: number;
}

/** A curve from `a` over the control point `c` to `b`. */
export interface Curve {
  a: Point;
  c: Point;
  b: Point;
}

/** The thread from `a` to `b`; `lane` 0, 1, 2 … fans out repeated threads; `sag` pulls the middle down. */
export function threadCurve(a: Point, b: Point, lane = 0, sag = 8): Curve {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  // To the right of the way from a to b: the other direction bends to the other side.
  const nx = -dy / len;
  const ny = dx / len;
  const bend = 7 + lane * 5;
  return {
    a,
    b,
    c: { x: (a.x + b.x) / 2 + nx * bend, y: (a.y + b.y) / 2 + ny * bend + sag },
  };
}

export function pointOn({ a, c, b }: Curve, t: number): Point {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

/** The direction of the curve at `t`, in degrees (for a small arrow along it). */
export function angleOn({ a, c, b }: Curve, t: number): number {
  const dx = 2 * (1 - t) * (c.x - a.x) + 2 * t * (b.x - c.x);
  const dy = 2 * (1 - t) * (c.y - a.y) + 2 * t * (b.y - c.y);
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}

export const pathOf = ({ a, c, b }: Curve) => `M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${c.x.toFixed(1)} ${c.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;

/**
 * `n` pins evenly on an ellipse around the board's middle, the first on top; `turn` (a fraction of a step) turns the
 * ring, e.g. 0.5 for two pins side by side on top and one in the middle of each side.
 */
export function ring(n: number, width: number, height: number, margin: { x: number; y: number }, turn = 0): Point[] {
  const rx = width / 2 - margin.x;
  const ry = height / 2 - margin.y;
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * (i + turn)) / n;
    return { x: width / 2 + rx * Math.cos(a), y: height / 2 + ry * Math.sin(a) };
  });
}

/** Keeps a pin of size w×h (centred on the point) on a board of width×height. */
export function clampTo(p: Point, width: number, height: number, w: number, h: number): Point {
  return { x: Math.min(width - w / 2, Math.max(w / 2, p.x)), y: Math.min(height - h / 2, Math.max(h / 2, p.y)) };
}
