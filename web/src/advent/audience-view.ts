/**
 * C7 "Die Sanduhr der Audienz" in the browser; rules in audience.ts, the time-lapse and the board in queue-view.ts.
 *
 * The throne hall: the sky with the sun from 8 to 6 on top, the queen on her throne with the hourglass beside her, the
 * one who speaks in front of her, the line of petitioners along the bottom (front on the right), each with a bar of
 * how long his matter still takes (the player sees it, the queen does not). Who is done leaves through the right door,
 * who is still waiting at the evening bell through the left one.
 *
 * - firstDay (Schritt 1): "Audienz beginnt", Gerbrand talks all day.
 * - rulesGame (Schritt 2): pick a rule, the day runs; the hourglass (the big one from the treasury) ends the step.
 * - glassGame (Schritt 3): the slider for the hourglass, the day, the board; done when the widow and the boy are
 *   through before 9 and 18 leave content. Help level 3 sets the slider to 15.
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
  GERBRAND_YEARS,
  gerbrandYear,
  GOAL,
  hallAt,
  outcome,
  PETITIONERS,
  SLICES,
  thursdays,
  type Day,
  type Outcome,
  type Rule,
} from './audience.ts';
import type { PlayContext, PlayWidget } from './door.ts';
import { createBoard, createTimeLapse, timeControls, type TimeLapse } from './queue-view.ts';

const LETTERS = 'ABCD';
/** Minutes of the audience per second of time-lapse. */
const RATE = 30;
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
const H = 284;
const LINE_Y = 274;
const FRONT_X = 334;
const SLOT = 16.4;
const SPEAKER = { x: 180, y: 192 };
const EXIT = { right: { x: 352, y: 168 }, left: { x: 8, y: 168 } };
const BAR = 46;
const barHeight = (m: number) => (m <= 0 ? 0 : Math.max(2.5, BAR * Math.sqrt(Math.min(m, 120) / 120)));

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
  <path class="c7-door" d="M0 140 H12 Q20 140 20 150 V182 H0Z"/>
  <path class="c7-door" d="M${W} 140 H${W - 12} Q${W - 20} 140 ${W - 20} 150 V182 H${W}Z"/>
  <text class="c7-door-label" x="3" y="194">links: heim</text>
  <text class="c7-door-label" x="${W - 3}" y="194" text-anchor="end">rechts: fertig</text>`;

const QUEEN = `<g class="c7-queen" transform="translate(180 94) scale(1.25)">
  <path class="c7-queen-robe" d="M0 -14 Q-8 -13 -8 -4 L-9 0 H9 L8 -4 Q8 -13 0 -14Z"/>
  <circle class="c7-skin" cy="-17.5" r="4"/>
  <path class="c7-crown" d="M-4 -21 L-4 -25 L-2 -23 L0 -26 L2 -23 L4 -25 L4 -21Z"/>
</g>`;

export interface HallView {
  root: HTMLElement;
  /** Draws the day at minute t (after 8). */
  show(day: Day, t: number): void;
  /** What the queen or the scene says (the line under the picture). */
  say(text: string): void;
  /** The next frame names whoever speaks, even if he spoke before (a new day starts). */
  fresh(): void;
}

export function createHall(): HallView {
  const art = el('svg', { class: 'c7-hall-art', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Der Thronsaal: oben die Sonne, die Königin auf dem Thron mit der Sanduhr, davor die Reihe der Bittsteller' });
  art.innerHTML = STATIC + QUEEN;
  const sky = art.querySelector<SVGRectElement>('.c7-sky')!;
  const sun = art.querySelector<SVGCircleElement>('.c7-sun')!;

  const clock = el('text', { class: 'c7-clock', x: 6, y: 64, 'data-testid': 'c7-clock' }, '8:00');
  const bell = el('g', { class: 'c7-bell', transform: `translate(${W - 18} 62)` });
  bell.innerHTML = '<path d="M-6 0 Q-6 -10 0 -10 Q6 -10 6 0 L8 3 H-8Z"/><circle cy="5" r="1.8"/>';
  const counts = { right: el('text', { class: 'c7-count', x: W - 4, y: 134, 'text-anchor': 'end' }), left: el('text', { class: 'c7-count', x: 4, y: 134 }) };

  // The hourglass beside the throne.
  const glass = el('g', { class: 'c7-glass', transform: 'translate(228 62)' });
  const sandTop = el('path', { class: 'c7-sand' });
  const sandBottom = el('path', { class: 'c7-sand' });
  const glassLabel = el('text', { class: 'c7-glass-label', x: 0, y: 38, 'text-anchor': 'middle' });
  glass.append(el('path', { class: 'c7-glass-frame', d: 'M-9 0 H9 M-9 30 H9' }), el('path', { class: 'c7-glass-bulb', d: 'M-7 1 H7 L0.8 15 L7 29 H-7 L-0.8 15Z' }), sandTop, sandBottom, glassLabel);

  const people = el('g', { class: 'c7-people' });
  const figs = new Map<string, { g: SVGGElement; bar: SVGRectElement; more: SVGPathElement; label: SVGTextElement; at: string }>();
  for (const p of PETITIONERS) {
    const g = el('g', { class: 'c7-fig', 'data-who': p.id });
    g.innerHTML = personMarkup(LOOKS[p.id] ?? { robe: '#777', hat: 'cap' });
    const bar = el('rect', { class: 'c7-bar', x: -2.6, width: 5.2 });
    const more = el('path', { class: 'c7-bar-more', d: '' });
    const label = el('text', { class: 'c7-bar-label', 'text-anchor': 'middle' });
    g.append(bar, more, label, el('title', {}, `${cap(p.name)}: ${p.about}`));
    people.append(g);
    figs.set(p.id, { g, bar, more, label, at: '' });
  }
  art.append(clock, bell, counts.left, counts.right, glass, people);

  const speech = h('p', { class: 'c7-say', 'data-testid': 'c7-say' });
  const root = h('div', { class: 'c7-hall', 'data-testid': 'c7-hall' }, art, speech);

  const place = (id: string, x: number, y: number, gone = false, sad = false) => {
    const f = figs.get(id)!;
    const key = `${x},${y},${gone},${sad}`;
    if (f.at === key) return;
    f.at = key;
    f.g.style.transform = `translate(${x}px, ${y}px)`;
    f.g.classList.toggle('gone', gone);
    f.g.classList.toggle('sad', sad);
  };
  const setBar = (id: string, rest: number) => {
    const f = figs.get(id)!;
    const bh = barHeight(rest);
    const top = -27 - bh;
    f.bar.setAttribute('y', String(top));
    f.bar.setAttribute('height', String(bh));
    f.more.setAttribute('d', rest > 120 ? `M-2.6 ${top} l1.3 -3 l1.3 3 l1.3 -3 l1.3 3` : '');
    f.label.setAttribute('y', String(top - (rest > 120 ? 5 : 2)));
    f.label.textContent = rest > 0 ? String(Math.ceil(rest - 1e-9)) : '';
  };

  let lastSpeaker: string | undefined;
  let lastDay: Day | undefined;

  return {
    root,
    say(text) {
      speech.textContent = text;
    },
    fresh() {
      lastSpeaker = undefined;
    },
    show(day, t) {
      if (day !== lastDay) {
        lastDay = day;
        lastSpeaker = undefined;
        for (const f of figs.values()) f.at = '';
        root.classList.add('c7-jump');
        requestAnimationFrame(() => root.classList.remove('c7-jump'));
      }
      const now = hallAt(day, t);
      const f = Math.min(1, t / DAY);
      sun.setAttribute('cx', String(24 + (W - 48) * f));
      sun.setAttribute('cy', String(36 - 26 * Math.sin(Math.PI * f)));
      sky.style.fill = mix(SKY_DAY, SKY_DUSK, Math.max(0, (f - 0.6) / 0.4));
      clock.textContent = clockText(t);
      const rang = now.over && day.end >= DAY;
      bell.classList.toggle('ringing', rang);
      counts.right.textContent = `${now.right.length} →`;
      counts.left.textContent = `← ${now.left.length}`;

      // The hourglass: only with a hourglass rule.
      const g = day.rule.kind === 'slice' ? day.rule.minutes : undefined;
      glass.style.display = g ? '' : 'none';
      if (g) {
        const sand = now.speaker?.sand ?? (now.over ? 1 : 0);
        const top = 13 * (1 - sand);
        const bottom = 13 * sand;
        sandTop.setAttribute('d', top > 0.3 ? `M${-0.5 * top} ${15 - top} H${0.5 * top} L0.4 15 H-0.4Z` : '');
        sandBottom.setAttribute('d', bottom > 0.3 ? `M-6.4 29 H6.4 L${0.4 * (13 - bottom)} ${29 - bottom} H${-0.4 * (13 - bottom)}Z` : '');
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
          if (now.speaker.phase !== 'back') place(id, SPEAKER.x, SPEAKER.y);
          else if (turn.done) place(id, EXIT.right.x, EXIT.right.y);
          else if (turn.refused || turn.end >= DAY) place(id, EXIT.left.x, EXIT.left.y, false, true);
          else place(id, FRONT_X - SLOT * now.line.length, LINE_Y);
        } else if (i >= 0) place(id, FRONT_X - SLOT * i, LINE_Y);
        else if (now.right.some((r) => r.who === id)) place(id, EXIT.right.x, EXIT.right.y, true);
        else if (now.left.some((r) => r.who === id)) place(id, EXIT.left.x, EXIT.left.y, true, true);
        else place(id, FRONT_X - SLOT * day.start.indexOf(id), LINE_Y);
      }

      const who = now.speaker?.who;
      if (who !== lastSpeaker) {
        lastSpeaker = who;
        if (who) speech.textContent = `${cap(byId(who).name)}: ${byId(who).about}.`;
      }
      if (now.over) speech.textContent = rang ? 'Die Abendglocke läutet. Wer noch wartet, geht heim.' : `Um ${clockText(day.end)} ist der Saal leer.`;
      root.dataset.time = clockText(t);
      root.dataset.right = String(now.right.length);
      root.dataset.left = String(now.left.length);
      root.dataset.over = String(now.over);
    },
  };
}

// ------------------------------------------------------------------ a day in the hall, as a time-lapse

interface Runner {
  el: HTMLElement;
  hall: HallView;
  /** Plays the day; resolves when the hall is empty. */
  run(day: Day): Promise<void>;
  readonly busy: boolean;
  dispose(): void;
}

function createRunner(ctx: PlayContext, first: Day): Runner {
  const hall = createHall();
  let lapse: TimeLapse | undefined;
  const controls = h('div', { class: 'c7-controls' });
  hall.show(first, 0);
  return {
    el: h('div', { class: 'c7-stage' }, hall.root, controls),
    hall,
    async run(day) {
      lapse?.stop();
      const l = createTimeLapse({ from: 0, to: day.end, rate: RATE, fast: 5, reducedMotion: ctx.reducedMotion, onTime: (t) => hall.show(day, t) });
      lapse = l;
      hall.fresh();
      // The hall may be below the choices or the slider on a phone: bring it into view while the day runs.
      if (!ctx.reducedMotion) hall.root.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
      const c = timeControls(l);
      controls.replaceChildren(c.el);
      const done = l.play();
      c.sync();
      await done;
      c.sync();
    },
    get busy() {
      return lapse?.running ?? false;
    },
    dispose() {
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

// ------------------------------------------------------------------ Schritt 1: Wie bisher

export function firstDay(ctx: PlayContext): PlayWidget {
  const day = audience({ kind: 'line' });
  const stage = createRunner(ctx, day);
  const result = sceneBox('c7-result');
  const start = h('button', { type: 'button', class: 'primary', 'data-testid': 'c7-start' }, 'Audienz beginnt');
  stage.hall.say('Die Reihe steht. Ganz vorn: Gerbrand, der Wollhändler.');
  start.addEventListener('click', async () => {
    start.hidden = true;
    await stage.run(day);
    result.show(
      `Gerbrand ist gerade bei Jahr ${gerbrandYear(day.turns[0]!.speakTo - day.turns[0]!.speakFrom)} von ${GERBRAND_YEARS} angekommen, Sorte für Sorte, als die Abendglocke läutet.`,
      h('p', { class: 'c7-tally', 'data-testid': 'c7-tally' }, doneLine(outcome(day))),
      'Alle anderen gehen mit hängendem Kopf durch die linke Tür. Nächsten Donnerstag stehen sie wieder an, die Witwe mit ihrem Dach, durch das es regnet.',
    );
    ctx.done();
  });
  return { root: h('div', { class: 'c7-game' }, stage.el, h('div', { class: 'c7-row' }, start), result.el), dispose: () => stage.dispose() };
}

// ------------------------------------------------------------------ Schritt 2: Eine Regel

interface RuleOption {
  rule: Rule;
  text: string;
  /** What happens before the day runs. */
  before: string;
  /** What the day showed. */
  after(day: Day): string[];
  right?: boolean;
}

export const RULES: readonly RuleOption[] = [
  {
    rule: { kind: 'rank' },
    text: 'Wer am wichtigsten ist, zuerst.',
    before: '„Wer ist hier der Wichtigste?“, fragt die Königin. Graf Eberhard tritt vor, dann Gerbrand: Er liefert die Wolle für den ganzen Hof.',
    after: (d) => [`Der Graf ist um ${at(d.finished.graf)} fertig. Dann redet Gerbrand bis zur Abendglocke.`, `${doneLine(outcome(d))} Wieder kommt kaum einer dran.`],
  },
  {
    rule: { kind: 'shortest' },
    text: 'Wer am kürzesten braucht, zuerst.',
    before: `„Wie lange brauchst du?“, fragt die Königin jeden in der Reihe. Gerbrand: „${CLAIM}“ Die Witwe: „${CLAIM}“ Der Graf: „${CLAIM}“ Alle sagen das.`,
    after: (d) => [
      'Vorher weiß man nicht, wie lange einer wirklich braucht. Also bleibt die Reihe, wie sie war, und Gerbrand redet bis zur Abendglocke.',
      doneLine(outcome(d)),
    ],
  },
  {
    rule: { kind: 'sentence' },
    text: 'Jeder darf nur einen Satz sagen.',
    before: '„Einen Satz“, sagt die Königin, „mehr nicht.“',
    after: (d) => [
      `Um ${at(d.end)} ist der Saal leer. Wer ein einfaches Anliegen hatte, ist fertig: der Junge mit seiner Brücke, der Pilger, der Hirte.`,
      `Die Witwe kann ihr eingestürztes Dach nicht in einem Satz erklären, der Graf seinen Streit um den Wald auch nicht. ${d.home.length} gehen unverrichteter Dinge, und zwar die mit den schwierigen Anliegen. Den Rest des Tages sitzt die Königin allein im Saal.`,
    ],
  },
  {
    rule: { kind: 'slice', minutes: BIG_GLASS },
    text: 'Neben dem Thron steht eine Sanduhr. Jeder spricht, solange sie läuft. Ist er nicht fertig, stellt er sich hinten wieder an und redet in der nächsten Runde weiter.',
    before: 'Der Kämmerer holt die große Sanduhr aus der Schatzkammer. Sie läuft zwei Stunden.',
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
  const stage = createRunner(ctx, audience({ kind: 'line' }));
  const before = sceneBox('c7-before');
  const result = sceneBox('c7-result');
  const tried = new Set<number>();
  let solved = false;
  stage.hall.say('Die Königin hört sich deinen Vorschlag an.');
  const row = choiceRow(
    RULES.map((r) => r.text),
    'c7-rule',
    async (k) => {
      const r = RULES[k]!;
      for (const b of row.buttons) b.disabled = true;
      const day = audience(r.rule);
      before.show(r.before);
      result.show();
      stage.hall.show(day, 0);
      await stage.run(day);
      result.show(...r.after(day), ...(r.right ? [] : [h('p', { class: 'advent-again' }, 'Schlag der Königin etwas anderes vor.')]));
      row.buttons[k]!.classList.add(r.right ? 'picked' : 'tried');
      if (r.right) {
        solved = true;
        ctx.done();
      } else tried.add(k);
      row.buttons.forEach((b, i) => (b.disabled = solved || tried.has(i)));
    },
  );
  return { root: h('div', { class: 'c7-game' }, row.el, before.el, stage.el, result.el), dispose: () => stage.dispose() };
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
  if (o.bowing >= 150) out.push(`${o.bowing} Minuten gingen allein fürs Vortreten, Verbeugen und Abtreten drauf. Man sah fast nur noch Leute, die sich verbeugen.`);
  if (o.done < GOAL.done) out.push(`Nur ${o.done} gingen durch die rechte Tür.`);
  const late = [o.witwe === undefined || o.witwe >= GOAL.by ? `die Witwe ${o.witwe === undefined ? 'gar nicht' : `erst um ${at(o.witwe)}`}` : '', o.junge === undefined || o.junge >= GOAL.by ? `der Junge ${o.junge === undefined ? 'gar nicht' : `erst um ${at(o.junge)}`}` : ''].filter(Boolean);
  if (late.length) out.push(`${cap(late.join(' und '))} fertig.`);
  out.push('„Das geht besser“, sagt die Königin.');
  return out;
}

export function glassGame(ctx: PlayContext, court: Court): PlayWidget {
  let index = SLICES.indexOf(BIG_GLASS);
  const stage = createRunner(ctx, audience({ kind: 'slice', minutes: SLICES[index]! }));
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
  const sliderBox = h('div', { class: 'c7-slider-box' }, h('label', { class: 'c7-slider-label' }, 'Sanduhr: ', value), slider, h('div', { class: 'c7-slider-ends', 'aria-hidden': 'true' }, h('span', {}, '1 Min.'), h('span', {}, '2 Stunden')));
  const start = h('button', { type: 'button', class: 'primary', 'data-testid': 'c7-day' }, 'Tag beginnen');
  const result = sceneBox('c7-result');
  const board = createBoard('Die Tafel des Hofschreibers', boardColumns, 'c7-board');
  const whoList = h('details', { class: 'c7-who', hidden: true }, h('summary', {}, 'Wer wann fertig wurde'));
  const scholar = h('p', { class: 'c7-scholar', 'data-testid': 'c7-scholar', hidden: true });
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
    start.disabled = true;
    slider.disabled = true;
    result.show();
    stage.hall.say(`Die Sanduhr läuft ${minutes(m)}.`);
    await stage.run(day);
    const o = outcome(day);
    board.add({ minutes: m, o }, String(m), m, { 'data-met': String(o.met) });
    whoList.hidden = false;
    whoList.replaceChildren(h('summary', {}, `Wer wann fertig wurde (Sanduhr ${minutes(m)})`), listOf(day));
    result.show(...verdict(o));
    start.disabled = false;
    slider.disabled = false;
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
      h('p', { class: 'c7-goal' }, `Ziel: Die Witwe und der Junge sind vor neun Uhr fertig, und mindestens ${GOAL.done} gehen durch die rechte Tür.`),
      sliderBox,
      h('div', { class: 'c7-row' }, start),
      scholar,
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
        return h('li', {}, `${w.week}. Donnerstag: ${w.spoke} Minuten, ${w.rest === 0 ? `fertig mit Jahr ${GERBRAND_YEARS}.` : `stehen geblieben in Jahr ${gerbrandYear(spoken)}.`}`);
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
