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
  letterLine,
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
  bubble(i: number, b: Bubble | undefined): void;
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
  const loomRow = h('div', { class: 'n12-looms' }, ...looms.map((l) => l.root));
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
      l.bubble.hidden = !b;
      l.bubble.className = `n12-bubble${b?.mood ? ` n12-bubble-${b.mood}` : ''}`;
      l.bubble.replaceChildren(...(b ? [h('span', {}, b.text), ...(b.extra ? [b.extra] : [])] : []));
      if (b) {
        void l.bubble.offsetWidth;
        l.bubble.classList.add('n12-pop');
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

/** Twelve skeins of red wool, all a bit different: what the weaver in Arras has in stock. */
function twelveReds(): HTMLElement {
  const reds = ['#7a1030', '#8f1d1d', '#a3151f', '#b3201c', '#c0392b', '#cc3344', '#d8405e', '#9e2b25', '#b8263f', '#e0533a', '#6e1a1a', '#c2185b'];
  return h('span', { class: 'n12-skeins', 'aria-label': 'zwölf verschiedene Rot' }, ...reds.map((c) => h('i', { style: `background:${c}` })));
}

/** The three threads of the colour table, with their numbers. */
function threadSwatch(): HTMLElement {
  return h('span', { class: 'n12-threads' }, ...PALETTE.map((w, i) => h('span', {}, h('i', { style: `background:${DYES[w]}` }), String(i + 1))));
}

// ------------------------------------------------------------------ small parts

function choiceRow(texts: readonly string[], testId: string, onPick: (k: number) => void) {
  const buttons = texts.map((t, k) =>
    h(
      'button',
      { type: 'button', class: 'choice', 'data-testid': `${testId}-${k}`, onclick: () => onPick(k) },
      h('span', { class: 'key' }, LETTERS[k]!),
      h('span', { class: 'text' }, t),
    ),
  );
  return {
    el: h('div', { class: 'advent-choices' }, ...buttons),
    buttons,
    lock(on: boolean) {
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

// ------------------------------------------------------------------ Schritt 1: how to send it

const SEND_CHOICES = [
  'Das Bild des Hofmalers: Jeder Weber malt es für den nächsten ab.',
  'Eine Beschreibung in Worten: „ein roter Löwe, aufrecht, nach links blickend, mit offenem Maul“.',
  'Ein Brief, der für jede Stelle des Banners die Farbe nennt.',
];

export function sendGame(ctx: PlayContext): PlayWidget {
  const pace = pacer(ctx.reducedMotion);
  const ws = createWorkshop(pace);
  const hurry = hurryButton(pace);
  const scene = sceneBox('n12-send-scene');
  const choices = choiceRow(SEND_CHOICES, 'n12-send', (k) => void play(k));
  ws.say('„Drei Banner, und alle genau gleich, Hofgelehrter. Wie schicken wir meinen Löwen nach Flandern?“', 'calm');

  async function play(k: number) {
    choices.lock(true);
    scene.show();
    ws.reset();
    ws.easel(painting());
    hurry.start(ctx.reducedMotion);
    if (k === 0) {
      // The painting travels; every weaver weaves what he got and paints a copy for the next.
      ws.say('„Mein Hofmaler hat es gemalt. Abmalen kann jeder.“', 'calm');
      const says = ['„Abgemalt!“', '„So gut ich kann.“', '„Ein … Löwe?“'];
      for (let i = 0; i < 3; i++) {
        await ws.ride(i, 'painting');
        await ws.weave(i, rasterize(lion(HAND_COPIES[i]), 48));
        ws.bubble(i, { text: says[i]! });
      }
      await ws.ride('home');
      hurry.stop();
      ws.say('„In Arras eine Katze, in Tournai eine Hundeschnauze!“', 'cross');
      scene.show('Mit jeder Abschrift wurde der Löwe etwas anders. Wer abmalt, malt auch die Fehler des anderen ab und macht neue dazu.');
      choices.tried(k);
      choices.lock(false);
    } else if (k === 1) {
      ws.easel(h('div', { class: 'n12-note' }, '„roter Löwe, aufrecht, nach links, offenes Maul“'));
      ws.say('„Ein Brief ist schnell geschrieben.“', 'calm');
      const says = ['„Aufrecht!“', '„Mit offenem Maul!“', '„Nach links, vom Schild aus!“'];
      for (let i = 0; i < 3; i++) {
        await ws.ride(i, 'scroll');
        await ws.weave(i, rasterize(lion(WORD_LIONS[i]), 48));
        ws.bubble(i, { text: says[i]! });
      }
      await ws.ride('home');
      hurry.stop();
      ws.say('„Drei Löwen, keiner wie der andere! Und der in Tournai schaut nach rechts!“', 'cross');
      scene.show('Jedes Wort stimmt, und doch stellt sich jeder Weber unter „aufrecht“ und „offenem Maul“ etwas anderes vor.');
      choices.tried(k);
      choices.lock(false);
    } else {
      const grid = painterGrid(12);
      ws.easel(miniLetter(grid));
      ws.say('„Für jede Stelle eine Farbe? Das ist aber ein langer Brief.“', 'calm');
      for (let i = 0; i < 3; i++) {
        await ws.ride(i, 'letter');
        await ws.weave(i, grid, undefined, 1200);
        ws.bubble(i, { text: i === 0 ? '„Genau nach Brief.“' : '„Abschrift geprüft.“', mood: 'good' });
      }
      await ws.ride('home');
      hurry.stop();
      ws.glow(true);
      ws.say('„Drei gleiche Löwen! Etwas eckig, aber gleich.“', 'happy');
      scene.show(
        'Jeder Schreiber kann den Brief Wort für Wort abschreiben und nachprüfen. Die dritte Abschrift ist genau wie die erste, und alle drei Banner sind gleich.',
      );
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
  /** Marks a row as just written. */
  flash(row: number): void;
  /** Rewrites the letter in another writing, one row after the other. */
  morph(grid: Grid, writing: Writing, pace: Pacer, ms?: number): Promise<void>;
}

function createLetter(): Letter {
  const table = h('div', { class: 'n12-letter-table', 'data-testid': 'n12-letter-table', hidden: true }, h('span', {}, 'Farbtafel:'), threadSwatch());
  const list = h('ol', { class: 'n12-letter-rows', 'data-testid': 'n12-letter' });
  const root = h('div', { class: 'n12-letter' }, table, list);
  const line = (grid: Grid, i: number, writing: Writing) => h('li', { 'data-row': String(i + 1) }, letterLine(grid, i, writing));
  return {
    root,
    set(grid, writing) {
      table.hidden = writing !== 'numbers';
      root.dataset.writing = writing;
      list.replaceChildren(...grid.map((_, i) => line(grid, i, writing)));
    },
    flash(row) {
      const li = list.children[row] as HTMLElement | undefined;
      if (!li) return;
      for (const c of list.querySelectorAll('.n12-now')) c.classList.remove('n12-now');
      li.classList.add('n12-now');
      // Keep the row in sight inside the letter, without moving the page.
      const top = li.offsetTop - list.offsetTop;
      if (top < list.scrollTop || top + li.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top - list.clientHeight / 2;
    },
    async morph(grid, writing, pace, ms = 1400) {
      table.hidden = writing !== 'numbers';
      root.dataset.writing = writing;
      for (let i = 0; i < grid.length; i++) {
        const li = line(grid, i, writing);
        li.classList.add('n12-now');
        list.children[i]?.replaceWith(li);
        this.flash(i);
        await pace.wait(ms / grid.length);
      }
      for (const c of list.querySelectorAll('.n12-now')) c.classList.remove('n12-now');
    },
  };
}

// ------------------------------------------------------------------ Schritt 2: write the letter

const COLOUR_CHOICES = [
  'Die Farben genauer beschreiben: „dunkles Rot wie Kirschen“.',
  'Den Brief für jeden Weber übersetzen lassen.',
  'Oben auf den Brief eine Farbtafel: Nummer 1 ein echter Wollfaden in Gold, 2 in Rot, 3 in Schwarz. Im Brief stehen nur noch Nummern.',
];

/** How many squares the player paints himself before the apprentice offers to do the rest. */
const BEFORE_APPRENTICE = 5;

export function paintGame(ctx: PlayContext): PlayWidget {
  const pace = pacer(ctx.reducedMotion);
  const N = 12;
  const grid = blank(N);
  const touched = Array.from({ length: N }, () => Array.from({ length: N }, () => false));
  let brush: Wool = 'red';
  let painted = 0;
  const letter = createLetter();
  letter.set(grid, 'words');

  // The grid over the pale painting.
  const under = painting(PAINTED, false);
  under.classList.add('n12-under');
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
  const paintBox = h('div', { class: 'n12-paint' }, under, cells);

  const apprentice = h('button', { type: 'button', class: 'n12-apprentice', 'data-testid': 'n12-apprentice', hidden: true }, 'Den Rest malt der Lehrling');
  const send = h('button', { type: 'button', class: 'primary n12-send-letter', 'data-testid': 'n12-send-letter', disabled: true }, 'Brief abschicken');
  const status = h('p', { class: 'n12-status', 'aria-live': 'polite' }, 'Wähle eine Wolle und male die Kästchen aus. Ziehen malt mehrere.');

  const wools = PALETTE.map((w) =>
    h(
      'button',
      { type: 'button', class: `n12-wool n12-wool-${w}`, 'data-testid': `n12-wool-${w}`, 'aria-pressed': String(w === brush), onclick: () => pick(w) },
      h('i', { style: `background:${DYES[w]}` }),
      WOOL_NAME[w],
    ),
  );
  const pick = (w: Wool) => {
    brush = w;
    wools.forEach((b, i) => b.setAttribute('aria-pressed', String(PALETTE[i] === w)));
  };

  const setCell = (x: number, y: number, w: Wool) => {
    if (grid[y]![x] === w) return false;
    grid[y]![x] = w;
    rects[y]![x]!.setAttribute('data-wool', w);
    letter.root.querySelector(`li[data-row="${y + 1}"]`)!.textContent = letterLine(grid, y, 'words');
    letter.flash(y);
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
    if (setCell(x, y, brush)) painted++;
    send.disabled = painted === 0;
    if (painted >= BEFORE_APPRENTICE) apprentice.hidden = false;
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
    const target = painterGrid(N);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) if (!touched[y]![x]) setCell(x, y, target[y]![x]!);
      await pace.wait(ms / N);
    }
    send.disabled = false;
    status.textContent = 'Der Lehrling ist fertig. Ändere, was du willst, und schick den Brief ab.';
  }
  apprentice.addEventListener('click', () => void fillRest());

  // After sending: the workshop with the looms.
  const ws = createWorkshop(pace);
  ws.root.hidden = true;
  const hurry = hurryButton(pace);
  const scene = sceneBox('n12-colour-scene');
  const choices = choiceRow(COLOUR_CHOICES, 'n12-colour', (k) => void colours(k));
  choices.el.hidden = true;
  const painter = h('div', { class: 'n12-painter' }, paintBox, h('div', { class: 'n12-wools', role: 'group', 'aria-label': 'Wolle' }, ...wools), status, h('div', { class: 'n12-row' }, apprentice, send));

  send.addEventListener('click', () => void sendOff());

  async function sendOff() {
    sent = true;
    workshop.painted = grid.map((r) => [...r]);
    painter.hidden = true;
    ws.root.hidden = false;
    ws.easel(painting());
    ws.root.scrollIntoView?.({ block: 'start', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
    hurry.start(ctx.reducedMotion);
    const close = agreement(grid, painterGrid(N)) >= 0.8 * N * N;
    ws.say(close ? '„Das ist mein Löwe. Ab nach Flandern!“' : '„Das soll mein Löwe sein? Nun, du bist der Hofgelehrte.“', close ? 'happy' : 'frown');
    await ws.ride(0, 'letter');
    await ws.weave(0, grid, undefined, 1200);
    ws.bubble(0, { text: '„Genau nach Brief.“', mood: 'good' });
    await ws.ride(1, 'letter');
    ws.hold(1, undefined);
    ws.bubble(1, { text: '„Welches Rot? Ich habe zwölf!“', mood: 'bad', extra: twelveReds() });
    await pace.wait(900);
    await ws.ride(2, 'letter');
    ws.bubble(2, { text: '„Ich verstehe kein Deutsch.“', mood: 'bad' });
    await ws.ride('home');
    hurry.stop();
    ws.say('„Wie machst du den Brief für alle verständlich?“', 'frown');
    choices.el.hidden = false;
  }

  async function colours(k: number) {
    choices.lock(true);
    scene.show();
    hurry.start(ctx.reducedMotion);
    for (let i = 0; i < 3; i++) ws.bubble(i, undefined);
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
          ws.hold(i, undefined);
          ws.bubble(i, { text: '„Immer noch kein Deutsch!“', mood: 'bad' });
        }
      }
      await ws.ride('home');
      hurry.stop();
      ws.say('„Zwei verschiedene Rot, und in Tournai gar nichts!“', 'cross');
      scene.show('Jeder Weber denkt an andere Kirschen. Und wer kein Deutsch kann, dem helfen auch Kirschen nicht.');
      await letter.morph(grid, 'words', pace, 0);
      choices.tried(k);
      choices.lock(false);
    } else if (k === 1) {
      ws.say('„Drei Übersetzer, für jeden Weber einer.“', 'calm');
      const versions = translated(grid);
      const says = ['„Alles klar.“', '„Jaune? Also Gelb.“', '„Wie übersetzt!“'];
      for (let i = 0; i < 3; i++) {
        await ws.ride(i, 'scroll');
        const v = versions[i]!;
        await ws.weave(i, v.grid, v.gold === 'yellow' ? { dyes: { gold: YELLOW } } : undefined, 900);
        ws.bubble(i, { text: says[i]!, ...(i > 0 ? { mood: 'bad' as const } : {}) });
      }
      await ws.ride('home');
      hurry.stop();
      ws.say('„Drei Übersetzer, drei Fassungen. Das ist ja wie beim Abmalen!“', 'cross');
      scene.show('Der Übersetzer für Arras schreibt „jaune“ für Gold, der für Tournai lässt eine Reihe aus. Jede Übersetzung ist wieder eine Abschrift mit eigenen Fehlern.');
      choices.tried(k);
      choices.lock(false);
    } else {
      ws.easel(h('div', { class: 'n12-note' }, threadSwatch()));
      await letter.morph(grid, 'numbers', pace);
      ws.say('„Fäden statt Worte. Die versteht jeder.“', 'calm');
      for (let i = 0; i < 3; i++) {
        await ws.ride(i, 'threads');
        ws.bubble(i, { text: i === 2 ? '„Un, deux, trois!“' : '„1, 2, 3. Klar!“', mood: 'good' });
        await ws.weave(i, grid, undefined, 1100);
      }
      await ws.ride('home');
      hurry.stop();
      ws.glow(true);
      ws.say('„Drei gleiche Löwen!“', 'happy');
      scene.show('Jeder Weber legt die Fäden neben seine Wolle, und Zahlen versteht er auch ohne Deutsch. Drei Webstühle, drei gleiche Löwen.');
      choices.picked(k);
      ctx.done();
    }
  }

  return {
    root: h('div', { class: 'n12-game', 'data-testid': 'n12-paint' }, painter, ws.root, hurry.el, letter.root, choices.el, scene.el),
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

export function finenessGame(ctx: PlayContext): PlayWidget {
  const pace = pacer(ctx.reducedMotion);
  let n: Fineness = 12;
  let atDoor = false;
  const tried = new Set<Fineness>();
  const gridOf = (f: Fineness) => (f === 12 && workshop.painted ? workshop.painted : painterGrid(f));

  const say = h('p', { class: 'n12-say n12-say-wide', 'data-testid': 'n12-say', 'aria-live': 'polite' });
  const duchess = h('div', { class: 'n12-duchess n12-duchess-small', 'data-mood': 'frown' }, svg(DUCHESS));
  const speak = (text: string, mood: DuchessMood) => {
    say.textContent = text;
    duchess.dataset.mood = mood;
    say.classList.remove('n12-pop');
    void say.offsetWidth;
    say.classList.add('n12-pop');
  };

  const close = h('div', { class: 'n12-close', 'data-testid': 'n12-close' });
  const chapelBanner = h('div', { class: 'n12-chapel-banner' });
  const chapel = h('div', { class: 'n12-chapel', 'data-testid': 'n12-chapel', hidden: true }, svg(CHAPEL), chapelBanner);
  const view = h('div', { class: 'n12-view', 'data-testid': 'n12-view', 'data-n': '12', 'data-at': 'close' }, close, chapel);

  const sizes = FINENESS.map((f) =>
    h('button', { type: 'button', class: 'n12-size', 'data-testid': `n12-size-${f}`, 'aria-pressed': String(f === n), onclick: () => setN(f) }, `${f} × ${f}`),
  );
  const facts = h('div', { class: 'n12-facts', 'data-testid': 'n12-facts' });
  const door = h('button', { type: 'button', class: 'n12-door', 'data-testid': 'n12-door' }, 'Mit der Herzogin an die Kapellentür treten');
  const order = h('button', { type: 'button', class: 'primary n12-order', 'data-testid': 'n12-order' });
  const days = h('div', { class: 'n12-days', 'data-testid': 'n12-days', hidden: true });
  const ws = createWorkshop(pace, { label: 'Drei Webstühle in Brügge, Arras und Tournai', court: false });
  ws.root.hidden = true;
  const scene = sceneBox('n12-fine-scene');
  const controls = h('div', { class: 'n12-controls' }, h('div', { class: 'n12-sizes', role: 'group', 'aria-label': 'Kästchen pro Reihe' }, ...sizes), facts, h('div', { class: 'n12-row' }, door, order));

  /** The letter's pages as sheets (a half sheet for half a page) and the scribes' days. */
  function drawFacts() {
    const p = squares(n) / 288;
    const sheets = Array.from({ length: Math.ceil(p) }, (_, i) => h('i', { class: p - i < 1 ? 'n12-sheet n12-half' : 'n12-sheet' }));
    facts.replaceChildren(
      h('div', { class: 'n12-fact' }, h('b', {}, squares(n).toLocaleString('de-DE')), ' Kästchen'),
      h('div', { class: 'n12-fact' }, h('span', { class: 'n12-sheets', 'aria-hidden': 'true' }, ...sheets), 'Brief: ', h('b', {}, pagesText(n))),
      h('div', { class: 'n12-fact' }, 'Drei Abschriften: ', h('b', {}, daysText(n))),
    );
    facts.dataset.squares = String(squares(n));
    facts.dataset.days = String(scribeDays(n));
  }

  function drawView() {
    view.dataset.n = String(n);
    view.dataset.at = atDoor ? 'door' : 'close';
    close.hidden = atDoor;
    chapel.hidden = !atDoor;
    close.replaceChildren(h('div', { class: 'n12-rod' }), bannerSvg(gridOf(n), 'n12-close-banner'), h('div', { class: 'n12-fringe' }));
    chapelBanner.replaceChildren(bannerSvg(gridOf(n), 'n12-far-banner'));
    door.textContent = atDoor ? 'Wieder nah herangehen' : 'Mit der Herzogin an die Kapellentür treten';
    order.textContent = `Mit ${n} × ${n} weben lassen`;
  }

  const DOOR_SAYS: Record<Fineness, [string, DuchessMood]> = {
    12: ['„Bauklötze, sogar von hier hinten.“', 'frown'],
    24: ['„Ah! Ein schöner Löwe.“', 'happy'],
    48: ['„Ein schöner Löwe. Feiner sehe ich ihn von hier nicht.“', 'happy'],
  };
  const CLOSE_SAYS: Record<Fineness, [string, DuchessMood]> = {
    12: ['„Mein Löwe sieht aus, als wäre er aus Bauklötzen.“', 'frown'],
    24: ['„Schon viel feiner. Aber zwei Seiten Brief.“', 'calm'],
    48: ['„Fein wie ein Gemälde. Acht Seiten Brief, für jeden Weber!“', 'calm'],
  };
  const comment = () => speak(...(atDoor ? DOOR_SAYS : CLOSE_SAYS)[n]);

  function setN(f: Fineness) {
    if (busy) return;
    n = f;
    days.hidden = true;
    sizes.forEach((b, i) => b.setAttribute('aria-pressed', String(FINENESS[i] === f)));
    drawFacts();
    drawView();
    comment();
  }

  door.addEventListener('click', () => {
    if (busy) return;
    atDoor = !atDoor;
    door.classList.remove('n12-pointed');
    drawView();
    comment();
  });

  let busy = false;
  const lock = (on: boolean) => {
    busy = on;
    for (const b of [...sizes, door, order]) b.disabled = on;
  };

  /** The scribes at work: one square per day, filled one after the other. */
  async function scribes(total: number) {
    days.hidden = false;
    const count = Math.ceil(total);
    const label = h('span', { class: 'n12-days-label', 'data-testid': 'n12-day' }, 'Tag 0');
    const boxes = Array.from({ length: count }, (_, i) => h('i', { class: total - i < 1 ? 'n12-day n12-half' : 'n12-day' }));
    days.replaceChildren(h('span', { class: 'n12-quill', 'aria-hidden': 'true' }, '✒'), label, h('span', { class: 'n12-day-row' }, ...boxes));
    for (let i = 0; i < count; i++) {
      boxes[i]!.classList.add('n12-done');
      label.textContent = `Tag ${Math.min(total, i + 1).toLocaleString('de-DE')}`;
      await pace.wait(count > 10 ? 160 : 380);
    }
    days.dataset.done = String(total);
  }

  order.addEventListener('click', () => void place(n));

  async function place(f: Fineness) {
    lock(true);
    scene.show();
    const v = verdict(f);
    if (v === 'blocks') {
      atDoor = true;
      drawView();
      speak('„Sogar von der Kapellentür aus: Bauklötze. So nicht, Hofgelehrter!“', 'cross');
      scene.show('Zwölf Kästchen pro Reihe sind schnell geschrieben, aber der Löwe bleibt klotzig, auch von hinten in der Kapelle.');
      sizes[0]!.classList.add('tried');
      tried.add(f);
      lock(false);
      return;
    }
    await scribes(scribeDays(f));
    if (v === 'too-slow') {
      speak('„Drei Wochen! Und von der Kapellentür sieht man keinen Unterschied zu 24 × 24.“', 'cross');
      scene.show('Bei 48 × 48 ist der Löwe von der Tür aus nicht schöner, aber die Schreiber sitzen über drei Wochen an den drei Abschriften. Doppelt so fein heißt viermal so viel Brief.');
      sizes[2]!.classList.add('tried');
      tried.add(f);
      lock(false);
      return;
    }
    // 24 × 24: six days of copying, then three equal lions.
    speak('„Sechs Tage. Das geht.“', 'calm');
    controls.hidden = true;
    view.hidden = true;
    ws.root.hidden = false;
    ws.reset();
    ws.easel(painting());
    ws.root.scrollIntoView?.({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
    const grid = painterGrid(f);
    for (let i = 0; i < 3; i++) {
      await ws.ride(i, 'threads');
      await ws.weave(i, grid, undefined, 1000);
      ws.bubble(i, { text: '„Fertig!“', mood: 'good' });
    }
    await ws.ride('home');
    ws.glow(true);
    ws.say('„Genau mein Löwe, in allen drei Kapellen.“', 'happy');
    await pace.wait(900);
    atDoor = true;
    drawView();
    view.hidden = false;
    view.classList.add('n12-won');
    view.scrollIntoView?.({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
    speak('„Genau mein Löwe, in allen drei Kapellen. Und von der Tür aus ein schöner Löwe.“', 'happy');
    scene.show('Von der Kapellentür aus ein schöner Löwe, und die drei Abschriften waren in sechs Tagen fertig. Wie fein ein Bild sein muss, hängt davon ab, von wie weit man es anschaut.');
    ctx.done();
  }

  drawFacts();
  drawView();
  comment();

  return {
    root: h(
      'div',
      { class: 'n12-game', 'data-testid': 'n12-fine' },
      h('div', { class: 'n12-court n12-court-small' }, duchess, say),
      view,
      days,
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
