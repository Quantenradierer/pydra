/**
 * T14 "Die Kapelle bis zur Christmette" in the browser; rules in chapel.ts.
 *
 * The building site: on top Jost's Kerbholz, a tally stick with a notch cut for every week and the Christmette as a
 * star on week 16; below it the hill over Eschenbach with the chapel in a cut-away view (foundation, walls, tower,
 * centering, window frames, roof truss, roof, vault, glass, floor, altar, the bell), the foundry in the town on the
 * left, Irmgard and a bench on the right where crews sit and throw dice when there is nothing for them. Under the
 * hill what Irmgard says; under that the wall with the tablets.
 *
 * - jostGame (Schritt 1): Jost builds his alphabetical row and the altar stands on the bare meadow in the rain; he
 *   may go on and leave the mess Irmgard found.
 * - rowGame (Schritt 2): tap tablets to have them built one after the other; bright ones can go now. What lacks its
 *   needs falls over (the glass shatters, the tiles slide into the grass). Week by week the stick fills, past the
 *   Christmette, to week 27.
 * - crewsGame (Schritt 3): three crews work through the row; tap a tablet to hang it at the front. Then a fourth crew.
 * - chainGame (Schritt 4): make a work a week longer and see what moves; mark in red chalk what holds everything up.
 * - rainGame (Schritt 5): the rain makes the vault two weeks longer; spend the Fürst's two purses.
 */
import { h, svg } from '../dom.ts';
import {
  CHAIN,
  CHRISTMETTE,
  DEADLINE,
  doneBy,
  free,
  IRMGARD_ROW,
  JOST_ROW,
  missing,
  needsText,
  RAIN,
  schedule,
  SPEEDUPS,
  tablet,
  toFront,
  totalWeeks,
  waitedOnChain,
  withSpeedups,
  WORKS,
  type Plan,
  type Speedup,
  type Weeks,
  type Work,
} from './chapel.ts';
import { explainCard } from './chapel-explain.ts';
import type { PlayContext, PlayWidget } from './door.ts';

const NS = 'http://www.w3.org/2000/svg';
const LETTERS = 'ABCDE';
const VIEW = { w: 360, h: 210 };
const GROUND = 198;

/** The row the player built in Schritt 2 and settled on in Schritt 3; the later steps use it. */
export const yard: { row?: Work[] } = {};

/** A row that three crews finish in week 15: the player's, or Irmgard's. */
const goodRow = (): Work[] => (yard.row && schedule(yard.row, 3).finish === DEADLINE ? yard.row : [...IRMGARD_ROW]);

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
    get alive() {
      return alive;
    },
    dispose() {
      alive = false;
      for (const t of timers) clearTimeout(t);
    },
  };
}
type Pacer = ReturnType<typeof pacer>;

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, markup = ''): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (markup) e.innerHTML = markup;
  return e;
}

// ------------------------------------------------------------------ the chapel, part by part

const ARCH = (x: number) => `M${x} 166 V142 a11 11 0 0 1 22 0 V166Z`;

/** Each work as drawn on the hill, with the box it grows in (from the bottom; the floor from the left). */
const PARTS: Record<Work, { box: [number, number, number, number]; art: string; from?: 'left' }> = {
  fundament: {
    box: [52, 189, 216, 9],
    art: `<rect class="t14-stone-dark" x="52" y="189" width="216" height="9" rx="1"/>
      <path class="t14-joint" d="M52 193.5 H268 M70 189 V193.5 M100 193.5 V198 M130 189 V193.5 M160 193.5 V198 M190 189 V193.5 M220 193.5 V198 M250 189 V193.5"/>`,
  },
  giessen: {
    box: [20, 178, 22, 20],
    art: `<path class="t14-bell" d="M24 196 q0 -15 7 -15 q7 0 7 15 h2 v2 h-18 v-2Z"/><circle class="t14-bell-dark" cx="31" cy="198" r="1.6"/>`,
  },
  mauern: {
    box: [100, 116, 160, 73],
    art: `<rect class="t14-stone" x="104" y="120" width="152" height="69"/>
      <path class="t14-joint" d="M104 130 H256 M104 140 H256 M104 150 H256 M104 160 H256 M104 170 H256 M104 180 H256 M120 120 V130 M160 120 V130 M200 120 V130 M240 120 V130 M140 130 V140 M180 130 V140 M220 130 V140 M120 170 V180 M160 170 V180 M200 170 V180 M240 170 V180 M140 180 V189 M180 180 V189 M220 180 V189"/>
      <path class="t14-hole" d="${ARCH(131)}"/><path class="t14-hole" d="${ARCH(207)}"/>
      <rect class="t14-stone-dark" x="100" y="116" width="8" height="73"/><rect class="t14-stone-dark" x="252" y="116" width="8" height="73"/>`,
  },
  turm: {
    box: [54, 24, 48, 165],
    art: `<rect class="t14-stone" x="58" y="62" width="40" height="127"/>
      <path class="t14-joint" d="M58 76 H98 M58 100 H98 M58 115 H98 M58 130 H98 M58 145 H98 M58 160 H98 M58 175 H98 M78 100 V115 M68 115 V130 M88 115 V130 M78 130 V145 M68 145 V160 M88 145 V160 M78 160 V175 M68 175 V189 M88 175 V189"/>
      <path class="t14-hole" d="M70 96 V80 a8 8 0 0 1 16 0 V96Z"/>
      <path class="t14-roof" d="M54 64 L78 24 L102 64Z"/><path class="t14-tile-line" d="M66 44 L90 44 M60 54 L96 54"/>
      <path class="t14-cross" d="M78 24 V15 M74.5 18.5 H81.5"/>`,
  },
  geruest: {
    box: [108, 96, 144, 88],
    art: `<path class="t14-wood-line t14-wood-thick" d="M112 130 Q180 98 248 130"/>
      <path class="t14-wood-line" d="M118 127 V184 M146 115 V184 M180 110 V184 M214 115 V184 M242 127 V184 M118 150 L146 132 M146 150 L180 128 M180 128 L214 150 M214 132 L242 150 M112 184 H248"/>`,
  },
  rahmen: {
    box: [128, 128, 104, 40],
    art: `<path class="t14-frame" d="${ARCH(131)}"/><path class="t14-frame" d="${ARCH(207)}"/>
      <path class="t14-frame-thin" d="M142 133 V166 M218 133 V166"/>`,
  },
  dachstuhl: {
    box: [92, 60, 176, 61],
    art: `<path class="t14-wood-line t14-wood-thick" d="M96 119 L180 64 L264 119 M96 119 H264 M180 64 V119"/>
      <path class="t14-wood-line" d="M138 92 L158 119 M222 92 L202 119 M117 105 L130 119 M243 105 L230 119"/>`,
  },
  dach: {
    box: [84, 54, 192, 70],
    art: `<path class="t14-roof" d="M84 124 L180 55 L276 124Z"/>
      <path class="t14-tile-line" d="M161 70 H199 M141 84 H219 M121 98 H239 M102 112 H258 M170 62 V70 M190 62 V70 M160 70 V84 M180 70 V84 M200 70 V84 M150 84 V98 M170 84 V98 M190 84 V98 M210 84 V98 M140 98 V112 M160 98 V112 M200 98 V112 M220 98 V112 M130 112 V124 M150 112 V124 M210 112 V124 M230 112 V124"/>
      <path class="t14-ridge" d="M84 124 L180 55 L276 124"/>`,
  },
  gewoelbe: {
    box: [106, 92, 148, 42],
    art: `<path class="t14-vault-in" d="M108 133 Q180 78 252 133Z"/>
      <path class="t14-vault" d="M106 133 Q180 74 254 133 L246 133 Q180 86 114 133Z"/>
      <path class="t14-rib" d="M180 105 V133 M150 112 L160 133 M210 112 L200 133"/>`,
  },
  glas: {
    box: [128, 128, 104, 40],
    art: `<path class="t14-glass" d="${ARCH(131)}"/><path class="t14-glass" d="${ARCH(207)}"/>
      <path class="t14-glass-red" d="M131 152 H153 V166 H131Z M207 152 H229 V166 H207Z"/>
      <path class="t14-lead" d="M131 152 H153 M207 152 H229 M142 133 V166 M218 133 V166"/>`,
  },
  boden: {
    box: [108, 183, 144, 6],
    from: 'left',
    art: `<rect class="t14-floor" x="108" y="183" width="144" height="6"/>
      <path class="t14-joint" d="M120 183 V189 M132 183 V189 M144 183 V189 M156 183 V189 M168 183 V189 M180 183 V189 M192 183 V189 M204 183 V189 M216 183 V189 M228 183 V189 M240 183 V189"/>`,
  },
  altar: {
    box: [216, 156, 34, 28],
    art: `<rect class="t14-altar" x="222" y="171" width="22" height="13"/><rect class="t14-altar-top" x="219" y="168" width="28" height="3.5" rx="1"/>
      <rect class="t14-altar-cloth" x="225" y="171.5" width="16" height="5"/>
      <path class="t14-cross-gold" d="M233 168 V157 M229 161 H237"/><path class="t14-candle" d="M223 168 v-5 M243 168 v-5"/>
      <circle class="t14-flame" cx="223" cy="161.5" r="1.3"/><circle class="t14-flame" cx="243" cy="161.5" r="1.3"/>`,
  },
  haengen: {
    box: [70, 72, 18, 22],
    art: `<path class="t14-wood-line" d="M70 76 H86"/><g class="t14-bell-swing"><path class="t14-bell" d="M72 92 q0 -14 6 -14 q6 0 6 14 h2 v2 h-16 v-2Z"/><circle class="t14-bell-dark" cx="78" cy="94" r="1.4"/></g>`,
  },
};

/** Where a crew stands while it works on something. */
const SPOT: Record<Work, [number, number]> = {
  fundament: [160, GROUND],
  giessen: [46, GROUND],
  mauern: [128, GROUND],
  turm: [78, GROUND],
  geruest: [165, 184],
  rahmen: [212, GROUND],
  dachstuhl: [180, 119],
  dach: [140, 86],
  gewoelbe: [196, 112],
  glas: [150, 184],
  boden: [196, 184],
  altar: [212, 184],
  haengen: [92, 96],
};

const BENCH = [304, 316, 328, 340];
const START = [276, 266, 256, 246];
/** Where the crews stand among the people at the Christmette. */
const CROWD = [112, 236, 182, 252];

/** What lies in the grass when something falls, and where. */
type Debris = 'stones' | 'beams' | 'tiles' | 'shards' | 'bell' | 'altar' | 'none';
const FALL: Record<Work, { debris: Debris; x: number; word: string; line: (missing: Work[]) => string }> = {
  fundament: { debris: 'none', x: 160, word: '', line: () => '' },
  giessen: { debris: 'none', x: 30, word: '', line: () => '' },
  mauern: { debris: 'stones', x: 150, word: 'Rumms!', line: () => 'Ohne Fundament sackt die Mauer in den Matsch.' },
  turm: { debris: 'stones', x: 76, word: 'Rumms!', line: () => 'Ohne Fundament kippt der Turm.' },
  geruest: { debris: 'beams', x: 172, word: 'Rumms!', line: () => 'Das Gerüst braucht Mauern, an die es sich lehnt.' },
  rahmen: { debris: 'stones', x: 214, word: 'Rumms!', line: () => 'Die Fensterrahmen stehen allein in der Wiese und kippen um.' },
  dachstuhl: { debris: 'beams', x: 196, word: 'Rumms!', line: () => 'Ohne Mauern trägt den Dachstuhl nichts.' },
  dach: { debris: 'tiles', x: 236, word: 'Klapper!', line: () => 'Die Ziegel rutschen ins Gras, sie haben nichts, worauf sie liegen.' },
  gewoelbe: {
    debris: 'stones',
    x: 182,
    word: 'Rumms!',
    line: (m) => (m.includes('geruest') ? 'Ohne Lehrgerüst stürzt das Gewölbe ein.' : 'Der Regen wäscht den Mörtel aus, und das Gewölbe bricht ein.'),
  },
  glas: {
    debris: 'shards',
    x: 140,
    word: 'Klirr!',
    line: (m) => (m.includes('rahmen') ? 'Ohne Rahmen hält kein Glas.' : 'Beim Gewölbemauern fallen Steine, und das Glas zerspringt.'),
  },
  boden: { debris: 'stones', x: 200, word: 'Krach!', line: () => 'Das Gewölbe kommt noch: Seine Steine zerschlagen das neue Pflaster.' },
  altar: { debris: 'altar', x: 233, word: 'Platsch!', line: () => 'Der Altar steht auf der nackten Wiese im Regen.' },
  haengen: {
    debris: 'bell',
    x: 92,
    word: 'Dong!',
    line: (m) => (m.includes('giessen') ? 'Welche Glocke? Sie ist noch gar nicht gegossen.' : 'Die Glocke plumpst ins Gras: Es gibt keinen Turm, an den man sie hängt.'),
  },
};

const DEBRIS: Record<Exclude<Debris, 'none'>, string> = {
  stones: `<rect class="t14-stone" x="-9" y="-4" width="7" height="4"/><rect class="t14-stone-dark" x="-2" y="-5" width="6" height="5"/><rect class="t14-stone" x="4" y="-3.5" width="6" height="3.5"/><rect class="t14-stone" x="-5" y="-8" width="6" height="4"/>`,
  beams: `<path class="t14-wood-line t14-wood-thick" d="M-14 -1 L12 -4 M-10 -6 L14 -1 M-4 -1 L6 -9"/>`,
  tiles: `<path class="t14-roof" d="M-12 0 L-8 -3 L-3 0Z M-5 0 L0 -4 L4 0Z M2 0 L7 -3 L12 0Z M-6 -3 L-1 -7 L3 -3Z"/>`,
  shards: `<path class="t14-glass" d="M-8 0 L-6 -5 L-3 0Z M-2 0 L1 -6 L3 0Z M4 0 L7 -4 L9 0Z"/><path class="t14-glass-red" d="M-4 0 L-3 -3 L-1 0Z M5 0 L6 -2 L8 0Z"/>`,
  bell: `<g transform="rotate(-70)"><path class="t14-bell" d="M-6 6 q0 -14 6 -14 q6 0 6 14 h2 v2 h-16 v-2Z"/></g>`,
  altar: `<g transform="rotate(-6)"><rect class="t14-altar" x="-11" y="-13" width="22" height="13"/><rect class="t14-altar-top" x="-14" y="-16" width="28" height="3.5" rx="1"/><path class="t14-cross-gold" d="M0 -16 V-27 M-4 -23 H4"/></g>
    <g class="t14-cloud-small"><ellipse cx="0" cy="-42" rx="16" ry="6"/><ellipse cx="-8" cy="-45" rx="8" ry="6"/><ellipse cx="7" cy="-46" rx="9" ry="7"/></g>
    <path class="t14-drops" d="M-10 -34 l-2 6 M-3 -33 l-2 6 M4 -34 l-2 6 M11 -33 l-2 6 M-6 -24 l-2 6 M8 -24 l-2 6"/>
    <ellipse class="t14-puddle" cx="0" cy="1" rx="18" ry="2"/>`,
};

// ------------------------------------------------------------------ people

const CAPS = ['#c0392b', '#2f6db3', '#2f8a3e', '#d9a21b'];

function personArt(cls: string, tunic: string, extra = ''): string {
  return `<g class="${cls}">
    <path class="t14-legs" d="M-2.5 -7 L-3 0 M2.5 -7 L3 0"/>
    <path class="t14-tunic" style="fill:${tunic}" d="M-5 -7 Q-5 -16 0 -16 Q5 -16 5 -7Z"/>
    <path class="t14-arm" d="M4 -13 L8 -16"/><path class="t14-hammer" d="M8 -16 L9 -20 M7 -20.5 H11"/>
    <circle class="t14-skin" cx="0" cy="-19.5" r="3.6"/>
    ${extra}
  </g>`;
}

const crewArt = (c: number) =>
  personArt('t14-worker', '#8a6a4a', `<path class="t14-cap" style="fill:${CAPS[c]}" d="M-3.8 -20.5 Q0 -26 3.8 -20.5Z"/><circle class="t14-lantern" cx="7" cy="-9" r="2"/>`);

const IRMGARD = `<g class="t14-irmgard" transform="translate(286 ${GROUND})">
  <path class="t14-tunic" style="fill:#6b3f6e" d="M-7 0 Q-7 -20 0 -21 Q7 -20 7 0Z"/>
  <rect class="t14-plan" x="-11" y="-17" width="8" height="10" rx="1"/>
  <circle class="t14-skin" cx="0" cy="-25" r="4.4"/>
  <path class="t14-veil" d="M-5 -26 Q0 -32 5 -26 L5.5 -20 Q4 -23 0 -23 Q-4 -23 -5.5 -20Z"/>
  <g class="t14-face"><circle cx="-1.6" cy="-25" r="0.6"/><circle cx="1.6" cy="-25" r="0.6"/>
    <path class="t14-mouth t14-mouth-calm" d="M-1.4 -22.6 H1.4"/><path class="t14-mouth t14-mouth-happy" d="M-1.8 -23 Q0 -21.2 1.8 -23"/><path class="t14-mouth t14-mouth-worried" d="M-1.8 -22 Q0 -23.6 1.8 -22"/></g>
</g>`;

const FOUNDRY = `<g class="t14-foundry">
  <path class="t14-hut" d="M4 198 V176 L22 164 L40 176 V198Z"/><path class="t14-hut-roof" d="M1 177 L22 162 L43 177"/>
  <rect class="t14-chimney" x="31" y="160" width="5" height="12"/><path class="t14-hole" d="M16 198 V186 h8 v12Z"/>
  <g class="t14-smoke"><circle cx="34" cy="154" r="3"/><circle cx="37" cy="147" r="4"/><circle cx="34" cy="139" r="5"/></g>
</g>`;

const BENCH_ART = `<g class="t14-bench"><path class="t14-wood-line t14-wood-thick" d="M298 190 H348"/><path class="t14-wood-line" d="M301 190 V198 M345 190 V198"/>
  <rect class="t14-dice" x="321" y="194" width="3.5" height="3.5" rx="0.6"/><rect class="t14-dice" x="326" y="195" width="3.5" height="3.5" rx="0.6"/></g>`;

const VILLAGER_X = [128, 146, 164, 200, 218];
const villagerArt = (i: number) =>
  personArt('t14-villager', ['#5b6b8a', '#8a4b3a', '#4b7a5a', '#7a6a4a', '#6a5a8a'][i]!, `<path class="t14-hood" d="M-4 -20 Q0 -26 4 -20"/><circle class="t14-lantern" cx="-6" cy="-9" r="2"/>`);

// ------------------------------------------------------------------ the scene

/** The finished chapel as a dashed outline on the hill: the goal, which the parts fill as they are built. */
const GHOST = `<g class="t14-ghost"><path d="M58 189 V64 H54 L78 24 L102 64 H98 V189 M100 189 V124 H84 L180 55 L276 124 H260 V189"/></g>`;

export type Mood = 'calm' | 'happy' | 'worried';
export type Bubble = { text: string; mood?: 'good' | 'bad' };
type Weather = 'clear' | 'rain' | 'snow';

export interface Site {
  root: HTMLElement;
  /** What Irmgard says, and how she looks. */
  say(text: string, mood?: Mood): void;
  /** How far a work stands: 0 not at all, 1 finished, in between while it is built. */
  part(w: Work, progress: number): void;
  /** Something is built without its needs and falls over; it leaves debris in the grass. */
  fall(w: Work, missing: readonly Work[]): Promise<void>;
  /** How many crews are on the site (the others are gone); where crew c stands. */
  crews(n: number): void;
  crew(c: number, at: Work | 'bench' | 'start' | 'crowd'): void;
  bubble(key: string, at: [number, number] | undefined, b?: Bubble): void;
  /** For every crew: how many weeks it sat on the bench. */
  idle(weeks: number): void;
  weather(w: Weather): void;
  night(on: boolean): void;
  villagers(on: boolean): void;
  ring(): void;
  /** A part in red chalk, or flashing because it moved. */
  mark(w: Work, kind: 'red' | 'flash' | 'probe', on: boolean): void;
  glow(on: boolean): void;
  stick: Stick;
  /** Everything gone: an empty hill. */
  clear(): void;
}

let siteId = 0;

export function createSite(pace: Pacer, opts: { label?: string } = {}): Site {
  const id = `t14-${++siteId}`;
  const art = svg(`<svg class="t14-hill" viewBox="0 0 ${VIEW.w} ${VIEW.h}" aria-hidden="true">
    <defs>${WORKS.map((w) => `<clipPath id="${id}-${w}"><rect/></clipPath>`).join('')}</defs>
    <rect class="t14-sky" width="${VIEW.w}" height="${VIEW.h}"/>
    <g class="t14-stars"><circle cx="40" cy="20" r="1"/><circle cx="130" cy="14" r="1.2"/><circle cx="220" cy="24" r="0.9"/><circle cx="300" cy="12" r="1.2"/><circle cx="335" cy="44" r="0.8"/><path class="t14-star-big" d="M250 30 l2 5 5 0.5 -4 3 1.5 5 -4.5 -3 -4.5 3 1.5 -5 -4 -3 5 -0.5Z"/></g>
    <path class="t14-far" d="M0 170 Q60 150 120 166 T240 160 T360 168 V210 H0Z"/>
    <path class="t14-ground" d="M0 210 V200 Q20 ${GROUND} 50 ${GROUND} H300 Q340 ${GROUND} 360 196 V210Z"/>
    ${FOUNDRY}
    ${GHOST}
    <g class="t14-parts"></g>
    <g class="t14-mess"></g>
    ${BENCH_ART}
    ${IRMGARD}
    <g class="t14-people"></g>
    <g class="t14-weather"><g class="t14-rain"></g><g class="t14-snow"></g></g>
  </svg>`);
  const partsG = art.querySelector<SVGGElement>('.t14-parts')!;
  const messG = art.querySelector<SVGGElement>('.t14-mess')!;
  const peopleG = art.querySelector<SVGGElement>('.t14-people')!;
  const rainG = art.querySelector<SVGGElement>('.t14-rain')!;
  const snowG = art.querySelector<SVGGElement>('.t14-snow')!;
  for (let i = 0; i < 26; i++) rainG.append(el('path', { d: `M${(i * 37) % 360} ${(i * 53) % 150} l-4 12` }));
  for (let i = 0; i < 30; i++) snowG.append(el('circle', { cx: (i * 41) % 360, cy: (i * 29) % 180, r: 1 + (i % 3) * 0.4 }));

  // The parts, in drawing order: back wall first, roof and tower last.
  const DRAW: readonly Work[] = ['fundament', 'giessen', 'mauern', 'rahmen', 'glas', 'boden', 'altar', 'geruest', 'dachstuhl', 'dach', 'gewoelbe', 'turm', 'haengen'];
  const parts = new Map<Work, { g: SVGGElement; clip: SVGRectElement; progress: number }>();
  for (const w of DRAW) {
    const p = PARTS[w];
    const g = el('g', { class: `t14-part t14-part-${w}`, 'data-work': w, 'clip-path': `url(#${id}-${w})` }, p.art);
    partsG.append(g);
    parts.set(w, { g, clip: art.querySelector<SVGRectElement>(`#${id}-${w} rect`)!, progress: 0 });
  }

  const crewGs = CAPS.map((_, c) => {
    const g = el('g', { class: 't14-crew', 'data-crew': c }, crewArt(c));
    peopleG.append(g);
    return g;
  });
  const crewAt: [number, number][] = CAPS.map((_, c) => [START[c]!, GROUND]);
  const villagerG = el('g', { class: 't14-villagers' }, VILLAGER_X.map((x, i) => `<g transform="translate(${x} ${GROUND})">${villagerArt(i)}</g>`).join(''));
  peopleG.append(villagerG);

  const bubbles = h('div', { class: 't14-bubbles' });
  const bubbleEls = new Map<string, HTMLElement>();
  const idleBadge = h('span', { class: 't14-idle', 'data-testid': 't14-idle', 'data-weeks': '0', hidden: true });

  const stick = createStick();
  const speech = h('p', { class: 't14-say', 'data-testid': 't14-say', 'aria-live': 'polite', hidden: true });
  const view = h('div', { class: 't14-view' }, art, bubbles, idleBadge);
  const root = h(
    'div',
    { class: 't14-scene', 'data-testid': 't14-scene', 'data-mood': 'calm', role: 'img', 'aria-label': opts.label ?? 'Der Hügel über Eschenbach mit der Baustelle der Kapelle, Irmgard und eine Bank' },
    stick.el,
    view,
    speech,
  );

  const placeCrew = (c: number, x: number, y: number, sitting: boolean) => {
    const g = crewGs[c]!;
    const d = pace.ms(450);
    g.style.transition = d ? `transform ${d}ms ease-in-out` : 'none';
    g.style.transform = `translate(${x}px, ${y}px)`;
    g.classList.toggle('t14-sit', sitting);
    crewAt[c] = [x, y];
  };
  CAPS.forEach((_, c) => placeCrew(c, START[c]!, GROUND, false));

  const site: Site = {
    root,
    stick,
    say(text, mood) {
      speech.hidden = !text;
      speech.textContent = text;
      if (mood) root.dataset.mood = mood;
      speech.classList.remove('t14-pop');
      void speech.offsetWidth;
      speech.classList.add('t14-pop');
    },
    part(w, progress) {
      const p = parts.get(w)!;
      const [x, y, bw, bh] = PARTS[w].box;
      const q = Math.max(0, Math.min(1, progress));
      p.progress = q;
      if (PARTS[w].from === 'left') {
        p.clip.setAttribute('x', String(x - 1));
        p.clip.setAttribute('y', String(y - 1));
        p.clip.setAttribute('width', String((bw + 2) * q));
        p.clip.setAttribute('height', String(bh + 2));
      } else {
        p.clip.setAttribute('x', String(x - 2));
        p.clip.setAttribute('y', String(y - 1 + (bh + 2) * (1 - q)));
        p.clip.setAttribute('width', String(bw + 4));
        p.clip.setAttribute('height', String((bh + 2) * q));
      }
      p.g.classList.toggle('t14-building', q > 0 && q < 1);
      p.g.dataset.progress = q === 1 ? 'done' : q === 0 ? 'none' : 'part';
      // The foundry's bell goes into the tower; the centering comes out once the floor is laid.
      if (w === 'haengen') parts.get('giessen')!.g.classList.toggle('t14-moved-away', q === 1);
      if (w === 'boden') parts.get('geruest')!.g.classList.toggle('t14-moved-away', q === 1);
      root.dataset.built = [...parts].filter(([, v]) => v.progress === 1).length.toString();
    },
    async fall(w, miss) {
      const f = FALL[w];
      if (f.debris === 'none') return;
      if (w === 'haengen' && miss.includes('giessen')) {
        site.bubble('fall', [SPOT.haengen[0], GROUND - 26], { text: 'Hm?', mood: 'bad' });
        await pace.wait(700);
        return;
      }
      if (f.debris !== 'altar') {
        // The part stands for a moment, wobbles and falls.
        const [, y, , bh] = PARTS[w].box;
        const ghost = el('g', { class: 't14-falling' }, PARTS[w].art);
        ghost.style.setProperty('--drop', `${GROUND - (y + bh)}px`);
        ghost.style.setProperty('--tilt', `${f.x > 180 ? 24 : -24}deg`);
        partsG.append(ghost);
        await pace.wait(900);
        ghost.remove();
      }
      const d = el('g', { class: `t14-debris t14-debris-${f.debris}`, transform: `translate(${f.x} ${GROUND})` }, DEBRIS[f.debris]);
      messG.append(d);
      site.bubble('fall', [f.x, GROUND - (f.debris === 'altar' ? 52 : 18)], { text: f.word, mood: 'bad' });
      await pace.wait(500);
    },
    crews(n) {
      crewGs.forEach((g, c) => g.classList.toggle('t14-away', c >= n));
    },
    crew(c, at) {
      const g = crewGs[c]!;
      if (at === 'bench') placeCrew(c, BENCH[c]!, 190, true);
      else if (at === 'crowd') placeCrew(c, CROWD[c]!, GROUND, false);
      else if (at === 'start') placeCrew(c, START[c]!, GROUND, false);
      else placeCrew(c, SPOT[at][0] + (c - 1) * 2, SPOT[at][1], false);
      g.classList.toggle('t14-working', at !== 'bench' && at !== 'start' && at !== 'crowd');
      g.classList.toggle('t14-festive', at === 'crowd');
    },
    bubble(key, at, b) {
      let e = bubbleEls.get(key);
      if (!at || !b) {
        e?.remove();
        bubbleEls.delete(key);
        return;
      }
      if (!e) {
        e = h('div', { class: 't14-bubble', 'data-testid': `t14-bubble-${key}` });
        bubbles.append(e);
        bubbleEls.set(key, e);
      }
      const x = (at[0] / VIEW.w) * 100;
      e.style.left = `${x}%`;
      e.style.top = `${(at[1] / VIEW.h) * 100}%`;
      e.className = `t14-bubble${b.mood ? ` t14-bubble-${b.mood}` : ''}${x < 18 ? ' t14-bubble-left' : x > 82 ? ' t14-bubble-right' : ''}`;
      e.textContent = b.text;
      void e.offsetWidth;
      e.classList.add('t14-pop');
    },
    idle(weeks) {
      idleBadge.hidden = weeks <= 0 || root.classList.contains('t14-night');
      if (idleBadge.dataset.weeks !== String(weeks)) {
        idleBadge.dataset.weeks = String(weeks);
        idleBadge.textContent = `${weeks} ${weeks === 1 ? 'Woche' : 'Wochen'} auf der Bank`;
        idleBadge.classList.remove('t14-bump');
        void idleBadge.offsetWidth;
        idleBadge.classList.add('t14-bump');
      }
    },
    weather(w) {
      root.dataset.weather = w;
    },
    night(on) {
      root.classList.toggle('t14-night', on);
      // The night is festive: no counting of idle weeks, the crews come along with lanterns.
      idleBadge.hidden = on || idleBadge.dataset.weeks === '0';
      if (on) crewGs.forEach((_, c) => site.crew(c, 'crowd'));
    },
    villagers(on) {
      villagerG.classList.toggle('t14-here', on);
    },
    ring() {
      root.classList.remove('t14-ringing');
      void root.offsetWidth;
      root.classList.add('t14-ringing');
      if (parts.get('haengen')!.progress === 1) site.bubble('bell', [SPOT.haengen[0] - 14, 70], { text: 'Bimm! Bamm!', mood: 'good' });
    },
    mark(w, kind, on) {
      parts.get(w)!.g.classList.toggle(`t14-${kind}`, on);
    },
    glow(on) {
      root.classList.toggle('t14-glow', on);
    },
    clear() {
      for (const w of WORKS) {
        site.part(w, 0);
        for (const k of ['red', 'flash', 'probe'] as const) site.mark(w, k, false);
      }
      messG.replaceChildren();
      for (const k of [...bubbleEls.keys()]) site.bubble(k, undefined);
      site.weather('clear');
      site.night(false);
      site.villagers(false);
      site.glow(false);
      site.idle(0);
      root.classList.remove('t14-ringing');
    },
  };
  site.clear();
  return site;
}

// ------------------------------------------------------------------ the Kerbholz

export interface Stick {
  el: HTMLElement;
  /** How many weeks the stick has room for (at least 16). */
  length(n: number): void;
  /** Cut the notches up to this week. */
  cut(week: number): void;
  /** Mark the week the chapel is finished (or none). */
  finish(week: number | undefined): void;
}

function createStick(): Stick {
  const label = h('span', { class: 't14-stick-label' }, 'Woche 0');
  const notches = h('div', { class: 't14-notches' });
  const el = h('div', { class: 't14-stick', 'data-testid': 't14-stick', 'data-week': '0', 'aria-label': 'Kerbholz: eine Kerbe für jede Woche, die Christmette in Woche 16' }, label, notches, h('span', { class: 't14-stick-goal', 'aria-hidden': 'true' }, `★ Christmette in Woche ${CHRISTMETTE}: bis dahin fertig!`));
  let cells: HTMLElement[] = [];
  const stick: Stick = {
    el,
    length(n) {
      const len = Math.max(CHRISTMETTE, n);
      if (cells.length === len) return;
      cells = Array.from({ length: len }, (_, i) =>
        h('i', { class: `t14-notch${i + 1 > DEADLINE ? ' t14-late' : ''}${i + 1 === CHRISTMETTE ? ' t14-mette' : ''}`, 'data-w': String(i + 1) }, i + 1 === CHRISTMETTE ? '★' : ''),
      );
      notches.replaceChildren(...cells);
      notches.style.setProperty('--n', String(len));
      stick.cut(Number(el.dataset.week));
    },
    cut(week) {
      const before = Number(el.dataset.week);
      el.dataset.week = String(week);
      label.textContent = week ? `Woche ${week}` : 'Woche 0';
      label.classList.toggle('t14-late-label', week > DEADLINE);
      cells.forEach((c, i) => {
        c.classList.toggle('t14-cut', i < week);
        if (i === week - 1 && week > before) {
          c.classList.remove('t14-bump');
          void c.offsetWidth;
          c.classList.add('t14-bump');
        }
      });
    },
    finish(week) {
      if (week === undefined) delete el.dataset.finish;
      else el.dataset.finish = String(week);
      cells.forEach((c, i) => c.classList.toggle('t14-end', i + 1 === week));
    },
  };
  stick.length(CHRISTMETTE);
  return stick;
}

// ------------------------------------------------------------------ the tablets

type TabState = 'free' | 'blocked' | 'built' | 'row' | 'taken' | 'done' | 'fail';

interface Board {
  el: HTMLElement;
  /** Show the tablets in this order; numbered if `numbered`. */
  order(row: readonly Work[], numbered: boolean): void;
  state(w: Work, s: TabState, crew?: number): void;
  /** A small line under the tablet (in Schritt 4 the week it is finished). */
  note(w: Work, text: string, kind?: 'later' | 'same' | ''): void;
  number(w: Work, n: number | undefined): void;
  weeks(w: Work, n: number, changed?: boolean): void;
  flag(w: Work, cls: 'glow' | 'red' | 'pulse' | 'shake' | 'probe', on: boolean): void;
  lock(on: boolean): void;
  button(w: Work): HTMLButtonElement;
}

const tally = (n: number) => `${n} Wo.`;

/** Short names for what a tablet needs, so a tablet stays two lines on a phone. */
const NEED: Partial<Record<Work, string>> = { rahmen: 'Rahmen', giessen: 'Glocke', geruest: 'Gerüst' };
const needName = (w: Work) => NEED[w] ?? tablet(w).short;

function createBoard(onTap: (w: Work) => void): Board {
  const buttons = new Map<Work, HTMLButtonElement>();
  const parts = new Map<Work, { n: HTMLElement; weeks: HTMLElement; note: HTMLElement }>();
  for (const t of [...WORKS].map(tablet)) {
    const n = h('span', { class: 't14-tab-n' });
    const weeks = h('span', { class: 't14-tab-weeks', title: `${t.weeks} Wochen` }, tally(t.weeks));
    const note = h('span', { class: 't14-tab-note' });
    const b = h(
      'button',
      {
        type: 'button',
        class: 't14-tablet',
        'data-testid': `t14-tablet-${t.id}`,
        'data-work': t.id,
        'aria-label': `${t.name}, ${t.weeks} ${t.weeks === 1 ? 'Woche' : 'Wochen'}${t.needs.length ? `, braucht ${t.needs.map((x) => tablet(x).short).join(' und ')}` : ''}`,
        onclick: () => onTap(t.id),
      },
      n,
      h('span', { class: 't14-tab-name' }, t.id === 'rahmen' ? 'Fenster\u00adrahmen' : t.short),
      h('span', { class: 't14-tab-info' }, weeks, h('span', { class: 't14-tab-needs' }, t.needs.length ? `nach ${t.needs.map(needName).join(', ')}` : 'gleich los')),
      note,
    );
    buttons.set(t.id, b);
    parts.set(t.id, { n, weeks, note });
  }
  const el = h('div', { class: 't14-board', 'data-testid': 't14-board' });
  return {
    el,
    order(row, numbered) {
      el.replaceChildren(...row.map((w) => buttons.get(w)!));
      row.forEach((w, i) => (parts.get(w)!.n.textContent = numbered ? String(i + 1) : ''));
      el.dataset.order = row.join(',');
    },
    state(w, s, crew) {
      const b = buttons.get(w)!;
      b.dataset.state = s;
      if (crew === undefined) b.style.removeProperty('--crew');
      else b.style.setProperty('--crew', CAPS[crew]!);
    },
    note(w, text, kind = '') {
      const n = parts.get(w)!.note;
      n.textContent = text;
      n.dataset.kind = kind;
    },
    number(w, n) {
      parts.get(w)!.n.textContent = n === undefined ? '' : String(n);
    },
    weeks(w, n, changed = false) {
      const e = parts.get(w)!.weeks;
      e.textContent = tally(n);
      e.classList.toggle('t14-changed', changed);
    },
    flag(w, cls, on) {
      const b = buttons.get(w)!;
      if (cls === 'shake' && on) {
        b.classList.remove('t14-shake');
        void b.offsetWidth;
      }
      b.classList.toggle(`t14-${cls}`, on);
    },
    lock(on) {
      el.classList.toggle('t14-locked', on);
      for (const b of buttons.values()) b.disabled = on || b.dataset.state === 'built';
    },
    button: (w) => buttons.get(w)!,
  };
}

// ------------------------------------------------------------------ small parts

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

function hurryButton(pace: Pacer) {
  const b = h('button', { type: 'button', class: 't14-hurry', 'data-testid': 't14-hurry', hidden: true }, 'Schneller');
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

/** Brings the hill into view when something starts to play out there. */
const reveal = (site: Site) => site.root.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

const primary = (label: string, testId: string, onclick: () => void) => h('button', { type: 'button', class: 'primary t14-go', 'data-testid': testId, onclick }, label);
/** A button that nods until it is used once. */
const beckoning = (b: HTMLButtonElement) => {
  b.classList.add('t14-beckon');
  b.addEventListener('click', () => b.classList.remove('t14-beckon'), { once: true });
  return b;
};

const short = (w: Work) => tablet(w).short;
const list = (ws: readonly Work[]) => (ws.length < 2 ? ws.map(short).join('') : `${ws.slice(0, -1).map(short).join(', ')} und ${short(ws.at(-1)!)}`);

/** Builds one work in place, week by week (the stick counts on from `week`); returns the week after. */
async function buildOne(site: Site, pace: Pacer, w: Work, week: number, perWeek: number, onWeek?: (week: number) => Promise<void> | void): Promise<number> {
  const n = tablet(w).weeks;
  site.part(w, 0.08);
  for (let k = 1; k <= n; k++) {
    await pace.wait(perWeek);
    site.part(w, k / n);
    site.stick.cut(week + k);
    await onWeek?.(week + k);
  }
  return week + n;
}

/** Plays a plan week by week: crews walk to their work or to the bench, parts grow, the stick is cut; stops at the
 *  Christmette if the chapel is not finished by then. Returns the last week shown. */
async function playPlan(site: Site, pace: Pacer, board: Board | undefined, plan: Plan, perWeek: number, changed: Weeks = {}): Promise<number> {
  const last = Math.min(plan.finish, CHRISTMETTE - 1);
  let idle = 0;
  const wasIdle = new Set<number>();
  for (let week = 1; week <= last; week++) {
    // Who takes up what at the start of this week.
    for (const j of plan.jobs.filter((x) => x.start === week - 1)) {
      board?.state(j.work, 'taken', j.crew);
      site.crew(j.crew, j.work);
      site.part(j.work, 0.05);
      site.bubble(`crew${j.crew}`, undefined);
      wasIdle.delete(j.crew);
      if (j.work === 'gewoelbe' && changed.gewoelbe) site.weather('rain');
    }
    const busy = new Set(plan.jobs.filter((j) => j.start < week && week <= j.end).map((j) => j.crew));
    for (let c = 0; c < plan.crews; c++) {
      if (busy.has(c)) continue;
      idle++;
      if (!wasIdle.has(c)) {
        wasIdle.add(c);
        site.crew(c, 'bench');
        site.bubble(`crew${c}`, [BENCH[c]!, 166], { text: 'Nichts frei!' });
      }
    }
    await pace.wait(perWeek);
    for (const j of plan.jobs.filter((x) => x.start < week && week <= x.end)) site.part(j.work, (week - j.start) / (j.end - j.start));
    site.stick.cut(week);
    site.idle(idle);
    for (const j of plan.jobs.filter((x) => x.end === week)) {
      board?.state(j.work, 'done', j.crew);
      if (j.work === 'gewoelbe') site.weather('clear');
    }
    for (let c = 0; c < plan.crews; c++) if (wasIdle.has(c) && week % 3 === 0) site.bubble(`crew${c}`, undefined);
  }
  for (let c = 0; c < plan.crews; c++) site.bubble(`crew${c}`, undefined);
  return last;
}

/** The Christmette comes and the chapel is not finished: night, snow, the people of Eschenbach in the half-built nave. */
async function metteTooEarly(site: Site, pace: Pacer, plan: Plan) {
  const lacking = WORKS.filter((w) => !doneBy(plan, DEADLINE).includes(w));
  site.stick.length(CHRISTMETTE);
  site.stick.cut(CHRISTMETTE);
  site.night(true);
  site.weather('snow');
  site.villagers(true);
  await pace.wait(500);
  const what = lacking.includes('altar') ? 'Wo ist denn der Altar?' : 'Hier wird ja noch gebaut!';
  site.bubble('people', [170, 160], { text: what, mood: 'bad' });
  return lacking;
}

/** The Christmette in the finished chapel: night, the windows glow, the people come up with lanterns, the bell rings. */
async function metteInTime(site: Site, pace: Pacer, week: number) {
  site.stick.finish(week);
  site.glow(true);
  await pace.wait(400);
  site.night(true);
  site.weather('snow');
  site.villagers(true);
  await pace.wait(400);
  site.ring();
  site.bubble('people', [172, 158], { text: 'Frohe Weihnacht!', mood: 'good' });
}

// ------------------------------------------------------------------ Schritt 1: Jost's row

export function jostGame(ctx: PlayContext): PlayWidget {
  const pace = pacer(ctx.reducedMotion);
  const site = createSite(pace);
  const board = createBoard(() => {});
  const hurry = hurryButton(pace);
  board.order(JOST_ROW, true);
  for (const w of WORKS) board.state(w, 'row');
  board.lock(true);
  site.crews(1);
  site.stick.el.hidden = true;
  site.say('„Jost baut nach dem Alphabet. Ob das hält?“', 'calm');
  const go = beckoning(primary('Jost bauen lassen', 't14-jost', () => void run(0)));
  const more = primary('Jost weitermachen lassen', 't14-jost-more', () => void run(1));
  more.hidden = true;
  const scene = sceneBox('t14-jost-scene');

  async function run(from: number) {
    go.hidden = true;
    reveal(site);
    more.hidden = true;
    hurry.start(ctx.reducedMotion);
    const built: Work[] = JOST_ROW.slice(0, from).filter((w) => site.root.querySelector(`.t14-part-${w}[data-progress="done"]`));
    for (let i = from; i < JOST_ROW.length; i++) {
      const w = JOST_ROW[i]!;
      board.state(w, 'taken', 0);
      site.crew(0, w);
      await pace.wait(450);
      const miss = missing(w, built);
      if (miss.length) {
        board.state(w, 'fail');
        site.part(w, 0);
        await site.fall(w, miss);
        if (from === 0) {
          site.say(`„${FALL[w].line(miss)} ${needsText(w, miss)}.“`, 'worried');
          site.crew(0, 'start');
          hurry.stop();
          scene.show('Jost nimmt einfach das nächste Täfelchen, ohne nachzusehen, ob steht, was es braucht.');
          more.hidden = false;
          ctx.done();
          return;
        }
      } else {
        await buildOne(site, pace, w, 0, 120);
        site.stick.cut(0);
        board.state(w, 'done', 0);
        built.push(w);
      }
      site.bubble('fall', undefined);
    }
    site.crew(0, 'start');
    hurry.stop();
    site.say(`„So sah es aus, als ich zurückkam. ${built.length} Arbeiten stehen, ${JOST_ROW.length - built.length} liegen im Gras.“`, 'worried');
    scene.show(`Es halten nur ${list(built)}: Sie brauchen nichts oder kamen zufällig nach dem, was sie brauchen.`);
  }

  return {
    root: h('div', { class: 't14-game', 'data-testid': 't14-jost-game' }, site.root, h('div', { class: 't14-controls' }, go, more, hurry.el), scene.el, board.el),
    dispose: () => pace.dispose(),
  };
}

// ------------------------------------------------------------------ Schritt 2: one crew, tablet by tablet

export function rowGame(ctx: PlayContext): PlayWidget {
  const pace = pacer(ctx.reducedMotion);
  const site = createSite(pace);
  const row: Work[] = [];
  let week = 0;
  let busy = false;
  let level = 0;
  let metteSeen = false;
  const board = createBoard((w) => void tap(w));
  board.order(WORKS, false);
  site.crews(1);
  site.say('„Tipp an, was gebaut wird. Was hell ist, kann jetzt drankommen.“', 'calm');
  const scholar = primary('Der Hofgelehrte legt das nächste hin', 't14-scholar', () => {
    const next = free(row)[0];
    if (next) void tap(next);
  });
  scholar.hidden = true;
  const scene = sceneBox('t14-row-scene');
  const card = explainCard('order');

  const paint = (fresh: readonly Work[] = []) => {
    const open = free(row);
    for (const w of WORKS) {
      board.state(w, row.includes(w) ? 'built' : open.includes(w) ? 'free' : 'blocked');
      board.flag(w, 'pulse', level >= 2 && fresh.includes(w));
      board.flag(w, 'glow', row.length === 0 && open.includes(w));
    }
    board.lock(busy);
  };
  paint();

  async function tap(w: Work) {
    if (busy || row.includes(w)) return;
    busy = true;
    paint();
    site.bubble('fall', undefined);
    site.crew(0, w);
    await pace.wait(400);
    const miss = missing(w, row);
    if (miss.length) {
      board.flag(w, 'shake', true);
      await site.fall(w, miss);
      site.say(`„${FALL[w].line(miss)} ${needsText(w, miss)}.“`, 'worried');
      site.crew(0, 'start');
      busy = false;
      paint();
      return;
    }
    const before = free(row);
    week = await buildOne(site, pace, w, week, 260, async (wk) => {
      if (wk > DEADLINE) site.stick.length(totalWeeks());
      if (wk === CHRISTMETTE && !metteSeen) {
        metteSeen = true;
        site.night(true);
        site.weather('snow');
        site.villagers(true);
        site.bubble('people', [170, 160], { text: 'Christmette im Rohbau?', mood: 'bad' });
        site.say('„Die Christmette! Und wir sind noch lange nicht fertig.“', 'worried');
        await pace.wait(1600);
        site.night(false);
        site.weather('clear');
        site.villagers(false);
        site.bubble('people', undefined);
        site.crew(0, w);
      }
    });
    row.push(w);
    board.number(w, row.length);
    site.crew(0, 'start');
    const fresh = free(row).filter((x) => !before.includes(x));
    busy = false;
    paint(fresh);
    if (row.length < WORKS.length) {
      if (!metteSeen) site.say(`„${tablet(w).name}: ${tablet(w).weeks} ${tablet(w).weeks === 1 ? 'Woche' : 'Wochen'}. Was kommt als Nächstes?“`, 'calm');
      return;
    }
    yard.row = [...row];
    scholar.hidden = true;
    site.stick.finish(week);
    site.glow(true);
    site.say(`„Alles steht, aber erst in Woche ${week}, im März. Weihnachten ist in ${CHRISTMETTE}.“`, 'worried');
    await pace.wait(1200);
    site.bubble('jost', [306, 150], { text: 'Und wenn ich zuerst die Glocke gieße?' });
    await pace.wait(1400);
    site.say(`„Auch ${totalWeeks()} Wochen. Es gibt viele richtige Reihen, aber ein Trupp macht alles nacheinander.“`, 'calm');
    scene.show(`Ein Trupp braucht für alles zusammen ${totalWeeks()} Wochen, in jeder Reihe, die hält. Bis zur Christmette sind es ${CHRISTMETTE}.`);
    card.show();
    ctx.done();
  }

  return {
    root: h('div', { class: 't14-game', 'data-testid': 't14-row-game' }, site.root, scene.el, card.el, board.el, h('div', { class: 't14-controls' }, scholar)),
    showHelp(l) {
      level = l;
      if (l === 3) {
        scholar.hidden = row.length === WORKS.length;
        const next = free(row)[0];
        if (next) void tap(next);
      }
      paint(l >= 2 ? free(row) : []);
    },
    dispose: () => pace.dispose(),
  };
}

// ------------------------------------------------------------------ Schritt 3: three crews

export function crewsGame(ctx: PlayContext): PlayWidget {
  const pace = pacer(ctx.reducedMotion);
  const site = createSite(pace);
  const hurry = hurryButton(pace);
  let row: Work[] = yard.row && yard.row.length === WORKS.length ? [...yard.row] : [...WORKS];
  let running = false;
  let crews = 3;
  let won = false;
  const board = createBoard((w) => {
    if (running || won) return;
    row = toFront(row, w);
    show();
    board.flag(w, 'pulse', true);
    site.say(`„${short(w)} hängt jetzt vorn.“`, 'calm');
  });
  const scene = sceneBox('t14-crews-scene');
  const card = explainCard('crews');
  const go = beckoning(primary('Mit drei Trupps bauen lassen', 't14-crews-run', () => void run()));
  const fourth = beckoning(primary('Einen vierten Trupp holen', 't14-fourth', () => {
    crews = 4;
    fourth.hidden = true;
    void run();
  }));
  fourth.hidden = true;

  const show = () => {
    board.order(row, true);
    for (const w of WORKS) {
      board.state(w, 'row');
      board.flag(w, 'pulse', false);
    }
  };
  show();
  site.crews(3);
  site.say('„Drei Trupps! Schaffen wir es jetzt vor die Christmette ★?“', 'calm');

  async function run() {
    running = true;
    go.hidden = true;
    reveal(site);
    board.lock(true);
    scene.show();
    site.clear();
    site.crews(crews);
    for (let c = 0; c < crews; c++) site.crew(c, 'start');
    show();
    const plan = schedule(row, crews);
    site.stick.length(CHRISTMETTE);
    site.stick.cut(0);
    site.stick.finish(undefined);
    hurry.start(ctx.reducedMotion);
    await playPlan(site, pace, board, plan, 600);
    hurry.stop();
    for (let c = 0; c < crews; c++) site.crew(c, 'bench');
    running = false;
    if (plan.finish > DEADLINE) {
      await metteTooEarly(site, pace, plan);
      const why = waitedOnChain(plan);
      site.say(
        why
          ? `„Der ${short(why.work)} hätte in Woche ${why.ready + 1} anfangen können, kam aber erst in Woche ${why.start + 1} dran. Davor nahmen die Trupps ${list(why.instead)}.“`
          : '„Wir werden nicht fertig.“',
        'worried',
      );
      scene.show('Tipp ein Täfelchen an: Es kommt ganz nach vorn. Dann noch einmal bauen.');
      board.lock(false);
      go.textContent = 'Noch einmal bauen lassen';
      go.hidden = false;
      return;
    }
    await metteInTime(site, pace, plan.finish);
    yard.row = [...row];
    if (crews === 3) {
      won = true;
      site.say(`„Woche ${plan.finish}, eine Woche vor der Christmette! Mit einem vierten Trupp wären wir doch sicher noch früher fertig?“`, 'happy');
      scene.show(`Die Trupps haben zusammen ${plan.idle.reduce((a, b) => a + b, 0)} Wochen auf der Bank gesessen.`);
      fourth.hidden = false;
    } else {
      site.say(`„Wieder Woche ${plan.finish}! Der vierte Trupp saß fast nur auf der Bank.“`, 'calm');
      scene.show(
        `Der vierte Trupp saß ${plan.idle[3]} von ${plan.finish} Wochen herum. Mehr Leute helfen nur, wenn Arbeit auf sie wartet, und auf die nächste Arbeit der Kette wartet immer schon ein Trupp.`,
      );
      card.show();
      ctx.done();
    }
  }

  return {
    root: h('div', { class: 't14-game', 'data-testid': 't14-crews-game' }, site.root, h('div', { class: 't14-controls' }, go, fourth, hurry.el), scene.el, card.el, board.el),
    showHelp(l) {
      if (l === 2 && !running && !won) board.flag('dachstuhl', 'glow', true);
      if (l === 3 && !running && !won) {
        row = toFront(row, 'dachstuhl');
        show();
        board.flag('dachstuhl', 'pulse', true);
        site.say('„Der Hofgelehrte hängt den Dachstuhl nach vorn.“', 'calm');
      }
    },
    dispose: () => pace.dispose(),
  };
}

// ------------------------------------------------------------------ Schritt 4: what holds everything up

/**
 * Irmgard's red chain as a strip of slots, one for every work on it, in the chain's order: empty dashed slots until a
 * work is found, then its name and weeks; under it the weeks added up.
 */
const LINK_NAME: Partial<Record<Work, string>> = { fundament: 'Funda\u00adment', dachstuhl: 'Dach\u00adstuhl', gewoelbe: 'Ge\u00adwölbe' };

function chainStrip(testId: string) {
  const slots = CHAIN.map(() => h('span', { class: 't14-link' }, '?'));
  const sum = h('span', { class: 't14-chain-sum' });
  const el = h(
    'div',
    { class: 't14-chain', 'data-testid': testId, 'aria-live': 'polite' },
    h('span', { class: 't14-chain-title' }, 'Irmgards rote Kette'),
    h('div', { class: 't14-links' }, ...slots),
    sum,
  );
  return {
    el,
    paint(found: ReadonlySet<Work>, changed: Weeks = {}) {
      CHAIN.forEach((w, i) => {
        const on = found.has(w);
        const n = changed[w] ?? tablet(w).weeks;
        slots[i]!.classList.toggle('t14-found', on);
        slots[i]!.classList.toggle('t14-changed', on && changed[w] !== undefined);
        slots[i]!.replaceChildren(...(on ? [h('b', {}, LINK_NAME[w] ?? short(w)), h('small', {}, `${n} Wo.`)] : ['?']));
      });
      const all = CHAIN.every((w) => found.has(w));
      sum.hidden = !all;
      sum.textContent = all ? `${CHAIN.map((w) => changed[w] ?? tablet(w).weeks).join(' + ')} = ${CHAIN.reduce((t, w) => t + (changed[w] ?? tablet(w).weeks), 0)} Wochen` : '';
      el.dataset.found = String(CHAIN.filter((w) => found.has(w)).length);
    },
  };
}

export function chainGame(ctx: PlayContext): PlayWidget {
  const pace = pacer(ctx.reducedMotion);
  const site = createSite(pace, { label: 'Die fertige Kapelle auf dem Hügel, darüber das Kerbholz mit dem Fertigtag' });
  const row = goodRow();
  const base = schedule(row, 3);
  const endOf = (p: Plan, w: Work) => p.jobs.find((j) => j.work === w)!.end;
  let probed: Work | undefined;
  const red = new Set<Work>();
  const slack = new Set<Work>();
  let done = false;
  let ripple = 0;

  const board = createBoard((w) => void probe(w));
  board.order(row, true);
  const strip = chainStrip('t14-chain-strip');
  const scene = sceneBox('t14-chain-scene');
  const card = explainCard('chain');

  const paintBase = () => {
    for (const w of WORKS) {
      site.part(w, 1);
      board.state(w, 'row');
      board.note(w, slack.has(w) ? 'hat Luft' : '', slack.has(w) ? 'same' : '');
      board.weeks(w, tablet(w).weeks);
      board.flag(w, 'probe', false);
      board.flag(w, 'red', red.has(w));
      site.mark(w, 'red', red.has(w));
      site.mark(w, 'flash', false);
      site.mark(w, 'probe', false);
    }
    site.stick.length(CHRISTMETTE);
    site.stick.cut(base.finish);
    site.stick.finish(base.finish);
    strip.paint(red);
  };
  paintBase();
  site.crews(0);
  site.say('„Welche Arbeiten dürfen keine Woche länger dauern?“', 'calm');

  async function probe(w: Work) {
    if (done) return;
    const run = ++ripple;
    paintBase();
    site.bubble('probe', undefined);
    if (probed === w) {
      probed = undefined;
      site.say(`„Wieder wie geplant: Woche ${base.finish}.“`, 'calm');
      return;
    }
    probed = w;
    const plan = schedule(row, 3, { [w]: tablet(w).weeks + 1 });
    board.weeks(w, tablet(w).weeks + 1, true);
    board.flag(w, 'probe', true);
    site.mark(w, 'probe', true);
    const moved = WORKS.filter((x) => x !== w && endOf(plan, x) > endOf(base, x)).sort((a, b) => endOf(base, a) - endOf(base, b));
    const late = plan.finish > base.finish;
    // What was found counts at once, even if the next tablet is tapped before the chalk is drawn.
    (late ? red : slack).add(w);
    const all = CHAIN.every((x) => red.has(x));
    if (all) done = true;
    site.say(
      late
        ? `„${short(w)} eine Woche länger: Dann sind wir erst in Woche ${plan.finish} fertig!“`
        : `„${short(w)} eine Woche länger: trotzdem in Woche ${plan.finish} fertig.${moved.length ? ` Nur ${list(moved)} ${moved.length === 1 ? 'rückt' : 'rücken'} nach.` : ''}“`,
      late ? 'worried' : 'calm',
    );
    // One thing after the other: what moves, then the stick, then the chalk.
    for (const x of moved) {
      await pace.wait(160);
      if (run !== ripple && !all) return;
      board.note(x, `Woche ${endOf(base, x)} → ${endOf(plan, x)}`, 'later');
      site.mark(x, 'flash', true);
    }
    if (run !== ripple && !all) return;
    site.stick.length(plan.finish);
    site.stick.cut(plan.finish);
    site.stick.finish(plan.finish);
    if (late) site.bubble('probe', [300, 150], { text: 'Zu spät!', mood: 'bad' });
    await pace.wait(late ? 500 : 0);
    if (run !== ripple && !all) return;
    board.flag(w, 'red', red.has(w));
    site.mark(w, 'red', red.has(w));
    if (!late) board.note(w, 'hat Luft', 'same');
    strip.paint(red);
    if (all) await finish();
  }

  async function finish() {
    done = true;
    ripple++;
    probed = undefined;
    site.bubble('probe', undefined);
    board.lock(true);
    await pace.wait(600);
    paintBase();
    for (const w of CHAIN) {
      board.flag(w, 'pulse', true);
      await pace.wait(220);
    }
    site.glow(true);
    site.say(`„${list(CHAIN)}: ${base.finish} Wochen ohne eine Woche Luft. Alles andere darf sich etwas verspäten.“`, 'happy');
    scene.show('Diese Kette hält alles auf. Jede Woche, die eine Arbeit auf ihr länger dauert, kommt die Kapelle eine Woche später. Turm, Glocke, Gerüst, Rahmen und Glas haben Luft.');
    card.show();
    ctx.done();
  }

  return {
    root: h('div', { class: 't14-game', 'data-testid': 't14-chain-game' }, site.root, strip.el, board.el, scene.el, card.el),
    showHelp(l) {
      if (done) return;
      if (l === 1) {
        board.flag('turm', 'glow', true);
        board.flag('dach', 'glow', true);
      }
      if (l === 2) {
        board.flag('turm', 'glow', false);
        board.flag('dach', 'glow', false);
        board.flag('altar', 'glow', true);
      }
      if (l === 3) {
        board.flag('altar', 'glow', false);
        site.say('„Der Hofgelehrte streicht die Kette an.“', 'calm');
        for (const w of CHAIN) red.add(w);
        void finish();
      }
    },
    dispose: () => pace.dispose(),
  };
}

// ------------------------------------------------------------------ Schritt 5: the rain and the Fürst's money

/** What Irmgard says about a speedup once the chapel was built with it. */
export const SPEEDUP_SCENE: Record<Speedup, string> = {
  turm: 'Der Turm war früher fertig, aber er lag nicht auf der Kette: Er hatte Luft.',
  giessen: 'Die Glocke war früher gegossen und wartete dann im Gras auf den Turm.',
  dachstuhl: 'Der fertige Dachstuhl aus Lindau: eine Woche gewonnen.',
  dach: 'Zwei Dachdecker-Trupps auf dem Dach: eine Woche gewonnen.',
  crew: 'Der vierte Trupp saß die meiste Zeit auf der Bank.',
};

export function rainGame(ctx: PlayContext): PlayWidget {
  const pace = pacer(ctx.reducedMotion);
  const site = createSite(pace);
  const hurry = hurryButton(pace);
  const row = goodRow();
  const picked: Speedup[] = [];
  let running = false;
  let won = false;
  const rained = schedule(row, 3, RAIN);

  const purses = h('span', { class: 't14-purses', 'data-testid': 't14-purses', 'aria-label': 'Geld für zwei Beschleunigungen' });
  const paintPurses = () => {
    purses.dataset.left = String(2 - picked.length);
    purses.replaceChildren(...[0, 1].map((i) => h('i', { class: `t14-purse${i < 2 - picked.length ? '' : ' t14-spent'}` })));
  };
  const buttons = SPEEDUPS.map((s, k) =>
    h(
      'button',
      { type: 'button', class: 'choice t14-speedup', 'data-testid': `t14-speedup-${s.id}`, 'aria-pressed': 'false', onclick: () => toggle(s.id) },
      h('span', { class: 'key' }, LETTERS[k]!),
      h('span', { class: 'text' }, s.text),
    ),
  );
  const money = h('div', { class: 't14-money' }, h('span', {}, 'Geld des Fürsten:'), purses);
  const choices = h('div', { class: 'advent-choices t14-speedups' }, ...buttons);
  const go = primary('Mit diesem Geld bauen lassen', 't14-rain-run', () => void run());
  const scene = sceneBox('t14-rain-scene');
  const card = explainCard('speedup');
  const strip = chainStrip('t14-rain-chain');
  strip.paint(new Set(CHAIN), RAIN);

  const paint = () => {
    SPEEDUPS.forEach((s, k) => {
      const on = picked.includes(s.id);
      buttons[k]!.setAttribute('aria-pressed', String(on));
      buttons[k]!.classList.toggle('picked', on);
      buttons[k]!.disabled = running || won || (!on && picked.length >= 2);
    });
    go.disabled = running || picked.length !== 2;
    go.hidden = won;
    paintPurses();
  };

  function toggle(s: Speedup) {
    if (running || won) return;
    const i = picked.indexOf(s);
    if (i >= 0) picked.splice(i, 1);
    else if (picked.length < 2) picked.push(s);
    paint();
  }

  const start = () => {
    site.clear();
    site.crews(3);
    for (let c = 0; c < 4; c++) site.crew(c, 'start');
    site.weather('rain');
    site.stick.length(rained.finish);
    site.stick.cut(0);
    site.stick.finish(rained.finish);
    site.bubble('rain', [180, 40], { text: 'Gewölbe: 5 statt 3 Wochen', mood: 'bad' });
  };
  start();
  site.say(`„Regen! Das Gewölbe dauert länger, wir sind erst in Woche ${rained.finish} fertig.“`, 'worried');
  paint();

  async function run() {
    running = true;
    reveal(site);
    paint();
    scene.show();
    const { changed, crews } = withSpeedups(picked);
    const plan = schedule(row, crews, changed);
    site.clear();
    site.crews(crews);
    for (let c = 0; c < crews; c++) site.crew(c, 'start');
    site.stick.length(CHRISTMETTE);
    site.stick.cut(0);
    site.stick.finish(undefined);
    hurry.start(ctx.reducedMotion);
    await playPlan(site, pace, undefined, plan, 500, changed);
    hurry.stop();
    for (let c = 0; c < crews; c++) site.crew(c, 'bench');
    const lines = SPEEDUPS.filter((s) => picked.includes(s.id)).map((s) => SPEEDUP_SCENE[s.id]);
    strip.paint(new Set(CHAIN), changed);
    running = false;
    if (plan.finish > DEADLINE) {
      await metteTooEarly(site, pace, plan);
      site.say(`„Erst in Woche ${plan.finish} fertig. Die Christmette feiern wir im Rohbau.“`, 'worried');
      scene.show(...lines, 'Wähle noch einmal.');
      paint();
      return;
    }
    won = true;
    paint();
    // The choices step aside so the Christmette and the way on fit one screen.
    money.hidden = true;
    choices.hidden = true;
    await metteInTime(site, pace, plan.finish);
    site.say(`„Woche ${plan.finish}, trotz des Regens! Eine Woche vor der Christmette.“`, 'happy');
    scene.show(...lines, 'Beides liegt auf der roten Kette: Jede Woche, die dort gespart wird, macht die ganze Kapelle eine Woche früher fertig.');
    card.show();
    ctx.done();
  }

  return {
    root: h(
      'div',
      { class: 't14-game', 'data-testid': 't14-rain-game' },
      site.root,
      strip.el,
      money,
      choices,
      h('div', { class: 't14-controls' }, go, hurry.el),
      scene.el,
      card.el,
    ),
    showHelp(l) {
      if (l === 3 && !running && !won) {
        picked.splice(0, picked.length, 'dachstuhl', 'dach');
        paint();
      }
    },
    dispose: () => pace.dispose(),
  };
}
