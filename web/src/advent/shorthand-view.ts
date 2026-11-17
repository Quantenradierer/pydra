/**
 * N6 "Die Kurzschrift des Mönchs" in the browser; rules in shorthand.ts.
 *
 * The scriptorium: on top Bruder Notker with his quill (left), the Pergamentstreifen in the middle (how much parchment
 * the five words take, a number that bumps) and the abbot with his reading glasses (right), each with a speech bubble.
 * Below the parchment with the chronicle, written without gaps as Notker writes: strokes in red ink, the five words in
 * letters underlined. Where the abbot stops the strokes glow red with a „?“; tapping one shows his possible readings.
 * Under it Notker's table: one card per word (how often it comes up, its sign, what it costs) and the stroke keys
 * („/“, „-“, one stroke back, write it out), each key showing what it would change. With the third help the table
 * opens up as a tree (left „/“, right „-“), the words hanging from the twig ends; tap a twig to hang the chosen word.
 *
 * - notkerGame (Schritt 1): Notker writes with his table (103 → 63), then the abbot reads and stops eleven times.
 * - tableGame (Schritt 2): the player's own table; the abbot reads along, Notker counts; 61 (or less) and readable ends it.
 * - dragonGame (Schritt 3): the dragon chronicle: the old table (Drache and Feuer written out), leave the dragons out
 *   (the abbot objects), or a table of its own, written in front of the book.
 */
import { h, svg } from '../dom.ts';
import type { PlayContext, PlayWidget } from './door.ts';
import { explainCard } from './shorthand-explain.ts';
import {
  advice,
  allCodes,
  blankTable,
  conflicts,
  content,
  cost,
  counts,
  DRAGON,
  goal,
  layout,
  MAX_STROKES,
  NOTKER,
  readable,
  REALM,
  troubles,
  unit,
  writtenOut,
  type Advice,
  type Chronicle,
  type Code,
  type Run,
  type Table,
} from './shorthand.ts';

/** What the player built in Schritt 2 and whether the tree is open; Schritt 3 starts from it. */
export const scriptorium: { table?: Code[]; tree?: boolean } = {};

// ------------------------------------------------------------------ timing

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
    hurry() {
      factor = 0.15;
    },
    calm() {
      factor = 1;
    },
    dispose() {
      alive = false;
      for (const t of timers) clearTimeout(t);
    },
  };
}
type Pacer = ReturnType<typeof pacer>;

function hurryButton(pace: Pacer, reduced: boolean) {
  const b = h('button', { type: 'button', class: 'n6-hurry', 'data-testid': 'n6-hurry', hidden: true }, 'Schneller');
  b.addEventListener('click', () => {
    pace.hurry();
    b.hidden = true;
  });
  return {
    el: b,
    start() {
      pace.calm();
      b.hidden = reduced;
    },
    stop() {
      b.hidden = true;
      pace.calm();
    },
  };
}

// ------------------------------------------------------------------ words

/** Quoted inside someone's speech: ‚…‘. */
const qi = (s: string) => `‚${s}‘`;
const quoteWords = (ch: Chronicle, ws: readonly number[]) => qi(ws.map((w) => ch.words[w]).join(' '));
const times = (n: number) => (n === 1 ? 'einmal' : `${n}-mal`);
const NUMBER_WORDS = ['keiner', 'einer', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
const stellen = (n: number) => (n === 1 ? 'einer Stelle' : `${NUMBER_WORDS[n] ?? n} Stellen`);

/** What the abbot asks at a place where he stops (inside his speech, so with ‚…‘). */
export function puzzle(ch: Chronicle, table: Table, run: Run): string {
  const t = run.trouble!;
  if (t.readings.length > 1) {
    const shown = t.readings.slice(0, 4).map((r) => `${quoteWords(ch, r)}?`);
    return `${qi(run.strokes)} – ${shown.join(' ')}${t.readings.length > 4 ? ' …' : ''}`;
  }
  const d = t.doubt!;
  return `${qi(table[d.short]!)} – schon ${qi(ch.words[d.short]!)}, oder wird es noch ${qi(ch.words[d.long]!)}?`;
}

function adviceText(ch: Chronicle, table: Table, a: Advice): string {
  const n = counts(ch);
  switch (a.kind) {
    case 'written':
      return `„${qi(ch.words[a.w]!)} steht noch ausgeschrieben da, ${times(n[a.w]!)}. Geht es noch kürzer?“`;
    case 'shorter':
      return `„Für ${qi(ch.words[a.w]!)} wäre ${qi(a.to)} frei. Ein Strich weniger, ${times(n[a.w]!)}!“`;
    case 'swap':
      return `„${qi(ch.words[a.often]!)} kommt öfter vor als ${qi(ch.words[a.rare]!)}, hat aber das längere Zeichen.“`;
    case 'more':
      void table;
      return '„Lesbar! Aber ich glaube, es geht noch kürzer.“';
  }
}

// ------------------------------------------------------------------ the people

const NOTKER_ART = `<svg class="n6-person-art" viewBox="0 0 60 70" aria-hidden="true">
  <path class="n6-habit" d="M30 28 Q12 34 8 70 H52 Q48 34 30 28Z"/>
  <path class="n6-cowl" d="M17 30 Q30 40 43 30 Q40 25 30 25 Q20 25 17 30Z"/>
  <path class="n6-rope" d="M14 52 Q30 56 46 52"/>
  <circle class="n6-skin" cx="30" cy="17" r="10"/>
  <path class="n6-tonsure" d="M20.5 14 Q22 6 30 6 Q38 6 39.5 14 Q35 9.5 30 9.5 Q25 9.5 20.5 14Z"/>
  <g class="n6-face">
    <circle class="n6-eye" cx="26" cy="17" r="1.2"/><circle class="n6-eye" cx="34" cy="17" r="1.2"/>
    <path class="n6-mouth n6-mouth-calm" d="M27 22.5 H33"/>
    <path class="n6-mouth n6-mouth-happy" d="M26 21.5 Q30 25.5 34 21.5"/>
    <path class="n6-mouth n6-mouth-sad" d="M26.5 23.5 Q30 20.5 33.5 23.5"/>
  </g>
  <g class="n6-quill"><path d="M44 50 L58 26" class="n6-quill-stem"/><path d="M58 26 Q50 30 49 40 Q56 36 58 26Z" class="n6-quill-feather"/></g>
</svg>`;

const ABBOT_ART = `<svg class="n6-person-art" viewBox="0 0 60 70" aria-hidden="true">
  <path class="n6-crozier" d="M50 70 V14 Q50 6 44 7 Q40 8 41 12"/>
  <path class="n6-habit n6-habit-abbot" d="M30 28 Q12 34 8 70 H52 Q48 34 30 28Z"/>
  <path class="n6-stole" d="M24 30 L22 70 M36 30 L38 70"/>
  <circle class="n6-skin" cx="30" cy="17" r="10"/>
  <path class="n6-hair" d="M20 16 Q19 9 23 8 M40 16 Q41 9 37 8"/>
  <g class="n6-face">
    <g class="n6-glasses"><circle cx="26" cy="17" r="3"/><circle cx="34" cy="17" r="3"/><path d="M29 17 H31"/></g>
    <circle class="n6-eye" cx="26" cy="17" r="1"/><circle class="n6-eye" cx="34" cy="17" r="1"/>
    <path class="n6-brow n6-brow-frown" d="M22.5 12.5 L28 14 M37.5 12.5 L32 14"/>
    <path class="n6-mouth n6-mouth-calm" d="M27 23 H33"/>
    <path class="n6-mouth n6-mouth-happy" d="M26 22 Q30 26 34 22"/>
    <path class="n6-mouth n6-mouth-sad" d="M26.5 24 Q30 21 33.5 24"/>
  </g>
</svg>`;

export type Mood = 'calm' | 'happy' | 'sad';

function person(name: string, art: string, testId: string) {
  const bubble = h('p', { class: 'n6-bubble', 'data-testid': `${testId}-say`, 'aria-live': 'polite', hidden: true });
  const root = h('div', { class: `n6-person n6-${testId}`, 'data-mood': 'calm' }, svg(art), h('span', { class: 'n6-name' }, name));
  return {
    root,
    bubble,
    say(text: string, mood?: Mood, tone?: 'good' | 'bad') {
      bubble.hidden = !text;
      bubble.textContent = text;
      bubble.className = `n6-bubble n6-bubble-${testId}${tone ? ` n6-bubble-${tone}` : ''}`;
      if (mood) root.dataset.mood = mood;
      void bubble.offsetWidth;
      if (text) bubble.classList.add('n6-pop');
    },
    hop() {
      root.classList.remove('n6-hop');
      void root.offsetWidth;
      root.classList.add('n6-hop');
    },
  };
}

// ------------------------------------------------------------------ the desk: people, strip, parchment

function strokesInto(parent: HTMLElement, code: Code) {
  for (const s of code) parent.append(h('span', { class: s === '/' ? 'n6-s n6-slash' : 'n6-s n6-dash' }, s));
}

export function createDesk(ch: Chronicle, pace: Pacer) {
  const notker = person('Notker', NOTKER_ART, 'n6-notker');
  const abbot = person('Abt', ABBOT_ART, 'n6-abbot');
  const max = writtenOut(ch);
  const number = h('span', { class: 'n6-strip-n', 'data-testid': 'n6-cost' }, String(max));
  const paper = h('div', { class: 'n6-strip-paper' });
  // The scrap of parchment Notker has left: the strip has to fit in it.
  const roomEl = h('div', { class: 'n6-room', hidden: true }, h('span', { class: 'n6-room-label' }));
  const fitChip = h('span', { class: 'n6-goal', 'data-testid': 'n6-goal-fit' });
  const readChip = h('span', { class: 'n6-goal', 'data-testid': 'n6-goal-read' });
  const goals = h('div', { class: 'n6-goals', hidden: true }, fitChip, readChip);
  const strip = h(
    'div',
    { class: 'n6-strip', 'data-testid': 'n6-strip', 'data-cost': String(max) },
    h('div', { class: 'n6-strip-head' }, number, h('span', { class: 'n6-strip-unit' }, 'Zeichen')),
    h('div', { class: 'n6-strip-track' }, roomEl, paper),
    goals,
  );
  const text = h('div', { class: 'n6-text' });
  const parchment = h('div', { class: 'n6-parchment', 'data-testid': 'n6-parchment' }, text);
  const top = h('div', { class: 'n6-top' }, notker.root, strip, abbot.root);
  const says = h('div', { class: 'n6-says' }, notker.bubble, abbot.bubble);
  const slotEl = h('div', { class: 'n6-slot' });
  const root = h('div', { class: 'n6-desk', 'data-testid': 'n6-desk' }, top, says, slotEl, parchment);

  let table: Code[] = blankTable(ch);
  let runEls: { el: HTMLElement; run: Run }[] = [];
  let pieceEls: HTMLElement[] = [];
  let room: number | undefined;

  const showRun = (i: number) => {
    const r = runEls[i];
    if (!r) return;
    for (const x of runEls) x.el.classList.remove('n6-asked');
    r.el.classList.add('n6-asked');
    abbot.say(`„${puzzle(ch, table, r.run)}“`, 'sad', 'bad');
  };

  const drawStrip = (c: number) => {
    paper.style.width = `${(c / max) * 100}%`;
    strip.dataset.cost = String(c);
    if (number.textContent !== String(c)) {
      number.textContent = String(c);
      number.classList.remove('n6-bump');
      void number.offsetWidth;
      number.classList.add('n6-bump');
    }
    strip.classList.toggle('n6-over', room !== undefined && c > room);
    if (room !== undefined) paper.style.setProperty('--room', `${(room / c) * 100}%`);
    if (room === undefined) return;
    const fits = c <= room;
    const reads = runEls.length === 0;
    fitChip.textContent = `${fits ? '✓' : '✗'} Passt aufs Pergament`;
    fitChip.dataset.ok = String(fits);
    readChip.textContent = `${reads ? '✓' : '✗'} Der Abt liest alles`;
    readChip.dataset.ok = String(reads);
  };

  const desk = {
    root,
    notker,
    abbot,
    parchment,
    get table(): Table {
      return table;
    },
    /** Writes the passage with a table; the words in `fresh` get fresh ink. */
    write(t: Table, fresh: readonly number[] = []) {
      table = [...t];
      runEls = [];
      pieceEls = [];
      const pieces = layout(ch, table);
      text.replaceChildren(
        ...pieces.map((p) => {
          let el: HTMLElement;
          if (p.kind === 'letters') {
            el = h('span', { class: p.w === undefined ? 'n6-l' : 'n6-l n6-word', ...(p.w !== undefined ? { 'data-w': String(p.w) } : {}) }, p.text);
            if (p.w !== undefined && fresh.includes(p.w)) el.classList.add('n6-fresh');
          } else {
            el = h('span', { class: 'n6-run', 'data-strokes': p.strokes });
            for (const w of p.words) {
              const sign = h('span', { class: `n6-sign${fresh.includes(w) ? ' n6-fresh' : ''}`, 'data-w': String(w) });
              strokesInto(sign, table[w]!);
              el.append(sign);
            }
            if (p.trouble) {
              const i = runEls.length;
              el.classList.add('n6-trouble');
              el.setAttribute('role', 'button');
              el.setAttribute('tabindex', '0');
              el.setAttribute('aria-label', `Hier stockt der Abt: ${puzzle(ch, table, p)}`);
              el.dataset.testid = 'n6-trouble';
              el.addEventListener('click', () => {
                showRun(i);
                // The answer is the abbot's bubble: bring it into view if the player has scrolled down.
                if (abbot.bubble.getBoundingClientRect().top < 0) says.scrollIntoView({ block: 'start', behavior: 'smooth' });
              });
              el.addEventListener('keydown', (ev) => {
                if (ev.key === 'Enter' || ev.key === ' ') {
                  ev.preventDefault();
                  showRun(i);
                }
              });
              runEls.push({ el, run: p });
            }
          }
          pieceEls.push(el);
          return el;
        }),
      );
      parchment.dataset.troubles = String(runEls.length);
      drawStrip(cost(ch, table));
    },
    /** How much parchment there is: a dashed scrap on the strip and the two goals under it. */
    room(at: number) {
      room = at;
      roomEl.hidden = false;
      roomEl.style.width = `${(at / max) * 100}%`;
      roomEl.firstElementChild!.textContent = `Platz für ${at}`;
      goals.hidden = false;
      drawStrip(cost(ch, table));
    },
    /** Puts controls between the speech bubbles and the parchment, where the eye already is. */
    slot(...els: HTMLElement[]) {
      slotEl.append(...els);
    },
    slotFirst(el: HTMLElement) {
      slotEl.prepend(el);
    },
    run(i: number): Run | undefined {
      return runEls[i]?.run;
    },
    /** The abbot says his readings at the first (or the i-th) place he stops. */
    ask(i = 0) {
      showRun(i);
    },
    /** Outlines the first place he stops without a word (he has just said something else). */
    point(i = 0) {
      for (const x of runEls) x.el.classList.remove('n6-asked');
      runEls[i]?.el.classList.add('n6-asked');
    },
    get troubleCount() {
      return runEls.length;
    },
    /**
     * The abbot reads along with his finger: piece by piece; at a place where he stops he asks (`stopAt` decides how
     * long). Resolves when he is through.
     */
    async read(opts: { per?: number; stop?: (i: number) => number } = {}) {
      const per = opts.per ?? 70;
      root.classList.add('n6-reading');
      for (const el of pieceEls) {
        el.classList.add('n6-now');
        const i = runEls.findIndex((r) => r.el === el);
        if (i >= 0) {
          el.classList.add('n6-stopped');
          showRun(i);
          await pace.wait(opts.stop?.(i) ?? 1500);
        } else await pace.wait(per);
        el.classList.remove('n6-now');
        el.classList.add('n6-read');
      }
      root.classList.remove('n6-reading');
      for (const el of pieceEls) el.classList.remove('n6-read');
    },
    glow(on: boolean) {
      root.classList.toggle('n6-glow', on);
    },
  };
  return desk;
}
type Desk = ReturnType<typeof createDesk>;

// ------------------------------------------------------------------ Notker's table: cards and keys

interface TableOpts {
  locked?: boolean;
  /** Only the cards (Notker's own table in Schritt 1). */
  cardsOnly?: boolean;
  onChange?(t: Code[], w: number): void;
}

export function createTable(ch: Chronicle, start: Table, opts: TableOpts = {}) {
  const n = counts(ch);
  let table: Code[] = [...start];
  let sel = 0;
  let locked = !!opts.locked;

  const cards = ch.words.map((word, w) => {
    const sign = h('span', { class: 'n6-card-sign' });
    const price = h('span', { class: 'n6-card-cost' });
    const card = h(
      'button',
      { type: 'button', class: 'n6-card', 'data-testid': `n6-card-${w}`, 'aria-pressed': 'false' },
      h('span', { class: 'n6-card-word' }, word),
      h('span', { class: 'n6-card-n' }, times(n[w]!)),
      sign,
      price,
    );
    card.addEventListener('click', () => select(w));
    return { card, sign, price };
  });

  const key = (label: string, testId: string, aria: string, act: (c: Code) => Code | undefined) => {
    const delta = h('span', { class: 'n6-key-delta' });
    const b = h('button', { type: 'button', class: 'n6-key', 'data-testid': testId, 'aria-label': aria }, h('span', { class: 'n6-key-label' }, label), delta);
    b.addEventListener('click', () => {
      for (const k of keys) k.b.classList.remove('s13-nudge');
      const next = act(table[sel]!);
      if (next === undefined || locked) return;
      set(sel, next);
    });
    return { b, delta, act };
  };
  const slashLabel = h('span', { class: 'n6-s n6-slash' }, '/');
  const dashLabel = h('span', { class: 'n6-s n6-dash' }, '-');
  const keys = [
    key('', 'n6-key-slash', 'Strich „/“ anhängen', (c) => (c.length < MAX_STROKES ? c + '/' : undefined)),
    key('', 'n6-key-dash', 'Strich „-“ anhängen', (c) => (c.length < MAX_STROKES ? c + '-' : undefined)),
    key('⌫', 'n6-key-back', 'Einen Strich weg', (c) => (c ? c.slice(0, -1) : undefined)),
    key('Aus­schreiben', 'n6-key-out', 'Ohne Zeichen, ausgeschrieben', (c) => (c ? '' : undefined)),
  ];
  keys[0]!.b.querySelector('.n6-key-label')!.append(slashLabel);
  keys[1]!.b.querySelector('.n6-key-label')!.append(dashLabel);

  const cardRow = h('div', { class: 'n6-cards', role: 'group', 'aria-label': 'Notkers Zeichentafel' }, ...cards.map((c) => c.card));
  const keyRow = h('div', { class: 'n6-keys' }, ...keys.map((k) => k.b));
  const root = h('div', { class: 'n6-table', 'data-testid': 'n6-table' }, cardRow, opts.cardsOnly ? null : keyRow);

  function draw() {
    cards.forEach(({ card, sign, price }, w) => {
      const c = table[w]!;
      card.dataset.code = c;
      card.setAttribute('aria-pressed', String(w === sel && !locked));
      card.classList.toggle('n6-selected', w === sel && !locked);
      sign.replaceChildren();
      if (c) strokesInto(sign, c);
      else sign.append(h('span', { class: 'n6-card-out' }, ch.words[w]!));
      price.textContent = `= ${n[w]! * unit(ch, table, w)}`;
      card.disabled = locked;
    });
    const before = n[sel]! * unit(ch, table, sel);
    for (const k of keys) {
      const next = k.act(table[sel]!);
      k.b.disabled = locked || next === undefined;
      if (next === undefined || locked) {
        k.delta.textContent = '';
        continue;
      }
      const after = n[sel]! * (next ? next.length : ch.words[sel]!.length);
      const d = after - before;
      k.delta.textContent = d === 0 ? '±0' : d > 0 ? `+${d}` : `−${-d}`;
      k.delta.className = `n6-key-delta${d < 0 ? ' n6-less' : d > 0 ? ' n6-more' : ''}`;
    }
    root.classList.toggle('n6-locked', locked);
  }

  function select(w: number) {
    if (locked) return;
    sel = w;
    draw();
  }

  function set(w: number, c: Code) {
    table[w] = c;
    draw();
    const card = cards[w]!.card;
    card.classList.remove('n6-inked');
    void card.offsetWidth;
    card.classList.add('n6-inked');
    opts.onChange?.([...table], w);
  }

  root.addEventListener('keydown', (ev) => {
    if (locked) return;
    const map: Record<string, number> = { '/': 0, '-': 1, Backspace: 2 };
    const k = map[ev.key];
    if (k === undefined) return;
    ev.preventDefault();
    keys[k]!.b.click();
  });

  draw();
  return {
    root,
    get table(): Code[] {
      return [...table];
    },
    get selected() {
      return sel;
    },
    select,
    /** Sets a word's sign from outside (the tree, the scholar). */
    set,
    load(t: Table) {
      table = [...t];
      draw();
    },
    lock(on: boolean) {
      locked = on;
      draw();
    },
    /** One card after the other lights up (Notker writing them one by one). */
    light(w: number | undefined) {
      cards.forEach(({ card }, i) => card.classList.toggle('n6-lit', i === w));
    },
    /** The „/“ key nods until a key is used. */
    beckon() {
      keys[0]!.b.classList.add('s13-nudge');
    },
    pulseCounts(on: boolean) {
      root.classList.toggle('n6-pulse-counts', on);
    },
  };
}
type TableEditor = ReturnType<typeof createTable>;

// ------------------------------------------------------------------ the tree

const TREE_W = 320;
const LEVEL = 34;
const TOP = 12;

/** Where a sign sits on the tree: left „/“, right „-“. */
function nodeXY(code: Code): [number, number] {
  let lo = 0;
  let hi = TREE_W;
  for (const s of code) {
    const mid = (lo + hi) / 2;
    if (s === '/') hi = mid;
    else lo = mid;
  }
  return [(lo + hi) / 2, TOP + code.length * LEVEL];
}

export function createTree(ch: Chronicle, onPick: (code: Code) => void) {
  const NS = 'http://www.w3.org/2000/svg';
  const mk = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
    return e;
  };
  const height = TOP + MAX_STROKES * LEVEL + 58;
  const s = mk('svg', { viewBox: `0 0 ${TREE_W} ${height}`, class: 'n6-tree-art', 'data-testid': 'n6-tree' });
  const twigs = mk('g', { class: 'n6-twigs' });
  const hits = mk('g', { class: 'n6-hits' });
  const tags = mk('g', { class: 'n6-tags' });
  const codes = allCodes();
  for (const c of codes) {
    const [x, y] = nodeXY(c);
    const [px, py] = nodeXY(c.slice(0, -1));
    twigs.append(mk('path', { d: `M${px} ${py} L${x} ${y}`, class: c.endsWith('/') ? 'n6-twig n6-twig-slash' : 'n6-twig n6-twig-dash' }));
  }
  // Which way is which, on the two first twigs.
  const [lx, ly] = nodeXY('/');
  const [rx, ry] = nodeXY('-');
  twigs.append(mk('text', { x: (lx + TREE_W / 2) / 2 - 14, y: (ly + TOP) / 2 + 2, class: 'n6-twig-label' }), mk('text', { x: (rx + TREE_W / 2) / 2 + 8, y: (ry + TOP) / 2 + 2, class: 'n6-twig-label' }));
  const labels = twigs.querySelectorAll('.n6-twig-label');
  labels[0]!.textContent = '/';
  labels[1]!.textContent = '-';
  twigs.append(mk('circle', { cx: TREE_W / 2, cy: TOP, r: 4, class: 'n6-root' }));
  for (const c of codes) {
    const [x, y] = nodeXY(c);
    const w = TREE_W / 2 ** c.length;
    const g = mk('g', { class: 'n6-node', 'data-testid': `n6-node-${c}`, 'data-code': c, role: 'button', tabindex: 0, 'aria-label': `Zweig ${c}` });
    g.append(mk('rect', { x: x - w / 2, y: y - LEVEL / 2, width: w, height: LEVEL, class: 'n6-hit' }), mk('circle', { cx: x, cy: y, r: 3.2, class: 'n6-bud' }));
    g.addEventListener('click', () => onPick(c));
    g.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        onPick(c);
      }
    });
    hits.append(g);
  }
  s.append(twigs, hits, tags);
  const root = h('div', { class: 'n6-tree' }, h('p', { class: 'n6-tree-note' }, 'Von oben: „/“ nach links, „-“ nach rechts. Wörter nur an Zweigenden. Tippe einen Zweig, um das gewählte Wort dort hinzuhängen.'), s);

  return {
    root,
    draw(table: Table, sel: number) {
      tags.replaceChildren();
      const bad = new Set(conflicts(table).flat());
      for (const node of hits.querySelectorAll<SVGGElement>('.n6-node')) {
        const c = node.dataset.code!;
        node.classList.toggle('n6-used', table.includes(c));
        node.classList.toggle('n6-path', table.some((d) => d.length > c.length && d.startsWith(c)));
      }
      for (const twig of twigs.querySelectorAll('.n6-twig')) twig.classList.remove('n6-twig-on');
      table.forEach((c, w) => {
        if (!c) return;
        const [x, y] = nodeXY(c);
        const g = mk('g', { class: `n6-tag${bad.has(w) ? ' n6-tag-bad' : ''}${w === sel ? ' n6-tag-sel' : ''}`, transform: `translate(${x} ${y + 3})` });
        g.append(mk('path', { d: 'M0 0 V5', class: 'n6-tag-string' }));
        // The word hangs down like a label on a spine, reading from the top.
        const spine = mk('g', { transform: 'translate(0 5) rotate(90)' });
        spine.append(mk('rect', { x: 0, y: -5.5, width: ch.words[w]!.length * 6.2 + 5, height: 11, rx: 3, class: 'n6-tag-card' }));
        const label = mk('text', { x: 2.5, y: 3.4, class: 'n6-tag-text' });
        label.textContent = ch.words[w]!;
        spine.append(label);
        g.append(spine);
        tags.append(g);
      });
    },
  };
}

/** The table with its tree (once the scholar has opened it). */
function editor(ch: Chronicle, start: Table, onChange: (t: Code[], w: number) => void) {
  let tree: ReturnType<typeof createTree> | undefined;
  const ed: TableEditor = createTable(ch, start, {
    onChange(t, w) {
      tree?.draw(t, ed.selected);
      onChange(t, w);
    },
  });
  // The cards and keys go on the desk; the tree, once open, below it.
  const box = h('div', { class: 'n6-editor' });
  const showTree = () => {
    if (tree) return;
    tree = createTree(ch, (code) => {
      // A word hung on a twig: whoever hung there before comes off.
      const t = ed.table;
      const other = t.indexOf(code);
      if (other >= 0 && other !== ed.selected) ed.load(t.map((c, i) => (i === other ? '' : c)));
      ed.set(ed.selected, code);
    });
    box.append(tree.root);
    tree.draw(ed.table, ed.selected);
    scriptorium.tree = true;
  };
  ed.root.addEventListener('click', () => tree?.draw(ed.table, ed.selected));
  if (scriptorium.tree) showTree();
  return { ed, root: box, showTree };

}

// ------------------------------------------------------------------ Schritt 1: Notker's table

export function notkerGame(ctx: PlayContext): PlayWidget {
  const pace = pacer(ctx.reducedMotion);
  const hurry = hurryButton(pace, ctx.reducedMotion);
  const desk = createDesk(REALM, pace);
  desk.write(blankTable(REALM));
  const table = createTable(REALM, NOTKER, { locked: true, cardsOnly: true });
  desk.notker.say('„Pergament ist teuer. Ich kürze ab, mit Strichen!“', 'happy');
  const go = h('button', { type: 'button', class: 'primary n6-go s13-nudge', 'data-testid': 'n6-write' }, 'Notker schreibt ab');
  const after = h('p', { class: 'n6-after', 'data-testid': 'n6-after', hidden: true });
  const card = explainCard('code');
  desk.slot(table.root, go, hurry.el, after);

  go.addEventListener('click', async () => {
    go.hidden = true;
    hurry.start();
    const t = blankTable(REALM);
    for (let w = 0; w < REALM.words.length; w++) {
      table.light(w);
      t[w] = NOTKER[w]!;
      desk.write(t, [w]);
      desk.notker.say(`„${REALM.words[w]} wird ${qi(NOTKER[w]!)}.“`, 'happy');
      await pace.wait(750);
    }
    table.light(undefined);
    desk.notker.say('„63 statt 103! Viel dünner.“', 'happy');
    desk.notker.hop();
    await pace.wait(1200);
    desk.notker.say('', 'calm');
    desk.abbot.say('„Zeig her, Bruder.“', 'calm');
    await pace.wait(800);
    // The first two places he puzzles over; after that he only shakes his head.
    await desk.read({ per: 45, stop: (i) => (i < 2 ? 2000 : 450) });
    hurry.stop();
    desk.ask(0);
    desk.abbot.say(`„${puzzle(REALM, NOTKER, desk.run(0)!)} Ich weiß nicht weiter.“`, 'sad', 'bad');
    desk.notker.say('„Oh.“', 'sad');
    after.hidden = false;
    const n = desk.troubleCount;
    after.textContent = `${n === 1 ? 'Eine rote Stelle' : `${NUMBER_WORDS[n]![0]!.toUpperCase()}${NUMBER_WORDS[n]!.slice(1)} rote Stellen`}. Tippe eine an: Was liest der Abt dort?`;
    card.show();
    ctx.done();
  });

  return {
    root: h('div', { class: 'n6-game', 'data-testid': 'n6-step1' }, desk.root, card.el),
    dispose: () => pace.dispose(),
  };
}

// ------------------------------------------------------------------ Schritt 2 and 3: a table of one's own

/** The abbot and Notker react to a table; returns true when Notker is content. */
function react(desk: Desk, ch: Chronicle, t: Table, explain: boolean): boolean {
  const n = troubles(ch, t).length;
  if (n > 0) {
    desk.point(0);
    let why = '';
    if (explain) {
      const [a, b] = conflicts(t)[0]!;
      why = t[a] === t[b] ? ` ${qi(ch.words[a]!)} und ${qi(ch.words[b]!)} haben dasselbe Zeichen.` : ` ${qi(t[a]!)} ist der Anfang von ${qi(t[b]!)}.`;
    }
    desk.abbot.say(`„Hier stocke ich, an ${stellen(n)}.${why || ' Tipp drauf!'}“`, 'sad', 'bad');
    desk.notker.say('', 'sad');
    return false;
  }
  desk.abbot.say('„Ich lese alles.“', 'happy', 'good');
  if (content(ch, t)) return true;
  const a = advice(ch, t);
  desk.notker.say(a ? adviceText(ch, t, a) : '„Geht es noch kürzer?“', 'calm');
  return false;
}

async function payoff(desk: Desk, ed: TableEditor, ch: Chronicle, t: Table, pace: Pacer, hurry: ReturnType<typeof hurryButton>, done: () => void, finale: () => void) {
  ed.lock(true);
  hurry.start();
  desk.notker.say('', 'calm');
  desk.abbot.say('„Dann lese ich einmal vor …“', 'happy');
  await desk.read({ per: 40 });
  hurry.stop();
  desk.glow(true);
  desk.notker.hop();
  finale();
  const c = cost(ch, t);
  if (c < goal(ch)) {
    // Shorter than the best table with a sign for every word: some word stays in letters, and that is fine.
    const out = ch.words.filter((_, w) => !t[w]).map(qi);
    const list = out.length > 1 ? `${out.slice(0, -1).join(', ')} und ${out.at(-1)}` : out[0];
    desk.notker.say(`„${c}! Und ${list} schreibe ich einfach aus. Noch kürzer, als ich dachte!“`, 'happy', 'good');
  }
  ed.lock(false);
  done();
}

export function tableGame(ctx: PlayContext): PlayWidget {
  const pace = pacer(ctx.reducedMotion);
  const hurry = hurryButton(pace, ctx.reducedMotion);
  const ch = REALM;
  const desk = createDesk(ch, pace);
  let explain = false;
  let finished = false;
  const start = blankTable(ch);
  scriptorium.table = [...start];
  desk.write(start);
  desk.room(goal(ch));
  desk.notker.say(`„Nur noch Platz für ${goal(ch)} Zeichen. Und der Abt muss alles lesen!“`, 'calm');
  const card = explainCard('prefix');

  const box = editor(ch, start, (t, w) => {
    desk.write(t, [w]);
    scriptorium.table = t;
    if (react(desk, ch, t, explain) && !finished) {
      finished = true;
      void payoff(desk, box.ed, ch, t, pace, hurry, () => {
        card.show();
        ctx.done();
      }, () => {
        desk.abbot.say('„… und dankte dem Kloster. Ich lese alles, Bruder!“', 'happy', 'good');
        if (cost(ch, t) === 61) desk.notker.say('„61! Zwei Zeichen weniger als meine Tafel, und der Abt liest alles.“', 'happy', 'good');
      });
    } else desk.glow(finished && content(ch, t));
  });
  box.ed.beckon();
  desk.slot(box.ed.root, hurry.el);

  return {
    root: h('div', { class: 'n6-game', 'data-testid': 'n6-step2' }, desk.root, box.root, card.el),
    showHelp(level) {
      if (level === 1) {
        explain = true;
        react(desk, ch, box.ed.table, true);
      }
      if (level === 2) box.ed.pulseCounts(true);
      if (level === 3) {
        box.showTree();
        box.root.querySelector('.n6-tree')?.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
      }
    },
    dispose: () => pace.dispose(),
  };
}

// ------------------------------------------------------------------ Schritt 3: the dragon chronicle

const DRAGON_CHOICES = [
  'Die alte Tafel passt immer.',
  'Drachen schreibt man nicht ab, die gibt es gar nicht.',
  'Diese Chronik bekommt ihre eigene Tafel, vorn ins Buch geschrieben.',
];
const LETTERS = 'ABC';

/** The table from Schritt 2 for the dragon's words: „Drache“ and „Feuer“ were not on it. */
export function oldTable(realm: Table = scriptorium.table ?? ['/', '-/', '--/', '---/', '----']): Code[] {
  return DRAGON.words.map((word) => {
    const i = REALM.words.indexOf(word);
    return i >= 0 ? (realm[i] ?? '') : '';
  });
}

export function dragonGame(ctx: PlayContext): PlayWidget {
  const pace = pacer(ctx.reducedMotion);
  const hurry = hurryButton(pace, ctx.reducedMotion);
  const ch = DRAGON;
  const desk = createDesk(ch, pace);
  const old = oldTable();
  const oldCost = cost(ch, old);
  desk.write(blankTable(ch));
  desk.room(goal(ch));
  desk.notker.say(`„Drachen! Wieder nur Platz für ${goal(ch)}. Wie kürze ich ab?“`, 'happy');
  desk.abbot.say('', 'calm');
  const card = explainCard('huffman');
  const scene = h('div', { class: 'advent-scene', 'data-testid': 'n6-dragon-scene', hidden: true });
  const front = h('div', { class: 'n6-front', 'data-testid': 'n6-front', hidden: true });
  let help: 1 | 2 | 3 | 0 = 0;
  let box: ReturnType<typeof editor> | undefined;
  let finished = false;

  const buttons = DRAGON_CHOICES.map((text, k) =>
    h(
      'button',
      { type: 'button', class: 'choice', 'data-testid': `n6-dragon-${k}`, onclick: () => choose(k) },
      h('span', { class: 'key' }, LETTERS[k]!),
      h('span', { class: 'text' }, text),
    ),
  );
  const choices = h('div', { class: 'advent-choices' }, ...buttons);
  const tried = (k: number) => {
    buttons[k]!.classList.add('tried');
    buttons[k]!.disabled = true;
  };
  const say = (...ps: string[]) => {
    scene.hidden = false;
    scene.replaceChildren(...ps.map((p) => h('p', {}, p)));
  };

  function choose(k: number) {
    desk.glow(false);
    if (k === 0) {
      desk.write(old, [0, 3]);
      desk.abbot.say('', 'calm');
      desk.notker.say(`„${oldCost}? ‚Drache‘ und ‚Feuer‘ stehen ja gar nicht auf der Tafel!“`, 'sad', 'bad');
      say('Die beiden häufigen Drachenwörter bleiben ausgeschrieben. Wähle noch einmal.');
      tried(0);
    } else if (k === 1) {
      desk.write(blankTable(ch));
      desk.parchment.classList.add('n6-no-dragons');
      desk.abbot.say('„Bruder Notker! Eine Chronik lässt nichts weg. Ob es Drachen gibt, entscheidet nicht der Abschreiber.“', 'sad', 'bad');
      desk.notker.say('„Verzeihung, ehrwürdiger Vater.“', 'sad');
      say('Eine Chronik muss vollständig sein. Wähle noch einmal.');
      window.setTimeout(() => desk.parchment.classList.remove('n6-no-dragons'), ctx.reducedMotion ? 0 : 1600);
      tried(1);
    } else {
      for (const b of buttons) b.disabled = true;
      buttons[2]!.classList.add('picked');
      scene.hidden = true;
      choices.hidden = true;
      build();
    }
  }

  function build() {
    desk.write(old);
    desk.notker.say('„Eine eigene Tafel! Welches Wort bekommt das kürzeste Zeichen?“', 'calm');
    desk.abbot.say('', 'calm');
    box = editor(ch, old, (t, w) => {
      desk.write(t, [w]);
      if (react(desk, ch, t, help >= 1) && !finished) {
        finished = true;
        void payoff(desk, box!.ed, ch, t, pace, hurry, () => {
          card.show();
          ctx.done();
        }, () => {
          desk.abbot.say('„… Schlaf gut, Drache! Alles gelesen.“', 'happy', 'good');
          if (cost(ch, t) === 60) desk.notker.say('„60 statt 122! Und vorn ins Buch schreibe ich die Tafel.“', 'happy', 'good');
          showFront(t);
        });
      } else desk.glow(finished && content(ch, t));
    });
    box.ed.select(0);
    box.ed.beckon();
    desk.slotFirst(box.ed.root);
    root.insertBefore(box.root, front);
    if (help >= 2) box.ed.pulseCounts(true);
    if (help >= 3) scholar();
    if (help >= 1) react(desk, ch, old, true);
  }

  function showFront(t: Table) {
    front.hidden = false;
    front.replaceChildren(
      h('span', { class: 'n6-front-title' }, 'Vorn im Buch:'),
      ...ch.words.map((word, w) => {
        const sign = h('span', { class: 'n6-front-sign' });
        if (t[w]) strokesInto(sign, t[w]);
        // Written out: the word stands in letters, no sign at all.
        if (!t[w]) return h('span', { class: 'n6-front-item' }, `${word} ausgeschrieben`);
        return h('span', { class: 'n6-front-item' }, sign, ` ${word}`);
      }),
      h('small', {}, 'Die Tafel kostet eine halbe Zeile. Bei einem ganzen Buch lohnt sich das längst.'),
    );
  }

  /** The scholar hangs „Drache“ on the first twig to the left. */
  function scholar() {
    if (!box) return;
    box.showTree();
    const t = box.ed.table;
    box.ed.load(t.map((c, i) => (i !== 0 && c.startsWith('/') ? '' : c)));
    box.ed.select(0);
    box.ed.set(0, '/');
  }

  desk.slot(choices, scene, hurry.el);
  const root = h('div', { class: 'n6-game', 'data-testid': 'n6-step3' }, desk.root, front, card.el);
  return {
    root,
    showHelp(level) {
      help = level;
      if (!box) return;
      if (level === 1) react(desk, ch, box.ed.table, true);
      if (level === 2) box.ed.pulseCounts(true);
      if (level === 3) scholar();
    },
    dispose: () => pace.dispose(),
  };
}
