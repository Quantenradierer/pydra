/**
 * C2 "Zwei Schreiber, ein Kassenbuch" in the browser: the book on its lectern in the middle, the scribes (and later the
 * Ratsherren) with their wax tablets, all on the Zeitleiste (timeline-view.ts). Three games: replaying the autumn
 * (110, 80, 130, then all 20 orders), trying to break the Kämmerer's rules, and the Ratsherren. Rules in ledger.ts.
 */
import { h, svg } from '../dom.ts';
import type { PlayContext, PlayWidget } from './door.ts';
import { COUNCILLORS, council, ledger, num, overwrites, RIGHT, type Ledger, type Rule } from './ledger.ts';
import { isFinished, isWaiting, orderOf, pathTo, replay, schedules, type Run, type Scenario } from './timeline.ts';
import { createTimeline, type PersonLook, type TimelineView } from './timeline-view.ts';

const LETTERS = 'ABCD';

const LECTERN = `<svg class="ledger-lectern" viewBox="0 0 120 70" aria-hidden="true">
  <path class="ledger-wood" d="M52 34 h16 v28 h-16Z"/>
  <path class="ledger-wood" d="M34 64 h52 v5 h-52Z"/>
  <path class="ledger-wood-top" d="M18 34 L102 34 L94 22 L26 22Z"/>
  <g class="ledger-book-art">
    <path class="ledger-page" d="M30 21 Q45 14 60 20 L60 6 Q45 0 30 7Z"/>
    <path class="ledger-page" d="M90 21 Q75 14 60 20 L60 6 Q75 0 90 7Z"/>
    <path class="ledger-lines" d="M35 11 h20 M35 15 h18 M65 11 h20 M65 15 h16"/>
  </g>
</svg>`;

const names = (r: Run<Ledger>, who: readonly number[]) => who.map((w) => r.scenario.actors[w]!.name.replace('Ratsherr ', ''));
const and = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} und ${xs.at(-1)}`);

/**
 * The book on the lectern (or where it is now) and its number. When a scribe has just written over an entry he never
 * saw, the old number stays struck through beside the new one. With `judge`, a finished run gets a seal: right, or
 * how much is missing or too much.
 */
function bookCenter(r: Run<Ledger>, judge: boolean): Node {
  const s = r.state;
  const last = r.events.at(-1);
  const before = last ? replay(r.scenario, orderOf(r).slice(0, -1)).state : undefined;
  const lost = !!before && !!last && before.buch !== s.buch && overwrites(before, last.who);
  const away = s.holder !== undefined;
  const where = away
    ? `Das Pult ist leer: Das Buch ist bei ${r.scenario.actors[s.holder!]!.name}.`
    : s.readers.length > 0
      ? `${and(names(r, s.readers))} ${s.readers.length > 1 ? 'sehen' : 'sieht'} hinein.`
      : 'Das Buch liegt auf dem Pult.';
  const art = svg(LECTERN);
  art.classList.toggle('away', away);
  const diff = s.buch - RIGHT;
  const seal =
    judge && isFinished(r)
      ? h(
          'p',
          { class: `ledger-seal ${diff === 0 ? 'right' : 'wrong'}`, 'data-testid': 'ledger-seal' },
          diff === 0 ? 'Stimmt' : diff < 0 ? `Es fehlen ${num(-diff)} Taler` : `${num(diff)} Taler zu viel`,
        )
      : null;
  return h(
    'div',
    { class: `ledger-desk${lost ? ' lost' : ''}`, 'data-testid': 'ledger-desk' },
    art,
    h(
      'p',
      { class: 'ledger-book' },
      h('span', { class: 'sr-only' }, 'Im Kassenbuch: '),
      lost ? h('s', { class: 'ledger-old', 'data-testid': 'ledger-old', title: 'überschrieben' }, num(before!.buch)) : null,
      h('strong', { 'data-testid': 'ledger-value' }, num(s.buch)),
      h('span', { class: 'ledger-unit' }, ' Taler'),
    ),
    seal ? null : h('p', { class: 'ledger-where', 'data-testid': 'ledger-where' }, where),
    seal ? h('div', { class: 'ledger-judge' }, kaemmerer(diff === 0), seal) : null,
  );
}

/** The Kämmerer beside his seal: pleased when the book is right, grumpy when it is not. */
function kaemmerer(pleased: boolean): Node {
  const face = pleased
    ? '<path class="ledger-k-mouth" d="M16 21 Q20 25 24 21"/><path class="ledger-k-brow" d="M14 13.5 L18 13 M22 13 L26 13.5"/>'
    : '<path class="ledger-k-mouth" d="M16 23 Q20 19.5 24 23"/><path class="ledger-k-brow" d="M14 12 L18.5 14 M21.5 14 L26 12"/>';
  return svg(`<svg class="ledger-k ${pleased ? 'pleased' : 'grumpy'}" data-testid="ledger-kaemmerer" viewBox="0 0 40 40" aria-hidden="true">
  <path class="ledger-k-robe" d="M6 40 Q8 28 20 27 Q32 28 34 40Z"/>
  <path class="tl-chain" d="M13 30 Q20 37 27 30"/><circle class="tl-chain-coin" cx="20" cy="34.5" r="2"/>
  <g class="ledger-k-head">
    <circle class="tl-skin" cx="20" cy="17" r="9"/>
    <circle class="ledger-k-eye" cx="16.5" cy="16.5" r="1.2"/><circle class="ledger-k-eye" cx="23.5" cy="16.5" r="1.2"/>
    ${face}
    <path class="tl-hat" d="M10 10 Q20 2 30 10 L29 8 Q20 -1 11 8Z"/>
  </g>
</svg>`);
}

/** What a scribe or Ratsherr just did, for his figure: looks up at the book, writes into it, or scribbles on his tablet. */
function act(b: Run<Ledger>, a: Run<Ledger>): 'read' | 'write' | 'calc' | undefined {
  const who = a.events.at(-1)?.who;
  if (who === undefined) return undefined;
  if (a.state.buch !== b.state.buch) return 'write';
  if (a.state.reads.length > b.state.reads.length || (a.state.changing.includes(who) && !b.state.changing.includes(who))) return 'read';
  if (a.state.tafel[who] !== b.state.tafel[who]) return 'calc';
  return undefined;
}

/** Why somebody has to wait, said in a bubble when the player taps him anyway. */
function blocked(r: Run<Ledger>, who: number): string {
  const s = r.state;
  const [me] = names(r, [who]);
  if (s.holder !== undefined) return `Das Buch ist bei ${names(r, [s.holder])[0]}. ${me} setzt sich auf die Bank.`;
  if (s.readers.length > 0) return `${and(names(r, s.readers))} ${s.readers.length > 1 ? 'lesen' : 'liest'} gerade. ${me} wartet, bis keiner mehr liest.`;
  return `${me} muss warten.`;
}

/** A number flies from one place to another (the book to a tablet, a tablet to the book). */
function fly(text: string, from: Element | null, to: Element | null, warn: boolean) {
  if (!from || !to) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const chip = h('span', { class: `ledger-fly${warn ? ' warn' : ''}`, 'aria-hidden': 'true' }, text);
  chip.style.left = `${a.left + a.width / 2}px`;
  chip.style.top = `${a.top + a.height / 2}px`;
  document.body.append(chip);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const anim = chip.animate(
    [
      { transform: 'translate(-50%, -50%) scale(0.9)', opacity: 0.4 },
      { transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${dy * 0.5 - 24}px)) scale(1.25)`, opacity: 1, offset: 0.5 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1)`, opacity: 1 },
    ],
    { duration: 520, easing: 'ease-in-out' },
  );
  anim.onfinish = anim.oncancel = () => chip.remove();
}

/** After a turn: the number travels between the book and the tablet, and where it lands it bumps. */
function animateTurn(root: HTMLElement, prev: Run<Ledger>, r: Run<Ledger>) {
  const e = r.events.at(-1)!;
  const b = prev.state;
  const a = r.state;
  const value = root.querySelector('[data-testid="ledger-value"]');
  const holding = root.querySelector(`[data-testid="timeline-holding-${e.who}"] strong`) ?? root.querySelector(`[data-testid="timeline-holding-${e.who}"]`);
  const land = (el: Element | null, delay: number) => {
    // Grows up from its baseline and not too far, so a three-digit number does not run into "Taler" beside it.
    el?.animate([{ transform: 'scale(1)' }, { transform: 'translateY(-3px) scale(1.18)' }, { transform: 'scale(1)' }], { duration: 320, delay, easing: 'ease-out' });
  };
  if (a.buch !== b.buch) {
    fly(num(a.buch), holding, value, overwrites(b, e.who));
    land(value, 480);
  } else if (a.reads.length > b.reads.length || (a.changing.includes(e.who) && !b.changing.includes(e.who))) {
    fly(num(b.buch), value, holding, false);
    land(holding, 480);
  } else if (a.tafel[e.who] !== b.tafel[e.who]) land(holding, 0);
}

/** A person's wax tablet (a scribe) or what he has read (a Ratsherr). */
function tablet(r: Run<Ledger>, who: number, councillors: readonly number[] = []): Node {
  const s = r.state;
  const v = s.tafel[who];
  if (councillors.includes(who)) {
    const read = s.reads.filter((x) => x.who === who).at(-1);
    return h('p', { class: `ledger-tablet${read?.stale ? ' stale' : ''}` }, read ? `Gelesen: ${num(read.value)}` : 'Noch nichts gelesen');
  }
  return h(
    'p',
    { class: 'ledger-tablet' },
    'Tafel: ',
    h('strong', {}, v === undefined ? 'leer' : num(v)),
    s.holder === who ? h('span', { class: 'ledger-has-book' }, 'hat das Buch') : null,
  );
}

const SCRIBES: PersonLook[] = [
  { robe: '#3f6fb0', hat: 'cap' },
  { robe: '#3d8a5a', hat: 'cap' },
];
const COUNCIL_LOOKS: PersonLook[] = [SCRIBES[1]!, { robe: '#a33b3b', hat: 'tall', chain: true }, { robe: '#7a4fa0', hat: 'tall', chain: true }];

interface LedgerOptions {
  councillors?: readonly number[];
  onBlocked?: (r: Run<Ledger>, who: number) => void;
  /** Red buttons for steps that write over an entry (not in Schritt 1, where that would give Aufgabe 2 away). */
  warn?: boolean;
}

function ledgerTimeline(
  ctx: PlayContext,
  scenario: Scenario<Ledger>,
  onChange: (r: Run<Ledger>) => void,
  { councillors = [], onBlocked, warn = true }: LedgerOptions = {},
): TimelineView<Ledger> {
  let prev: Run<Ledger> | undefined;
  const tl: TimelineView<Ledger> = createTimeline({
    scenario,
    // Arnold and Berthold together should end at 110; with the Ratsherren only Berthold books.
    center: (r) => bookCenter(r, councillors.length === 0),
    holding: (r, who) => tablet(r, who, councillors),
    look: (who) => (councillors.length ? COUNCIL_LOOKS : SCRIBES)[who]!,
    blocked,
    warn,
    ...(ctx.reducedMotion ? {} : { act }),
    onChange: (r) => {
      if (!ctx.reducedMotion && prev && r.scenario === prev.scenario && r.events.length === prev.events.length + 1) animateTurn(tl.root, prev, r);
      prev = r;
      onChange(r);
    },
    ...(onBlocked ? { onBlocked } : {}),
  });
  return tl;
}

/** A paragraph box that shows what just happened (hidden while empty). */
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

/**
 * The scholar's third level of help: he points at whoever goes next on a way to `goal` (and, at the very start, makes
 * the first step himself). If there is no way any more from here, he says so; if there is none at all, too.
 */
function scholar(tl: TimelineView<Ledger>, note: HTMLElement) {
  let on = false;
  let goal: ((r: Run<Ledger>) => boolean) | undefined;
  let none = '';
  let atGoal: ((r: Run<Ledger>) => number | undefined) | undefined;
  const update = () => {
    if (!on) return;
    if (!goal) {
      tl.point(undefined);
      note.textContent = none;
      note.hidden = none === '';
      return;
    }
    const path = pathTo(tl.run(), goal);
    tl.point(path?.length ? path[0] : path ? atGoal?.(tl.run()) : undefined);
    note.textContent = path ? '' : 'Der Hofgelehrte schüttelt den Kopf: Von hier aus wird das nichts mehr. Fang von vorn an.';
    note.hidden = !!path;
  };
  return {
    update,
    /** What to show the way to now; undefined with a note when there is no way. */
    aim(g: ((r: Run<Ledger>) => boolean) | undefined, noWay = '', then?: (r: Run<Ledger>) => number | undefined) {
      goal = g;
      none = noWay;
      atGoal = then;
      update();
    },
    show() {
      on = true;
      if (goal) {
        if (!pathTo(tl.run(), goal)) tl.reset();
        const path = pathTo(tl.run(), goal);
        if (path?.length && tl.run().events.length === 0) tl.go(path[0]!);
      }
      update();
    },
    stop() {
      tl.point(undefined);
      note.hidden = true;
    },
  };
}

const helpNote = () => h('p', { class: 'ledger-scholar', 'data-testid': 'ledger-scholar', hidden: true });

/** A row of choices, styled like the frame's. */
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

// ------------------------------------------------------------------ Schritt 1: Nachspielen

interface Task {
  goal: number;
  text: string;
  won: string;
}

const TASKS: Task[] = [
  { goal: 110, text: 'Lass erst Arnold ganz fertig werden, dann Berthold.', won: 'Das Buch zeigt 110: 100 und 30 Zoll, weniger 20 für die Fackeln. So sollte es sein.' },
  { goal: 80, text: 'Bring das Buch auf 80, wie im Herbst.', won: '80, wie im Herbst. Arnolds 30 Taler sind weg, obwohl jeder richtig gerechnet hat.' },
  { goal: 130, text: 'Und jetzt auf 130. Diesmal fehlen die Fackeln.', won: '130. Jetzt fehlen die 20 Taler für die Fackeln, und keiner hat etwas eingesteckt.' },
];

/** Every order of the six steps, grouped by what the book says at the end; tapping one plays it in the Zeitleiste. */
function overview(ctx: PlayContext, tl: TimelineView<Ledger>, scenario: Scenario<Ledger>): HTMLElement {
  const ends = schedules(scenario).filter((e) => e.end === 'finished');
  const groups = new Map<number, number[][]>();
  for (const e of ends) groups.set(e.run.state.buch, [...(groups.get(e.run.state.buch) ?? []), e.order]);
  const values = [...groups.keys()].sort((a, b) => (a === RIGHT ? -1 : b === RIGHT ? 1 : a - b));
  const initials = (order: number[]) => order.map((w) => scenario.actors[w]!.name[0]).join(' ');
  const count = (n: number) => (n === 1 ? '1 Reihenfolge' : `${n} Reihenfolgen`);
  const buttons: HTMLButtonElement[] = [];
  const play = (b: HTMLButtonElement, order: number[]) => {
    for (const x of buttons) x.classList.toggle('playing', x === b);
    tl.replay(order, ctx.reducedMotion ? undefined : 420);
  };
  return h(
    'div',
    { class: 'ledger-overview', 'data-testid': 'ledger-overview' },
    h(
      'p',
      {},
      `Es gibt ${ends.length} Reihenfolgen für die sechs Schritte. ` +
        values.map((v, i) => `${i === 0 ? 'Nur ' : ''}${groups.get(v)!.length} ergeben ${num(v)}`).join(', ') +
        '. Tippe eine an, dann spielt sie sich oben ab.',
    ),
    ...values.map((v) =>
      h(
        'div',
        { class: `ledger-group${v === RIGHT ? ' right' : ''}` },
        h('h4', {}, `${num(v)} Taler: ${count(groups.get(v)!.length)}`),
        h(
          'div',
          { class: 'ledger-orders' },
          ...groups.get(v)!.map((order, i) => {
            const b = h(
              'button',
              {
                type: 'button',
                class: 'ledger-order',
                'data-testid': `ledger-order-${v}-${i}`,
                'aria-label': order.map((w) => scenario.actors[w]!.name).join(', '),
              },
              ...order.map((w) => h('span', { class: `ledger-initial ledger-initial-${w}` }, scenario.actors[w]!.name[0]!)),
            );
            b.title = initials(order);
            b.addEventListener('click', () => play(b, order));
            buttons.push(b);
            return b;
          }),
        ),
      ),
    ),
  );
}

/** A secondary button that brings the choices back into view. */
function backToChoices(choices: HTMLElement, ctx: PlayContext, testId: string, text: string) {
  const b = h('button', { type: 'button', class: 'ledger-rechoose', 'data-testid': testId, hidden: true }, text);
  b.addEventListener('click', () => {
    choices.scrollIntoView({ block: 'center', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
    (choices.querySelector('button:not(:disabled)') as HTMLButtonElement | null)?.focus({ preventScroll: true });
  });
  return b;
}

/** Schritt 1: the player is chance; three tasks (110, 80, 130), then the overview of all 20 orders. */
export function replayGame(ctx: PlayContext): PlayWidget {
  const scenario = ledger('none');
  let task = 0;
  let phase: 'task' | 'solved' | 'overview' = 'task';
  const taskLine = h('p', { class: 'ledger-task', 'data-testid': 'ledger-task' });
  const after = sceneBox('ledger-after');
  const note = helpNote();
  const nextTask = h('button', { type: 'button', class: 'primary', 'data-testid': 'ledger-next-task', hidden: true }, 'Nächste Aufgabe');
  const tl = ledgerTimeline(
    ctx,
    scenario,
    (r) => {
      if (phase === 'overview') return;
      if (r.events.length === 0) {
        phase = 'task';
        after.show();
      } else if (isFinished(r) && phase === 'task') {
        const t = TASKS[task]!;
        if (r.state.buch === t.goal) {
          phase = 'solved';
          tl.freeze(true);
          after.show(t.won);
          nextTask.hidden = false;
          nextTask.textContent = task < TASKS.length - 1 ? 'Nächste Aufgabe' : 'Alle Reihenfolgen ansehen';
          nextTask.focus({ preventScroll: true });
        } else {
          after.show(`Das Buch zeigt ${num(r.state.buch)}, nicht ${num(t.goal)}. Tippe auf „Von vorn“ und versuch es noch einmal.`);
        }
      }
      help.update();
    },
    { warn: false },
  );
  const help = scholar(tl, note);
  const aim = () => help.aim((r) => isFinished(r) && r.state.buch === TASKS[task]!.goal);
  const showTask = () => {
    taskLine.replaceChildren(h('strong', {}, `Aufgabe ${task + 1} von ${TASKS.length}: `), TASKS[task]!.text);
    nextTask.hidden = true;
    after.show();
    aim();
    tl.reset();
  };
  const overviewBox = h('div', { hidden: true });
  nextTask.addEventListener('click', () => {
    if (task < TASKS.length - 1) {
      task++;
      showTask();
      taskLine.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
      return;
    }
    phase = 'overview';
    nextTask.hidden = true;
    taskLine.replaceChildren('Alle Möglichkeiten auf einen Blick:');
    after.show();
    help.aim(undefined);
    help.stop();
    overviewBox.hidden = false;
    overviewBox.replaceChildren(overview(ctx, tl, scenario));
    tl.reset();
    ctx.done();
  });
  tl.slot.append(note, after.el, nextTask, overviewBox);
  const root = h('div', { class: 'ledger-game' }, taskLine, tl.root);
  showTask();
  return {
    root,
    showHelp(level) {
      if (level === 3 && phase !== 'overview') help.show();
    },
  };
}

// ------------------------------------------------------------------ Schritt 3: Eine Regel finden

interface RuleOption {
  rule: Rule;
  text: string;
  /** What the Kämmerer says when the player picks it. */
  picked: string;
}

export const RULES: readonly RuleOption[] = [
  {
    rule: 'quick',
    text: 'Schneller rechnen: Wer abliest, rechnet gleich am Pult im Kopf.',
    picked: '„Rechnet schneller“, sagt der Kämmerer, „dann kommt keiner dazwischen.“ Das Kärtchen „Rechnen“ ist weg: Abgelesen und gerechnet wird in einem Augenblick.',
  },
  {
    rule: 'check',
    text: 'Vor dem Eintragen noch einmal nachsehen, ob der Stand noch stimmt. Wenn nicht, von vorn.',
    picked: '„Wer einträgt, schaut vorher noch einmal ins Buch“, sagt der Kämmerer. „Steht da nicht mehr, was er abgelesen hat, fängt er von vorn an.“ Jeder hat jetzt ein viertes Kärtchen: Nachsehen.',
  },
  {
    rule: 'lock',
    text: 'Wer den Stand abliest, nimmt das Buch mit in seine Kammer und bringt es erst zurück, wenn er eingetragen hat.',
    picked: '„Das Buch geht nur mit einem Schreiber vom Pult“, sagt der Kämmerer, „und kommt erst zurück, wenn er eingetragen hat. Wer es nicht vorfindet, setzt sich auf die Bank und wartet.“',
  },
];

const BROKEN: Record<Exclude<Rule, 'none' | 'lock'>, (v: number) => string> = {
  quick: (v) => `Das Buch zeigt ${num(v)}. Es reicht, dass beide ablesen, bevor einer einträgt. Wie schnell sie rechnen, ist egal.`,
  check: (v) => `Das Buch zeigt ${num(v)}. Beim Nachsehen stimmte noch alles. Aber zwischen Nachsehen und Eintragen passt ein anderer hinein.`,
};

/** Schritt 3: the player picks one of the Kämmerer's rules and tries to get the book wrong again. */
export function ruleGame(ctx: PlayContext): PlayWidget {
  let current: RuleOption | undefined;
  let solved = false;
  const tried = new Set<Rule>();
  const picked = sceneBox('ledger-rule-scene');
  const after = sceneBox('ledger-after');
  const note = helpNote();
  const tl = ledgerTimeline(ctx, ledger('none'), (r) => {
    rechoose.hidden = true;
    if (current && isFinished(r)) {
      if (current.rule === 'lock') {
        if (!solved) {
          solved = true;
          for (const b of choices.buttons) b.disabled = true;
          ctx.done();
        }
        const orders = schedules(ledger('lock')).length;
        after.show(
          `Das Buch zeigt ${num(r.state.buch)}. Wer das Buch nicht vorfand, hat auf der Bank gewartet.`,
          `Probier ruhig weiter: Mit dieser Regel gibt es nur noch ${orders} Reihenfolgen, und beide ergeben ${num(RIGHT)}.`,
        );
      } else if (r.state.buch !== RIGHT) {
        tried.add(current.rule);
        tl.freeze(true);
        const k = RULES.indexOf(current);
        choices.buttons[k]!.classList.remove('picked');
        choices.buttons[k]!.classList.add('tried');
        for (const [i, b] of choices.buttons.entries()) b.disabled = tried.has(RULES[i]!.rule);
        after.show(BROKEN[current.rule as 'quick' | 'check'](r.state.buch), 'Der Kämmerer seufzt. Wähle eine andere Regel.');
        rechoose.hidden = false;
        help.aim(undefined, 'Wähle zuerst eine neue Regel.');
      } else {
        after.show(`Das Buch zeigt ${num(r.state.buch)}. Diesmal ging es gut. Tippe auf „Von vorn“ und versuch, es falsch zu bekommen.`);
      }
    } else if (r.events.length === 0) after.show();
    help.update();
  });
  tl.root.hidden = true;
  const help = scholar(tl, note);
  help.aim(undefined, 'Wähle zuerst eine Regel.');
  const choices = choiceRow(
    RULES.map((o) => o.text),
    'ledger-rule',
    (k) => {
      current = RULES[k]!;
      for (const [i, b] of choices.buttons.entries()) {
        b.classList.toggle('picked', i === k);
        b.disabled = true;
      }
      picked.show(
        current.picked,
        h('strong', {}, current.rule === 'lock' ? 'Versuch, das Buch trotzdem falsch zu bekommen: 80 oder 130.' : 'Versuch, das Buch wieder falsch zu bekommen: 80 oder 130.'),
      );
      after.show();
      tl.root.hidden = false;
      tl.reset(ledger(current.rule));
      if (current.rule === 'lock') help.aim(undefined, 'Der Hofgelehrte sucht lange und schüttelt dann den Kopf: Mit dieser Regel gibt es keinen Weg zu 80 oder 130.');
      else help.aim((r) => isFinished(r) && r.state.buch !== RIGHT);
    },
  );
  const rechoose = backToChoices(choices.el, ctx, 'ledger-rechoose', 'Andere Regel wählen');
  tl.slot.append(note, after.el, rechoose);
  const root = h('div', { class: 'ledger-game' }, choices.el, picked.el, tl.root);
  return {
    root,
    showHelp(level) {
      if (level === 3) help.show();
    },
  };
}

// ------------------------------------------------------------------ Schritt 4: Neue Lage

interface CouncilOption {
  access: 'none' | 'free' | 'rw';
  text: string;
  picked: string;
}

export const COUNCIL_RULES: readonly CouncilOption[] = [
  {
    access: 'none',
    text: 'Die Ratsherren dürfen gar nicht mehr nachsehen.',
    picked: 'Die Schlange ist weg. Aber in der Ratssitzung fragt der Bürgermeister: „Reicht das Geld für einen neuen Brunnen?“ Keiner weiß es. Der Rat weiß nicht mehr, was er ausgeben kann.',
  },
  {
    access: 'free',
    text: 'Die Ratsherren dürfen hineinsehen, wann sie wollen, auch wenn ein Schreiber das Buch hat.',
    picked: 'Die Ratsherren dürfen jetzt jederzeit hineinsehen, auch in Bertholds Kammer. Probier, ob dabei etwas schiefgehen kann.',
  },
  {
    access: 'rw',
    text: 'Wer nur liest, darf gleichzeitig mit anderen Lesern hineinsehen. Ein Schreiber bekommt das Buch nur, wenn keiner liest, und solange er es hat, liest keiner.',
    picked: 'Lesen dürfen viele zugleich, schreiben nur einer allein. Probier es mit beiden Ratsherren und Berthold.',
  },
];

/** A Ratsherr waits on the bench while the other Ratsherr has the book: the queue. */
const queue = (r: Run<Ledger>) => COUNCILLORS.some((w) => isWaiting(r, w) && r.state.holder !== undefined && (COUNCILLORS as readonly number[]).includes(r.state.holder));

/** The Ratsherr who has to wait for the other one. */
const queued = (r: Run<Ledger>) => COUNCILLORS.find((w) => isWaiting(r, w));

/** A Ratsherr read while Berthold was changing the stand, and Berthold has written since. */
const staleRead = (r: Run<Ledger>) => r.state.changing.length === 0 && r.state.reads.some((x) => x.stale);

/**
 * Schritt 4: with the book rule the Ratsherren queue up (once the player has sent the second one to the empty
 * lectern); the player picks a new rule and tries it.
 */
export function councilGame(ctx: PlayContext): PlayWidget {
  let phase: 'queue' | 'choose' | 'try' = 'queue';
  let current: CouncilOption | undefined;
  let solved = false;
  const tried = new Set<string>();
  const taskLine = h('p', { class: 'ledger-task', 'data-testid': 'ledger-task' });
  const queueScene = sceneBox('ledger-queue');
  const picked = sceneBox('ledger-rule-scene');
  const after = sceneBox('ledger-after');
  const note = helpNote();
  const tl = ledgerTimeline(
    ctx,
    council('lock'),
    (r) => {
      rechoose.hidden = true;
      if (phase === 'queue') {
        if (isFinished(r)) {
          after.show('Diesmal musste kein Ratsherr warten, weil der eine schon fertig war, als der andere kam. Tippe auf „Von vorn“ und tippe auf Lambert, solange Gotthard das Buch noch hat.');
        } else if (r.events.length === 0) after.show();
      } else if (phase === 'try' && current) {
        if (current.access === 'free' && staleRead(r)) {
          const read = r.state.reads.find((x) => x.stale)!;
          const [who] = names(r, [read.who]);
          tried.add(current.access);
          tl.freeze(true);
          markTried();
          after.show(
            `${who} hat ${num(read.value)} Taler gelesen, während Berthold noch rechnete, und dem Brunnenbauer 90 Taler versprochen. Eine Stunde später stehen ${num(r.state.buch)} im Buch.`,
            'Wähle eine andere Regel.',
          );
          rechoose.hidden = false;
          help.aim(undefined, 'Wähle zuerst eine neue Regel.');
        } else if (isFinished(r)) {
          if (current.access === 'rw') {
            const together = r.state.mostReaders >= 2;
            after.show(
              together ? 'Gotthard und Lambert haben zusammen hineingesehen, und keiner musste warten.' : 'Die Ratsherren haben nacheinander hineingesehen; sie hätten auch zusammen gedurft.',
              'Keiner hat einen Stand gelesen, der gerade geändert wurde. Die Schlange ist weg, und die Ratssitzung beginnt pünktlich.',
            );
            if (!solved) {
              solved = true;
              for (const b of choices.buttons) b.disabled = true;
              ctx.done();
            }
          } else after.show('Diesmal ging es gut. Tippe auf „Von vorn“: Lass einen Ratsherrn hineinsehen, während Berthold das Buch hat.');
        } else if (r.events.length === 0) after.show();
      }
      help.update();
    },
    {
      councillors: [...COUNCILLORS],
      onBlocked: (r, who) => {
        // The second Ratsherr finds the lectern empty and sits down: the queue. Let him sit a moment, then the council.
        if (phase !== 'queue' || !queue(r) || !(COUNCILLORS as readonly number[]).includes(who)) return;
        phase = 'choose';
        tl.freeze(true);
        help.aim(undefined, 'Wähle zuerst eine Regel.');
        const [waiting] = names(r, [who]);
        const [holder] = names(r, [r.state.holder!]);
        const convene = () => {
          queueScene.show(`${waiting} muss auf die Bank, bis ${holder} das Buch zurückbringt. Vor der Kammer bildet sich eine Schlange, und die Ratssitzung beginnt eine Stunde zu spät.`);
          taskLine.replaceChildren('Der Rat bittet dich um eine bessere Regel. Was schlägst du vor?');
          choices.el.hidden = false;
          taskLine.scrollIntoView({ block: 'start', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
        };
        if (ctx.reducedMotion) convene();
        else setTimeout(convene, 1600);
      },
    },
  );
  const help = scholar(tl, note);
  help.aim(queue, '', queued);
  const markTried = () => {
    choices.buttons.forEach((b, i) => {
      const t = tried.has(COUNCIL_RULES[i]!.access);
      b.classList.toggle('tried', t);
      if (t) b.classList.remove('picked');
      b.disabled = t;
    });
  };
  const choices = choiceRow(
    COUNCIL_RULES.map((o) => o.text),
    'ledger-council',
    (k) => {
      current = COUNCIL_RULES[k]!;
      choices.buttons.forEach((b, i) => {
        b.classList.toggle('picked', i === k);
        b.disabled = true;
      });
      queueScene.show();
      picked.show(current.picked);
      after.show();
      if (current.access === 'none') {
        tried.add('none');
        markTried();
        tl.root.hidden = true;
        picked.show(current.picked, 'Wähle eine andere Regel.');
        return;
      }
      phase = 'try';
      tl.root.hidden = false;
      taskLine.replaceChildren(current.access === 'free' ? 'Lass die Ratsherren hineinsehen, wann du willst.' : 'Lass die Ratsherren und Berthold ans Buch, in welcher Reihenfolge du willst.');
      tl.reset(council(current.access));
      if (current.access === 'free') help.aim(staleRead);
      else help.aim(undefined, 'Der Hofgelehrte sucht lange und schüttelt dann den Kopf: Mit dieser Regel liest keiner einen Stand, der gerade geändert wird.');
    },
  );
  choices.el.hidden = true;
  const rechoose = backToChoices(choices.el, ctx, 'ledger-rechoose', 'Andere Regel wählen');
  tl.slot.append(note, after.el, rechoose);
  taskLine.replaceChildren('Mit der Buch-Regel: Lass Ratsherrn Gotthard nachsehen und gleich danach Ratsherrn Lambert.');
  const root = h('div', { class: 'ledger-game' }, taskLine, queueScene.el, choices.el, picked.el, tl.root);
  return {
    root,
    showHelp(level) {
      if (level === 3) help.show();
    },
  };
}
