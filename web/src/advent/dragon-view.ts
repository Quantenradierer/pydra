/**
 * T4 "Das Gold des Drachen" in the browser: the scene (Glutberg, the dragon, Hans, the sun that sinks with every try),
 * the gold pile as a number line that turns grey where nothing is possible any more, and the three games built from
 * them: Hans' dream (a time-lapse of 1, 2, 3 …), guessing 1 to 1000 with 10 tries, and 1 to 1,000,000 with 20.
 * The rules are in dragon.ts.
 */
import { h, svg } from '../dom.ts';
import type { PlayContext, PlayWidget } from './door.ts';
import { guess, left, middle, newHoard, type Answer, type Hoard } from './dragon.ts';
import { explainCard, type Lesson } from './dragon-explain.ts';

const num = (n: number) => n.toLocaleString('de-DE');

type Mood = 'wait' | 'lick' | 'grin' | 'grumpy' | 'sly';

/** How a guess went, for the scene's reaction: near the middle, lopsided, or on gold he had already ruled out. */
export type Reaction = 'good' | 'bad' | 'wasted';

// ------------------------------------------------------------------ the scene

/** Sky keyframes in HSL; the hue runs 204 → 382 → 250 so noon turns lilac and pink at dusk, never grey. */
const SKY: readonly (readonly [number, number, number, number])[] = [
  // [t, hue, saturation %, lightness %]
  [0, 204, 100, 78],
  [0.55, 300, 55, 78],
  [0.8, 382, 85, 66],
  [1, 610, 35, 22],
];

/** Sky colour when `t` (0 = noon, 1 = sunset) of the day has gone. */
export function skyAt(t: number): string {
  const k = Math.max(1, SKY.findIndex(([at]) => at >= t));
  const [t0, ...a] = SKY[k - 1]!;
  const [t1, ...b] = SKY[k]!;
  const f = t1 === t0 ? 1 : Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  const [hue, sat, light] = a.map((v, i) => v + (b[i]! - v) * f) as [number, number, number];
  return `hsl(${Math.round(hue % 360)} ${Math.round(sat)}% ${Math.round(light)}%)`;
}

/** Where the sun stands after `used` of `tries`: it starts high, sinks along an arc and is gone behind the hill at the end. */
function sunAt(used: number, tries: number): [number, number] {
  const t = Math.min(1, used / tries);
  return [230 + 100 * t, t >= 1 ? 140 : 52 + 62 * t ** 1.3];
}

// On a phone the picture is cut at the top (preserveAspectRatio slice, see advent.css): nothing important above y = 30.
const SCENE = `<svg class="dragon-scene-art" viewBox="0 0 360 170" preserveAspectRatio="xMidYMax slice" role="img" aria-hidden="true">
  <rect class="dragon-sky" x="0" y="0" width="360" height="170"/>
  <g class="dragon-sun-path"></g>
  <g class="dragon-sun-g" style="transform: translate(230px, 52px)"><circle class="dragon-sun" r="15"/><text class="dragon-sun-n" text-anchor="middle" y="5" data-testid="dragon-sun-n"></text></g>
  <path class="dragon-hill-far" d="M0 128 Q 90 108 180 122 T 360 116 V170 H0Z"/>
  <path class="dragon-mountain" d="M0 170 V64 L28 46 L44 54 L62 36 L84 58 L104 72 L140 128 L150 170Z"/>
  <path class="dragon-glow" d="M58 42 Q62 31 66 40" />
  <path class="dragon-cave" d="M40 170 V140 Q40 112 64 112 Q88 112 88 140 V170Z"/>
  <path class="dragon-ground" d="M0 140 Q 120 130 240 138 T 360 134 V170 H0Z"/>
  <g class="dragon-beast" transform="translate(70 70)">
    <g class="dragon-tail-flick"><path class="dragon-tail" d="M18 66 Q -20 76 -24 52 Q -26 40 -14 42" /></g>
    <path class="dragon-wing" d="M36 34 L58 -6 L66 18 L82 4 L80 34Z"/>
    <ellipse class="dragon-body" cx="44" cy="54" rx="34" ry="20"/>
    <ellipse class="dragon-belly" cx="48" cy="60" rx="22" ry="11"/>
    <path class="dragon-leg" d="M26 66 v10 h8 v-8 M58 66 v10 h8 v-8"/>
    <path class="dragon-neck" d="M66 46 Q 82 30 86 16 L96 20 Q 92 40 76 56Z"/>
    <!-- The head is drawn half as big again (around where the neck meets it), so his face reads on a phone. -->
    <g class="dragon-head" transform="translate(90 18) scale(1.5) translate(-2 -8)"><g class="dragon-head-move">
      <path class="dragon-horn" d="M2 -2 L-2 -14 L8 -4Z"/>
      <path class="dragon-skull" d="M-6 0 Q 0 -10 14 -6 L32 2 Q 34 8 28 10 L4 14 Q -6 12 -6 0Z"/>
      <circle class="dragon-eye" cx="8" cy="-1" r="2.4"/>
      <path class="dragon-wink" d="M5 -0.5 Q 8 2.2 11 -0.5"/>
      <path class="dragon-lid" d="M5.2 -0.6 A2.9 2.9 0 0 1 10.8 -0.6 Z"/>
      <path class="dragon-brow" d="M3 -4.6 Q 8 -8.5 13 -6.2"/>
      <circle class="dragon-nostril" cx="27" cy="3" r="1.1"/>
      <path class="dragon-mouth dragon-mouth-wait" d="M14 10 L28 8"/>
      <path class="dragon-mouth dragon-mouth-grin" d="M10 8 Q 20 15 30 7"/>
      <path class="dragon-mouth dragon-mouth-grumpy" d="M12 11 Q 20 6 28 10"/>
      <path class="dragon-mouth dragon-mouth-sly" d="M14 10 L23 9.5 Q 28 9 30 4.5"/>
      <path class="dragon-tongue" d="M24 9 Q 30 18 36 12"/>
      <g class="dragon-smoke"><circle cx="32" cy="-2" r="3"/><circle cx="38" cy="-9" r="4"/><circle cx="35" cy="-18" r="5"/></g>
    </g></g>
  </g>
  <g class="dragon-hans" transform="translate(220 104)"><g class="dragon-hans-step"><g class="dragon-hans-move"><g class="dragon-hans-react">
    <circle class="dragon-hans-head" cx="0" cy="0" r="5"/>
    <path class="dragon-hans-hat" d="M-6 -3 L0 -11 L6 -3Z"/>
    <path class="dragon-hans-body" d="M0 5 V22 M0 10 L-7 17 M0 10 L7 15 M0 22 L-5 33 M0 22 L5 33"/>
  </g></g></g></g>
</svg>`;

export interface DragonScene {
  root: HTMLElement;
  /** Places the sun: `used` of `tries` gone. */
  setSun(used: number, tries: number): void;
  setMood(mood: Mood): void;
  /**
   * How close Hans is to going free, 0 to 1 (how much of the halving is done): he edges away from the dragon.
   */
  setHope(f: number): void;
  /** A short reaction to an answer: the dragon flicks his tail (and looks sly or shakes his head), Hans hops or flinches. */
  react(how: Reaction): void;
  /** How the round ended: Hans runs off ('won'), Hans trembles in the dark ('lost'), or neither (undefined). */
  setEnd(end: 'won' | 'lost' | undefined): void;
  /** What the dragon says (a speech line under the picture). */
  say(text: string): void;
}

export function createDragonScene(): DragonScene {
  const art = svg(SCENE);
  const speech = h('p', { class: 'dragon-say', 'data-testid': 'dragon-say', 'aria-live': 'polite' });
  const root = h('div', { class: 'dragon-scene', 'data-testid': 'dragon-scene' }, art, speech);
  const sky = art.querySelector<SVGRectElement>('.dragon-sky')!;
  const sun = art.querySelector<SVGGElement>('.dragon-sun-g')!;
  const sunN = art.querySelector<SVGTextElement>('.dragon-sun-n')!;
  const path = art.querySelector<SVGGElement>('.dragon-sun-path')!;
  const step = art.querySelector<SVGGElement>('.dragon-hans-step')!;
  let dots: SVGCircleElement[] = [];
  return {
    root,
    setSun(used, tries) {
      // The sun is the try counter: it and the faint marks still ahead of it are the tries left.
      if (dots.length !== tries - 1) {
        dots = Array.from({ length: tries - 1 }, (_, i) => {
          const [cx, cy] = sunAt(i + 1, tries);
          const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          c.setAttribute('cx', String(cx));
          c.setAttribute('cy', String(cy));
          c.setAttribute('r', tries > 12 ? '1.8' : '2.6');
          return c;
        });
        path.replaceChildren(...dots);
      }
      dots.forEach((d, i) => d.classList.toggle('gone', i + 1 <= used));
      const [cx, cy] = sunAt(used, tries);
      sun.style.transform = `translate(${cx}px, ${cy}px)`;
      // The tries left stand on the sun itself, so the counter is in the picture.
      sunN.textContent = used < tries ? String(tries - used) : '';
      sky.style.fill = skyAt(Math.min(1, used / tries));
      root.dataset.sun = String(tries - used);
    },
    setMood(mood) {
      root.dataset.mood = mood;
    },
    setHope(f) {
      step.style.transform = `translateX(${Math.round(40 * Math.min(1, Math.max(0, f)))}px)`;
    },
    react(how) {
      delete root.dataset.react;
      void root.getBoundingClientRect();
      root.dataset.react = how;
    },
    setEnd(end) {
      if (end) root.dataset.end = end;
      else delete root.dataset.end;
    },
    say(text) {
      speech.textContent = text;
      speech.hidden = text === '';
    },
  };
}

// ------------------------------------------------------------------ the pile

export interface Pile {
  root: HTMLElement;
  /** Shows what is still possible; the view zooms so the golden part stays big enough to tap. */
  show(h: Hoard): void;
  /**
   * Shows the dragon's answer: first the cut in the old view (the given-up side turns grey, his word stands at the
   * guess), then, after `ms`, the zoom to what is left. Returns a function that finishes at once.
   */
  cut(h: Hoard, ms: number): () => void;
  /** Marks a number (the help's "here", or the number about to be guessed); undefined hides it. */
  mark(kind: 'help' | 'pick', value: number | undefined): void;
  /** Whether the two counts over the pile (what each side would keep) show while a number is picked. */
  setPreview(on: boolean): void;
}

/** The part of the pile in view: the whole pile while gold is a third of it or more, else gold with room around it. */
export function viewWindow(lo: number, hi: number, max: number): [number, number] {
  const width = hi - lo + 1;
  if (width * 3 >= max) return [1, max];
  return [Math.max(1, lo - width), Math.min(max, hi + width)];
}

const ARROW: Record<Answer, string> = { mehr: 'mehr ▶', weniger: '◀ weniger', richtig: 'richtig!' };

export function createPile(onPick?: (value: number) => void): Pile {
  const grey = h('div', { class: 'pile-grey' });
  const gold = h('div', { class: 'pile-gold', 'data-testid': 'dragon-gold' });
  const helpMark = h('div', { class: 'pile-mark pile-mark-help', 'data-testid': 'dragon-help-mark', hidden: true });
  const pickMark = h('div', { class: 'pile-mark pile-mark-pick', hidden: true });
  // Before the guess: how much each side would keep. After it: the dragon's word at the guess.
  const below = h('span', { class: 'pile-side', 'data-testid': 'dragon-split-below', hidden: true });
  const above = h('span', { class: 'pile-side', 'data-testid': 'dragon-split-above', hidden: true });
  const word = h('span', { class: 'pile-word', 'data-testid': 'dragon-word', hidden: true });
  const top = h('div', { class: 'pile-top', 'aria-hidden': 'true' }, below, above, word);
  // The heap (a mound of coins) is clipped to its shape; the marks stand over it at full height.
  const bar = h('div', { class: 'pile-bar' }, h('div', { class: 'pile-heap' }, grey, gold), helpMark, pickMark);
  const from = h('span', { class: 'pile-end' });
  const to = h('span', { class: 'pile-end' });
  const zoom = h('span', { class: 'pile-zoom' });
  const root = h('div', { class: 'dragon-pile', 'data-testid': 'dragon-pile' }, top, bar, h('div', { class: 'pile-scale' }, from, zoom, to));
  let win: [number, number] = [1, 1000];
  let state: Hoard | undefined;
  let pending: ReturnType<typeof setTimeout> | undefined;
  const span = () => win[1] - win[0] + 1;
  const pct = (v: number) => (100 * (v - win[0])) / span();
  const centre = (v: number) => pct(v) + 50 / span();
  const clamp = (x: number) => Math.min(88, Math.max(12, x));
  const marks = { help: undefined as number | undefined, pick: undefined as number | undefined };
  let preview = true;
  const place = (el: HTMLElement, v: number | undefined) => {
    el.hidden = v === undefined || v < win[0] || v > win[1];
    if (v !== undefined) {
      el.style.left = `${centre(v)}%`;
      el.dataset.value = String(v);
    }
  };
  /** The two counts over the gold on either side of the pick; the bigger one is what the dragon would keep. */
  const split = () => {
    const v = marks.pick;
    const hd = state;
    const inside = preview && hd !== undefined && v !== undefined && hd.state === 'playing' && v >= hd.lo && v <= hd.hi && hd.lo < hd.hi;
    below.hidden = above.hidden = !inside;
    if (!inside) return;
    const nBelow = v - hd.lo;
    const nAbove = hd.hi - v;
    below.textContent = nBelow === 0 ? 'nichts' : num(nBelow);
    above.textContent = nAbove === 0 ? 'nichts' : num(nAbove);
    below.style.left = `${clamp((pct(hd.lo) + pct(v)) / 2)}%`;
    above.style.left = `${clamp((centre(v) + pct(hd.hi + 1)) / 2)}%`;
    below.classList.toggle('bigger', nBelow > nAbove);
    above.classList.toggle('bigger', nAbove >= nBelow);
    below.dataset.n = String(nBelow);
    above.dataset.n = String(nAbove);
  };
  const paintGold = (hd: Hoard) => {
    gold.style.left = `${pct(hd.lo)}%`;
    gold.style.width = `${(100 * left(hd)) / span()}%`;
    gold.hidden = left(hd) <= 0;
  };
  if (onPick) {
    bar.classList.add('pickable');
    bar.addEventListener('click', (e) => {
      const r = bar.getBoundingClientRect();
      const x = Math.min(0.9999, Math.max(0, (e.clientX - r.left) / r.width));
      onPick(win[0] + Math.floor(x * span()));
    });
  }
  const show = (hd: Hoard) => {
    if (pending !== undefined) clearTimeout(pending);
    pending = undefined;
    state = hd;
    const next = viewWindow(hd.lo, hd.hi, hd.max);
    const rezoom = next[0] !== win[0] || next[1] !== win[1];
    win = next;
    // A new view is a jump, not a slide: the gold must not seem to grow back.
    root.classList.toggle('instant', rezoom);
    paintGold(hd);
    if (rezoom) void root.offsetWidth;
    root.classList.remove('instant');
    from.textContent = num(win[0]);
    to.textContent = num(win[1]);
    const zoomed = win[0] !== 1 || win[1] !== hd.max;
    zoom.textContent = zoomed ? `vergrößert, der ganze Haufen geht von 1 bis ${num(hd.max)}` : '';
    root.classList.toggle('zoomed', zoomed);
    if (hd.guesses.length === 0) {
      word.hidden = true;
      delete word.dataset.value;
    }
    // His word stays at the guess, wherever that is in the new view (or goes, if it is out of view).
    if (rezoom && word.dataset.value !== undefined) {
      const v = Number(word.dataset.value);
      word.hidden = v < win[0] || v > win[1];
      word.style.left = `${clamp(centre(v))}%`;
    }
    place(helpMark, marks.help);
    place(pickMark, marks.pick);
    split();
  };
  return {
    root,
    show,
    cut(hd, ms) {
      if (pending !== undefined && state) show(state);
      const g = hd.guesses.at(-1);
      state = hd;
      marks.pick = undefined;
      place(pickMark, undefined);
      split();
      paintGold(hd);
      if (g) {
        word.hidden = g.value < win[0] || g.value > win[1];
        word.textContent = ARROW[g.answer];
        word.dataset.answer = g.answer;
        word.dataset.value = String(g.value);
        word.style.left = `${clamp(centre(g.value))}%`;
        word.classList.remove('pop');
        void word.offsetWidth;
        word.classList.add('pop');
      }
      const finish = () => show(hd);
      if (ms <= 0) finish();
      else pending = setTimeout(finish, ms);
      return finish;
    },
    setPreview(on) {
      preview = on;
      split();
    },
    mark(kind, value) {
      marks[kind] = value;
      if (kind === 'pick' && value !== undefined) {
        word.hidden = true;
        delete word.dataset.value;
      }
      if (state) {
        place(kind === 'help' ? helpMark : pickMark, value);
        split();
      }
    },
  };
}

// ------------------------------------------------------------------ the counter

/**
 * One line: "Noch möglich: 700 · 301 bis 1.000", and when the sun is low a warning ("Noch 2 Versuche!"). The trail of
 * earlier counts (1.000 → 500 → 250 …) shows only when the round is over: that is where halving pays off.
 */
function createCounter() {
  const big = h('strong', { class: 'dragon-left-n' });
  const range = h('span', { class: 'dragon-left-range' });
  const tries = h('span', { class: 'dragon-tries', 'data-testid': 'dragon-tries' });
  const trail = h('span', { 'data-testid': 'dragon-trail' });
  const trailBox = h('p', { class: 'dragon-trail', hidden: true }, 'So schrumpfte das Gold: ', trail);
  const root = h('div', { class: 'dragon-left', 'data-testid': 'dragon-left' }, h('p', {}, 'Noch möglich: ', big, range, tries), trailBox);
  return {
    root,
    show(hd: Hoard) {
      big.textContent = num(left(hd));
      range.textContent = left(hd) > 1 ? ` · ${num(hd.lo)} bis ${num(hd.hi)}` : ` · nur noch die ${num(hd.lo)}`;
      const n = hd.tries - hd.guesses.length;
      tries.textContent = hd.state === 'playing' && n <= 2 ? (n === 1 ? 'Letzter Versuch!' : `Noch ${n} Versuche!`) : '';
      root.dataset.lo = String(hd.lo);
      root.dataset.hi = String(hd.hi);
      root.dataset.left = String(left(hd));
      trail.textContent = [hd.max, ...hd.guesses.map((g) => g.left)].map(num).join(' → ');
      trailBox.hidden = hd.state === 'playing';
    },
  };
}

const ANSWER_WORD: Record<Answer, string> = { mehr: 'Mehr.', weniger: 'Weniger.', richtig: 'Richtig.' };

/** The guesses so far, newest last: "500 · mehr". */
function createLog(caption: string) {
  const list = h('ol', { class: 'dragon-log', 'data-testid': 'dragon-log', 'aria-label': caption });
  const root = h('div', { class: 'dragon-log-box', hidden: true }, h('span', { class: 'dragon-log-caption' }, `${caption}:`), list);
  return {
    root,
    show(hd: Hoard) {
      root.hidden = hd.guesses.length === 0;
      list.replaceChildren(
        ...hd.guesses.map((g, i) => h('li', { class: `dragon-log-${g.answer}${g.wasted ? ' wasted' : ''}`, title: `Versuch ${i + 1}` }, h('span', {}, num(g.value)), ' ', h('small', {}, g.answer))),
      );
    },
  };
}

const reduced = (ctx: PlayContext) => ctx.reducedMotion;

// ------------------------------------------------------------------ Hans' dream

/** Schritt 1: Hans rät 1, 2, 3 … in a time-lapse; the sun sets with 990 numbers still possible. */
export function hansDream(ctx: PlayContext): PlayWidget {
  const scene = createDragonScene();
  const pile = createPile();
  const counter = createCounter();
  const log = createLog('Hans’ Versuche');
  const after = h('div', { class: 'dragon-after', 'data-testid': 'dragon-after', hidden: true });
  const explain = explainCard('linear');
  const root = h('div', { class: 'dragon-game' }, scene.root, counter.root, pile.root, log.root, after, explain.el);
  let hd = newHoard(1000, 10);
  const paint = () => {
    scene.setSun(hd.guesses.length, hd.tries);
    pile.show(hd);
    counter.show(hd);
    log.show(hd);
  };
  scene.setMood('wait');
  scene.say('Hans fängt bei 1 an.');
  paint();
  const finish = () => {
    scene.setMood('lick');
    scene.say('Die Sonne ist untergegangen. Der Drache leckt sich die Lippen.');
    after.hidden = false;
    after.replaceChildren(
      h('p', {}, `Zehn Versuche, und noch ${num(left(hd))} Zahlen sind möglich.`),
      h('p', {}, 'Da schreckt Hans hoch: Alles nur ein Traum! Die Sonne steht noch hoch. Diesmal rätst du für ihn.'),
    );
    explain.show();
    ctx.done();
  };
  const step = () => {
    const v = hd.guesses.length + 1;
    hd = guess(hd, v);
    scene.say(`${v}? „${ANSWER_WORD[hd.guesses.at(-1)!.answer]}“`);
    paint();
    pile.cut(hd, 0);
  };
  let timer: ReturnType<typeof setInterval> | undefined;
  if (reduced(ctx)) {
    while (hd.state === 'playing') step();
    finish();
  } else {
    timer = setInterval(() => {
      step();
      if (hd.state !== 'playing') {
        clearInterval(timer);
        timer = undefined;
        setTimeout(finish, 500);
      }
    }, 450);
  }
  return { root, dispose: () => timer !== undefined && clearInterval(timer) };
}

// ------------------------------------------------------------------ guessing

export interface GuessOptions {
  max: number;
  tries: number;
  /** What the dragon says at the start. */
  intro: string;
  /** Paragraphs shown after a win (the game then calls done()). */
  won(hd: Hoard): string[];
  /** The dragon's line when the sun has set. */
  lost(hd: Hoard): string;
  /**
   * Whether the counts over the pile (what each side would keep) show from the start. Otherwise they are earned: from
   * help level 1 on, or after a lost round, so the first round leaves the halving to be found.
   */
  previewFromStart?: boolean;
  /** The "Was steckt dahinter?" card shown after a win. */
  lesson: Lesson;
}

/**
 * Schritt 2 and 3: the player guesses (types a number, or taps the pile and confirms); the dragon answers so that as
 * much as possible is left. Each answer gets a reaction in the scene (see `react`). Help level 3 marks the middle of the golden part (and keeps marking it after each answer).
 * When the sun has set the player may start again.
 */
export function guessGame(ctx: PlayContext, o: GuessOptions): PlayWidget {
  const scene = createDragonScene();
  const counter = createCounter();
  const log = createLog('Deine Versuche');
  const input = h('input', {
    type: 'number',
    inputmode: 'numeric',
    min: 1,
    max: o.max,
    step: 1,
    class: 'dragon-input',
    'data-testid': 'dragon-input',
  });
  const go = h('button', { type: 'button', class: 'primary', 'data-testid': 'dragon-guess' }, 'Raten');
  /** The number in the box, if it is one the dragon accepts. */
  const typed = (): number | undefined => {
    const v = Number(input.value);
    return input.value.trim() !== '' && Number.isInteger(v) && v >= 1 && v <= o.max ? v : undefined;
  };
  const pickChanged = () => {
    const v = typed();
    // The pile beckons until the player has picked or typed a number once.
    if (v !== undefined) pile.root.classList.remove('dragon-beckon');
    pile.mark('pick', v);
    go.textContent = v === undefined ? 'Raten' : `${num(v)} raten`;
  };
  const pile = createPile((v) => {
    input.value = String(v);
    problem.textContent = '';
    pickChanged();
  });
  input.addEventListener('input', pickChanged);
  const problem = h('p', { class: 'dragon-problem', role: 'alert' });
  const form = h('form', { class: 'dragon-form' }, input, go);
  const again = h('button', { type: 'button', class: 'primary', 'data-testid': 'dragon-again', hidden: true }, 'Noch einmal, die Sonne geht wieder auf');
  const after = h('div', { class: 'dragon-after', 'data-testid': 'dragon-after', hidden: true });
  const explain = explainCard(o.lesson);
  const root = h('div', { class: 'dragon-game' }, scene.root, counter.root, pile.root, form, problem, log.root, after, explain.el, again);
  pile.root.classList.add('dragon-beckon');
  let hd = newHoard(o.max, o.tries);
  let helpLevel = 0;
  let lostRounds = 0;
  const pause = ctx.reducedMotion ? 0 : 750;

  /** Everything but the pile (which shows the cut first and zooms after). */
  const paint = () => {
    scene.setSun(hd.guesses.length, hd.tries);
    counter.show(hd);
    log.show(hd);
    // How far the halving has come: log(max / left) of log(max); at one number left Hans is nearly free.
    scene.setHope(Math.log(hd.max / Math.max(1, left(hd))) / Math.log(hd.max));
    const range = left(hd) > 1 ? `${num(hd.lo)} bis ${num(hd.hi)}` : `nur die ${num(hd.lo)}`;
    input.placeholder = range;
    input.setAttribute('aria-label', `Deine Zahl, ${range}`);
    pile.setPreview(o.previewFromStart === true || helpLevel >= 1 || lostRounds > 0);
    pile.mark('help', helpLevel >= 3 && hd.state === 'playing' ? middle(hd) : undefined);
    form.hidden = hd.state !== 'playing';
  };

  const start = () => {
    hd = newHoard(o.max, o.tries);
    scene.setMood('wait');
    scene.setEnd(undefined);
    scene.say(o.intro);
    after.hidden = true;
    again.hidden = true;
    problem.textContent = '';
    input.value = '';
    pickChanged();
    pile.show(hd);
    paint();
  };

  const submit = (e?: Event) => {
    e?.preventDefault();
    if (hd.state !== 'playing') return;
    const fromKeyboard = document.activeElement === input;
    const v = typed();
    if (v === undefined) {
      problem.textContent = `Tippe auf den Goldhaufen oder gib eine ganze Zahl von 1 bis ${num(o.max)} ein.`;
      return;
    }
    problem.textContent = '';
    hd = guess(hd, v);
    const g = hd.guesses.at(-1)!;
    const before = hd.guesses.length > 1 ? hd.guesses.at(-2)!.left : hd.max;
    // Near the middle he has to dodge slyly; a lopsided guess (or one on grey) is a gift to him.
    const how: Reaction = g.wasted ? 'wasted' : g.left * 5 <= before * 3 ? 'good' : 'bad';
    input.value = '';
    pickChanged();
    pile.cut(hd, pause);
    if (hd.state === 'won') {
      scene.setMood('grumpy');
      scene.setEnd('won');
      scene.say(`${num(v)}? „Richtig“, knurrt Glutzahn, und Rauch steigt ihm aus der Nase.`);
      after.hidden = false;
      after.replaceChildren(...o.won(hd).map((p) => h('p', {}, p)));
      explain.show();
      paint();
      ctx.done();
      return;
    }
    const word = ANSWER_WORD[g.answer];
    if (hd.state === 'lost') {
      lostRounds++;
      scene.setMood('grin');
      scene.setEnd('lost');
      scene.say(`${num(v)}? „${word}“ Die Sonne ist untergegangen.`);
      after.hidden = false;
      after.replaceChildren(h('p', {}, left(hd) === 1 ? 'Nur noch eine Zahl war möglich, aber die Sonne ist weg.' : `Noch ${num(left(hd))} Zahlen waren möglich.`), h('p', {}, o.lost(hd)));
      again.hidden = false;
    } else {
      scene.setMood(how !== 'good' ? 'grin' : left(hd) <= 3 ? 'grumpy' : 'sly');
      scene.react(how);
      scene.say(g.wasted ? `${num(v)}? „${word} Das habe ich dir doch schon gesagt.“` : `${num(v)}? „${word}“`);
    }
    paint();
    if (hd.state === 'lost') again.focus({ preventScroll: true });
    else if (fromKeyboard) input.focus({ preventScroll: true });
  };

  form.addEventListener('submit', submit);
  go.addEventListener('click', submit);
  again.addEventListener('click', () => {
    start();
    scene.root.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  });
  start();
  return {
    root,
    showHelp(level) {
      helpLevel = Math.max(helpLevel, level);
      paint();
    },
  };
}
