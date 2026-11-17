/**
 * Die Lichterkette (lights.ts) on the calendar's fir: a wick (the Schnur) from candle to candle laid over the tree, a
 * flame that runs along it and lights each candle with a small chime, and at the end jumps to the star or goes out.
 * Above the tree on the left the one who wishes (the Küster or the children) in one bubble; on the tree the wish as tags
 * ("Anfang" at a candle, "Ende" at a candle or the star) that turn ✓ or ✗ when the flame gets there. Below the tree one
 * card with the three parts at every candle (the candle itself, left branch, right branch): tap them in the order the
 * wick should take; and one button (Anzünden, Schneller, Nächster Wunsch).
 *
 * Steps: the Küster's wick row by row (the flame ends at the bottom, the star stays dark), the player's own wick to the
 * star, the children's corner to the star, from the top to the children, the children's greeting (letters on the
 * candles, a ribbon on the tub that fills as the flame passes); then the Küster's rows against the player's own wick,
 * one after the other; then free. After each wish a folded "Was steckt dahinter?" (lights-explain.ts). The doors stay
 * the calendar's buttons (opened ones without their glow here, so only lit candles glow); the flame never opens one.
 */
import { h, svg } from '../dom.ts';
import { BOTTOM_LEFT, GREETING, LETTERS, TOP, branch, children, isComplete, judge, order, wishes, type Part, type Rule, type Wish, type Wishes } from './lights.ts';
import { explain } from './lights-explain.ts';
import { STAR_AT, TREE_SIZE, doorBox, doorTree, placeAt } from './tree-view.ts';

const NS = 'http://www.w3.org/2000/svg';
const PART_NAME: Record<Part, string> = { self: 'Kerze', left: 'linker Ast', right: 'rechter Ast' };
const PART_SAY: Record<Part, string> = { self: 'die Kerze', left: 'links', right: 'rechts' };
const PART_SLOT: Record<Part, string> = { self: 'Kerze', left: 'links', right: 'rechts' };

type Who = 'kuester' | 'kinder';

/** The card's parts: a candle; a branch is a small twig with its candles, hanging to its side. */
const BRANCH = (dir: 1 | -1) =>
  `<svg class="lt-part-icon" viewBox="0 0 30 30" aria-hidden="true" focusable="false">
    <path class="lt-i-twig" d="M${15 - dir * 9} 5 Q${15 - dir * 3} 12 15 14 M15 14 Q12 19 8 24 M15 14 Q18 19 22 24"/>
    <rect class="lt-i-candle" x="12" y="10" width="6" height="7" rx="1.5"/><rect class="lt-i-candle" x="5" y="21" width="6" height="7" rx="1.5"/><rect class="lt-i-candle" x="19" y="21" width="6" height="7" rx="1.5"/>
  </svg>`;
const PART_ICON: Record<Part, string> = {
  self: `<svg class="lt-part-icon" viewBox="0 0 30 30" aria-hidden="true" focusable="false">
    <rect class="lt-i-candle" x="10" y="11" width="10" height="16" rx="2"/><path class="lt-i-wick" d="M15 11 V8"/>
    <path class="lt-i-flame" d="M15 1.5 Q19 6 15 8.5 Q11 6 15 1.5Z"/>
  </svg>`,
  left: BRANCH(-1),
  right: BRANCH(1),
};

const PORTRAIT: Record<Who, string> = {
  kuester: `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path class="lt-p-robe" d="M6 40 Q8 28 20 27 Q32 28 34 40Z"/>
    <circle class="lt-p-skin" cx="20" cy="17" r="9"/>
    <path class="lt-p-hair" d="M11 18 Q11 8 20 8 Q29 8 29 18 Q27 13 20 13 Q13 13 11 18Z"/>
    <path class="lt-p-cap" d="M13 10 Q20 4 27 10 Q20 8 13 10Z"/>
    <circle class="lt-p-eye" cx="17" cy="18" r="1"/><circle class="lt-p-eye" cx="23" cy="18" r="1"/>
    <path class="lt-p-mouth" d="M17.5 22 Q20 24 22.5 22"/>
    <path class="lt-p-taper" d="M35 39 L37 6"/><path class="lt-p-flame" d="M37 1 Q39.5 4.5 37 6.5 Q34.5 4.5 37 1Z"/>
  </svg>`,
  kinder: `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path class="lt-p-kid1" d="M2 40 Q3 30 12 29 Q21 30 22 40Z"/>
    <circle class="lt-p-skin" cx="12" cy="22" r="7"/>
    <path class="lt-p-kid1" d="M5 20 Q6 12 12 12 Q18 12 19 20 Q12 16 5 20Z"/>
    <circle class="lt-p-eye" cx="10" cy="23" r="0.9"/><circle class="lt-p-eye" cx="14" cy="23" r="0.9"/>
    <path class="lt-p-mouth" d="M10 26 Q12 27.6 14 26"/>
    <path class="lt-p-kid2" d="M19 40 Q20 31 28 30 Q37 31 38 40Z"/>
    <circle class="lt-p-skin" cx="28" cy="24" r="6.5"/>
    <path class="lt-p-kid2" d="M21.5 22 Q22 14 28 14 Q34 14 34.5 22 Q28 18 21.5 22Z"/>
    <circle class="lt-p-ball" cx="28" cy="13" r="1.8"/>
    <circle class="lt-p-eye" cx="26" cy="25" r="0.9"/><circle class="lt-p-eye" cx="30" cy="25" r="0.9"/>
    <path class="lt-p-mouth" d="M26 28 Q28 29.6 30 28"/>
  </svg>`,
};

/** A soft chime per candle (rising), a chord for the star, a low puff when the flame goes out. Silent if audio fails. */
class Chimes {
  private ctx: AudioContext | undefined;
  private get audio(): AudioContext | undefined {
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch {
      return undefined;
    }
  }
  /** Call from a tap, so the browser lets the sound play later. */
  wake() {
    void this.audio;
  }
  private tone(freq: number, at = 0, len = 0.5, vol = 0.05, type: OscillatorType = 'sine') {
    const a = this.audio;
    if (!a) return;
    const t = a.currentTime + at;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + len + 0.05);
  }
  candle(i: number) {
    // A pentatonic scale, two octaves, climbing with the chain.
    const steps = [0, 2, 4, 7, 9];
    const n = Math.min(i, 23);
    const semis = steps[n % 5]! + 12 * Math.floor(n / 5);
    this.tone(523.25 * 2 ** ((semis * 0.55) / 12), 0, 0.45, 0.04);
  }
  star() {
    [0, 4, 7, 12].forEach((s, i) => this.tone(659.25 * 2 ** (s / 12), i * 0.09, 0.9, 0.05));
  }
  puff() {
    this.tone(150, 0, 0.35, 0.05, 'triangle');
  }
  close() {
    void this.ctx?.close().catch(() => {});
  }
}

export interface LightsGame {
  root: HTMLElement;
  dispose: () => void;
}

/**
 * The game. `door(day)` gives the calendar's door buttons (they keep working as in the calendar).
 */
export function lightsGame(door: (day: number) => HTMLElement, opts: { reducedMotion: boolean }): LightsGame {
  const rm = opts.reducedMotion;
  const timers = new Set<number>();
  let disposed = false;
  const wait = (ms: number) =>
    new Promise<void>((resolve) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        resolve();
      }, ms);
      timers.add(id);
    });
  const chimes = new Chimes();

  // ---------------------------------------------------------------- layers over the tree

  const { w: W, h: H } = TREE_SIZE;
  const cord = document.createElementNS(NS, 'svg');
  cord.setAttribute('class', 'lt-cord');
  cord.setAttribute('viewBox', `0 0 ${W} ${H}`);
  cord.setAttribute('aria-hidden', 'true');
  const casing = document.createElementNS(NS, 'path');
  casing.setAttribute('class', 'lt-wick lt-casing');
  casing.setAttribute('pathLength', '1');
  const wick = document.createElementNS(NS, 'path');
  wick.setAttribute('class', 'lt-wick');
  wick.setAttribute('pathLength', '1');
  const burnt = document.createElementNS(NS, 'path');
  burnt.setAttribute('class', 'lt-burnt');
  // The Küster's rows, kept faint while the player's own wick runs (the end scene).
  const ghost = document.createElementNS(NS, 'path');
  ghost.setAttribute('class', 'lt-ghost');
  cord.append(ghost, casing, wick, burnt);

  const sparkLayer = document.createElementNS(NS, 'svg');
  sparkLayer.setAttribute('class', 'lt-sparks');
  sparkLayer.setAttribute('viewBox', `0 0 ${W} ${H}`);
  sparkLayer.setAttribute('aria-hidden', 'true');
  const spark = document.createElementNS(NS, 'g');
  spark.setAttribute('class', 'lt-spark');
  spark.innerHTML = '<circle class="lt-spark-glow" r="6"/><path class="lt-spark-flame" d="M0 -4.5 Q3 -0.5 0 2 Q-3 -0.5 0 -4.5Z"/>';
  const puff = document.createElementNS(NS, 'g');
  puff.setAttribute('class', 'lt-puff');
  puff.innerHTML = '<circle r="3" cx="-2" cy="-1"/><circle r="4" cx="2" cy="-4"/><circle r="2.6" cx="5" cy="1"/>';
  // Where the wick begins: a small waiting flame on the first candle's top edge.
  const ready = document.createElementNS(NS, 'g');
  ready.setAttribute('class', 'lt-ready');
  ready.innerHTML = '<circle class="lt-spark-glow" r="4"/><path class="lt-spark-flame" d="M0 -4 Q2.6 -0.5 0 1.6 Q-2.6 -0.5 0 -4Z"/>';
  sparkLayer.append(ready, spark, puff);

  const say = h('p', { class: 'lt-bubble', 'data-testid': 'lights-say', 'aria-live': 'polite' });
  const face = h('span', { class: 'lt-face' });
  const speaker = h('div', { class: 'lt-speaker', 'data-testid': 'lights-speaker' }, face, say);

  const tag = (kind: 'start' | 'end') => h('div', { class: `lt-tag lt-tag-${kind}`, 'data-testid': `lights-tag-${kind}`, hidden: true });
  const startTag = tag('start');
  const endTag = tag('end');

  // The children's letters, one at every candle's lower left corner, and their ribbon on the tub.
  const letters = h(
    'div',
    { class: 'lt-letters', 'data-testid': 'lights-letters', hidden: true, 'aria-hidden': 'true' },
    ...[...LETTERS].map(([d, ch]) => {
      const bx = doorBox(d);
      return h('span', { class: 'lt-letter', 'data-day': d, style: placeAt(bx.x - bx.half + 1, bx.y + bx.half - 1) }, ch);
    }),
  );
  const cells: HTMLElement[] = [];
  const ribbon = h(
    'div',
    { class: 'lt-ribbon', 'data-testid': 'lights-ribbon', hidden: true, role: 'img', style: placeAt(TREE_SIZE.w / 2, TREE_SIZE.h - 15) },
    ...GREETING.split(' ').map((word) =>
      h(
        'span',
        { class: 'lt-ribbon-word' },
        ...[...word].map((ch) => {
          const c = h('span', { class: 'lt-cell', 'data-want': ch }, ch);
          cells.push(c);
          return c;
        }),
      ),
    ),
  );
  const showRibbon = (read: string) => {
    cells.forEach((c, i) => {
      const got = read[i];
      c.textContent = got ?? c.dataset.want!;
      c.classList.toggle('lt-got', got !== undefined);
      c.classList.toggle('lt-wrong', got !== undefined && got !== c.dataset.want);
    });
    ribbon.setAttribute('aria-label', read ? `Die Kette liest: ${read}` : `Der Gruß: ${GREETING}`);
    ribbon.dataset.read = read;
  };

  const tree = doorTree(door, {
    starLit: false,
    label: 'Die 24 Türchen mit der Lichterkette',
    className: 'lt-tree',
    extras: [letters, ribbon, sparkLayer, speaker, startTag, endTag],
  });
  tree.querySelector('.advent-tree-art')!.after(cord);
  const star = tree.querySelector('.at-star')!;
  const nodeOf = (day: number) => tree.querySelector<HTMLElement>(`.advent-tree-node[data-day="${day}"]`)!;

  // ---------------------------------------------------------------- controls below

  let parts: Part[] = [];
  const partButtons = (['self', 'left', 'right'] as const).map((p) =>
    h(
      'button',
      { type: 'button', class: `lt-part lt-part-${p}`, 'data-testid': `lights-part-${p}`, 'data-part': p, 'aria-label': PART_NAME[p], onclick: () => pick(p) },
      svg(PART_ICON[p]),
      h('span', { class: 'lt-part-n', 'aria-hidden': 'true' }),
    ),
  );
  const ruleWords = h('p', { class: 'sr-only', 'aria-live': 'polite' });
  // The order as a row of numbered slots under the parts: a tapped part flies into the next one.
  const slots = [0, 1, 2].map((i) =>
    h('span', { class: 'lt-slot', 'data-testid': `lights-slot-${i + 1}` }, h('span', { class: 'lt-slot-n' }, `${i + 1}.`), h('span', { class: 'lt-slot-v' })),
  );
  const slotRow = h('div', { class: 'lt-slots', 'aria-hidden': 'true' }, ...slots);
  const card = h(
    'div',
    { class: 'lt-card', 'data-testid': 'lights-card', hidden: true, role: 'group', 'aria-label': 'An jeder Kerze: was zuerst?' },
    svg(`<svg class="lt-card-twigs" viewBox="0 0 100 60" aria-hidden="true" focusable="false"><path d="M50 18 Q46 34 22 46 M50 18 Q54 34 78 46"/></svg>`),
    ...partButtons,
    h('span', { class: 'lt-card-label lt-card-self' }, 'Kerze'),
    h('span', { class: 'lt-card-label lt-card-left' }, 'linker Ast'),
    h('span', { class: 'lt-card-label lt-card-right' }, 'rechter Ast'),
    slotRow,
    ruleWords,
  );
  const action = h('button', { type: 'button', class: 'primary lt-action', 'data-testid': 'lights-action', hidden: true });
  const controls = h('div', { class: 'lt-controls' }, card, action);
  const explainBody = h('div', { class: 'lt-explain-body' });
  const explainBox = h(
    'details',
    { class: 'lt-explain advent-resolution', 'data-testid': 'lights-explain', hidden: true },
    h('summary', {}, 'Was steckt dahinter?'),
    explainBody,
  );
  explainBox.addEventListener('toggle', () => {
    if (explainBox.open) explainBox.scrollIntoView({ block: 'nearest', behavior: rm ? 'auto' : 'smooth' });
  });
  const showExplain = (r: Rule | undefined) => {
    explainBox.hidden = !r;
    if (!r) return;
    explainBox.open = false;
    explainBody.replaceChildren(...explain(r, ownDown));
    explainBox.dataset.kind = r === 'rows' ? 'rows' : r.join('-');
    explainBox.classList.remove('lt-pop');
    if (!rm) {
      void explainBox.offsetWidth;
      explainBox.classList.add('lt-pop');
    }
  };
  const root = h('div', { class: 'lights', 'data-testid': 'lights' }, tree, controls, explainBox);

  // ---------------------------------------------------------------- state

  let round = 0; // 0-3: the wishes; 4: the Küster's rows against the player's own; 5: free
  let rule: Rule | undefined = 'rows';
  let ws: Wishes = wishes(undefined);
  let ownDown: Rule | undefined; // the player's wick from the top (third wish), for the end scene
  let compareStep = 0;
  let wrong = 0;
  let running = false;
  let fast = false;
  let lit = false; // candles from the last run still burn
  let lighted = false; // Anzünden tapped once (it pulses until then)
  let cardUsed = false;
  let onAction: () => void = () => {};

  /** The button keeps its place when it is not there, so the card never moves under a finger. */
  const hideAction = () => {
    action.classList.add('lt-gone');
    action.setAttribute('aria-hidden', 'true');
    action.tabIndex = -1;
  };
  const setAction = (label: string, fn: () => void, pulse = false) => {
    action.hidden = false;
    action.classList.remove('lt-gone');
    action.removeAttribute('aria-hidden');
    action.removeAttribute('tabindex');
    action.textContent = label;
    action.classList.toggle('lt-pulse', pulse && !rm);
    onAction = fn;
  };
  action.addEventListener('click', () => onAction());

  const speak = (who: Who, text: string) => {
    speaker.classList.remove('lt-quiet');
    speaker.dataset.who = who;
    face.replaceChildren(svg(PORTRAIT[who]));
    say.textContent = text;
    say.classList.remove('lt-pop');
    if (!rm) {
      void say.offsetWidth;
      say.classList.add('lt-pop');
    }
  };

  const placeTag = (el: HTMLElement, kind: 'start' | 'end', at: number | 'star' | undefined) => {
    el.hidden = at === undefined;
    el.className = `lt-tag lt-tag-${kind}`;
    if (at === undefined) return;
    const name = kind === 'start' ? 'Anfang' : 'Ende';
    if (at === 'star') {
      el.classList.add('lt-tag-side');
      el.setAttribute('style', placeAt(STAR_AT.x + 12, STAR_AT.y));
      el.dataset.at = 'star';
      el.replaceChildren(h('span', { class: 'lt-tag-arrow', 'aria-hidden': 'true' }, '◀'), h('span', {}, name), h('span', { class: 'lt-tag-mark' }));
      el.setAttribute('aria-label', `${name}: der Stern`);
      return;
    }
    const b = doorBox(at);
    el.dataset.at = String(at);
    el.setAttribute('aria-label', `${name}: Kerze ${at}`);
    if (at === 24) {
      el.classList.add('lt-tag-side');
      el.setAttribute('style', placeAt(b.x + b.half + 2, b.y));
      el.replaceChildren(h('span', { class: 'lt-tag-arrow', 'aria-hidden': 'true' }, '◀'), h('span', {}, name), h('span', { class: 'lt-tag-mark' }));
    } else {
      el.classList.add('lt-tag-below');
      el.setAttribute('style', placeAt(b.x, b.y + b.half + 1));
      el.replaceChildren(h('span', { class: 'lt-tag-arrow', 'aria-hidden': 'true' }, '▲'), h('span', {}, name), h('span', { class: 'lt-tag-mark' }));
    }
  };
  const markTag = (el: HTMLElement, ok: boolean) => {
    el.classList.toggle('lt-ok', ok);
    el.classList.toggle('lt-bad', !ok);
    el.querySelector('.lt-tag-mark')!.textContent = ok ? '✓' : '✗';
  };

  const pathOf = (days: number[]) => days.map((d, i) => `${i ? 'L' : 'M'}${doorBox(d).x} ${doorBox(d).y}`).join(' ');

  /** Lays the wick for the current rule (or takes it off). */
  const layWick = () => {
    burnt.setAttribute('d', '');
    ready.classList.remove('lt-on');
    if (!rule) {
      wick.setAttribute('d', '');
      casing.setAttribute('d', '');
      cord.dataset.rule = '';
      return;
    }
    const days = order(rule);
    wick.setAttribute('d', pathOf(days));
    casing.setAttribute('d', pathOf(days));
    cord.dataset.rule = rule === 'rows' ? 'rows' : rule.join('-');
    const b = doorBox(days[0]!);
    ready.setAttribute('transform', `translate(${b.x} ${b.y - b.half})`);
    if (!rm) {
      for (const p of [wick, casing]) {
        p.classList.remove('lt-laying');
        void p.getBoundingClientRect();
        p.classList.add('lt-laying');
      }
    }
    void wait(rm ? 0 : 1100).then(() => {
      if (!running && !lit && cord.dataset.rule) ready.classList.add('lt-on');
    });
  };

  /** Puts out what the last run lit. */
  const putOut = () => {
    for (const n of tree.querySelectorAll('.lt-lit, .lt-last')) n.classList.remove('lt-lit', 'lt-last');
    if (cord.dataset.rule) ready.classList.add('lt-on');
    burnt.setAttribute('d', '');
    star.classList.remove('lit');
    tree.classList.remove('lt-glow');
    spark.classList.remove('lt-on');
    puff.classList.remove('lt-on');
    tree.dataset.lit = '0';
    for (const l of letters.querySelectorAll('.lt-on')) l.classList.remove('lt-on');
    showRibbon('');
    lit = false;
    for (const t of [startTag, endTag]) {
      t.classList.remove('lt-ok', 'lt-bad');
      const m = t.querySelector('.lt-tag-mark');
      if (m) m.textContent = '';
    }
  };

  const showParts = () => {
    partButtons.forEach((b) => {
      const p = b.dataset.part as Part;
      const n = parts.indexOf(p);
      b.querySelector('.lt-part-n')!.textContent = n >= 0 ? String(n + 1) : '';
      b.classList.toggle('lt-set', n >= 0);
      b.setAttribute('aria-label', `${PART_NAME[p]}${n >= 0 ? `: ${n + 1}.` : ''}`);
    });
    slots.forEach((slot, i) => {
      const p = parts[i];
      const v = slot.querySelector('.lt-slot-v')!;
      v.textContent = p ? PART_SLOT[p] : '';
      slot.dataset.part = p ?? '';
      slot.classList.toggle('lt-slot-next', i === parts.length);
    });
    card.classList.toggle('lt-pulse', !cardUsed && !rm);
    card.dataset.order = parts.join('-');
    ruleWords.textContent = isComplete(parts) ? `Erst ${PART_NAME[parts[0]!]}, dann ${PART_NAME[parts[1]!]}, dann ${PART_NAME[parts[2]!]}.` : '';
  };

  function pick(p: Part) {
    if (running) return;
    chimes.wake();
    cardUsed = true;
    if (lit) putOut();
    // The last one of a full order is already where it belongs: nothing to undo.
    if (isComplete(parts) && parts[2] === p) {
      autoPop(p);
      return;
    }
    // Tapping a part that already has a number starts over with it.
    const again = parts.includes(p) || isComplete(parts);
    parts = again ? [p] : [...parts, p];
    // After two the third is clear.
    if (parts.length === 2) parts.push((['self', 'left', 'right'] as const).find((x) => !parts.includes(x))!);
    const filled = parts.length;
    showParts();
    for (let i = filled === 3 ? 1 : 0; i < filled; i++) flyIn(i);
    if (parts.length === 3) autoPop(parts[2]!);
    flash(p);
    const w = who(round);
    if (isComplete(parts)) {
      rule = [...parts];
      layWick();
      speak(w, `Erst ${PART_SAY[parts[0]!]}, dann ${PART_SAY[parts[1]!]}, dann ${PART_SAY[parts[2]!]}. Zünd an!`);
      readyToLight();
    } else {
      rule = undefined;
      layWick();
      speak(w, again ? 'Von vorn. Und was kommt als Zweites?' : 'Und was kommt als Zweites?');
      hideAction();
    }
  }

  /** A part just put in the order flies from its button into its slot. */
  const flyIn = (i: number) => {
    if (rm) return;
    const v = slots[i]!.querySelector<HTMLElement>('.lt-slot-v')!;
    const from = partButtons.find((b) => b.dataset.part === parts[i])!.getBoundingClientRect();
    const to = v.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    v.animate([{ transform: `translate(${dx}px, ${dy}px) scale(1.3)`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], {
      duration: 380,
      delay: i === 2 && parts.length === 3 ? 160 : 0,
      easing: 'cubic-bezier(.3,.7,.4,1)',
      fill: 'backwards',
    });
  };

  /** The third number, set by itself, pops so it is seen. */
  const autoPop = (p: Part) => {
    const n = partButtons.find((b) => b.dataset.part === p)!.querySelector('.lt-part-n')!;
    n.classList.remove('lt-auto');
    if (rm) return;
    void (n as HTMLElement).offsetWidth;
    n.classList.add('lt-auto');
  };

  /** Shows on the tree what a part means at the top candle: the candle itself, or the whole branch on that side. */
  const TOP_KIDS = children().get(TOP)!;
  let flashTimer: number | undefined;
  const flash = (p: Part) => {
    for (const n of tree.querySelectorAll('.lt-flash')) n.classList.remove('lt-flash', 'lt-flash-self', 'lt-flash-left', 'lt-flash-right');
    const days = p === 'self' ? [TOP] : branch(TOP_KIDS[p]!);
    for (const d of days) nodeOf(d).classList.add('lt-flash', `lt-flash-${p}`);
    if (flashTimer !== undefined) clearTimeout(flashTimer);
    flashTimer = window.setTimeout(() => {
      for (const n of tree.querySelectorAll('.lt-flash')) n.classList.remove('lt-flash', 'lt-flash-self', 'lt-flash-left', 'lt-flash-right');
    }, 1400);
    timers.add(flashTimer);
  };

  const readyToLight = () => setAction('Anzünden', () => void light(), !lighted);

  // ---------------------------------------------------------------- the run

  const at = (day: number) => doorBox(day);
  const moveSpark = async (from: { x: number; y: number }, to: { x: number; y: number }, ms: number) => {
    if (rm || ms <= 0) {
      spark.setAttribute('transform', `translate(${to.x} ${to.y})`);
      if (ms > 0) await wait(ms);
      return;
    }
    const t0 = performance.now();
    await new Promise<void>((resolve) => {
      const frame = (now: number) => {
        if (disposed) return resolve();
        const k = Math.min(1, (now - t0) / ms);
        spark.setAttribute('transform', `translate(${from.x + (to.x - from.x) * k} ${from.y + (to.y - from.y) * k})`);
        if (k < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
  };

  async function light() {
    if (running || !rule) return;
    chimes.wake();
    lighted = true;
    running = true;
    fast = false;
    putOut();
    card.classList.add('lt-busy');
    setAction('Schneller', () => {
      fast = true;
      action.disabled = true;
    });
    action.disabled = false;
    tree.dataset.running = '1';
    speaker.classList.add('lt-quiet');
    const days = order(rule);
    const wish = round < 4 ? ws[round] : undefined;
    const out = wish ? judge(rule, wish) : undefined;
    const step = () => (fast ? 70 : rm ? 220 : 260);

    ready.classList.remove('lt-on');
    spark.classList.add('lt-on');
    let prev = at(days[0]!);
    spark.setAttribute('transform', `translate(${prev.x} ${prev.y})`);
    for (let i = 0; i < days.length; i++) {
      const d = days[i]!;
      const p = at(d);
      if (i > 0) await moveSpark(prev, p, step());
      if (disposed) return;
      nodeOf(d).classList.add('lt-lit');
      tree.dataset.lit = String(i + 1);
      burnt.setAttribute('d', pathOf(days.slice(0, i + 1)));
      if (wish?.spell) {
        letters.querySelector(`.lt-letter[data-day="${d}"]`)?.classList.add('lt-on');
        showRibbon(out!.read.slice(0, i + 1));
      }
      chimes.candle(i);
      prev = p;
      if (i === 0 && wish?.start !== undefined) {
        markTag(startTag, out!.startOk);
        await wait(fast ? 100 : 450);
      }
    }
    action.disabled = false;
    hideAction();
    const last = days[days.length - 1]!;
    lit = true;
    const starLit = last === 24;
    if (starLit) {
      await moveSpark(prev, STAR_AT, rm ? 0 : 420);
      spark.classList.remove('lt-on');
      star.classList.add('lit');
      chimes.star();
    } else {
      await wait(250);
      spark.classList.remove('lt-on');
      puff.setAttribute('transform', `translate(${prev.x} ${prev.y - 8})`);
      puff.classList.add('lt-on');
      if (wish && out && !out.endOk) nodeOf(last).classList.add('lt-last');
      chimes.puff();
    }
    if (disposed) return;
    await wait(350);
    if (wish?.end !== undefined && out) markTag(endTag, out.endOk);
    const won = !!out && out.startOk && out.endOk && out.spellOk;
    if (!wish || won) tree.classList.add('lt-glow');
    await wait(wish ? 450 : 0);
    running = false;
    delete tree.dataset.running;
    card.classList.remove('lt-busy');
    if (disposed) return;
    if (!wish && round === 4) compared();
    else if (!wish) {
      speak('kuester', starLit ? 'Schön! Bis hinauf zum Stern.' : `Endet bei Kerze ${last}. Auch schön!`);
      showExplain(rule);
      readyToLight();
    } else if (won) solved();
    else missed(out!, wish);
  }

  // ---------------------------------------------------------------- the wishes

  const who = (r: number): Who => (r === 1 || r === 3 ? 'kinder' : 'kuester');

  const missed = (out: ReturnType<typeof judge>, wish: Wish) => {
    if (round === 0 && rule === 'rows') {
      // The Küster's own wick: then the card comes, one beat later.
      speak('kuester', 'Pff! Sie endet unten. Der Stern bleibt dunkel.');
      void (async () => {
        await wait(rm ? 600 : 2200);
        if (disposed) return;
        putOut();
        rule = undefined;
        layWick();
        card.hidden = false;
        showParts();
        speak('kuester', 'Leg du die Schnur neu! Was kommt an jeder Kerze zuerst?');
      })();
      return;
    }
    wrong++;
    const kids = round === 1;
    let text: string;
    if (!out.spellOk) text = `Da steht „${out.read.slice(0, 6)}…“. Das kann keiner lesen!`;
    else if (!out.startOk) text = `Fängt bei Kerze ${out.first} an. ${kids ? `Wir stehen doch bei ${wish.start}!` : 'Ich steh doch oben!'}`;
    else if (wish.end === 'star') text = `Endet bei Kerze ${out.last}. Der Stern bleibt dunkel.`;
    else text = `Endet bei Kerze ${out.last}. Die Kinder stehen bei ${wish.end}!`;
    speak(who(round), text);
    readyToLight();
    if (wrong >= 2) {
      void (async () => {
        await wait(rm ? 900 : 2200);
        if (disposed || running || !lit) return;
        speak(who(round), hint());
      })();
    }
  };

  const hint = (): string => {
    const w = ws[round]!;
    if (round === 0) return 'Jede Kerze erst, wenn alles unter ihr brennt. Die Kerze: zuerst oder zuletzt?';
    if (round === 1) return w.start === BOTTOM_LEFT ? 'Kerze 1 hängt ganz links unten. Welcher Ast zuerst?' : 'Kerze 7 hängt ganz rechts unten. Welcher Ast zuerst?';
    if (round === 2) return 'Eine Kerze muss brennen, bevor sie ihre Äste anzündet. Welcher Ast zuletzt?';
    return 'Links von jeder Kerze hängt, was im Gruß davor kommt.';
  };

  const solved = () => {
    showExplain(rule);
    if (round === 0) {
      ws = wishes(order(rule!)[0]);
      speak('kuester', 'Herrlich! Erst alles darunter, zuletzt der Stern.');
      setAction('Nächster Wunsch', () => startRound(1), true);
    } else if (round === 1) {
      speak('kinder', 'Juhu! Von uns bis hinauf zum Stern!');
      setAction('Nächster Wunsch', () => startRound(2), true);
    } else if (round === 2) {
      ownDown = rule;
      speak('kuester', 'Genau! Jede Kerze brennt vor ihren Ästen.');
      setAction('Nächster Wunsch', () => startRound(3), true);
    } else {
      star.classList.add('lit');
      chimes.star();
      speak('kinder', 'Juhu! Schöne Weihnacht euch allen!');
      setAction('Weiter', () => startRound(4), true);
    }
  };

  /** The end scene, one wick after the other: first the Küster's rows, then the player's own from the top. */
  const compared = () => {
    if (compareStep === 0) {
      compareStep = 1;
      speak('kuester', 'Reihe für Reihe: erst die ganze Breite.');
      void (async () => {
        await wait(rm ? 600 : 1800);
        if (disposed) return;
        putOut();
        ghost.setAttribute('d', pathOf(order('rows')));
        rule = ownDown ?? ['self', 'left', 'right'];
        layWick();
        speak('kuester', 'Und deine: erst ganz hinab, dann zurück.');
        setAction('Deine zeigen', () => void light(), true);
      })();
      return;
    }
    speak('kuester', 'Meine geht in die Breite, deine in die Tiefe. Schau unten nach!');
    showExplain('rows');
    root.dataset.done = '1';
    setAction('Frei legen', () => startRound(5));
  };

  const startRound = (r: number) => {
    round = r;
    wrong = 0;
    root.dataset.round = String(r);
    showExplain(undefined);
    ghost.setAttribute('d', '');
    letters.hidden = r !== 3;
    ribbon.hidden = r !== 3;
    putOut();
    const w = r < 4 ? ws[r] : undefined;
    placeTag(startTag, 'start', w?.start);
    placeTag(endTag, 'end', w?.end);
    if (r === 0) {
      speak('kuester', 'Der Stern leuchtet erst, wenn alles unter ihm brennt. Zünd an!');
      readyToLight();
      return;
    }
    hideAction();
    // The end scene: the card steps aside (it keeps its place), the Küster's rows come back first.
    card.classList.toggle('lt-away', r === 4);
    if (r === 4) {
      compareStep = 0;
      rule = 'rows';
      layWick();
      speak('kuester', 'Zwei Wege von oben. Erst meiner, wie am Anfang.');
      void wait(rm ? 0 : 700).then(() => {
        if (!disposed && round === 4) setAction('Meinen zeigen', () => void light(), true);
      });
      return;
    }
    // A new wish (and free play) starts with an empty card (the wick comes off).
    parts = [];
    rule = undefined;
    layWick();
    showParts();
    // One thing at a time: the wish first, then the button.
    if (r === 1) speak('kinder', `Wir sind klein: Anfang unten bei Kerze ${w!.start}. Stern zuletzt!`);
    else if (r === 2) speak('kuester', 'Jede Kerze reicht ihr Licht an ihre Äste. Zuletzt zu den Kindern!');
    else if (r === 3) speak('kinder', 'Wir haben Buchstaben aufgehängt. Die Kette soll unseren Gruß lesen!');
    else speak('kuester', 'Leg die Schnur, wie du willst.');
    void wait(rm ? 0 : 700).then(() => {
      if (!disposed && round === r && !running && rule) readyToLight();
      if (!disposed && round === r && !rule) card.classList.toggle('lt-pulse', !rm);
    });
  };

  layWick();
  startRound(0);

  return {
    root,
    dispose: () => {
      disposed = true;
      for (const id of timers) clearTimeout(id);
      timers.clear();
      chimes.close();
    },
  };
}
