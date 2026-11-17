/**
 * N12 "Der Löwe der Herzogin" (docs/advent-interactive.md, "Ausgeschrieben"): a picture as numbers.
 *
 * Pure rules and data, no DOM:
 * - the lion of Herzogin Kunigunde's coat of arms as simple shapes (ellipses, polygons, strokes) on a 100 × 100 field,
 *   in the court painter's version and in the ones that come back from copying by hand or from a description in words;
 * - `rasterize` turns shapes into a grid of wool colours (gold, red, black), as fine as wanted;
 * - the letter: one line per row, colours in words („Reihe 1: Gold, Gold, Rot, …“) or, with the colour table on top,
 *   as numbers („Reihe 1: 1 1 2 …“);
 * - what a letter costs: 288 squares fill a page, a scribe writes a page a day, and every weaver needs a copy.
 *
 * Run-length abbreviation („2 Gold, 5 Rot“) is not part of this door; N6's Auflösung names it (N6 plays signs for
 * frequent words).
 */

export type Wool = 'gold' | 'red' | 'black';

/** The colour table at the top of the letter: number → wool. */
export const PALETTE: readonly Wool[] = ['gold', 'red', 'black'];
export const WOOL_NAME: Record<Wool, string> = { gold: 'Gold', red: 'Rot', black: 'Schwarz' };
export const numberOf = (w: Wool) => PALETTE.indexOf(w) + 1;

export type Grid = Wool[][];

export type Point = readonly [number, number];

export type Shape =
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; rot?: number; wool: Wool }
  | { kind: 'poly'; points: readonly Point[]; wool: Wool }
  /** A thick line through the points with round ends (legs, tail). */
  | { kind: 'stroke'; points: readonly Point[]; width: number; wool: Wool };

/** The field the shapes are drawn on: 0..SIZE in both directions, y downwards. */
export const SIZE = 100;

// ------------------------------------------------------------------ the lion

/** How a lion looks: the painter's is the default; copies and descriptions change a few things. */
export interface LionLook {
  /** Size of the mane, 1 = the painter's. */
  mane: number;
  snout: 'lion' | 'cat' | 'dog';
  ears: 'lion' | 'cat' | 'dog';
  /** 3: one front leg is missing. */
  legs: 3 | 4;
  mouth: 'open' | 'wide' | 'shut';
  tongue: boolean;
  tail: 'tuft' | 'thin';
  /** How far he leans forward (degrees), the painter's 28. */
  lean: number;
  /** Looking to the right: „links“ read as heralds do, from behind the shield. */
  mirror?: boolean;
}

export const PAINTER: LionLook = { mane: 1, snout: 'lion', ears: 'lion', legs: 4, mouth: 'open', tongue: false, tail: 'tuft', lean: 28 };

const R: Wool = 'red';
const K: Wool = 'black';
const G: Wool = 'gold';

const ellipse = (cx: number, cy: number, rx: number, ry: number, wool: Wool = R, rot = 0): Shape => ({ kind: 'ellipse', cx, cy, rx, ry, rot, wool });
const stroke = (width: number, ...points: Point[]): Shape => ({ kind: 'stroke', points, width, wool: R });
const poly = (wool: Wool, ...points: Point[]): Shape => ({ kind: 'poly', points, wool });
/** Claws: three small black hooks at a paw, pointing at `deg` (0 = right, 90 = down). */
function claw(x: number, y: number, deg = 180): Shape[] {
  const out: Shape[] = [];
  for (const spread of [-38, 0, 38]) {
    const a = ((deg + spread) * Math.PI) / 180;
    const [ux, uy] = [Math.cos(a), Math.sin(a)];
    const tip: Point = [x + ux * 7, y + uy * 7];
    out.push(poly(K, [x + ux * 2 - uy * 1.8, y + uy * 2 + ux * 1.8], tip, [x + ux * 2 + uy * 1.8, y + uy * 2 - ux * 1.8]));
  }
  return out;
}
/** A thin gold line that shows the drawing inside the red (mane, thigh). */
const line = (...points: Point[]): Shape => ({ kind: 'stroke', points, width: 1.7, wool: G });

/** The mane: a disc with flames all round. */
function mane(cx: number, cy: number, r: number): Shape[] {
  const flames: Shape[] = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3;
    const b = a + Math.PI / n;
    const at = (ang: number, rad: number): Point => [cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad];
    flames.push(poly(R, at(a - 0.25, r * 0.85), at(b, r * 1.45), at(a + 0.6, r * 0.85)));
  }
  return [ellipse(cx, cy, r, r), ...flames];
}

/** The heraldic lion, rampant, looking to the left, as shapes on the 100 × 100 field (later shapes paint over earlier). */
export function lion(look: Partial<LionLook> = {}): Shape[] {
  const l = { ...PAINTER, ...look };
  const shapes: Shape[] = [];
  // Tail behind the body: up from the hip in an S, with a tuft.
  shapes.push(stroke(l.tail === 'thin' ? 3.5 : 6.5, [72, 78], [89, 66], [93, 46], [86, 29]));
  if (l.tail === 'tuft') shapes.push(...mane(85, 22, 6.5));
  // Hind legs: one stepping forward-left, one back; feet with claws.
  shapes.push(stroke(12, [58, 74], [46, 85], [32, 90]), stroke(9, [32, 90], [21, 91]), ...claw(17, 91.5, 180));
  shapes.push(stroke(12, [70, 76], [77, 87], [73, 94]), stroke(9, [73, 94], [62, 95]), ...claw(58, 95.5, 170));
  // Body, hip and chest.
  shapes.push(ellipse(57, 56, 17, 28, R, -l.lean));
  shapes.push(ellipse(65, 73, 15, 12));
  shapes.push(ellipse(47, 41, 15, 14));
  // Front legs raised to the left, claws out.
  shapes.push(stroke(11, [46, 40], [28, 42], [15, 34]), ...claw(11, 31, 215));
  if (l.legs === 4) shapes.push(stroke(11, [50, 53], [32, 62], [19, 57]), ...claw(15, 55, 190));
  // Head with mane.
  if (l.mane > 0) shapes.push(...mane(39, 25, 17 * l.mane));
  shapes.push(ellipse(29, 24, 12, 11.5));
  // Ears.
  if (l.ears === 'lion') shapes.push(poly(R, [31, 13], [35, 4], [41, 13]));
  if (l.ears === 'cat') shapes.push(poly(R, [20, 18], [21, 1], [30, 13]), poly(R, [30, 13], [39, 1], [41, 16]));
  if (l.ears === 'dog') shapes.push(stroke(8, [34, 14], [46, 21], [47, 36]));
  // Snout and mouth.
  if (l.snout === 'lion') shapes.push(ellipse(15, 28, 11, 8.5, R, 8));
  if (l.snout === 'cat') shapes.push(ellipse(19, 27, 6, 5.5));
  if (l.snout === 'dog') shapes.push(stroke(12, [24, 25], [5, 30]), ellipse(3.5, 29, 3.5, 3.5, K));
  if (l.mouth === 'open' && l.snout !== 'dog') shapes.push(poly(G, [3, 30], [19, 31], [6, 39]));
  if (l.mouth === 'wide') shapes.push(poly(G, [2, 27], [22, 30], [5, 45]));
  if (l.tongue) shapes.push(stroke(5, [12, 33], [5, 41], [3, 50]));
  // Locks of the mane and the thigh, drawn in gold.
  if (l.mane >= 0.8) shapes.push(line([44, 14], [49, 22], [47, 32]), line([39, 36], [46, 40], [54, 38]));
  shapes.push(line([55, 68], [62, 64], [70, 66]));
  // Eye.
  shapes.push(ellipse(24, 20, 3, 3, K));
  return l.mirror ? shapes.map(mirrored) : shapes;
}

function mirrored(s: Shape): Shape {
  const flip = ([x, y]: Point): Point => [SIZE - x, y];
  if (s.kind === 'ellipse') return { ...s, cx: SIZE - s.cx, rot: -(s.rot ?? 0) };
  return { ...s, points: s.points.map(flip) };
}

/** The court painter's lion: what the duchess wants on all three banners. */
export const PAINTED = lion();

/**
 * Schritt 1, the painting copied by hand along the way: Brügge copies the painter, Arras copies Brügge's, Tournai
 * copies Arras'. Every copy changes a little; in Tournai he has a dog's snout.
 */
export const HAND_COPIES: readonly Partial<LionLook>[] = [
  { mane: 0.8, lean: 20 },
  { mane: 0, snout: 'cat', ears: 'cat', tail: 'thin', mouth: 'shut', lean: 8 },
  { mane: 0, snout: 'dog', ears: 'dog', tail: 'thin', mouth: 'shut', lean: 0 },
];

/**
 * Schritt 1, the description in words: three lions, all different. Brügge's stands on three legs, Arras' sticks out
 * his tongue, and Tournai reads „nach links“ as heralds do, from behind the shield, so his lion looks to the right.
 */
export const WORD_LIONS: readonly Partial<LionLook>[] = [
  { legs: 3, lean: 10 },
  { tongue: true, mouth: 'wide', mane: 1.3, lean: 18 },
  { mirror: true, tail: 'thin', lean: 34 },
];

// ------------------------------------------------------------------ shapes → colours

function inShape(s: Shape, x: number, y: number): boolean {
  if (s.kind === 'ellipse') {
    const a = ((s.rot ?? 0) * Math.PI) / 180;
    const dx = x - s.cx;
    const dy = y - s.cy;
    const u = dx * Math.cos(a) + dy * Math.sin(a);
    const v = -dx * Math.sin(a) + dy * Math.cos(a);
    return (u / s.rx) ** 2 + (v / s.ry) ** 2 <= 1;
  }
  if (s.kind === 'poly') {
    let inside = false;
    const p = s.points;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [xi, yi] = p[i]!;
      const [xj, yj] = p[j]!;
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  const r2 = (s.width / 2) ** 2;
  for (let i = 1; i < s.points.length; i++) {
    const [ax, ay] = s.points[i - 1]!;
    const [bx, by] = s.points[i]!;
    const len2 = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len2));
    if ((x - ax - t * (bx - ax)) ** 2 + (y - ay - t * (by - ay)) ** 2 <= r2) return true;
  }
  return false;
}

/** The colour at a point of the field: the last shape that covers it, else the gold ground. */
export function colourAt(shapes: readonly Shape[], x: number, y: number): Wool {
  for (let i = shapes.length - 1; i >= 0; i--) if (inShape(shapes[i]!, x, y)) return shapes[i]!.wool;
  return 'gold';
}

/**
 * The shapes as an n × n grid: each square looks at 5 × 5 points inside it and takes the colour that covers most;
 * black counts three times, so eye and claws do not vanish in a coarse grid.
 */
export function rasterize(shapes: readonly Shape[], n: number, samples = 5): Grid {
  const cell = SIZE / n;
  return Array.from({ length: n }, (_, row) =>
    Array.from({ length: n }, (_, col) => {
      const count: Record<Wool, number> = { gold: 0, red: 0, black: 0 };
      for (let i = 0; i < samples; i++)
        for (let j = 0; j < samples; j++) count[colourAt(shapes, (col + (j + 0.5) / samples) * cell, (row + (i + 0.5) / samples) * cell)]++;
      const black = count.black * 3;
      if (black >= count.red && black >= count.gold) return 'black';
      return count.red >= count.gold ? 'red' : 'gold';
    }),
  );
}

/**
 * The painter's lion at 12 squares a row, drawn square by square by the court painter: a mechanical rasterization at
 * 12 loses the open jaw and the gaps between the legs, so the coarse grid is drawn by hand (`.` gold, `R` red, `K`
 * black). It agrees with `rasterize(PAINTED, 12)` on two squares of three (a unit test checks it).
 */
export const LION_12: Grid = `
..R.R.R.....
.RRRRRRR..R.
RRKRRRRR.RRR
.....RRR..R.
RRR.RRRR..R.
..RRRRRR..R.
K.RRRRRR..R.
.RRRRRRRRR..
K..RRRRRR...
...RRR.RR...
.KRRR...RR..
........RRK.`
  .trim()
  .split('\n')
  .map((line) => [...line].map((c): Wool => (c === 'R' ? 'red' : c === 'K' ? 'black' : 'gold')));

const RASTER = new Map<number, Grid>([[12, LION_12]]);
/** The painter's lion at a fineness: by hand at 12, else rasterized (computed once). */
export function painterGrid(n: number): Grid {
  let g = RASTER.get(n);
  if (!g) RASTER.set(n, (g = rasterize(PAINTED, n)));
  return g;
}

/** A plain gold grid (nothing painted yet). */
export const blank = (n: number): Grid => Array.from({ length: n }, () => Array.from({ length: n }, (): Wool => 'gold'));

export const sameGrid = (a: Grid, b: Grid) => a.length === b.length && a.every((row, i) => row.length === b[i]!.length && row.every((w, j) => w === b[i]![j]));

/** How many squares two grids of the same size share. */
export const agreement = (a: Grid, b: Grid) => a.reduce((n, row, i) => n + row.filter((w, j) => w === b[i]?.[j]).length, 0);

// ------------------------------------------------------------------ the letter

/** In words, with the colours described more closely (Schritt 2's first idea), or in numbers with the colour table. */
export type Writing = 'words' | 'described' | 'numbers';

/** The colours described more closely: every weaver thinks of other honey, other cherries. */
export const DESCRIBED: Record<Wool, string> = { gold: 'Gold wie Honig', red: 'dunkles Rot wie Kirschen', black: 'Schwarz wie Pech' };

/** One row of the letter: „Reihe 1: Gold, Gold, Rot“ in words, „Reihe 1: 1 1 2“ in numbers. */
export function letterLine(grid: Grid, row: number, writing: Writing): string {
  const cells = grid[row]!;
  const names = writing === 'described' ? DESCRIBED : WOOL_NAME;
  const body = writing === 'numbers' ? cells.map(numberOf).join(' ') : cells.map((w) => names[w]).join(', ');
  return `Reihe ${row + 1}: ${body}`;
}

export const letter = (grid: Grid, writing: Writing): string[] => grid.map((_, i) => letterLine(grid, i, writing));

/** The colour table on top of the letter in numbers: „1 = Gold“ (with a real thread beside it in the game). */
export const paletteLines = (): string[] => PALETTE.map((w, i) => `${i + 1} = ${WOOL_NAME[w]}`);

/** Reads a letter in numbers back into a grid, as the weaver does: he needs nothing but the numbers. */
export function readLetter(lines: readonly string[]): Grid {
  return lines.map((line) =>
    line
      .replace(/^Reihe \d+:\s*/, '')
      .split(/\s+/)
      .filter(Boolean)
      .map((n) => {
        const w = PALETTE[Number(n) - 1];
        if (!w) throw new Error(`not a colour number: ${n}`);
        return w;
      }),
  );
}

// ------------------------------------------------------------------ how fine, and what it costs

/** The fineness the duchess can pick: squares per row. */
export const FINENESS = [12, 24, 48] as const;
export type Fineness = (typeof FINENESS)[number];

/** A page of the letter holds 288 squares (24 rows of 12). */
export const SQUARES_PER_PAGE = 288;
/** A scribe writes one page a day. */
export const PAGES_PER_DAY = 1;
/** Every weaver (Brügge, Arras, Tournai) needs his own copy. */
export const COPIES = 3;
export const WEAVERS = ['Brügge', 'Arras', 'Tournai'] as const;

export const squares = (n: number) => n * n;
export const pages = (n: number) => squares(n) / SQUARES_PER_PAGE;
/** Days the scribes sit over the copies for all three weavers. */
export const scribeDays = (n: number) => (pages(n) * COPIES) / PAGES_PER_DAY;

/** "eine halbe Seite", "2 Seiten", "8 Seiten". */
export function pagesText(n: number): string {
  const p = pages(n);
  if (p === 0.5) return 'eine halbe Seite';
  if (p === 1) return 'eine Seite';
  return `${p.toLocaleString('de-DE')} Seiten`;
}

/** "anderthalb Tage", "6 Tage", "24 Tage". */
export function daysText(n: number): string {
  const d = scribeDays(n);
  if (d === 1.5) return 'anderthalb Tage';
  return `${d.toLocaleString('de-DE')} Tage`;
}

/**
 * Seen from the back of the chapel, how many squares per row the eye can still tell apart. A banner finer than this
 * looks just the same from there (24 and 48 do), a coarser one looks like building blocks (12).
 */
export const SEEN_FROM_THE_DOOR = 24;
export const looksBlockyFromTheDoor = (n: number) => n < SEEN_FROM_THE_DOOR;
/** Two fineness look the same from the door when both are at least as fine as the eye can tell. */
export const lookAlikeFromTheDoor = (a: number, b: number) => Math.min(a, SEEN_FROM_THE_DOOR) === Math.min(b, SEEN_FROM_THE_DOOR);

/**
 * The messenger rides off a week after the order: by then the three copies must be written (Schritt 3's second goal,
 * beside a fine lion from the chapel door). 12 and 24 are in time, 48 is not.
 */
export const MESSENGER_DAY = 7;
export const inTime = (n: number) => scribeDays(n) <= MESSENGER_DAY;

/** What the duchess says to a fineness after the scribes are done; only 24 is right. */
export type Verdict = 'blocks' | 'right' | 'too-slow';
export function verdict(n: Fineness): Verdict {
  if (looksBlockyFromTheDoor(n)) return 'blocks';
  // Three weeks of copying for a lion nobody can tell from the 24 one at the chapel door.
  return lookAlikeFromTheDoor(n, SEEN_FROM_THE_DOOR) && n > SEEN_FROM_THE_DOOR ? 'too-slow' : 'right';
}

// ------------------------------------------------------------------ Schritt 2: what goes wrong without the colour table

/** The reds three weavers take for „dunkles Rot wie Kirschen“: each thinks of other cherries. */
export const CHERRY_REDS = ['#b3201c', '#7a1030', '#d8405e'] as const;

/**
 * Three translators, three versions: Brügge's is right; Arras' translator writes „jaune“ (yellow) for Gold; Tournai's
 * leaves out a row, so everything below it slips up by one. Returns the grid each weaver weaves and the gold he uses.
 */
export function translated(grid: Grid): { grid: Grid; gold: 'gold' | 'yellow' }[] {
  const skipped = Math.floor(grid.length / 2);
  const tournai = [...grid.slice(0, skipped), ...grid.slice(skipped + 1), grid[grid.length - 1]!.map((): Wool => 'gold')];
  return [
    { grid, gold: 'gold' },
    { grid, gold: 'yellow' },
    { grid: tournai, gold: 'gold' },
  ];
}
