/**
 * C7 "Die Sanduhr der Audienz" in the browser; rules in audience.ts, the time-lapse and the board in queue-view.ts.
 *
 * The throne hall: the sky with the sun from 8 to 6 on top, under the wall a band that fills as the sun goes (gold where
 * someone spoke, red where people stepped forward, bowed and stepped back; a mark at 9), the queen on her throne with
 * the hourglass beside her (a longer one is a bigger glass), the one who speaks in front of her, the line of petitioners
 * along the bottom (front on the right), each with a bar of how long his matter still takes (the player sees it, the
 * queen does not); the widow and the boy are named. Who is done leaves through the right door, who is still waiting at
 * the evening bell through the left one; the counts at the doors bump.
 *
 * People speak in bubbles the moment something happens: what they have come for when they step forward (Gerbrand year
 * by year), thanks on the way out, "Schon um?!" when the sand runs out, the widow and the boy at nine if they still
 * wait; the queen yawns and nods off when one talks on and on, and complains when she sees almost nothing but bowing.
 * Tapping someone in line makes him say what he wants. Long speeches run three times as fast.
 *
 * - firstDay (Schritt 1): "Audienz beginnt", Gerbrand talks all day.
 * - rulesGame (Schritt 2): the hall above the four rules; a rule is first acted out in the hall (the queen asks, the
 *   Graf steps up, everyone says "Nur ganz kurz"), then the day runs; the big hourglass from the treasury ends the step.
 * - glassGame (Schritt 3): the slider and "Tag beginnen" right under the hall (they step aside for "Schneller" while
 *   the day runs), the queen's verdict, the board; done when the widow and the boy are through before 9 and 18 leave
 *   content (the right door glows). Help level 3 sets the slider to 15.
 * - nextWeek (Schritt 4, Neue Lage): Gerbrand complains; the right answer shows the scribe's sheet, Thursday by Thursday.
 */
import { h } from '../dom.ts';
import {
  audience,
  BIG_GLASS,
  byId,
  CLAIM,
  clockText,
  DAY,
  GERBRAND_MINUTES,
  GERBRAND_YEARS,
  gerbrandYear,
  GOAL,
  hallAt,
  outcome,
  PETITIONERS,
  SLICES,
  thursdays,
  type Day,
  type HallNow,
  type Outcome,
  type Rule,
  type Turn,
} from './audience.ts';
import type { PlayContext, PlayWidget } from './door.ts';
import { createBoard, createTimeLapse, timeControls, type TimeLapse } from './queue-view.ts';

const LETTERS = 'ABCD';
/** Minutes of the audience per second of time-lapse. */
const RATE = 36;
const NS = 'http://www.w3.org/2000/svg';

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, ...children: (Node | string)[]): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  e.append(...children);
  return e;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const minutes = (m: number) => (m === 1 ? '1 Minute' : `${m} Minuten`);

// ------------------------------------------------------------------ the people

type Hat = 'cap' | 'tall' | 'hood' | 'kerchief' | 'bare' | 'coif';
interface Look {
  robe: string;
  hat: Hat;
  small?: boolean;
  chain?: boolean;
  wide?: boolean;
}

const LOOKS: Record<string, Look> = {
  gerbrand: { robe: '#2f6f8f', hat: 'tall', wide: true },
  witwe: { robe: '#3b3b46', hat: 'hood' },
  junge: { robe: '#8a6a3b', hat: 'cap', small: true },
  baecker: { robe: '#d8cfbd', hat: 'cap' },
  fischer: { robe: '#4e7a6a', hat: 'cap' },
  graf: { robe: '#8a2b3a', hat: 'tall', chain: true },
  bauer: { robe: '#7d6a3a', hat: 'bare' },
  haendlerin: { robe: '#b85c2e', hat: 'kerchief' },
  gerber: { robe: '#6b4a2e', hat: 'bare' },
  muellerin: { robe: '#c9b98a', hat: 'kerchief' },
  schmied: { robe: '#4a4a4a', hat: 'bare', wide: true },
  pilger: { robe: '#7a6a5a', hat: 'hood' },
  weber: { robe: '#5a5aa0', hat: 'cap' },
  hirte: { robe: '#6a7a3a', hat: 'hood' },
  zimmermann: { robe: '#9a6a3a', hat: 'cap' },
  wirt: { robe: '#a0522d', hat: 'bare', wide: true },
  kaufmann: { robe: '#2e5e3e', hat: 'tall', chain: true },
  magd: { robe: '#a06a8a', hat: 'coif' },
  faehrmann: { robe: '#3a5a7a', hat: 'cap' },
  bader: { robe: '#6a8aa0', hat: 'coif' },
};

const HAT: Record<Hat, string> = {
  cap: '<ellipse class="c7-hat" cx="0" cy="-20" rx="4.6" ry="1.9"/>',
  tall: '<path class="c7-hat" d="M-4 -19.5 L-3 -27 H3 L4 -19.5Z"/>',
  hood: '<path class="c7-hood" d="M-5.2 -14 Q-5.6 -23.4 0 -23.4 Q5.6 -23.4 5.2 -14 L3.6 -16.8 Q0 -19 -3.6 -16.8Z"/>',
  kerchief: '<path class="c7-kerchief" d="M-4.8 -17.6 Q0 -24.4 4.8 -17.6Z"/>',
  bare: '',
  coif: '<path class="c7-coif" d="M-4.6 -16 Q-4.6 -22.6 0 -22.6 Q4.6 -22.6 4.6 -16Z"/>',
};

/** A person standing, feet at 0,0, about 24 high. */
function personMarkup(look: Look): string {
  const w = look.wide ? 7.5 : 6;
  return `<g transform="scale(${look.small ? 0.8 : 1})">
    <path class="c7-robe" style="fill:${look.robe}" d="M0 -14 Q${-w} -13 ${-w} -4 L${-w - 1} 0 H${w + 1} L${w} -4 Q${w} -13 0 -14Z"/>
    ${look.chain ? '<path class="c7-chain" d="M-3 -12 Q0 -8 3 -12"/>' : ''}
    <circle class="c7-skin" cy="-17.5" r="4"/>
    ${HAT[look.hat]}
  </g>`;
}

// ------------------------------------------------------------------ the hall

const W = 360;
const H = 290;
const LINE_Y = 274;
const FRONT_X = 334;
const SLOT = 16.4;
const SPEAKER = { x: 180, y: 192 };
const EXIT = { right: { x: 352, y: 168 }, left: { x: 8, y: 168 } };
const BAR = 46;
const barHeight = (m: number) => (m <= 0 ? 0 : Math.max(2.5, BAR * Math.sqrt(Math.min(m, 120) / 120)));
/** The band under the wall: what every minute of the day went into, drawn as the sun goes. */
const STRIP = { y: 48, h: 6 };
const xOfTime = (t: number) => (W * Math.max(0, Math.min(t, DAY))) / DAY;

const SKY_DAY = [143, 200, 245];
const SKY_DUSK = [236, 140, 84];
const mix = (a: number[], b: number[], t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * t)).join(',')})`;

const STATIC = `
  <rect class="c7-sky" x="0" y="0" width="${W}" height="46"/>
  <circle class="c7-sun" r="8" cx="24" cy="34"/>
  <path class="c7-wall" d="M0 40 ${Array.from({ length: 18 }, (_, i) => `H${i * 20 + 6} V34 H${i * 20 + 14} V40`).join(' ')} H${W} V48 H0Z"/>
  <rect class="c7-floor" x="0" y="48" width="${W}" height="${H - 48}"/>
  <rect class="c7-carpet" x="168" y="96" width="24" height="${SPEAKER.y - 90}"/>
  <rect class="c7-dais" x="128" y="58" width="104" height="40" rx="3"/>
  <path class="c7-throne" d="M166 60 H194 V92 H166Z M162 74 H198 V96 H162Z"/>
  <path class="c7-door c7-door-left" d="M0 140 H12 Q20 140 20 150 V182 H0Z"/>
  <path class="c7-door c7-door-right" d="M${W} 140 H${W - 12} Q${W - 20} 140 ${W - 20} 150 V182 H${W}Z"/>
  <text class="c7-door-label" x="52" y="133">heim</text>
  <text class="c7-door-label" x="${W - 56}" y="133" text-anchor="end">fertig</text>
  <rect class="c7-strip-bg" x="0" y="${STRIP.y}" width="${W}" height="${STRIP.h}"/>
  ${Array.from({ length: 9 }, (_, i) => `<path class="c7-tick${i === 0 ? ' c7-tick-nine' : ''}" d="M${xOfTime(60 * (i + 1))} ${STRIP.y} v${i === 0 ? 11 : STRIP.h}"/>`).join('')}
  <text class="c7-tick-label" x="${xOfTime(60) + 2}" y="${STRIP.y + 13}">9 Uhr</text>`;

const QUEEN = `<g class="c7-queen" transform="translate(180 94) scale(1.25)">
  <path class="c7-queen-robe" d="M0 -14 Q-8 -13 -8 -4 L-9 0 H9 L8 -4 Q8 -13 0 -14Z"/>
  <g class="c7-queen-head"><circle class="c7-skin" cy="-17.5" r="4"/>
  <path class="c7-crown" d="M-4 -21 L-4 -25 L-2 -23 L0 -26 L2 -23 L4 -25 L4 -21Z"/></g>
  <text class="c7-zzz" x="6" y="-24">z z</text>
</g>`;

/** Who says something in the hall: a petitioner (by id), the queen, or someone at the left door. */
type Voice = string;
type Mood = 'good' | 'bad' | undefined;

export interface HallView {
  root: HTMLElement;
  /**
   * Draws the day at minute t (after 8). `live`: the day is running, so people speak up (bubbles) the moment
   * something happens; a still picture (a preview of the line) stays quiet.
   */
  show(day: Day, t: number, live?: boolean): void;
  /** What the queen or the scene says (the line under the picture). */
  say(text: string): void;
  /** A speech bubble: `queen`, a petitioner's id (over him in line, or beside him in front of the throne). */
  bubble(who: Voice, text: string, mood?: Mood): void;
  /** The day went as the queen wished: the right door glows, the crown shines. */
  cheer(on: boolean): void;
  /** The next frame names whoever speaks, even if he spoke before (a new day starts). */
  fresh(): void;
}

export function createHall(): HallView {
  const art = el('svg', { class: 'c7-hall-art', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Der Thronsaal: oben die Sonne, die Königin auf dem Thron mit der Sanduhr, davor die Reihe der Bittsteller' });
  art.innerHTML = STATIC + QUEEN;
  const sky = art.querySelector<SVGRectElement>('.c7-sky')!;
  const sun = art.querySelector<SVGCircleElement>('.c7-sun')!;
  const queen = art.querySelector<SVGGElement>('.c7-queen')!;

  // The band of the day: gold where someone spoke, red where people stepped forward, bowed and stepped back.
  const clipId = `c7-strip-clip-${Math.random().toString(36).slice(2, 8)}`;
  const clipRect = el('rect', { x: 0, y: STRIP.y, width: 0, height: STRIP.h });
  const stripSpeak = el('path', { class: 'c7-strip-speak' });
  const stripBow = el('path', { class: 'c7-strip-bow' });
  const strip = el('g', { class: 'c7-strip', 'clip-path': `url(#${clipId})`, 'data-testid': 'c7-strip' }, stripSpeak, stripBow);
  art.append(el('defs', {}, el('clipPath', { id: clipId }, clipRect)), strip);

  const clock = el('text', { class: 'c7-clock', x: 6, y: 84, 'data-testid': 'c7-clock' }, '8:00');
  const bell = el('g', { class: 'c7-bell', transform: `translate(${W - 18} 66)` });
  bell.innerHTML = '<path d="M-6 0 Q-6 -10 0 -10 Q6 -10 6 0 L8 3 H-8Z"/><circle cy="5" r="1.8"/>';
  const counts = {
    right: el('text', { class: 'c7-count', x: W - 4, y: 134, 'text-anchor': 'end', 'data-testid': 'c7-count-right' }),
    left: el('text', { class: 'c7-count', x: 4, y: 134, 'data-testid': 'c7-count-left' }),
  };

  // The hourglass beside the throne; a longer one is a bigger glass.
  const glass = el('g', { class: 'c7-glass' });
  const sandTop = el('path', { class: 'c7-sand' });
  const sandBottom = el('path', { class: 'c7-sand' });
  const sandStream = el('path', { class: 'c7-sand-stream', d: 'M0 15 V29' });
  // Beside the glass, not under it: a bubble at the right door must not run into it.
  const glassLabel = el('text', { class: 'c7-glass-label', x: 11, y: 18 });
  glass.append(el('path', { class: 'c7-glass-frame', d: 'M-9 0 H9 M-9 30 H9' }), el('path', { class: 'c7-glass-bulb', d: 'M-7 1 H7 L0.8 15 L7 29 H-7 L-0.8 15Z' }), sandTop, sandBottom, sandStream, glassLabel);

  const people = el('g', { class: 'c7-people' });
  const bubbles = el('g', { class: 'c7-bubbles' });
  const speech = h('p', { class: 'c7-say', 'data-testid': 'c7-say' });
  const figs = new Map<string, { g: SVGGElement; bar: SVGRectElement; more: SVGPathElement; label: SVGTextElement; at: string; rest: number }>();
  let current: { day: Day; t: number } | undefined;
  for (const p of PETITIONERS) {
    const g = el('g', { class: 'c7-fig', 'data-who': p.id });
    g.innerHTML = `<rect class="c7-hit" x="-8" y="-76" width="16" height="${H - LINE_Y + 76}"/><g class="c7-body">${personMarkup(LOOKS[p.id] ?? { robe: '#777', hat: 'cap' })}</g>`;
    const bar = el('rect', { class: 'c7-bar', x: -2.6, width: 5.2 });
    const more = el('path', { class: 'c7-bar-more', d: '' });
    const label = el('text', { class: 'c7-bar-label', 'text-anchor': 'middle' });
    g.append(bar, more, label, el('title', {}, `${cap(p.name)}: ${p.about}`));
    if (MARKED[p.id]) g.append(el('text', { class: 'c7-name', y: MARKED[p.id] === 'Junge' ? 15 : 8, 'text-anchor': 'middle' }, MARKED[p.id]!));
    // Tapped: he says what he has come for (and the line under the picture how long it takes).
    g.addEventListener('click', () => {
      const f = figs.get(p.id)!;
      if (g.classList.contains('gone')) return;
      view.bubble(p.id, LINES[p.id] ?? p.about);
      speech.textContent = `${cap(p.name)}: ${p.about}${f.rest > 0 ? `, noch ${minutes(Math.ceil(f.rest - 1e-9))}` : ''}.`;
    });
    people.append(g);
    figs.set(p.id, { g, bar, more, label, at: '', rest: p.minutes });
  }
  art.append(clock, bell, counts.left, counts.right, glass, people, bubbles);

  const root = h('div', { class: 'c7-hall', 'data-testid': 'c7-hall' }, art, speech);

  const place = (id: string, x: number, y: number, gone = false, sad = false, bowing = false) => {
    const f = figs.get(id)!;
    f.g.classList.toggle('bowing', bowing);
    const key = `${x},${y},${gone},${sad}`;
    if (f.at === key) return;
    f.at = key;
    f.g.style.transform = `translate(${x}px, ${y}px)`;
    f.g.classList.toggle('gone', gone);
    f.g.classList.toggle('sad', sad);
  };
  const setBar = (id: string, rest: number) => {
    const f = figs.get(id)!;
    f.rest = rest;
    const bh = barHeight(rest);
    const top = -27 - bh;
    f.bar.setAttribute('y', String(top));
    f.bar.setAttribute('height', String(bh));
    f.more.setAttribute('d', rest > 120 ? `M-2.6 ${top} l1.3 -3 l1.3 3 l1.3 -3 l1.3 3` : '');
    f.label.setAttribute('y', String(top - (rest > 120 ? 5 : 2)));
    f.label.textContent = rest > 0 ? String(Math.ceil(rest - 1e-9)) : '';
  };
  const bump = (e: SVGElement, text: string) => {
    if (e.textContent === text) return;
    const grew = e.textContent !== '' && e.textContent !== null;
    e.textContent = text;
    if (!grew) return;
    e.classList.remove('bump');
    void e.getBoundingClientRect();
    e.classList.add('bump');
  };

  // ---- bubbles: one per voice; a new one does not hide one that has just popped up (unless it matters more)
  const shown = new Map<Voice, { g: SVGGElement; at: number; prio: number; timer: number; front?: boolean }>();
  /** Where a voice's bubble points: the tip, and whether its body hangs to the left of it. */
  const anchor = (who: Voice): { x: number; y: number; left?: boolean } => {
    if (who === 'queen') return { x: 172, y: 74, left: true };
    if (who === 'door') return { x: 14, y: 114 };
    const f = figs.get(who);
    const state = f?.g.style.transform.match(/translate\(([-\d.]+)px, ([-\d.]+)px\)/);
    const x = state ? Number(state[1]) : SPEAKER.x;
    const y = state ? Number(state[2]) : LINE_Y;
    if (Math.abs(x - SPEAKER.x) < 1 && Math.abs(y - SPEAKER.y) < 1) return { x: 170, y: 168, left: true };
    // At a door: above its count, so the count stays readable.
    if (Math.abs(y - EXIT.right.y) < 1 && (Math.abs(x - EXIT.right.x) < 1 || Math.abs(x - EXIT.left.x) < 1)) return { x, y: 114 };
    return { x, y: y - 27 - barHeight(f?.rest ?? 0) - 12 };
  };
  const pop = (who: Voice, text: string, mood: Mood, prio: number) => {
    const now = performance.now();
    const old = shown.get(who);
    if (old && old.prio > prio && now - old.at < 1400) return;
    if (old && old.prio === prio && now - old.at < 650) return;
    if (old) {
      clearTimeout(old.timer);
      old.g.remove();
    }
    const a = anchor(who);
    // In front of the throne only the one speaking now has a bubble (with a tiny hourglass they change every moment).
    if (who !== 'queen' && who !== 'door' && a.left) {
      for (const [v, b] of shown) {
        if (v === who || v === 'queen' || v === 'door' || !b.front) continue;
        clearTimeout(b.timer);
        b.g.remove();
        shown.delete(v);
      }
    }
    const w = Math.max(24, text.length * 5.5 + 12);
    let x0 = a.left ? a.x + 6 - w : a.x - w / 2;
    x0 = Math.max(2, Math.min(W - 2 - w, x0));
    const tx = Math.max(x0 + 6, Math.min(x0 + w - 6, a.x));
    const top = Math.max(2, a.y - 19);
    const bottom = top + 14;
    const g = el(
      'g',
      { class: `c7-bubble${mood ? ` c7-bubble-${mood}` : ''}`, 'data-voice': who },
      el(
        'g',
        { class: 'c7-bubble-pop' },
        el('path', { d: `M${x0.toFixed(1)} ${top} h${w.toFixed(1)} V${bottom} H${(tx + 4).toFixed(1)} L${tx.toFixed(1)} ${bottom + 5} L${(tx - 4).toFixed(1)} ${bottom} H${x0.toFixed(1)}Z` }),
        el('text', { x: (x0 + w / 2).toFixed(1), y: bottom - 3.6 }, text),
      ),
    );
    bubbles.append(g);
    const timer = window.setTimeout(() => {
      g.remove();
      if (shown.get(who)?.g === g) shown.delete(who);
    }, 2400 + prio * 400);
    shown.set(who, { g, at: now, prio, timer, ...(a.left && who !== 'queen' ? { front: true } : {}) });
  };
  const clearBubbles = () => {
    for (const b of shown.values()) clearTimeout(b.timer);
    shown.clear();
    bubbles.replaceChildren();
  };

  // ---- what happened since the last frame (for the bubbles)
  let lastDay: Day | undefined;
  let lastSpeaker: string | undefined;
  let lastTurn: Turn | undefined;
  let lastPhase: string | undefined;
  let lastT = 0;
  let spokeBefore = new Set<string>();
  let saidOnce = new Set<string>();
  let lastGerbrandLine = -1;

  const view: HallView = {
    root,
    say(text) {
      speech.textContent = text;
    },
    bubble(who, text, mood) {
      pop(who, text, mood, 2);
    },
    cheer(on) {
      root.classList.toggle('c7-cheer', on);
    },
    fresh() {
      lastSpeaker = undefined;
      lastTurn = undefined;
      lastPhase = undefined;
      lastT = 0;
      spokeBefore = new Set();
      saidOnce = new Set();
      lastGerbrandLine = -1;
      root.classList.remove('c7-cheer');
      clearBubbles();
    },
    show(day, t, live = false) {
      current = { day, t };
      if (day !== lastDay) {
        lastDay = day;
        lastSpeaker = undefined;
        for (const f of figs.values()) f.at = '';
        root.classList.add('c7-jump');
        requestAnimationFrame(() => root.classList.remove('c7-jump'));
        // The band of the day, drawn once; the clip shows it as far as the sun has got.
        const seg = (a: number, b: number) => (b > a ? `M${xOfTime(a).toFixed(2)} ${STRIP.y}H${xOfTime(b).toFixed(2)}v${STRIP.h}H${xOfTime(a).toFixed(2)}Z` : '');
        stripSpeak.setAttribute('d', day.turns.map((u) => seg(u.speakFrom, u.speakTo)).join(''));
        stripBow.setAttribute('d', day.turns.map((u) => seg(u.start, u.speakFrom) + seg(u.speakTo, u.end)).join(''));
      }
      const now = hallAt(day, t);
      const f = Math.min(1, t / DAY);
      clipRect.setAttribute('width', String(xOfTime(Math.min(t, day.end))));
      sun.setAttribute('cx', String(24 + (W - 48) * f));
      sun.setAttribute('cy', String(36 - 26 * Math.sin(Math.PI * f)));
      sky.style.fill = mix(SKY_DAY, SKY_DUSK, Math.max(0, (f - 0.6) / 0.4));
      clock.textContent = clockText(t);
      const rang = now.over && day.end >= DAY;
      bell.classList.toggle('ringing', rang);
      bump(counts.right, `${now.right.length} →`);
      bump(counts.left, `← ${now.left.length}`);

      // The hourglass: only with a hourglass rule.
      const g = day.rule.kind === 'slice' ? day.rule.minutes : undefined;
      glass.style.display = g ? '' : 'none';
      if (g) {
        glass.setAttribute('transform', `translate(234 60) scale(${(0.7 + 0.55 * Math.sqrt(g / 120)).toFixed(3)})`);
        const sand = now.speaker?.sand ?? (now.over ? 1 : 0);
        const top = 13 * (1 - sand);
        const bottom = 13 * sand;
        sandTop.setAttribute('d', top > 0.3 ? `M${-0.5 * top} ${15 - top} H${0.5 * top} L0.4 15 H-0.4Z` : '');
        sandBottom.setAttribute('d', bottom > 0.3 ? `M-6.4 29 H6.4 L${0.4 * (13 - bottom)} ${29 - bottom} H${-0.4 * (13 - bottom)}Z` : '');
        sandStream.style.display = now.speaker?.phase === 'speak' && sand < 1 ? '' : 'none';
        glassLabel.textContent = minutes(g).replace('Minuten', 'Min.').replace('Minute', 'Min.');
      }

      const turn = now.turn;
      for (const p of PETITIONERS) {
        const id = p.id;
        if (!day.start.includes(id)) {
          place(id, EXIT.left.x, EXIT.left.y, true);
          continue;
        }
        setBar(id, now.rest[id] ?? 0);
        const i = now.line.indexOf(id);
        if (now.speaker?.who === id && turn) {
          if (now.speaker.phase !== 'back') place(id, SPEAKER.x, SPEAKER.y, false, false, now.speaker.phase === 'forward');
          else if (turn.done) place(id, EXIT.right.x, EXIT.right.y, false, false, true);
          else if (turn.refused || turn.end >= DAY) place(id, EXIT.left.x, EXIT.left.y, false, true);
          else place(id, FRONT_X - SLOT * now.line.length, LINE_Y, false, false, true);
        } else if (i >= 0) place(id, FRONT_X - SLOT * i, LINE_Y);
        else if (now.right.some((r) => r.who === id)) place(id, EXIT.right.x, EXIT.right.y, true);
        else if (now.left.some((r) => r.who === id)) place(id, EXIT.left.x, EXIT.left.y, true, true);
        else place(id, FRONT_X - SLOT * day.start.indexOf(id), LINE_Y);
      }

      // The queen nods off when one talks on and on.
      const spokeNow = now.speaker && turn ? Math.max(0, Math.min(t, turn.speakTo) - turn.speakFrom) : 0;
      const dozing = now.speaker?.phase === 'speak' && spokeNow > 100;
      queen.classList.toggle('dozing', dozing);

      const who = now.speaker?.who;
      if (who !== lastSpeaker) {
        lastSpeaker = who;
        if (who) speech.textContent = `${cap(byId(who).name)}: ${byId(who).about}.`;
      }
      if (live) speak(day, t, now, turn, spokeNow, dozing);
      lastT = t;
      if (now.over) speech.textContent = rang ? 'Die Abendglocke läutet. Wer noch wartet, geht heim.' : `Um ${clockText(day.end)} ist der Saal leer.`;
      root.dataset.time = clockText(t);
      root.dataset.right = String(now.right.length);
      root.dataset.left = String(now.left.length);
      root.dataset.over = String(now.over);
    },
  };

  /** People speak up the moment something happens to them. */
  const speak = (day: Day, t: number, now: HallNow, turn: Turn | undefined, spokeNow: number, dozing: boolean) => {
    const once = (key: string, f: () => void) => {
      if (saidOnce.has(key)) return;
      saidOnce.add(key);
      f();
    };
    const phase = now.speaker?.phase;
    if (turn && now.speaker && (turn !== lastTurn || phase !== lastPhase)) {
      const id = turn.who;
      if (phase === 'speak' || (phase === 'forward' && turn !== lastTurn)) {
        if (turn !== lastTurn) {
          const again = spokeBefore.has(id);
          spokeBefore.add(id);
          const text = id === 'gerbrand' ? gerbrandLine(GERBRAND_MINUTES - turn.restBefore, again) : again ? 'Wo war ich? Ach ja …' : (LINES[id] ?? '…');
          pop(id, text, undefined, 0);
        }
      } else if (phase === 'back') {
        if (turn.done) pop(id, id === 'witwe' || id === 'junge' ? THANKS[id]! : 'Danke, Majestät!', 'good', id === 'witwe' || id === 'junge' ? 2 : 0);
        else if (turn.refused) pop(id, 'Aber …!', 'bad', 0);
        else if (turn.end < DAY && turn.glass && turn.glass >= 5) pop(id, 'Schon um?! Ich stell mich hinten an.', undefined, 0);
      }
    }
    lastTurn = turn;
    lastPhase = phase;
    // Gerbrand goes on and on, year by year.
    if (turn?.who === 'gerbrand' && phase === 'speak') {
      const n = Math.floor(spokeNow / 75);
      if (n > 0 && n !== lastGerbrandLine) {
        lastGerbrandLine = n;
        pop('gerbrand', gerbrandLine(GERBRAND_MINUTES - turn.restBefore + spokeNow, false), undefined, 1);
      }
    } else lastGerbrandLine = -1;
    if (dozing) once(`doze-${turn?.start}`, () => pop('queen', 'Gääähn …', undefined, 1));
    // Nine o'clock, and the widow or the boy still waiting.
    if (lastT < 60 && t >= 60) {
      for (const id of ['junge', 'witwe']) if (now.line.includes(id)) once(`nine-${id}`, () => pop(id, id === 'junge' ? 'Schon neun …' : 'Es regnet bei mir rein …', 'bad', 1));
    }
    // A tiny hourglass: the queen sees almost nothing but bowing.
    const bowed = day.turns.filter((u) => u.start < t).reduce((s, u) => s + Math.min(t, u.speakFrom) - u.start + Math.max(0, Math.min(t, u.end) - u.speakTo), 0);
    if (t > 40 && bowed / t > 0.45) once('bowing', () => pop('queen', 'Ich sehe nur noch Verbeugungen!', 'bad', 3));
    if (now.over) {
      once('over', () => {
        // After "Bis zum Ende" bubbles from the middle of the day would still hang in the empty hall.
        clearBubbles();
        if (day.end < DAY) pop('queen', `Erst ${clockText(day.end)}, und keiner mehr da?`, undefined, 3);
        else if (day.rule.kind === 'line' || day.rule.kind === 'rank' || day.rule.kind === 'shortest') pop('queen', 'Was? Schon sechs?', undefined, 3);
        if (day.home.includes('witwe')) pop('door', 'Und mein Dach?', 'bad', 3);
      });
    }
  };

  return view;
}

/** The ones the queen's goal is about, named under their feet. */
const MARKED: Record<string, string> = { witwe: 'Witwe', junge: 'Junge' };

/** What each one says when he steps forward (the bars say how long it takes). */
const LINES: Record<string, string> = {
  witwe: 'Mein Dach ist eingestürzt!',
  junge: 'Die Brücke ist morsch!',
  baecker: 'Das Mehl ist so teuer!',
  fischer: 'Wer darf am Weiher fischen?',
  graf: 'Es geht um meinen Wald!',
  bauer: 'Mir ist eine Kuh zugelaufen.',
  haendlerin: 'Ich brauche einen Marktplatz.',
  gerber: 'Die Nachbarn rümpfen die Nase!',
  muellerin: 'Der Bach ist fast leer!',
  schmied: 'Mein Lehrling ist weg!',
  pilger: 'Einen Segen, bitte!',
  weber: 'Die Zunft lässt mich nicht rein!',
  hirte: 'Wölfe am Waldrand!',
  zimmermann: 'Holz für meine Scheune!',
  wirt: 'Ein Gast hat nicht bezahlt!',
  kaufmann: 'Die Zölle im Süden …',
  magd: 'Mein Lohn ist ausgeblieben.',
  faehrmann: 'Mein Boot hat ein Loch!',
  bader: 'Ich brauche Kräuter.',
  gerbrand: 'Die Wollpreise, Majestät!',
};

const THANKS: Record<string, string> = { witwe: 'Danke! Mein Dach wird geflickt!', junge: 'Danke! Die Brücke wird repariert!' };

const WOOL = ['feine Wolle', 'grobe Wolle', 'Lammwolle', 'schwarze Wolle'];
/** Gerbrand after this many minutes of his ten years. */
function gerbrandLine(spoken: number, again: boolean): string {
  const year = gerbrandYear(spoken);
  const kind = WOOL[Math.floor(spoken / 75) % WOOL.length]!;
  return again ? `Wo war ich? Jahr ${year}, ${kind} …` : spoken < 1 ? 'Also, Jahr 1, feine Wolle …' : `Jahr ${year}, ${kind} …`;
}

// ------------------------------------------------------------------ a day in the hall, as a time-lapse

/** Something said before the time starts running (the queen asks, the Graf steps up), `at` ms after the start. */
export interface Cue {
  who: Voice;
  text: string;
  at: number;
  mood?: Mood;
}

interface Runner {
  el: HTMLElement;
  hall: HallView;
  /**
   * Plays the day; resolves when the hall is empty. `cues` are said first (the time waits for them unless `wait` is
   * false). The idle controls (the start button, the slider) step aside while it runs; "Schneller" and "Bis zum Ende"
   * take their place.
   */
  run(day: Day, cues?: readonly Cue[], wait?: boolean): Promise<void>;
  readonly busy: boolean;
  dispose(): void;
}

/** How much faster than RATE: where one talks on and on, the time runs three times as fast. */
const paceOf = (day: Day) => (t: number) => {
  const turn = day.film.at(t).turn;
  return turn && t > turn.speakFrom + 3 && t < turn.speakTo - 4 ? 3 : 1;
};

function createRunner(ctx: PlayContext, first: Day, idle: HTMLElement): Runner {
  const hall = createHall();
  let lapse: TimeLapse | undefined;
  let cueTimer: number | undefined;
  let busy = false;
  const live = h('div', { class: 'c7-live' });
  const controls = h('div', { class: 'c7-controls' }, idle, live);
  hall.show(first, 0);
  const stage = h('div', { class: 'c7-stage' }, hall.root, controls);
  return {
    el: stage,
    hall,
    async run(day, cues = [], wait = true) {
      lapse?.stop();
      busy = true;
      idle.hidden = true;
      const l = createTimeLapse({ from: 0, to: day.end, rate: RATE, fast: 4, pace: paceOf(day), reducedMotion: ctx.reducedMotion, onTime: (t) => hall.show(day, t, !ctx.reducedMotion || t >= day.end) });
      lapse = l;
      hall.fresh();
      hall.show(day, 0);
      // The hall may be out of view on a phone: bring it in while the day runs.
      if (!ctx.reducedMotion) stage.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
      const c = timeControls(l);
      live.replaceChildren(c.el);
      if (!ctx.reducedMotion && cues.length) {
        for (const q of cues) window.setTimeout(() => hall.bubble(q.who, q.text, q.mood), q.at);
        if (wait) await new Promise<void>((r) => (cueTimer = window.setTimeout(r, Math.max(...cues.map((q) => q.at)) + 1100)));
        cueTimer = undefined;
        if (lapse !== l) return;
      }
      const done = l.play();
      c.sync();
      await done;
      c.sync();
      busy = false;
      idle.hidden = false;
    },
    get busy() {
      return busy;
    },
    dispose() {
      if (cueTimer !== undefined) clearTimeout(cueTimer);
      lapse?.stop();
    },
  };
}

function choiceRow(texts: readonly string[], testId: string, onPick: (k: number) => void) {
  const buttons = texts.map((t, k) =>
    h(
      'button',
      { type: 'button', class: 'choice', 'data-testid': `${testId}-${k}`, onclick: () => onPick(k) },
      h('span', { class: 'key' }, LETTERS[k]!),
      h('span', { class: 'text' }, t),
    ),
  );
  return { el: h('div', { class: 'advent-choices' }, ...buttons), buttons };
}

function sceneBox(testId: string) {
  const el = h('div', { class: 'advent-scene', 'data-testid': testId, hidden: true });
  return {
    el,
    show(...items: (string | Node)[]) {
      el.hidden = items.length === 0;
      el.replaceChildren(...items.map((p) => (typeof p === 'string' ? h('p', {}, p) : p)));
    },
  };
}

const at = (t: number | undefined) => (t === undefined ? '–' : clockText(t));
const doneLine = (o: Outcome) => `Durch die rechte Tür: ${o.done} von ${PETITIONERS.length}.`;
/** Brings what just appeared into view on a phone (not with reduced motion: there nothing moves by itself). */
const reveal = (ctx: PlayContext, e: HTMLElement) => {
  if (!ctx.reducedMotion) e.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
};

// ------------------------------------------------------------------ Schritt 1: Wie bisher

export function firstDay(ctx: PlayContext): PlayWidget {
  const day = audience({ kind: 'line' });
  const start = h('button', { type: 'button', class: 'primary', 'data-testid': 'c7-start' }, 'Audienz beginnt');
  const stage = createRunner(ctx, day, h('div', { class: 'c7-row' }, start));
  const result = sceneBox('c7-result');
  stage.hall.say('Ganz vorn: Gerbrand, der Wollhändler. Tipp jemanden an, dann sagt er, was er will.');
  start.addEventListener('click', async () => {
    await stage.run(day, [{ who: 'queen', text: 'Die Audienz beginnt!', at: 0 }]);
    start.closest('.c7-row')?.remove();
    result.show(
      `Gerbrand ist bei Jahr ${gerbrandYear(day.turns[0]!.speakTo - day.turns[0]!.speakFrom)} von ${GERBRAND_YEARS}, als die Abendglocke läutet.`,
      h('p', { class: 'c7-tally', 'data-testid': 'c7-tally' }, doneLine(outcome(day))),
      'Alle anderen gehen heim. Nächsten Donnerstag stehen sie wieder an, und bei der Witwe regnet es weiter rein.',
    );
    reveal(ctx, result.el);
    ctx.done();
  });
  return { root: h('div', { class: 'c7-game' }, stage.el, result.el), dispose: () => stage.dispose() };
}

// ------------------------------------------------------------------ Schritt 2: Eine Regel

interface RuleOption {
  rule: Rule;
  text: string;
  /** What is said in the hall before the day runs. */
  cues: readonly Cue[];
  /** What the day showed. */
  after(day: Day): string[];
  right?: boolean;
}

export const RULES: readonly RuleOption[] = [
  {
    rule: { kind: 'rank' },
    text: 'Wer am wichtigsten ist, zuerst.',
    cues: [
      { who: 'queen', text: 'Wer ist hier der Wichtigste?', at: 0 },
      { who: 'graf', text: 'Ich, Graf Eberhard!', at: 900 },
      { who: 'gerbrand', text: 'Und ich! Ich liefere die Wolle!', at: 1800 },
    ],
    after: (d) => [`Der Graf ist um ${at(d.finished.graf)} fertig. Dann redet Gerbrand bis zur Abendglocke.`, `${doneLine(outcome(d))} Wieder kommt kaum einer dran.`],
  },
  {
    rule: { kind: 'shortest' },
    text: 'Wer am kürzesten braucht, zuerst.',
    cues: [
      { who: 'queen', text: 'Wie lange brauchst du?', at: 0 },
      { who: 'gerbrand', text: CLAIM, at: 800 },
      { who: 'witwe', text: CLAIM, at: 1400 },
      { who: 'graf', text: CLAIM, at: 2000 },
      { who: 'kaufmann', text: CLAIM, at: 2600 },
      { who: 'queen', text: 'Alle sagen dasselbe!', at: 3300, mood: 'bad' },
    ],
    after: (d) => [
      `Alle sagen: „${CLAIM}“ Vorher weiß man nicht, wie lange einer wirklich braucht. Also bleibt die Reihe, wie sie war, und Gerbrand redet bis zur Abendglocke.`,
      doneLine(outcome(d)),
    ],
  },
  {
    rule: { kind: 'sentence' },
    text: 'Jeder darf nur einen Satz sagen.',
    cues: [{ who: 'queen', text: 'Einen Satz. Mehr nicht.', at: 0 }],
    after: (d) => [
      `Um ${at(d.end)} ist der Saal leer. Wer ein einfaches Anliegen hatte, ist fertig: der Junge mit seiner Brücke, der Pilger, der Hirte.`,
      `Die Witwe kann ihr eingestürztes Dach nicht in einem Satz erklären, der Graf seinen Streit um den Wald auch nicht. ${d.home.length} gehen unverrichteter Dinge, und zwar die mit den schwierigen Anliegen.`,
    ],
  },
  {
    rule: { kind: 'slice', minutes: BIG_GLASS },
    text: 'Neben dem Thron steht eine Sanduhr. Jeder spricht, solange sie läuft. Ist er nicht fertig, stellt er sich hinten wieder an und redet in der nächsten Runde weiter.',
    cues: [
      { who: 'queen', text: 'Kämmerer, die große Sanduhr!', at: 0 },
      { who: 'queen', text: 'Sie läuft zwei Stunden.', at: 1100 },
    ],
    after: (d) => {
      const o = outcome(d);
      return [
        `Um ${at(d.turns[0]!.end)} ist der Sand durchgelaufen, und Gerbrand muss zurück in die Reihe. Am Abend: ${o.done} von ${PETITIONERS.length} sind durch die rechte Tür gegangen.`,
        `Aber die Witwe stand bis ${at(o.witwe)} im Saal, und der Junge bis ${at(o.junge)}, für ein Anliegen von zwei Minuten.`,
      ];
    },
    right: true,
  },
];

export function rulesGame(ctx: PlayContext): PlayWidget {
  const stage = createRunner(ctx, audience({ kind: 'line' }), h('div'));
  const result = sceneBox('c7-result');
  const tried = new Set<number>();
  let solved = false;
  stage.hall.say('Die Königin hört sich deinen Vorschlag an. Wähle unten eine Regel.');
  const row = choiceRow(
    RULES.map((r) => r.text),
    'c7-rule',
    async (k) => {
      const r = RULES[k]!;
      for (const b of row.buttons) b.disabled = true;
      row.buttons[k]!.classList.add('chosen');
      const day = audience(r.rule);
      result.show();
      await stage.run(day, r.cues);
      row.buttons[k]!.classList.remove('chosen');
      result.show(...r.after(day), ...(r.right ? [] : [h('p', { class: 'advent-again' }, 'Schlag der Königin etwas anderes vor.')]));
      reveal(ctx, result.el);
      row.buttons[k]!.classList.add(r.right ? 'picked' : 'tried');
      if (r.right) {
        solved = true;
        ctx.done();
      } else tried.add(k);
      row.buttons.forEach((b, i) => (b.disabled = solved || tried.has(i)));
    },
  );
  return { root: h('div', { class: 'c7-game' }, stage.el, result.el, row.el), dispose: () => stage.dispose() };
}

// ------------------------------------------------------------------ Schritt 3: Die Sanduhr einstellen

/** What the steps remember for each other: the hourglass the player settled on. */
export interface Court {
  glass: number;
}

const boardColumns = [
  { label: 'Sanduhr', value: (r: { minutes: number; o: Outcome }) => minutes(r.minutes).replace('Minuten', 'Min.').replace('Minute', 'Min.') },
  { label: 'fertig', value: (r: { o: Outcome }) => String(r.o.done) },
  { label: 'Junge fertig um', value: (r: { o: Outcome }) => at(r.o.junge) },
  { label: 'Witwe fertig um', value: (r: { o: Outcome }) => at(r.o.witwe) },
  { label: 'fürs Verbeugen', value: (r: { o: Outcome }) => `${r.o.bowing} Min.` },
];

/** The queen's word after a day with this hourglass. */
function verdict(o: Outcome): string[] {
  if (o.met) return [`Die Witwe ist um ${at(o.witwe)} fertig, der Junge um ${at(o.junge)}, und ${o.done} gehen zufrieden durch die rechte Tür.`, 'Die Königin lächelt: „So soll meine Audienz sein.“'];
  const out: string[] = [];
  if (o.bowing >= 150) out.push(`${o.bowing} Minuten gingen allein fürs Vortreten, Verbeugen und Abtreten drauf: das Rote im Band unter der Mauer.`);
  if (o.done < GOAL.done) out.push(`Nur ${o.done} gingen durch die rechte Tür.`);
  const late = [o.witwe === undefined || o.witwe >= GOAL.by ? `die Witwe ${o.witwe === undefined ? 'gar nicht' : `erst um ${at(o.witwe)}`}` : '', o.junge === undefined || o.junge >= GOAL.by ? `der Junge ${o.junge === undefined ? 'gar nicht' : `erst um ${at(o.junge)}`}` : ''].filter(Boolean);
  if (late.length) out.push(`${cap(late.join(' und '))} fertig.`);
  out.push('„Das geht besser“, sagt die Königin.');
  return out;
}

export function glassGame(ctx: PlayContext, court: Court): PlayWidget {
  let index = SLICES.indexOf(BIG_GLASS);
  const value = h('output', { class: 'c7-glass-value', 'data-testid': 'c7-glass-value' });
  const slider = h('input', {
    type: 'range',
    min: 0,
    max: SLICES.length - 1,
    step: 1,
    value: index,
    class: 'c7-slider',
    'data-testid': 'c7-slider',
    'aria-label': 'Wie lange die Sanduhr läuft',
  });
  const start = h('button', { type: 'button', class: 'primary', 'data-testid': 'c7-day' }, 'Tag beginnen');
  const scholar = h('p', { class: 'c7-scholar', 'data-testid': 'c7-scholar', hidden: true });
  const sliderBox = h(
    'div',
    { class: 'c7-slider-box' },
    h('div', { class: 'c7-slider-top' }, h('label', { class: 'c7-slider-label' }, 'Sanduhr: ', value), start),
    slider,
    h('div', { class: 'c7-slider-ends', 'aria-hidden': 'true' }, h('span', {}, '1 Min.'), h('span', {}, '2 Stunden')),
    scholar,
  );
  const stage = createRunner(ctx, audience({ kind: 'slice', minutes: SLICES[index]! }), sliderBox);
  const result = sceneBox('c7-result');
  const board = createBoard('Die Tafel des Hofschreibers', boardColumns, 'c7-board');
  const whoList = h('details', { class: 'c7-who', hidden: true }, h('summary', {}, 'Wer wann fertig wurde'));
  let solved = false;

  const paint = () => {
    const m = SLICES[index]!;
    value.textContent = minutes(m);
    slider.setAttribute('aria-valuetext', minutes(m));
    slider.dataset.minutes = String(m);
    if (!stage.busy) stage.hall.show(audience({ kind: 'slice', minutes: m }), 0);
  };
  slider.addEventListener('input', () => {
    index = Number(slider.value);
    paint();
  });

  const listOf = (day: Day) =>
    h(
      'ol',
      { class: 'c7-who-list' },
      ...day.start.map((id) =>
        h('li', { class: day.finished[id] === undefined ? 'home' : 'done' }, `${cap(byId(id).name)}: ${day.finished[id] === undefined ? 'nicht fertig, heim durch die linke Tür' : `fertig um ${at(day.finished[id])}`}`),
      ),
    );

  start.addEventListener('click', async () => {
    const m = SLICES[index]!;
    const day = audience({ kind: 'slice', minutes: m });
    result.show();
    stage.hall.say(`Die Sanduhr läuft ${minutes(m)}.`);
    await stage.run(day, [{ who: 'queen', text: `Die Sanduhr läuft ${minutes(m)}.`, at: 0 }], false);
    const o = outcome(day);
    board.add({ minutes: m, o }, String(m), m, { 'data-met': String(o.met) });
    whoList.hidden = false;
    whoList.replaceChildren(h('summary', {}, `Wer wann fertig wurde (Sanduhr ${minutes(m)})`), listOf(day));
    result.show(...verdict(o));
    stage.hall.cheer(o.met);
    stage.hall.bubble('queen', o.met ? 'So soll meine Audienz sein!' : 'Das geht besser.', o.met ? 'good' : 'bad');
    reveal(ctx, result.el);
    start.textContent = 'Noch einen Tag';
    if (o.met) {
      court.glass = m;
      if (!solved) {
        solved = true;
        ctx.done();
      }
    }
  });

  paint();
  return {
    root: h(
      'div',
      { class: 'c7-game' },
      h('p', { class: 'c7-goal' }, `Ziel: Witwe und Junge vor neun Uhr fertig, und mindestens ${GOAL.done} gehen rechts hinaus.`),
      stage.el,
      result.el,
      board.el,
      whoList,
    ),
    showHelp(level) {
      if (level < 3 || stage.busy) return;
      index = SLICES.indexOf(15);
      slider.value = String(index);
      sliderBox.classList.add('pointed');
      scholar.hidden = false;
      scholar.textContent = 'Der Hofgelehrte stellt den Regler auf 15 Minuten. „Jetzt beginne den Tag.“';
      paint();
      reveal(ctx, sliderBox);
    },
    dispose: () => stage.dispose(),
  };
}

// ------------------------------------------------------------------ Schritt 4: Neue Lage

export const NEXT_WEEK: readonly { text: string; scene: string[]; right?: boolean }[] = [
  {
    text: 'Gerbrand hat recht: Wer zuerst kommt, redet zu Ende.',
    scene: [
      'Dann ist es wieder wie am ersten Donnerstag: Gerbrand redet bis zur Abendglocke, und alle anderen gehen heim. Die Witwe auch, und in ihr Haus regnet es weiter.',
    ],
  },
  {
    text: 'Gerbrand kommt gar nicht mehr dran.',
    scene: [
      'Nächste Woche kommt Gerbrand mit einem wirklich wichtigen Anliegen: Im Norden haben die Schafe die Räude, und im Winter wird die Wolle für die Mäntel der Wachen fehlen. Aber niemand hört ihn an.',
      'Im Januar frieren die Wachen auf der Mauer.',
    ],
  },
  {
    text: 'Gerbrand kommt nächste Woche wieder und redet weiter, wo er aufgehört hat. Er kommt jede Woche ein großes Stück weiter, und niemand muss seinetwegen heimgehen.',
    scene: ['Die Königin nickt. Der Hofschreiber legt für Gerbrand ein Blatt an, auf dem steht, wo er stehen geblieben ist.'],
    right: true,
  },
];

/** The scribe's sheet for Gerbrand: Thursday by Thursday with this hourglass. */
function sheet(glass: number): HTMLElement {
  const weeks = thursdays(glass);
  let spoken = 0;
  return h(
    'figure',
    { class: 'c7-sheet', 'data-testid': 'c7-sheet', 'data-weeks': String(weeks.length) },
    h('figcaption', {}, `Gerbrand, Wollpreise (Sanduhr: ${minutes(glass)})`),
    h(
      'ol',
      {},
      ...weeks.map((w) => {
        spoken += w.spoke;
        return h('li', { style: `--i: ${w.week}` }, `${w.week}. Donnerstag: ${w.spoke} Minuten, ${w.rest === 0 ? `fertig mit Jahr ${GERBRAND_YEARS}.` : `stehen geblieben in Jahr ${gerbrandYear(spoken)}.`}`);
      }),
    ),
  );
}

export function nextWeek(ctx: PlayContext, court: Court): PlayWidget {
  const scene = sceneBox('c7-scene');
  const tried = new Set<number>();
  const row = choiceRow(
    NEXT_WEEK.map((c) => c.text),
    'c7-week',
    (k) => {
      const c = NEXT_WEEK[k]!;
      row.buttons[k]!.classList.add(c.right ? 'picked' : 'tried');
      if (c.right) {
        const weeks = thursdays(court.glass).length;
        scene.show(
          ...c.scene,
          sheet(court.glass),
          `Nach ${weeks} Donnerstagen ist Gerbrand mit allen zehn Jahren fertig. An jedem Donnerstag gehen die anderen trotzdem zufrieden heim. Für den Kaufmann legt der Schreiber auch ein Blatt an.`,
        );
        for (const b of row.buttons) b.disabled = true;
        ctx.done();
      } else {
        tried.add(k);
        row.buttons[k]!.disabled = true;
        scene.show(...c.scene, h('p', { class: 'advent-again' }, 'Die Königin schüttelt den Kopf. Du darfst noch einmal wählen.'));
      }
    },
  );
  return { root: h('div', { class: 'c7-game' }, row.el, scene.el) };
}
