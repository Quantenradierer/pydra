/**
 * The Zeitleiste in the browser (rules in timeline.ts): the shared thing in the middle (drawn by the door, it stays at
 * the top of the screen while the player scrolls through the people), the people side by side, each with a button
 * that names his next card and what it will do ("Eintragen · Buch 130 → 80", red when it does harm) and his cards
 * (the next one marked, the Python small underneath). Who must wait sits on the bench with an hourglass over his head;
 * tapping him anyway makes him shake and say why (the door's `blocked`). Under the people a slot for the door's own
 * messages, below that the timeline of what happened, as a list or as a program, and "Von vorn". Used by C2 (and
 * later C1).
 */
import { h, svg } from '../dom.ts';
import { go, isDone, isWaiting, newRun, replay, type Run, type Scenario } from './timeline.ts';

export interface PersonLook {
  /** Robe colour (a CSS colour). */
  robe: string;
  hat: 'cap' | 'tall' | 'hood';
  /** A gold chain, for a councillor. */
  chain?: boolean;
}

const HATS: Record<PersonLook['hat'], string> = {
  cap: '<ellipse class="tl-hat" cx="30" cy="9" rx="9" ry="3.6"/>',
  tall: '<path class="tl-hat" d="M22 10 L24 -2 H36 L38 10Z"/>',
  hood: '<path class="tl-hood" d="M21 16 Q21 3 30 3 Q39 3 39 16 L36 12 Q30 8 24 12Z"/>',
};

/** A person (drawn standing), the bench he sits on while waiting and the hourglass over his head. */
export function personSvg(look: PersonLook): string {
  return `<svg class="tl-person" viewBox="0 -4 60 76" aria-hidden="true">
  <g class="tl-bench"><rect x="6" y="50" width="48" height="5" rx="1.5"/><path d="M11 55 v13 M49 55 v13"/></g>
  <g class="tl-body">
    <path class="tl-robe" style="fill:${look.robe}" d="M30 20 Q20 22 18 40 L15 64 H45 L42 40 Q40 22 30 20Z"/>
    ${look.chain ? '<path class="tl-chain" d="M23 25 Q30 34 37 25"/><circle class="tl-chain-coin" cx="30" cy="31" r="2.4"/>' : ''}
    <g class="tl-quill"><rect class="tl-wax" x="30" y="33" width="14" height="10" rx="1.5"/><path class="tl-feather" d="M37 41 L47 25 Q50 27 48 30Z"/></g>
    <g class="tl-head">
      <circle class="tl-skin" cx="30" cy="13" r="7"/>
      <g class="tl-eyes"><circle cx="27.4" cy="13.6" r="1.1"/><circle cx="32.6" cy="13.6" r="1.1"/></g>
      ${HATS[look.hat]}
    </g>
  </g>
  <g class="tl-hourglass"><path d="M24 -3 H36 L30 4 L36 11 H24 L30 4Z"/><path class="tl-sand" d="M27 9.5 H33 L30 6.5Z"/></g>
</svg>`;
}

/**
 * A Python line with places to break after dots and before brackets with something inside, so a narrow column wraps it
 * sensibly (never "()" alone on a line, as in `rw.release_write()`).
 */
function pyBreaks(py: string): (string | Node)[] {
  return py.split(/(?<=\.)|(?=\((?!\)))/).flatMap((part, i) => (i === 0 ? [part] : [h('wbr', {}), part]));
}

export interface TimelineOptions<S> {
  scenario: Scenario<S>;
  /** The shared thing in the middle (the book on its lectern, the shelf), drawn fresh after every turn. */
  center(run: Run<S>): Node;
  /** Under a person's name: what he holds or has noted (his wax tablet). */
  holding?(run: Run<S>, who: number): Node | string | null;
  /** How a person looks, by index. */
  look?(who: number, scenario: Scenario<S>): PersonLook;
  /** After every turn, reset and replay. */
  onChange?(run: Run<S>): void;
  /** Why this person has to wait (said in a bubble when the player taps him anyway). */
  blocked?(run: Run<S>, who: number): string;
  /** The player tapped a person who has to wait. */
  onBlocked?(run: Run<S>, who: number): void;
  /**
   * What the person who just stepped did, for a small gesture of his figure: 'read' (he looks up at the shared thing),
   * 'write' (he writes with his quill), 'calc' (he scribbles on his tablet).
   */
  act?(before: Run<S>, after: Run<S>): 'read' | 'write' | 'calc' | undefined;
  /** Mark harmful steps in red on the button (default true); off where that would give a task away. */
  warn?: boolean;
}

export interface TimelineView<S> {
  root: HTMLElement;
  /** Between the people and the timeline: for the door's messages and buttons, right under where the player taps. */
  slot: HTMLElement;
  run(): Run<S>;
  /** Starts again from the beginning, with another scenario if given. */
  reset(scenario?: Scenario<S>): void;
  /** One turn, as if the player had pressed that person's "Weiter". */
  go(who: number): void;
  /** Starts again and plays this order of turns; with `stepMs`, one turn after the other so the player can watch. */
  replay(order: readonly number[], stepMs?: number): void;
  /** No more turns until the next reset (a task is solved); "Von vorn" still works. */
  freeze(on: boolean): void;
  /** The scholar points at this person's "Weiter" (undefined: nowhere). */
  point(who: number | undefined): void;
  /** This person's button gently pulses: tap me first (undefined: none). Less than `point`, which is the help. */
  beckon(who: number | undefined): void;
}

const LOOKS: PersonLook[] = [
  { robe: '#3f6fb0', hat: 'cap' },
  { robe: '#3d8a5a', hat: 'cap' },
  { robe: '#a33b3b', hat: 'tall', chain: true },
  { robe: '#7a4fa0', hat: 'tall', chain: true },
];

export function createTimeline<S>(o: TimelineOptions<S>): TimelineView<S> {
  let run = newRun(o.scenario);
  let frozen = false;
  let pointed: number | undefined;
  let beckoned: number | undefined;
  let asProgram = false;
  let playing: ReturnType<typeof setTimeout> | undefined;
  const stopPlaying = () => {
    clearTimeout(playing);
    playing = undefined;
  };

  const center = h('div', { class: 'tl-center', 'data-testid': 'timeline-center' });
  const people = h('div', { class: 'tl-people' });
  const slot = h('div', { class: 'tl-slot' });
  const log = h('ol', { class: 'tl-log', 'data-testid': 'timeline-log', 'aria-label': 'Zeitleiste', 'aria-live': 'polite' });
  const program = h('pre', { class: 'tl-program', 'data-testid': 'timeline-program', hidden: true });
  const reset = h('button', { type: 'button', class: 'tl-reset', 'data-testid': 'timeline-reset' }, 'Von vorn');
  const toggle = h('button', { type: 'button', class: 'tl-toggle', 'data-testid': 'timeline-program-toggle', 'aria-pressed': 'false' }, 'Als Programm zeigen');
  const root = h(
    'div',
    { class: 'tl', 'data-testid': 'timeline' },
    center,
    people,
    slot,
    h('div', { class: 'tl-bottom' }, h('div', { class: 'tl-controls' }, h('h3', {}, 'Zeitleiste'), toggle, reset), log, program),
  );

  let columns: { col: HTMLElement; button: HTMLButtonElement; bubble: HTMLElement; holding: HTMLElement; cards: HTMLLIElement[] }[] = [];

  function build() {
    const sc = run.scenario;
    columns = sc.actors.map((actor, who) => {
      const look = o.look?.(who, sc) ?? LOOKS[who % LOOKS.length]!;
      const button = h('button', { type: 'button', class: 'tl-go', 'data-testid': `timeline-go-${who}` });
      button.addEventListener('click', () => {
        stopPlaying();
        if (isWaiting(run, who) && !frozen) knock(who);
        else step(who);
      });
      const bubble = h('p', { class: 'tl-bubble', 'data-testid': `timeline-bubble-${who}`, 'aria-live': 'polite', hidden: true });
      const holding = h('div', { class: 'tl-holding', 'data-testid': `timeline-holding-${who}` });
      const cards = actor.cards.map((c) =>
        h('li', { class: 'tl-card' }, h('span', { class: 'tl-card-label' }, c.label), c.python ? h('code', { class: 'tl-py' }, ...pyBreaks(c.python)) : null),
      );
      const col = h(
        'section',
        { class: 'tl-actor', 'data-testid': `timeline-actor-${who}`, 'aria-label': actor.name },
        h('div', { class: 'tl-figure' }, svg(personSvg(look))),
        h('h3', { class: 'tl-name' }, actor.name),
        holding,
        h('div', { class: 'tl-go-wrap' }, button, bubble),
        h('ol', { class: 'tl-cards', 'aria-label': `Kärtchen von ${actor.name}` }, ...cards),
      );
      return { col, button, bubble, holding, cards };
    });
    people.style.setProperty('--tl-people', String(columns.length));
    people.dataset.count = String(columns.length);
    people.replaceChildren(...columns.map((c) => c.col));
  }

  let drawn: Run<S> | undefined;
  function paint() {
    // The door's picture only when the run changed (it may animate what just happened).
    if (drawn !== run) center.replaceChildren(o.center(run));
    drawn = run;
    columns.forEach((c, who) => {
      const done = isDone(run, who);
      const waiting = isWaiting(run, who);
      c.col.dataset.state = done ? 'done' : waiting ? 'waiting' : 'ready';
      // A waiting person's button stays tappable (he says why he waits), but is marked as not going on.
      c.button.disabled = frozen || done;
      c.button.classList.toggle('waiting', waiting);
      const card = run.scenario.actors[who]!.cards[run.at[who]!];
      const preview = !done && !waiting ? card?.preview?.(run.state, who) : undefined;
      const name = run.scenario.actors[who]!.name;
      const label = done ? 'fertig ✓' : waiting ? 'Wartet' : card!.label;
      // Who is through shows only a small "fertig ✓" where his button was.
      c.button.classList.toggle('done', done);
      c.button.replaceChildren(h('span', { class: 'tl-go-label' }, label));
      const warn = preview?.warn && o.warn !== false;
      if (preview) c.button.append(h('span', { class: `tl-go-preview${warn ? ' warn' : ''}`, 'data-testid': `timeline-preview-${who}` }, preview.text));
      c.button.setAttribute('aria-label', `${name}: ${label}${preview ? ` (${preview.text})` : ''}`);
      c.button.classList.toggle('pointed', pointed === who && !c.button.disabled);
      c.button.toggleAttribute('data-pointed', pointed === who && !c.button.disabled);
      c.button.classList.toggle('beckon', beckoned === who && pointed !== who && !c.button.disabled);
      c.col.classList.toggle('last', run.events.at(-1)?.who === who);
      c.holding.replaceChildren(o.holding?.(run, who) ?? '');
      const at = run.at[who]!;
      c.cards.forEach((li, k) => {
        li.classList.toggle('done', k < at);
        li.classList.toggle('current', k === at);
      });
    });
    const names = run.scenario.actors.map((a) => a.name);
    log.replaceChildren(
      ...(run.events.length === 0
        ? [h('li', { class: 'tl-empty' }, 'Noch ist nichts geschehen. Tippe oben auf den Knopf von einem.')]
        : run.events.map((e, i) => h('li', { class: `tl-ev tl-ev-${e.who}${i === run.events.length - 1 ? ' new' : ''}` }, e.text))),
    );
    const lines: string[] = [];
    let last = -1;
    for (const e of run.events) {
      if (e.who !== last) lines.push(`# ${names[e.who]}`);
      last = e.who;
      lines.push(e.python ?? `# ${e.text}`);
    }
    program.textContent = lines.length ? lines.join('\n') : '# Noch ist nichts geschehen.';
    log.hidden = asProgram;
    program.hidden = !asProgram;
    root.dataset.steps = String(run.events.length);
  }

  function changed() {
    paint();
    o.onChange?.(run);
  }

  function step(who: number) {
    if (frozen) return;
    const next = go(run, who);
    if (next === run) return;
    for (const c of columns) c.bubble.hidden = true;
    const before = run;
    run = next;
    changed();
    gesture(who, o.act?.(before, run));
    const b = columns[who]?.button;
    const free = (x: HTMLButtonElement) => !x.disabled && !x.classList.contains('waiting');
    if (b && !free(b)) (columns.find((c) => free(c.button))?.button ?? reset).focus({ preventScroll: true });
  }

  /** The figure of who just stepped looks up at the book, writes or scribbles for a moment. */
  function gesture(who: number, act: string | undefined) {
    columns.forEach((c, w) => {
      if (w !== who || !act) delete c.col.dataset.act;
    });
    const c = columns[who];
    if (!c || !act) return;
    void c.col.offsetWidth;
    c.col.dataset.act = act;
  }

  /** The player taps a person who has to wait: he shakes his head and says why. */
  let bubbleTimer: ReturnType<typeof setTimeout> | undefined;
  function knock(who: number) {
    const c = columns[who]!;
    for (const other of columns) other.bubble.hidden = true;
    c.bubble.textContent = o.blocked?.(run, who) ?? `${run.scenario.actors[who]!.name} muss warten.`;
    c.bubble.hidden = false;
    c.col.classList.remove('knock');
    void c.col.offsetWidth;
    c.col.classList.add('knock');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => (c.bubble.hidden = true), 3500);
    o.onBlocked?.(run, who);
  }

  reset.addEventListener('click', () => {
    stopPlaying();
    view.reset();
  });
  toggle.addEventListener('click', () => {
    asProgram = !asProgram;
    toggle.setAttribute('aria-pressed', String(asProgram));
    toggle.textContent = asProgram ? 'Als Liste zeigen' : 'Als Programm zeigen';
    paint();
  });

  const view: TimelineView<S> = {
    root,
    slot,
    run: () => run,
    reset(scenario) {
      stopPlaying();
      for (const c of columns) c.bubble.hidden = true;
      const rebuild = scenario !== undefined && scenario !== run.scenario;
      run = newRun(scenario ?? run.scenario);
      frozen = false;
      if (rebuild) build();
      changed();
    },
    go: step,
    replay(order, stepMs) {
      stopPlaying();
      frozen = false;
      if (!stepMs) {
        run = replay(run.scenario, order);
        changed();
        return;
      }
      run = newRun(run.scenario);
      changed();
      let k = 0;
      const tick = () => {
        playing = undefined;
        if (k >= order.length) return;
        step(order[k++]!);
        if (k < order.length) playing = setTimeout(tick, stepMs);
      };
      playing = setTimeout(tick, stepMs / 2);
    },
    freeze(on) {
      frozen = on;
      paint();
    },
    point(who) {
      pointed = who;
      paint();
    },
    beckon(who) {
      beckoned = who;
      paint();
    },
  };
  build();
  paint();
  return view;
}
