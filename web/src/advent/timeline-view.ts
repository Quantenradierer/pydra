/**
 * The Zeitleiste in the browser (rules in timeline.ts): the shared thing in the middle (drawn by the door), the people
 * side by side, each with a "Weiter" button and his cards (the next one marked, the Python small underneath); who
 * must wait sits on the bench with an hourglass over his head and his button is grey. Below grows the timeline of
 * what happened, as a list or as a program, and "Von vorn" starts again. Used by C2 (and later C1).
 */
import { h, svg } from '../dom.ts';
import { canGo, go, isDone, isWaiting, newRun, replay, type Run, type Scenario } from './timeline.ts';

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
    <circle class="tl-skin" cx="30" cy="13" r="7"/>
    ${HATS[look.hat]}
  </g>
  <g class="tl-hourglass"><path d="M24 -3 H36 L30 4 L36 11 H24 L30 4Z"/><path class="tl-sand" d="M27 9.5 H33 L30 6.5Z"/></g>
</svg>`;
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
}

export interface TimelineView<S> {
  root: HTMLElement;
  run(): Run<S>;
  /** Starts again from the beginning, with another scenario if given. */
  reset(scenario?: Scenario<S>): void;
  /** One turn, as if the player had pressed that person's "Weiter". */
  go(who: number): void;
  /** Starts again and plays this order of turns. */
  replay(order: readonly number[]): void;
  /** No more turns until the next reset (a task is solved); "Von vorn" still works. */
  freeze(on: boolean): void;
  /** The scholar points at this person's "Weiter" (undefined: nowhere). */
  point(who: number | undefined): void;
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
  let asProgram = false;

  const center = h('div', { class: 'tl-center', 'data-testid': 'timeline-center' });
  const people = h('div', { class: 'tl-people' });
  const log = h('ol', { class: 'tl-log', 'data-testid': 'timeline-log', 'aria-label': 'Zeitleiste', 'aria-live': 'polite' });
  const program = h('pre', { class: 'tl-program', 'data-testid': 'timeline-program', hidden: true });
  const reset = h('button', { type: 'button', class: 'tl-reset', 'data-testid': 'timeline-reset' }, 'Von vorn');
  const toggle = h('button', { type: 'button', class: 'tl-toggle', 'data-testid': 'timeline-program-toggle', 'aria-pressed': 'false' }, 'Als Programm zeigen');
  const root = h(
    'div',
    { class: 'tl', 'data-testid': 'timeline' },
    center,
    people,
    h('div', { class: 'tl-bottom' }, h('div', { class: 'tl-controls' }, h('h3', {}, 'Zeitleiste'), toggle, reset), log, program),
  );

  let columns: { col: HTMLElement; button: HTMLButtonElement; holding: HTMLElement; cards: HTMLLIElement[] }[] = [];

  function build() {
    const sc = run.scenario;
    columns = sc.actors.map((actor, who) => {
      const look = o.look?.(who, sc) ?? LOOKS[who % LOOKS.length]!;
      const button = h('button', { type: 'button', class: 'tl-go', 'data-testid': `timeline-go-${who}`, 'aria-label': `Weiter mit ${actor.name}` }, 'Weiter');
      button.addEventListener('click', () => step(who));
      const holding = h('div', { class: 'tl-holding', 'data-testid': `timeline-holding-${who}` });
      const cards = actor.cards.map((c) =>
        h('li', { class: 'tl-card' }, h('span', { class: 'tl-card-label' }, c.label), c.python ? h('code', { class: 'tl-py' }, c.python) : null),
      );
      const col = h(
        'section',
        { class: 'tl-actor', 'data-testid': `timeline-actor-${who}`, 'aria-label': actor.name },
        h('div', { class: 'tl-figure' }, svg(personSvg(look))),
        h('h3', { class: 'tl-name' }, actor.name),
        holding,
        button,
        h('ol', { class: 'tl-cards', 'aria-label': `Kärtchen von ${actor.name}` }, ...cards),
      );
      return { col, button, holding, cards };
    });
    people.style.setProperty('--tl-people', String(columns.length));
    people.replaceChildren(...columns.map((c) => c.col));
  }

  function paint() {
    center.replaceChildren(o.center(run));
    columns.forEach((c, who) => {
      const done = isDone(run, who);
      const waiting = isWaiting(run, who);
      c.col.dataset.state = done ? 'done' : waiting ? 'waiting' : 'ready';
      c.button.disabled = frozen || !canGo(run, who);
      c.button.textContent = done ? 'Fertig' : waiting ? 'Wartet' : 'Weiter';
      c.button.classList.toggle('pointed', pointed === who && !c.button.disabled);
      c.button.toggleAttribute('data-pointed', pointed === who && !c.button.disabled);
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
        ? [h('li', { class: 'tl-empty' }, 'Noch ist nichts geschehen. Tippe bei jemandem auf „Weiter“.')]
        : run.events.map((e) => h('li', { class: `tl-ev tl-ev-${e.who}` }, e.text))),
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
    run = next;
    changed();
    const b = columns[who]?.button;
    if (b?.disabled) (columns.find((c) => !c.button.disabled)?.button ?? reset).focus({ preventScroll: true });
  }

  reset.addEventListener('click', () => view.reset());
  toggle.addEventListener('click', () => {
    asProgram = !asProgram;
    toggle.setAttribute('aria-pressed', String(asProgram));
    toggle.textContent = asProgram ? 'Als Liste zeigen' : 'Als Programm zeigen';
    paint();
  });

  const view: TimelineView<S> = {
    root,
    run: () => run,
    reset(scenario) {
      const rebuild = scenario !== undefined && scenario !== run.scenario;
      run = newRun(scenario ?? run.scenario);
      frozen = false;
      if (rebuild) build();
      changed();
    },
    go: step,
    replay(order) {
      run = replay(run.scenario, order);
      frozen = false;
      changed();
    },
    freeze(on) {
      frozen = on;
      paint();
    },
    point(who) {
      pointed = who;
      paint();
    },
  };
  build();
  paint();
  return view;
}
