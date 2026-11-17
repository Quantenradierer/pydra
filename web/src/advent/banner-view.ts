/**
 * N12 "Der Löwe der Herzogin" in the browser; rules and the lion in banner.ts.
 *
 * The workshop scene: on top the duchess with her court painter's coat of arms on an easel and what she says; below
 * it the road with the messenger; at the bottom three looms (Brügge, Arras, Tournai) on which the banners come up row
 * by row, a shuttle running across. Weavers speak in bubbles over their looms.
 *
 * - sendGame (Schritt 1): how to send the lion (the painting copied from town to town, a description in words, a
 *   letter that names the colour of every square); each choice rides and is woven, the duchess judges the three banners.
 * - paintGame (Schritt 2): paint the lion square by square on a 12 × 12 grid over the painter's picture; the letter
 *   writes itself below („Reihe 1: Gold, Gold, Rot, …“), an apprentice can fill in the rest. Sent off, Arras asks which
 *   red and Tournai understands no German; the colour table with real threads turns the letter into numbers.
 * - finenessGame (Schritt 3): 12, 24 or 48 squares a row; the banner up close or from the chapel door, the letter's
 *   pages and the scribes' days; only 24 × 24 is ordered: the scribes write six days and three equal lions are woven.
 */
import { h, svg } from '../dom.ts';
import type { PlayContext, PlayWidget } from './door.ts';
import {
  agreement,
  blank,
  CHERRY_REDS,
  daysText,
  FINENESS,
  HAND_COPIES,
  inTime,
  letterLine,
  looksBlockyFromTheDoor,
  MESSENGER_DAY,
  lion,
  PAINTED,
  PALETTE,
  pagesText,
  painterGrid,
  rasterize,
  scribeDays,
  squares,
  translated,
  verdict,
  WEAVERS,
  WOOL_NAME,
  WORD_LIONS,
  type Fineness,
  type Grid,
  type Shape,
  type Wool,
  type Writing,
} from './banner.ts';

const NS = 'http://www.w3.org/2000/svg';
const LETTERS = 'ABCD';

/** The colours of the wool; a picture, so the same in both themes. */
export interface Dyes {
  gold: string;
  red: string;
  black: string;
}
const DYES: Dyes = { gold: '#e0ae35', red: '#b8261e', black: '#1d1a17' };
const YELLOW = '#f2e256';

/** What the player painted in Schritt 2; Schritt 3 starts from it. */
export const workshop: { painted?: Grid } = {};


// ------------------------------------------------------------------ timing

/** Timers that stop when the widget goes; `hurry` makes everything after it five times as fast. */
function pacer(reduced: boolean) {
  let alive = true;
  let factor = 1;
  const timers = new Set<number>();
  return {
    wait(ms: number): Promise<void> {
      if (!alive) return new Promise(() => {});
      const d = reduced ? 0 : ms * factor;
      return new Promise((resolve) => {
        const t = window.setTimeout(() => {
          timers.delete(t);
          if (alive) resolve();
        }, d);
        timers.add(t);
      });
    },
    ms: (ms: number) => (reduced ? 0 : ms * factor),
    hurry() {
      factor = 0.2;
    },
    calm() {
      factor = 1;
    },
    get hurried() {
      return factor < 1;
    },
    dispose() {
      alive = false;
      for (const t of timers) clearTimeout(t);
    },
  };
}
type Pacer = ReturnType<typeof pacer>;

// ------------------------------------------------------------------ drawing lions

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

/** The shapes as a smooth picture on a 100 × 100 field (the court painter's lion). */
function shapesInto(g: SVGGElement, shapes: readonly Shape[], dyes: Dyes = DYES) {
  g.append(el('rect', { width: 100, height: 100, fill: dyes.gold }));
  for (const s of shapes) {
    const fill = dyes[s.wool];
    if (s.kind === 'ellipse') g.append(el('ellipse', { cx: s.cx, cy: s.cy, rx: s.rx, ry: s.ry, transform: `rotate(${s.rot ?? 0} ${s.cx} ${s.cy})`, fill }));
    else if (s.kind === 'poly') g.append(el('polygon', { points: s.points.map((p) => p.join(',')).join(' '), fill }));
    else g.append(el('polyline', { points: s.points.map((p) => p.join(',')).join(' '), fill: 'none', stroke: fill, 'stroke-width': s.width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  }
}

/** The painting on the easel: the lion on a gold shield in a frame. */
function painting(shapes: readonly Shape[] = PAINTED, framed = true): SVGSVGElement {
  const s = el('svg', { viewBox: framed ? '-8 -8 116 116' : '0 0 100 100', class: 'n12-painting', 'aria-hidden': 'true', preserveAspectRatio: 'none' });
  if (framed) s.append(el('rect', { x: -8, y: -8, width: 116, height: 116, rx: 3, class: 'n12-frame' }));
  const g = el('g', {});
  shapesInto(g, shapes);
  s.append(g);
  return s;
}

/** One row of a grid as rects, neighbours of the same colour drawn as one (only for drawing). */
function rowInto(g: SVGGElement, row: readonly Wool[], y: number, dyes: Dyes) {
  let x = 0;
  while (x < row.length) {
    let end = x + 1;
    while (end < row.length && row[end] === row[x]) end++;
    // A hair wider than the cells, so no seam shows between two runs.
    g.append(el('rect', { x, y, width: end - x + 0.04, height: 1.04, fill: dyes[row[x]!] }));
    x = end;
  }
}

/** A whole woven banner as an SVG, `size` units wide, for the close-up and the chapel. */
function bannerSvg(grid: Grid, cls: string, dyes: Dyes = DYES): SVGSVGElement {
  const n = grid.length;
  const s = el('svg', { viewBox: `0 0 ${n} ${n}`, class: cls, 'shape-rendering': 'crispEdges', 'aria-hidden': 'true', preserveAspectRatio: 'none' });
  const g = el('g', {});
  grid.forEach((row, y) => rowInto(g, row, y, dyes));
  s.append(g);
  return s;
}

// ------------------------------------------------------------------ the duchess

export type DuchessMood = 'calm' | 'happy' | 'frown' | 'cross';

const DUCHESS = `<svg class="n12-duchess-art" viewBox="0 0 60 84" aria-hidden="true">
  <path class="n12-veil" d="M17 18 Q14 40 10 60 L50 60 Q46 40 43 18Z"/>
  <path class="n12-gown" d="M30 34 Q14 40 8 84 H52 Q46 40 30 34Z"/>
  <path class="n12-gown-trim" d="M30 34 L30 84 M20 50 Q30 54 40 50"/>
  <circle class="n12-skin" cx="30" cy="24" r="10"/>
  <path class="n12-crown" d="M19 16 L21 7 L25 12 L30 4 L35 12 L39 7 L41 16Z"/>
  <circle class="n12-gem" cx="30" cy="12" r="1.6"/>
  <g class="n12-face">
    <circle class="n12-eye" cx="26" cy="23" r="1.2"/><circle class="n12-eye" cx="34" cy="23" r="1.2"/>
    <path class="n12-brow n12-brow-frown" d="M23 19.5 L28 21 M37 19.5 L32 21"/>
    <path class="n12-nose n12-nose-up" d="M29 26 Q30 27.5 31.5 26"/>
    <path class="n12-mouth n12-mouth-calm" d="M27 29.5 H33"/>
    <path class="n12-mouth n12-mouth-happy" d="M26 28.5 Q30 32.5 34 28.5"/>
    <path class="n12-mouth n12-mouth-frown" d="M26.5 30.5 Q30 28 33.5 30.5"/>
    <path class="n12-mouth n12-mouth-cross" d="M26 31 Q30 27 34 31"/>
  </g>
  <path class="n12-hand" d="M42 52 q6 -2 8 -8"/>
</svg>`;

// ------------------------------------------------------------------ the messenger

export type Carry = 'painting' | 'scroll' | 'letter' | 'threads';

const RIDER = `<g class="n12-rider">
  <g class="n12-horse">
    <path class="n12-horse-body" d="M-11 -6 Q-12 -12 -4 -12 H6 L10 -18 L15 -16 L12 -10 Q12 -5 8 -5Z"/>
    <path class="n12-horse-legs" d="M-9 -6 L-10 0 M-5 -6 L-4 0 M4 -6 L3 0 M8 -6 L9 0"/>
    <path class="n12-horse-tail" d="M-11 -10 Q-16 -8 -15 -3"/>
  </g>
  <circle class="n12-rider-head" cx="0" cy="-20" r="2.6"/>
  <path class="n12-rider-body" d="M0 -17.5 V-12 M-3 -14 L1 -15"/>
  <g class="n12-carry" transform="translate(-6 -22)"></g>
</g>`;

const CARRY: Record<Carry, string> = {
  painting: '<rect x="-4" y="-5" width="8" height="8" rx="0.5" fill="#7a3b22"/><rect x="-3" y="-4" width="6" height="6" fill="#e0ae35"/><circle cx="0" cy="-1" r="1.8" fill="#b8261e"/>',
  scroll: '<rect x="-4" y="-4" width="8" height="6" fill="#f3e7c4" stroke="#8a6a3a" stroke-width="0.6"/><path d="M-3 -2 H3 M-3 0 H2" stroke="#6b4a2a" stroke-width="0.5"/>',
  letter: '<rect x="-4.5" y="-4" width="9" height="6.5" fill="#f3e7c4" stroke="#8a6a3a" stroke-width="0.6"/><path d="M-4.5 -4 L0 -0.5 L4.5 -4" fill="none" stroke="#8a6a3a" stroke-width="0.6"/><circle cx="0" cy="0" r="1.4" fill="#b8261e"/>',
  threads:
    '<rect x="-4.5" y="-4" width="9" height="6.5" fill="#f3e7c4" stroke="#8a6a3a" stroke-width="0.6"/><path d="M-3 -2.5 V1.5" stroke="#e0ae35" stroke-width="1.4"/><path d="M0 -2.5 V1.5" stroke="#b8261e" stroke-width="1.4"/><path d="M3 -2.5 V1.5" stroke="#1d1a17" stroke-width="1.4"/>',
};

/** Where the rider stands on the road: at the duchess, or at a loom (centres of three equal columns of 360). */
const ROAD_X = [60, 180, 300];
const START_X = 18;

// ------------------------------------------------------------------ the workshop scene

export type Bubble = { text: string; mood?: 'good' | 'bad'; extra?: Node };

export interface LoomLook {
  dyes?: Partial<Dyes>;
}

export interface Workshop {
  root: HTMLElement;
  /** What the duchess says (a line beside her; empty to clear) and how she looks. */
  say(text: string, mood?: DuchessMood): void;
  /** What stands on the easel: her painting, or anything else (the letter in Schritt 2). */
  easel(node: Node): void;
  /** The messenger rides to a loom (0-2) or back to the duchess ('home'), carrying something. */
  ride(to: number | 'home', carry?: Carry): Promise<void>;
  /** A loom weaves a grid, row by row, in about `ms`. */
  weave(i: number, grid: Grid, look?: LoomLook, ms?: number): Promise<void>;
  /** Shows a finished banner at once. */
  show(i: number, grid: Grid, look?: LoomLook): void;
  /** Something on a loom instead of a banner (Arras' twelve reds), or nothing. */
  hold(i: number, node: Node | undefined): void;
  /** A weaver speaks; the other weavers fall silent (one bubble at a time). */
  bubble(i: number, b: Bubble | undefined): void;
  /** Every weaver falls silent. */
  hush(): void;
  /**
   * The marks between the looms ("?", "=", "≠"): the goal is three equal banners. `judge` compares neighbouring
   * looms one pair after the other (an empty loom is never equal).
   */
  judge(): Promise<void>;
  glow(on: boolean): void;
  /** Empty looms, no bubbles, the rider at home. */
  reset(): void;
}

const LOOM = `<svg class="n12-loom-art" viewBox="0 0 110 118" aria-hidden="true">
  <rect class="n12-wood" x="4" y="2" width="7" height="114" rx="2"/>
  <rect class="n12-wood" x="99" y="2" width="7" height="114" rx="2"/>
  <rect class="n12-beam" x="0" y="6" width="110" height="8" rx="3"/>
  <g class="n12-warp"></g>
  <g class="n12-cloth" transform="translate(15 15) scale(80)" shape-rendering="crispEdges"></g>
  <g class="n12-held"></g>
  <g class="n12-shuttle"><path d="M-9 0 Q-5 -3 0 -3 Q5 -3 9 0 Q5 3 0 3 Q-5 3 -9 0Z"/><path class="n12-shuttle-thread" d="M0 0 H-14"/></g>
  <rect class="n12-beam" x="0" y="96" width="110" height="8" rx="3"/>
  <path class="n12-wood" d="M8 116 h12 M90 116 h12"/>
</svg>`;

export function createWorkshop(pace: Pacer, opts: { label?: string; court?: boolean } = {}): Workshop {
  const duchessArt = svg(DUCHESS);
  const speech = h('p', { class: 'n12-say', 'data-testid': opts.court === false ? undefined : 'n12-say', 'aria-live': 'polite', hidden: true });
  const easelBox = h('div', { class: 'n12-easel' }, painting());
  const duchess = h('div', { class: 'n12-duchess', 'data-mood': 'calm' }, duchessArt);
  const court = h('div', { class: 'n12-court' }, duchess, easelBox, speech);
  court.hidden = opts.court === false;

  const road = svg(`<svg class="n12-road" viewBox="0 0 360 30" aria-hidden="true">
    <path class="n12-road-path" d="M0 26 Q 90 20 180 25 T 360 24"/>
    <path class="n12-road-dash" d="M0 26 Q 90 20 180 25 T 360 24"/>
    <g class="n12-rider-move" style="transform: translateX(${START_X}px)">${RIDER}</g>
  </svg>`);
  const riderMove = road.querySelector<SVGGElement>('.n12-rider-move')!;
  const carryG = road.querySelector<SVGGElement>('.n12-carry')!;
  const rider = road.querySelector<SVGGElement>('.n12-rider')!;
  let riderX = START_X;

  const looms = WEAVERS.map((name, i) => {
    const art = svg(LOOM);
    const warp = art.querySelector<SVGGElement>('.n12-warp')!;
    for (let x = 16; x <= 94; x += 4) warp.append(el('line', { x1: x, y1: 14, x2: x, y2: 96 }));
    const bubble = h('div', { class: 'n12-bubble', 'data-testid': `n12-bubble-${i}`, hidden: true });
    const root = h('div', { class: 'n12-loom', 'data-testid': `n12-loom-${i}`, 'data-rows': '0' }, bubble, art, h('div', { class: 'n12-loom-name' }, name));
    return {
      root,
      bubble,
      cloth: art.querySelector<SVGGElement>('.n12-cloth')!,
      held: art.querySelector<SVGGElement>('.n12-held')!,
      shuttle: art.querySelector<SVGGElement>('.n12-shuttle')!,
      run: 0,
    };
  });
  const marks = [0, 1].map((k) =>
    h('span', { class: 'n12-same', 'data-testid': `n12-same-${k}`, 'data-state': 'open', style: `left:${((k + 1) * 100) / 3}%`, 'aria-hidden': 'true' }, '?'),
  );
  const setMark = (k: number, state: 'open' | 'eq' | 'ne') => {
    const m = marks[k]!;
    m.dataset.state = state;
    m.textContent = state === 'open' ? '?' : state === 'eq' ? '=' : '≠';
    m.classList.remove('n12-pop');
    if (state !== 'open') {
      void m.offsetWidth;
      m.classList.add('n12-pop');
    }
  };
  const loomRow = h('div', { class: 'n12-looms' }, ...looms.map((l) => l.root), ...marks);
  const root = h('div', { class: 'n12-scene', 'data-testid': 'n12-scene', role: 'img', 'aria-label': opts.label ?? 'Die Herzogin, der Weg der Boten und drei Webstühle in Brügge, Arras und Tournai' }, court, road, loomRow);

  const dyesOf = (look?: LoomLook): Dyes => ({ ...DYES, ...look?.dyes });

  const clear = (i: number) => {
    const l = looms[i]!;
    l.run++;
    l.cloth.replaceChildren();
    l.cloth.removeAttribute('transform');
    l.cloth.setAttribute('transform', 'translate(15 15) scale(80)');
    l.held.replaceChildren();
    l.shuttle.style.opacity = '0';
    l.root.dataset.rows = '0';
    l.root.dataset.grid = '';
  };

  const ws: Workshop = {
    root,
    say(text, mood) {
      speech.hidden = !text;
      speech.textContent = text;
      if (mood) duchess.dataset.mood = mood;
      speech.classList.remove('n12-pop');
      void speech.offsetWidth;
      speech.classList.add('n12-pop');
    },
    easel(node) {
      easelBox.replaceChildren(node);
    },
    async ride(to, carry) {
      carryG.innerHTML = carry ? CARRY[carry] : '';
      const x = to === 'home' ? START_X : ROAD_X[to]!;
      rider.classList.toggle('n12-back', x < riderX);
      const d = pace.ms(250 + Math.abs(x - riderX) * 6);
      riderMove.style.transition = d ? `transform ${d}ms ease-in-out` : 'none';
      riderMove.style.transform = `translateX(${x}px)`;
      root.classList.toggle('n12-riding', d > 0);
      riderX = x;
      await pace.wait(d + 50);
      root.classList.remove('n12-riding');
    },
    async weave(i, grid, look, ms = 1600) {
      const l = looms[i]!;
      clear(i);
      const run = l.run;
      const n = grid.length;
      const dyes = dyesOf(look);
      l.cloth.setAttribute('transform', `translate(15 15) scale(${80 / n})`);
      l.shuttle.style.opacity = '1';
      const per = ms / n;
      for (let y = 0; y < n; y++) {
        if (l.run !== run) return;
        const g = el('g', {});
        rowInto(g, grid[y]!, y, dyes);
        l.cloth.append(g);
        const sy = 15 + ((y + 1) * 80) / n;
        l.shuttle.setAttribute('transform', `translate(${y % 2 ? 22 : 88} ${sy})${y % 2 ? '' : ' scale(-1 1)'}`);
        l.root.dataset.rows = String(y + 1);
        if (per > 0) await pace.wait(per);
      }
      if (l.run !== run) return;
      l.shuttle.style.opacity = '0';
      l.root.dataset.grid = gridKey(grid, look);
    },
    show(i, grid, look) {
      const l = looms[i]!;
      clear(i);
      const n = grid.length;
      l.cloth.setAttribute('transform', `translate(15 15) scale(${80 / n})`);
      const g = el('g', {});
      const dyes = dyesOf(look);
      grid.forEach((row, y) => rowInto(g, row, y, dyes));
      l.cloth.append(g);
      l.root.dataset.rows = String(n);
      l.root.dataset.grid = gridKey(grid, look);
    },
    hold(i, node) {
      const l = looms[i]!;
      clear(i);
      if (node) l.held.append(node);
    },
    bubble(i, b) {
      const l = looms[i]!;
      if (b) looms.forEach((o, j) => j !== i && (o.bubble.hidden = true));
      l.bubble.hidden = !b;
      l.bubble.className = `n12-bubble${b?.mood ? ` n12-bubble-${b.mood}` : ''}`;
      l.bubble.replaceChildren(...(b ? [h('span', {}, b.text), ...(b.extra ? [b.extra] : [])] : []));
      if (b) {
        void l.bubble.offsetWidth;
        l.bubble.classList.add('n12-pop');
      }
    },
    hush() {
      for (const l of looms) l.bubble.hidden = true;
    },
    async judge() {
      for (const k of [0, 1]) {
        const a = looms[k]!.root.dataset.grid;
        const b = looms[k + 1]!.root.dataset.grid;
        setMark(k, a && a === b ? 'eq' : 'ne');
        await pace.wait(450);
      }
    },
    glow(on) {
      root.classList.toggle('n12-glow', on);
    },
    reset() {
      looms.forEach((_, i) => {
        clear(i);
        ws.bubble(i, undefined);
      });
      setMark(0, 'open');
      setMark(1, 'open');
      ws.glow(false);
      riderMove.style.transition = 'none';
      riderMove.style.transform = `translateX(${START_X}px)`;
      riderX = START_X;
      carryG.innerHTML = '';
    },
  };
  return ws;
}

/** A short fingerprint of what a loom shows, so tests (and the eye) can compare banners. */
function gridKey(grid: Grid, look?: LoomLook): string {
  let hash = 0;
  const text = grid.map((r) => r.map((w) => w[0]).join('')).join('/') + JSON.stringify(look?.dyes ?? {});
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return `${grid.length}:${hash.toString(36)}`;
}

/** Twelve skeins of red wool, all a bit different, hung on Arras' loom: which one is „Rot“? */
const TWELVE_REDS = ['#7a1030', '#8f1d1d', '#a3151f', '#b3201c', '#c0392b', '#cc3344', '#d8405e', '#9e2b25', '#b8263f', '#e0533a', '#6e1a1a', '#c2185b'];
function skeinsArt(): SVGGElement {
  const g = el('g', { class: 'n12-skein-art' });
  TWELVE_REDS.forEach((c, i) => {
    const x = 19 + (i % 4) * 19;
    const y = 20 + Math.floor(i / 4) * 24;
    g.append(el('rect', { x, y, width: 14, height: 20, rx: 5, fill: c, stroke: '#3b1a10', 'stroke-width': 0.6 }));
    g.append(el('path', { d: `M${x + 2} ${y + 7} H${x + 12} M${x + 2} ${y + 13} H${x + 12}`, stroke: 'rgba(255,255,255,0.35)', 'stroke-width': 0.8 }));
  });
  return g;
}

/** A letter the weaver cannot read, with a big red question mark: Tournai has no German. */
function puzzledArt(): SVGGElement {
  const g = el('g', { class: 'n12-puzzled-art' });
  g.append(el('rect', { x: 27, y: 34, width: 50, height: 40, rx: 2, fill: '#f3e7c4', stroke: '#8a6a3a' }));
  for (let i = 0; i < 4; i++) g.append(el('path', { d: `M33 ${44 + i * 8} q5 -3 10 0 t10 0 t10 0 t8 0`, fill: 'none', stroke: '#6b4a2a', 'stroke-width': 1 }));
  const q = el('text', { x: 78, y: 40, 'font-size': 30, 'font-weight': 800, fill: '#b3261e', 'text-anchor': 'middle' });
  q.textContent = '?';
  g.append(q);
  return g;
}

/** The three threads of the colour table, with their numbers. */
function threadSwatch(): HTMLElement {
  return h('span', { class: 'n12-threads' }, ...PALETTE.map((w, i) => h('span', {}, h('i', { style: `background:${DYES[w]}` }), String(i + 1))));
}

/** What the messenger carries, as a small picture for a choice. */
function carryIcon(c: Carry): SVGSVGElement {
  return svg(`<svg class="n12-carry-icon" viewBox="-5.5 -5.5 11 9" aria-hidden="true">${CARRY[c]}</svg>`);
}

// ------------------------------------------------------------------ small parts

function choiceRow(texts: readonly string[], testId: string, onPick: (k: number) => void, pictures: readonly (Node | undefined)[] = [], after = false) {
  const buttons = texts.map((t, k) =>
    h(
      'button',
      { type: 'button', class: 'choice', 'data-testid': `${testId}-${k}`, onclick: () => onPick(k) },
      h('span', { class: 'key' }, LETTERS[k]!),
      h('span', { class: 'text' }, ...(pictures[k] && !after ? [pictures[k]!] : []), t, ...(pictures[k] && after ? [pictures[k]!] : [])),
    ),
  );
  const el = h('div', { class: 'advent-choices n12-choices n12-beckon' }, ...buttons);
  return {
    el,
    buttons,
    lock(on: boolean) {
      // The choices left beckon again once something went wrong.
      el.classList.toggle('n12-beckon', !on);
      for (const b of buttons) if (!b.classList.contains('tried')) b.disabled = on;
    },
    tried(k: number) {
      buttons[k]!.classList.add('tried');
      buttons[k]!.disabled = true;
    },
    picked(k: number) {
      buttons[k]!.classList.add('picked');
      for (const b of buttons) b.disabled = true;
    },
  };
}

function sceneBox(testId: string) {
  const box = h('div', { class: 'advent-scene', 'data-testid': testId, hidden: true });
  return {
    el: box,
    show(...items: (string | Node)[]) {
      box.hidden = items.length === 0;
      box.replaceChildren(...items.map((p) => (typeof p === 'string' ? h('p', {}, p) : p)));
    },
  };
}

/** "Schneller" while something plays out. */
function hurryButton(pace: Pacer) {
  const b = h('button', { type: 'button', class: 'n12-hurry', 'data-testid': 'n12-hurry', hidden: true }, 'Schneller');
  b.addEventListener('click', () => {
    pace.hurry();
    b.hidden = true;
  });
  return {
    el: b,
    start(reduced: boolean) {
      pace.calm();
      b.hidden = reduced;
    },
    stop() {
      b.hidden = true;
      pace.calm();
    },
  };
}

/** The duchess small, with one bubble beside her (Schritt 2 while painting, Schritt 3). */
function smallCourt(testId: string, mood: DuchessMood) {
  const say = h('p', { class: 'n12-say n12-say-wide', 'data-testid': testId, 'aria-live': 'polite' });
  const duchess = h('div', { class: 'n12-duchess n12-duchess-small', 'data-mood': mood }, svg(DUCHESS));
  return {
    el: h('div', { class: 'n12-court n12-court-small' }, duchess, say),
    speak(text: string, m: DuchessMood) {
      if (say.textContent === text && duchess.dataset.mood === m) return;
      say.textContent = text;
      duchess.dataset.mood = m;
      say.classList.remove('n12-pop');
      void say.offsetWidth;
      say.classList.add('n12-pop');
    },
  };
}

// ------------------------------------------------------------------ Schritt 1: how to send it

const SEND_CHOICES = [
  'Das Bild: Jeder Weber malt es für den nächsten ab.',
  'Ein paar Worte: „roter Löwe, aufrecht, nach links“.',
  'Ein langer Brief mit der Farbe für jedes Kästchen.',
];
const SEND_CARRY: readonly Carry[] = ['painting', 'scroll', 'letter'];

export function sendGame(ctx: PlayContext): PlayWidget {
  const pace = pacer(ctx.reducedMotion);
  const ws = createWorkshop(pace);
  const hurry = hurryButton(pace);
  const scene = sceneBox('n12-send-scene');
  const choices = choiceRow(SEND_CHOICES, 'n12-send', (k) => void play(k), SEND_CARRY.map(carryIcon));
  ws.say('„Drei Banner, alle genau gleich! Was nimmt der Bote mit?“', 'calm');

  /** The messenger rides from loom to loom; each weaver weaves and says one thing, one after the other. */
  async function tour(grids: readonly Grid[], carry: Carry, says: readonly Bubble[], ms: number) {
    for (let i = 0; i < 3; i++) {
      await ws.ride(i, carry);
      await ws.weave(i, grids[i]!, undefined, ms);
      ws.bubble(i, says[i]);
      await pace.wait(700);
    }
    ws.hush();
    await ws.ride('home');
    await ws.judge();
    hurry.stop();
  }

  async function play(k: number) {
    choices.lock(true);
    scene.show();
    ws.reset();
    ws.easel(painting());
    hurry.start(ctx.reducedMotion);
    if (k === 0) {
      // The painting travels; every weaver weaves what he got and paints a copy for the next.
      ws.say('„Abmalen kann jeder.“', 'calm');
      await tour(
        HAND_COPIES.map((c) => rasterize(lion(c), 48)),
        'painting',
        [{ text: '„Abgemalt!“' }, { text: '„So gut ich kann.“' }, { text: '„Ein … Löwe?“' }],
        1600,
      );
      ws.say('„In Arras eine Katze, in Tournai eine Hundeschnauze!“', 'cross');
      scene.show('Wer abmalt, malt die Fehler des anderen mit und macht neue dazu.');
      choices.tried(k);
      choices.lock(false);
    } else if (k === 1) {
      ws.easel(h('div', { class: 'n12-note' }, '„roter Löwe, aufrecht, nach links, offenes Maul“'));
      ws.say('„Ein Brief ist schnell geschrieben.“', 'calm');
      await tour(
        WORD_LIONS.map((c) => rasterize(lion(c), 48)),
        'scroll',
        [{ text: '„Aufrecht!“' }, { text: '„Mit offenem Maul!“' }, { text: '„Nach links, vom Schild aus!“' }],
        1600,
      );
      ws.say('„Drei Löwen, keiner wie der andere! Und der in Tournai schaut nach rechts!“', 'cross');
      scene.show('Jedes Wort stimmt, und doch stellt sich jeder Weber etwas anderes vor.');
      choices.tried(k);
      choices.lock(false);
    } else {
      const grid = painterGrid(12);
      ws.easel(miniLetter(grid));
      ws.say('„Für jede Stelle eine Farbe? Ein langer Brief.“', 'calm');
      const ok: Bubble = { text: '„Genau nach Brief.“', mood: 'good' };
      await tour([grid, grid, grid], 'letter', [ok, ok, ok], 1200);
      ws.glow(true);
      ws.say('„Drei gleiche Löwen! Etwas eckig, aber gleich.“', 'happy');
      scene.show('Einen Brief kann jeder Schreiber Wort für Wort abschreiben und nachprüfen. Die dritte Abschrift ist genau wie die erste.');
      choices.picked(k);
      ctx.done();
    }
  }

  return {
    root: h('div', { class: 'n12-game', 'data-testid': 'n12-send' }, ws.root, hurry.el, choices.el, scene.el),
    dispose: () => pace.dispose(),
  };
}

/** A small letter on the easel: the first rows in words. */
function miniLetter(grid: Grid, writing: Writing = 'words'): HTMLElement {
  return h('div', { class: 'n12-note n12-note-letter' }, ...grid.slice(0, 4).map((_, i) => h('div', {}, letterLine(grid, i, writing))), h('div', {}, '…'));
}

// ------------------------------------------------------------------ the letter

interface Letter {
  root: HTMLElement;
  set(grid: Grid, writing: Writing): void;
  /** Rewrites one row and marks it as just written (and the word of square `col`, if given). */
  write(grid: Grid, row: number, writing: Writing, col?: number): void;
  /** Rewrites the letter in another writing, one row after the other. */
  morph(grid: Grid, writing: Writing, pace: Pacer, ms?: number): Promise<void>;
  /** Compact: only the row being written and its neighbours show (the letter fits under the grid on a phone). */
  compact(on: boolean): void;
}

function createLetter(): Letter {
  const table = h('div', { class: 'n12-letter-table', 'data-testid': 'n12-letter-table', hidden: true }, h('span', {}, 'Farbtafel:'), threadSwatch());
  const list = h('ol', { class: 'n12-letter-rows', 'data-testid': 'n12-letter' });
  const root = h('div', { class: 'n12-letter n12-letter-compact' }, h('div', { class: 'n12-letter-head' }, 'Brief an die Weber'), table, list);
  /** One row; in words every square is its own word, so the one just painted can light up. */
  const line = (grid: Grid, i: number, writing: Writing) => {
    if (writing === 'numbers') return h('li', { 'data-row': String(i + 1) }, letterLine(grid, i, writing));
    const words = letterLine(grid, i, writing).replace(/^Reihe \d+: /, '').split(', ');
    const parts: (string | Node)[] = [`Reihe ${i + 1}: `];
    words.forEach((w, k) => parts.push(...(k ? [', '] : []), h('span', { class: 'n12-word' }, w)));
    return h('li', { 'data-row': String(i + 1) }, ...parts);
  };
  const mark = (row: number, col?: number) => {
    for (const c of list.querySelectorAll('.n12-now, .n12-near, .n12-word-now')) c.classList.remove('n12-now', 'n12-near', 'n12-word-now');
    const li = list.children[row] as HTMLElement | undefined;
    if (!li) return;
    li.classList.add('n12-now');
    (list.children[row - 1] as HTMLElement | undefined)?.classList.add('n12-near');
    (list.children[row + 1] as HTMLElement | undefined)?.classList.add('n12-near');
    if (col !== undefined) li.querySelectorAll('.n12-word')[col]?.classList.add('n12-word-now');
  };
  const letter: Letter = {
    root,
    set(grid, writing) {
      table.hidden = writing !== 'numbers';
      root.dataset.writing = writing;
      list.replaceChildren(...grid.map((_, i) => line(grid, i, writing)));
      mark(0);
    },
    write(grid, row, writing, col) {
      list.children[row]?.replaceWith(line(grid, row, writing));
      mark(row, col);
    },
    async morph(grid, writing, pace, ms = 1400) {
      table.hidden = writing !== 'numbers';
      root.dataset.writing = writing;
      for (let i = 0; i < grid.length; i++) {
        letter.write(grid, i, writing);
        await pace.wait(ms / grid.length);
      }
    },
    compact(on) {
      root.classList.toggle('n12-letter-compact', on);
    },
  };
  return letter;
}

// ------------------------------------------------------------------ Schritt 2: write the letter

const COLOUR_CHOICES = ['Die Farben genauer beschreiben: „Rot wie Kirschen“.', 'Den Brief für jeden Weber übersetzen lassen.', 'Eine Farbtafel mit echten Fäden, im Brief nur Nummern:'];

/** How many squares the player paints himself before the apprentice offers to do the rest. */
const BEFORE_APPRENTICE = 5;
/** Squares that must match the painter's lion before the duchess calls it hers (and the letter can go). */
const LOOKS_RIGHT = 130;

/** The painter's lion at 12 × 12, pale: the squares to paint over. */
function ghostLion(n: number): SVGSVGElement {
  const target = painterGrid(n);
  const s = el('svg', { viewBox: `0 0 ${n} ${n}`, class: 'n12-under', 'shape-rendering': 'crispEdges', 'aria-hidden': 'true' });
  s.append(el('rect', { width: n, height: n, fill: DYES.gold }));
  // Each square to paint: a pale tint and a dot in the wool's own colour, as on the wool buttons.
  target.forEach((row, y) =>
    row.forEach((w, x) => {
      if (w === 'gold') return;
      s.append(el('rect', { x, y, width: 1, height: 1, class: `n12-ghost n12-ghost-${w}` }), el('circle', { cx: x + 0.5, cy: y + 0.5, r: 0.17, fill: DYES[w], class: 'n12-ghost-dot' }));
    }),
  );
  return s;
}

export function paintGame(ctx: PlayContext): PlayWidget {
  const pace = pacer(ctx.reducedMotion);
  const N = 12;
  const target = painterGrid(N);
  const grid = blank(N);
  const touched = Array.from({ length: N }, () => Array.from({ length: N }, () => false));
  let brush: Wool = 'red';
  let painted = 0;
  const letter = createLetter();
  letter.set(grid, 'words');

  const court = smallCourt('n12-wish', 'calm');
  court.speak('„Mal meinen Löwen ab! Jeder Punkt zeigt die Farbe.“', 'calm');

  // The grid over the pale lion; the first square to paint beckons.
  const cells = el('svg', { viewBox: `0 0 ${N} ${N}`, class: 'n12-cells', 'shape-rendering': 'crispEdges', 'data-testid': 'n12-grid', role: 'grid', 'aria-label': 'Raster 12 mal 12' });
  const rects: SVGRectElement[][] = grid.map((row, y) =>
    row.map((_, x) => {
      const r = el('rect', { x, y, width: 1, height: 1, class: 'n12-cell', 'data-x': x, 'data-y': y, 'data-wool': 'gold' });
      cells.append(r);
      return r;
    }),
  );
  for (let i = 1; i < N; i++) {
    cells.append(el('line', { x1: i, y1: 0, x2: i, y2: N, class: 'n12-gridline' }), el('line', { x1: 0, y1: i, x2: N, y2: i, class: 'n12-gridline' }));
  }
  const firstX = target[0]!.findIndex((w) => w !== 'gold');
  const hint = el('rect', { x: firstX + 0.06, y: 0.06, width: 0.88, height: 0.88, class: 'n12-hint', 'data-testid': 'n12-hint' });
  if (!ctx.reducedMotion) hint.append(el('animate', { attributeName: 'opacity', values: '1;0.2;1', dur: '1.1s', repeatCount: 'indefinite' }));
  cells.append(hint);
  const paintBox = h('div', { class: 'n12-paint' }, ghostLion(N), cells);

  const apprentice = h('button', { type: 'button', class: 'n12-apprentice', 'data-testid': 'n12-apprentice', hidden: true }, 'Den Rest malt der Lehrling');
  const send = h('button', { type: 'button', class: 'primary n12-send-letter', 'data-testid': 'n12-send-letter', hidden: true }, 'Brief abschicken');

  const order: Wool[] = ['red', 'black', 'gold'];
  const wools = order.map((w) =>
    h(
      'button',
      { type: 'button', class: `n12-wool n12-wool-${w}`, 'data-testid': `n12-wool-${w}`, 'aria-pressed': String(w === brush), onclick: () => pick(w) },
      h('i', { style: `background:${DYES[w]}` }),
      WOOL_NAME[w],
    ),
  );
  const pick = (w: Wool) => {
    brush = w;
    wools.forEach((b, i) => b.setAttribute('aria-pressed', String(order[i] === w)));
  };

  let apprenticeDone = false;
  /** Once the lion is (nearly) right, the letter can go. */
  const check = () => {
    if (sent) return;
    if (painted === 1) court.speak('„Sieh: Der Brief schreibt mit. Wischen malt mehrere.“', 'calm');
    if (painted >= BEFORE_APPRENTICE && !apprenticeDone && apprentice.hidden && send.hidden) {
      apprentice.hidden = false;
      court.speak('„Mühsam? Der Lehrling malt dir den Rest.“', 'calm');
    }
    if (send.hidden && (apprenticeDone || agreement(grid, target) >= LOOKS_RIGHT)) {
      apprentice.hidden = true;
      send.hidden = false;
      court.speak('„Das ist mein Löwe! Schick den Brief nach Flandern.“', 'happy');
    }
  };

  const setCell = (x: number, y: number, w: Wool) => {
    if (grid[y]![x] === w) return false;
    grid[y]![x] = w;
    rects[y]![x]!.setAttribute('data-wool', w);
    rects[y]![x]!.classList.add('n12-painted');
    letter.write(grid, y, 'words', x);
    return true;
  };

  let sent = false;
  const paintAt = (ev: PointerEvent) => {
    if (sent) return;
    const box = cells.getBoundingClientRect();
    const x = Math.floor(((ev.clientX - box.left) / box.width) * N);
    const y = Math.floor(((ev.clientY - box.top) / box.height) * N);
    if (x < 0 || y < 0 || x >= N || y >= N) return;
    touched[y]![x] = true;
    hint.remove();
    if (setCell(x, y, brush)) painted++;
    check();
  };
  let down = false;
  cells.addEventListener('pointerdown', (ev) => {
    down = true;
    cells.setPointerCapture?.(ev.pointerId);
    paintAt(ev);
  });
  cells.addEventListener('pointermove', (ev) => {
    if (down) paintAt(ev);
  });
  const up = () => {
    down = false;
  };
  cells.addEventListener('pointerup', up);
  cells.addEventListener('pointercancel', up);

  /** The apprentice paints every square the player has not touched, as the painter's picture shows it. */
  async function fillRest(ms = 1200) {
    apprentice.hidden = true;
    hint.remove();
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) if (!touched[y]![x]) setCell(x, y, target[y]![x]!);
      await pace.wait(ms / N);
    }
    apprenticeDone = true;
    check();
  }
  apprentice.addEventListener('click', () => void fillRest());

  // After sending: the workshop with the looms.
  const ws = createWorkshop(pace);
  ws.root.hidden = true;
  const hurry = hurryButton(pace);
  const scene = sceneBox('n12-colour-scene');
  const choices = choiceRow(COLOUR_CHOICES, 'n12-colour', (k) => void colours(k), [undefined, undefined, threadSwatch()], true);
  choices.el.hidden = true;
  const painter = h(
    'div',
    { class: 'n12-painter' },
    court.el,
    paintBox,
    h('div', { class: 'n12-wools', role: 'group', 'aria-label': 'Wolle' }, ...wools),
    h('div', { class: 'n12-row' }, apprentice, send),
    letter.root,
  );
  const after = h('div', { class: 'n12-after', hidden: true });

  send.addEventListener('click', () => void sendOff());

  async function sendOff() {
    sent = true;
    workshop.painted = grid.map((r) => [...r]);
    painter.hidden = true;
    after.hidden = false;
    // The letter goes with the messenger: it now sits under the looms.
    after.append(letter.root);
    letter.set(grid, 'words');
    ws.root.hidden = false;
    ws.easel(painting());
    ws.root.scrollIntoView?.({ block: 'start', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
    hurry.start(ctx.reducedMotion);
    const close = agreement(grid, target) >= 0.8 * N * N;
    ws.say(close ? '„Ab nach Flandern!“' : '„Das soll mein Löwe sein? Nun, du bist der Hofgelehrte.“', close ? 'happy' : 'frown');
    await ws.ride(0, 'letter');
    await ws.weave(0, grid, undefined, 1200);
    ws.bubble(0, { text: '„Genau nach Brief.“', mood: 'good' });
    await pace.wait(900);
    await ws.ride(1, 'letter');
    ws.hold(1, skeinsArt());
    ws.bubble(1, { text: '„Welches Rot? Ich habe zwölf!“', mood: 'bad' });
    await pace.wait(1400);
    await ws.ride(2, 'letter');
    ws.hold(2, puzzledArt());
    ws.bubble(2, { text: '„Ich verstehe kein Deutsch.“', mood: 'bad' });
    await pace.wait(1200);
    ws.hush();
    await ws.ride('home');
    await ws.judge();
    hurry.stop();
    ws.say('„Arras und Tournai verstehen den Brief nicht. Was nun?“', 'frown');
    choices.el.hidden = false;
  }

  async function colours(k: number) {
    choices.lock(true);
    scene.show();
    hurry.start(ctx.reducedMotion);
    ws.hush();
    ws.glow(false);
    if (k === 0) {
      await letter.morph(grid, 'described', pace, 900);
      ws.say('„Kirschen kennt jeder.“', 'calm');
      for (let i = 0; i < 3; i++) {
        await ws.ride(i, 'letter');
        if (i < 2) {
          await ws.weave(i, grid, { dyes: { red: CHERRY_REDS[i]! } }, 900);
          ws.bubble(i, { text: i === 0 ? '„Kirschen, so rot!“' : '„Unsere sind dunkler.“' });
        } else {
          ws.hold(i, puzzledArt());
          ws.bubble(i, { text: '„Immer noch kein Deutsch!“', mood: 'bad' });
        }
        await pace.wait(800);
      }
      ws.hush();
      await ws.ride('home');
      await ws.judge();
      hurry.stop();
      ws.say('„Zwei verschiedene Rot, und in Tournai gar nichts!“', 'cross');
      scene.show('Jeder Weber denkt an andere Kirschen.');
      await letter.morph(grid, 'words', pace, 0);
      choices.tried(k);
      choices.lock(false);
    } else if (k === 1) {
      ws.say('„Drei Übersetzer, für jeden Weber einer.“', 'calm');
      const versions = translated(grid);
      const says = ['„Alles klar.“', '„Jaune? Also Gelb.“', '„Eine Reihe fehlt? Egal.“'];
      for (let i = 0; i < 3; i++) {
        await ws.ride(i, 'scroll');
        const v = versions[i]!;
        await ws.weave(i, v.grid, v.gold === 'yellow' ? { dyes: { gold: YELLOW } } : undefined, 900);
        ws.bubble(i, { text: says[i]!, ...(i > 0 ? { mood: 'bad' as const } : {}) });
        await pace.wait(800);
      }
      ws.hush();
      await ws.ride('home');
      await ws.judge();
      hurry.stop();
      ws.say('„Drei Übersetzer, drei Fassungen. Wie beim Abmalen!“', 'cross');
      scene.show('Jede Übersetzung ist wieder eine Abschrift mit eigenen Fehlern.');
      choices.tried(k);
      choices.lock(false);
    } else {
      ws.easel(h('div', { class: 'n12-note' }, threadSwatch()));
      ws.say('„Fäden statt Worte. Die versteht jeder.“', 'calm');
      await letter.morph(grid, 'numbers', pace);
      letter.compact(false);
      for (let i = 0; i < 3; i++) {
        await ws.ride(i, 'threads');
        await ws.weave(i, grid, undefined, 1100);
        ws.bubble(i, { text: i === 2 ? '„Un, deux, trois!“' : '„1, 2, 3. Klar!“', mood: 'good' });
        await pace.wait(700);
      }
      ws.hush();
      await ws.ride('home');
      await ws.judge();
      hurry.stop();
      ws.glow(true);
      ws.say('„Drei gleiche Löwen!“', 'happy');
      scene.show('Jeder Weber legt die Fäden neben seine Wolle, und Zahlen versteht er auch ohne Deutsch.');
      choices.picked(k);
      ctx.done();
    }
  }

  return {
    root: h('div', { class: 'n12-game', 'data-testid': 'n12-paint' }, painter, ws.root, hurry.el, after, choices.el, scene.el),
    showHelp(level) {
      if (level === 3 && !sent) void fillRest();
    },
    dispose: () => pace.dispose(),
  };
}

// ------------------------------------------------------------------ Schritt 3: how fine

const CHAPEL = `<svg class="n12-chapel-art" viewBox="0 0 200 200" aria-hidden="true">
  <rect class="n12-chapel-wall" x="0" y="0" width="200" height="200"/>
  <path class="n12-chapel-floor" d="M0 200 L70 120 H130 L200 200Z"/>
  <path class="n12-chapel-side" d="M0 0 L70 50 V120 L0 200Z"/>
  <path class="n12-chapel-side" d="M200 0 L130 50 V120 L200 200Z"/>
  <path class="n12-chapel-back" d="M70 50 H130 V120 H70Z"/>
  <path class="n12-chapel-arch" d="M0 0 Q100 -40 200 0 L200 18 Q100 -16 0 18Z"/>
  <path class="n12-chapel-pillar" d="M0 18 L18 30 V185 L0 200Z M200 18 L182 30 V185 L200 200Z"/>
  <path class="n12-chapel-window" d="M30 70 Q36 58 42 70 V100 H30Z M158 70 Q164 58 170 70 V100 H158Z"/>
  <rect class="n12-chapel-altar" x="86" y="108" width="28" height="12"/>
  <path class="n12-chapel-bench" d="M44 150 H86 M114 150 H156 M34 166 H84 M116 166 H166 M22 184 H82 M118 184 H178"/>
  <path class="n12-chapel-rod" d="M89 60 H111"/>
  <path class="n12-chapel-candle" d="M90 108 V100 M110 108 V100"/>
  <g class="n12-chapel-duchess" transform="translate(100 196)"><path d="M-12 0 Q-10 -26 0 -28 Q10 -26 12 0Z"/><circle cx="0" cy="-32" r="6"/><path d="M-6 -36 L-5 -42 L-2 -38 L0 -44 L2 -38 L5 -42 L6 -36Z"/></g>
</svg>`;

/** The messenger on his horse, small, for the end of the scribes' week. */
const HORSE_MARK = `<svg class="n12-horse-mark" viewBox="-17 -26 34 28" aria-hidden="true">${RIDER}</svg>`;

type Goal = 'open' | 'yes' | 'no';
/** A goal as a tag: what the duchess wants, with „?“ until it is known, then ✓ or ✗. */
function goalTag(testId: string, text: string) {
  const mark = h('b', { class: 'n12-goal-mark' }, '?');
  const tag = h('span', { class: 'n12-goal', 'data-testid': testId, 'data-state': 'open' }, mark, h('span', {}, text));
  return {
    el: tag,
    set(state: Goal) {
      if (tag.dataset.state === state) return;
      tag.dataset.state = state;
      mark.textContent = state === 'open' ? '?' : state === 'yes' ? '✓' : '✗';
      mark.classList.remove('n12-pop');
      void mark.offsetWidth;
      mark.classList.add('n12-pop');
    },
  };
}

export function finenessGame(ctx: PlayContext): PlayWidget {
  const pace = pacer(ctx.reducedMotion);
  let n: Fineness = 12;
  let atDoor = false;
  let sizeChanged = false;
  const gridOf = (f: Fineness) => (f === 12 && workshop.painted ? workshop.painted : painterGrid(f));

  const court = smallCourt('n12-say', 'frown');
  const speak = court.speak;

  // The two goals: a fine lion seen from the chapel door, and the letters copied before the messenger rides.
  const fine = goalTag('n12-goal-door', 'Schön von der Kapellentür');
  const quick = goalTag('n12-goal-time', 'Fertig vor dem Boten');

  const close = h('div', { class: 'n12-close', 'data-testid': 'n12-close' });
  const chapelBanner = h('div', { class: 'n12-chapel-banner' });
  const chapel = h('div', { class: 'n12-chapel', 'data-testid': 'n12-chapel', hidden: true }, svg(CHAPEL), chapelBanner);
  const door = h('button', { type: 'button', class: 'n12-door', 'data-testid': 'n12-door' }, 'An die Kapellentür');
  const view = h('div', { class: 'n12-view', 'data-testid': 'n12-view', 'data-n': '12', 'data-at': 'close' }, close, chapel, door);

  const sizes = FINENESS.map((f) =>
    h('button', { type: 'button', class: 'n12-size', 'data-testid': `n12-size-${f}`, 'aria-pressed': String(f === n), onclick: () => setN(f) }, `${f} × ${f}`),
  );
  const sizeRow = h('div', { class: 'n12-sizes n12-beckon', role: 'group', 'aria-label': 'Kästchen pro Reihe' }, ...sizes);
  const facts = h('div', { class: 'n12-facts', 'data-testid': 'n12-facts' });
  const days = h('div', { class: 'n12-days', 'data-testid': 'n12-days' });
  const order = h('button', { type: 'button', class: 'primary n12-order', 'data-testid': 'n12-order' });
  const ws = createWorkshop(pace, { label: 'Drei Webstühle in Brügge, Arras und Tournai', court: false });
  ws.root.hidden = true;
  const scene = sceneBox('n12-fine-scene');
  const controls = h('div', { class: 'n12-controls' }, sizeRow, facts, days, h('div', { class: 'n12-row' }, order));

  /** Squares and pages in one line; the days are drawn below. */
  function drawFacts() {
    const p = squares(n) / 288;
    const sheets = Array.from({ length: Math.ceil(p) }, (_, i) => h('i', { class: p - i < 1 ? 'n12-sheet n12-half' : 'n12-sheet' }));
    facts.replaceChildren(
      h('span', { class: 'n12-fact' }, h('b', {}, squares(n).toLocaleString('de-DE')), ' Kästchen · Brief: ', h('span', { class: 'n12-sheets', 'aria-hidden': 'true' }, ...sheets), h('b', {}, pagesText(n))),
    );
    facts.dataset.squares = String(squares(n));
    facts.dataset.days = String(scribeDays(n));
  }

  /**
   * The scribes' days as boxes: a week of them, the messenger at its end, and what the copies need on top (red past
   * the messenger). `done` boxes are filled in.
   */
  let dayBoxes: HTMLElement[] = [];
  let dayLabel = h('span');
  function drawDays(done = 0) {
    const total = scribeDays(n);
    const count = Math.max(MESSENGER_DAY, Math.ceil(total));
    dayBoxes = Array.from({ length: count }, (_, i) => {
      const need = i < Math.ceil(total);
      const cls = ['n12-day'];
      if (need) cls.push('n12-need');
      if (need && total - i < 1) cls.push('n12-half');
      if (i >= MESSENGER_DAY) cls.push('n12-late');
      if (i < done) cls.push('n12-done');
      return h('i', { class: cls.join(' ') });
    });
    const row = h('span', { class: 'n12-day-row' }, ...dayBoxes.slice(0, MESSENGER_DAY), svg(HORSE_MARK), ...dayBoxes.slice(MESSENGER_DAY));
    dayLabel = h('span', { class: 'n12-days-label', 'data-testid': 'n12-day' }, 'Drei Abschriften: ', h('b', {}, daysText(n)));
    days.replaceChildren(h('span', { class: 'n12-quill', 'aria-hidden': 'true' }, '✒'), dayLabel, row);
    delete days.dataset.done;
  }

  function drawView() {
    view.dataset.n = String(n);
    view.dataset.at = atDoor ? 'door' : 'close';
    close.hidden = atDoor;
    chapel.hidden = !atDoor;
    close.replaceChildren(h('div', { class: 'n12-rod' }), bannerSvg(gridOf(n), 'n12-close-banner'), h('div', { class: 'n12-fringe' }));
    chapelBanner.replaceChildren(bannerSvg(gridOf(n), 'n12-far-banner'));
    door.textContent = atDoor ? 'Nah heran' : 'An die Kapellentür';
    order.textContent = `Mit ${n} × ${n} weben lassen`;
    // From up close nobody can say how it looks from the door.
    fine.set(atDoor ? (looksBlockyFromTheDoor(n) ? 'no' : 'yes') : 'open');
    quick.set(inTime(n) ? 'yes' : 'no');
  }

  const DOOR_SAYS: Record<Fineness, [string, DuchessMood]> = {
    12: ['„Bauklötze, sogar von hier hinten.“', 'frown'],
    24: ['„Ah! Ein schöner Löwe.“', 'happy'],
    48: ['„Ein schöner Löwe. Feiner sehe ich ihn von hier nicht.“', 'happy'],
  };
  const CLOSE_SAYS: Record<Fineness, [string, DuchessMood]> = {
    12: ['„Bauklötze! Aber in einer Woche reitet der Bote.“', 'frown'],
    24: ['„Schon viel feiner. Wie sieht er in der Kapelle aus?“', 'calm'],
    48: ['„Fein wie ein Gemälde. Aber acht Seiten Brief!“', 'calm'],
  };
  const comment = () => speak(...(atDoor ? DOOR_SAYS : CLOSE_SAYS)[n]);

  /** After the first other size, the chapel door beckons until the player has stood there. */
  let beenAtDoor = false;
  function setN(f: Fineness) {
    if (busy) return;
    sizeRow.classList.remove('n12-beckon');
    if (f !== n) sizeChanged = true;
    n = f;
    sizes.forEach((b, i) => b.setAttribute('aria-pressed', String(FINENESS[i] === f)));
    drawFacts();
    drawDays();
    drawView();
    comment();
    if (sizeChanged && !beenAtDoor) door.classList.add('n12-pointed');
  }

  door.addEventListener('click', () => {
    if (busy) return;
    atDoor = !atDoor;
    beenAtDoor = true;
    door.classList.remove('n12-pointed');
    drawView();
    comment();
  });

  let busy = false;
  const lock = (on: boolean) => {
    busy = on;
    for (const b of [...sizes, door, order]) b.disabled = on;
  };

  /** The scribes at work: one box per day, filled one after the other; past the messenger they turn red. */
  async function scribes(total: number) {
    const count = Math.ceil(total);
    for (let i = 0; i < count; i++) {
      dayBoxes[i]!.classList.add('n12-done');
      dayLabel.replaceChildren(`Tag ${Math.min(total, i + 1).toLocaleString('de-DE')}`);
      if (i === MESSENGER_DAY) {
        speak('„Der Bote wartet, und die Schreiber schreiben immer noch …“', 'frown');
        days.classList.add('n12-overdue');
      }
      await pace.wait(count > 10 ? 160 : 380);
    }
    days.dataset.done = String(total);
  }

  order.addEventListener('click', () => void place(n));

  async function place(f: Fineness) {
    lock(true);
    scene.show();
    days.classList.remove('n12-overdue');
    door.classList.remove('n12-pointed');
    const v = verdict(f);
    if (v === 'blocks') {
      atDoor = true;
      beenAtDoor = true;
      drawView();
      speak('„Von der Kapellentür: Bauklötze. So nicht, Hofgelehrter!“', 'cross');
      scene.show('Zwölf Kästchen pro Reihe sind schnell geschrieben, aber der Löwe bleibt klotzig, auch von hinten in der Kapelle.');
      sizes[0]!.classList.add('tried');
      lock(false);
      return;
    }
    await scribes(scribeDays(f));
    if (v === 'too-slow') {
      speak('„Drei Wochen! Und von der Tür sieht man keinen Unterschied zu 24 × 24.“', 'cross');
      scene.show('Doppelt so fein heißt viermal so viel Brief. Von der Kapellentür aus ist der Löwe nicht schöner.');
      sizes[2]!.classList.add('tried');
      lock(false);
      return;
    }
    // 24 × 24: six days of copying, then three equal lions.
    speak('„Sechs Tage. Der Bote kann reiten!“', 'happy');
    await pace.wait(700);
    controls.hidden = true;
    view.hidden = true;
    ws.root.hidden = false;
    ws.reset();
    ws.root.scrollIntoView?.({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
    const grid = painterGrid(f);
    for (let i = 0; i < 3; i++) {
      await ws.ride(i, 'threads');
      await ws.weave(i, grid, undefined, 1000);
    }
    await ws.ride('home');
    await ws.judge();
    ws.glow(true);
    speak('„Drei gleiche Löwen!“', 'happy');
    await pace.wait(900);
    atDoor = true;
    drawView();
    view.hidden = false;
    door.hidden = true;
    view.classList.add('n12-won');
    view.scrollIntoView?.({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
    speak('„Und von der Tür aus ein schöner Löwe, in allen drei Kapellen.“', 'happy');
    scene.show('Wie fein ein Bild sein muss, hängt davon ab, von wie weit man es anschaut.');
    ctx.done();
  }

  drawFacts();
  drawDays();
  drawView();
  comment();

  return {
    root: h(
      'div',
      { class: 'n12-game', 'data-testid': 'n12-fine' },
      court.el,
      h('div', { class: 'n12-goals' }, fine.el, quick.el),
      view,
      controls,
      ws.root,
      scene.el,
    ),
    showHelp(level) {
      if (level === 3) door.classList.add('n12-pointed');
    },
    dispose: () => pace.dispose(),
  };
}
