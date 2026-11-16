/**
 * S3 "Das Schnappschloss" in the browser, on the Karte des Reiches (realm-view.ts); rules in padlock.ts.
 *
 * - travelGame (Schritt 1): pick how the reports travel, then the months pass ("Ein Monat vergeht", or "Bis August",
 *   which halts once at the month it first goes wrong): messengers walk, and where a robber stops one a bubble says
 *   what he got ("Zu!", "Offen!", "Abdruck!"); the count of read reports above the map goes up the moment it happens.
 *   While the months run, the choices step aside so map, buttons and the month's news fit one phone screen. After a
 *   wrong choice "Noch einmal langsam" replays the moment it went wrong, and the player picks again.
 * - basketGame (Schritt 2): the robber with a basket of open snap locks and a locked chest; each try is played out
 *   (the lock to the chest and back, a lock clicks shut and drops, the basket tipped out), he grumbles in a bubble,
 *   and in the end the basket flies into the river.
 * - giftGame (Schritt 3, Neue Lage): which lock goes on Albrecht's chest for Bertram; the trips walk on the zoomed map
 *   above the choices, with bubbles at the Furt and where the chest arrives.
 * - Help level 3 in steps 1 and 3: the smith shows the snap lock, and the right choice is pointed at.
 */
import { h, svg } from '../dom.ts';
import type { PlayContext, PlayWidget } from './door.ts';
import {
  firstMishap,
  giftPlan,
  keeps,
  MONTHS,
  nameOf,
  newBasket,
  readSoFar,
  ROBBER_NAME,
  ROBBERS,
  simulate,
  tryBasket,
  VERDICT,
  type BasketAction,
  type Cargo,
  type Gift,
  type Loot,
  type Month,
  type Phase,
  type Robber,
  type Strategy,
  type Trip,
} from './padlock.ts';
import { KINGDOM, routeUntil } from './realm.ts';
import { carryIcon, createRealmMap, type Bubble, type CarryLook, type Figure, type Walker } from './realm-view.ts';

const LETTERS = 'ABCD';
const SPEED = { normal: 2600, slow: 6500 };
/** The pause between two months when they run on their own ("Bis August"). */
const BETWEEN = 700;

/** Where each robber stands, beside his place. */
const ROBBER_SPOT: Record<Robber, { dx: number; dy: number }> = {
  dunkelwald: { dx: 2, dy: 4 },
  tannenwald: { dx: 2, dy: 4 },
  furt: { dx: -22, dy: -4 },
};
/** A bubble over a robber's head. */
const over = (r: Robber, text: string, mood?: Bubble['mood']): Bubble => ({
  text,
  mood,
  dx: ROBBER_SPOT[r].dx,
  dy: ROBBER_SPOT[r].dy - 18,
  ...(mood ? {} : { weak: true }),
});

const scrollTo = (el: Element, ctx: PlayContext) => el.scrollIntoView?.({ block: 'start', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });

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
    point(k: number | undefined) {
      buttons.forEach((b, i) => {
        b.classList.toggle('pointed', i === k);
        b.toggleAttribute('data-pointed', i === k);
      });
    },
  };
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

/** What the robber says the moment he has stopped a messenger. */
function sayOf(t: Trip): Bubble | undefined {
  if (t.walker === 'thief') return over('dunkelwald', t.cargo === 'key' ? 'Ein Schlüssel!' : 'Nur Schlösser?', t.cargo === 'key' ? 'bad' : undefined);
  const stop = t.stop;
  if (!stop) return undefined;
  const say: Record<NonNullable<Trip['stop']>['outcome'], Bubble> = {
    kept: over(stop.at, t.cargo === 'basket' ? 'Nur Schlösser?' : 'Zu! Mist.'),
    read: over(stop.at, 'Offen!', 'bad'),
    looked: over(stop.at, 'Zu.'),
    copied: over(stop.at, 'Abdruck!', 'bad'),
    'driven-off': over(stop.at, 'Au! Weg hier!', 'good'),
  };
  return say[stop.outcome];
}

/** A trip as it walks on the map. `cut`: stop him at his robber and keep him standing there (the slow replay). */
function walkerOf(t: Trip, cut = false, onStop?: () => void): Walker {
  const stop = t.stop;
  const at: CarryLook = stop?.outcome === 'read' ? 'chest-open' : t.cargo;
  const say = sayOf(t);
  if (t.walker === 'thief') return { route: t.route, carry: t.cargo, look: 'thief', vanish: !cut, pause: { at: t.route.at(-1)!, say }, ...(onStop ? { onStop } : {}) };
  if (!stop) return { route: t.route, carry: t.cargo, look: t.walker, vanish: true };
  const route = cut ? routeUntil(t.route, stop.at) : t.route;
  const ends = route.at(-1) === stop.at;
  return {
    route,
    carry: t.cargo,
    look: t.walker,
    pause: { at: stop.at, carry: at, ...(say ? { say } : {}) },
    ...(ends ? { arrive: at } : {}),
    vanish: !cut,
    ...(onStop ? { onStop } : {}),
  };
}

// ------------------------------------------------------------------ the smith (help level 3)

const LOCK = (shut: boolean) => `<svg class="s3-lock-art" viewBox="0 0 60 70" aria-hidden="true">
  <path class="s3-shackle" d="${shut ? 'M18 34 V20 a12 12 0 0 1 24 0 V34' : 'M18 34 V14 a12 12 0 0 1 24 0 V18'}"/>
  <rect class="s3-lock-body" x="10" y="32" width="40" height="32" rx="5"/>
  <circle class="s3-keyhole" cx="30" cy="45" r="4"/><path class="s3-keyhole" d="M28 47 h4 l1 9 h-6Z"/>
</svg>`;

/** The smith shows the snap lock: press it shut, then only the king's key opens it. */
function smithy(): HTMLElement {
  let shut = false;
  const art = h('div', { class: 's3-lock', 'data-testid': 's3-smith-lock', 'data-shut': 'false' });
  const say = h('p', { 'aria-live': 'polite' }, '„Hier, Hofgelehrter“, sagt der Schmied und hält dir ein offenes Schloss hin. „Drück es zu.“');
  const press = h('button', { type: 'button', 'data-testid': 's3-smith-press' }, 'Zudrücken');
  const open = h('button', { type: 'button', 'data-testid': 's3-smith-open', hidden: true }, 'Mit dem Schlüssel des Königs öffnen');
  const paint = () => {
    art.replaceChildren(svg(LOCK(shut)));
    art.dataset.shut = String(shut);
  };
  press.addEventListener('click', () => {
    shut = true;
    paint();
    press.hidden = true;
    open.hidden = false;
    say.textContent = 'Klick. Das Schloss ist eingerastet. Du zerrst am Bügel, aber ohne Schlüssel geht es nicht mehr auf, auch für dich nicht.';
  });
  open.addEventListener('click', () => {
    shut = false;
    paint();
    open.hidden = true;
    say.textContent =
      '„Den einzigen Schlüssel behält der König“, sagt der Schmied und schließt auf. „Der muss nie verreisen. Verschicken muss man nur offene Schlösser, und damit kann ein Räuber nichts öffnen.“';
  });
  paint();
  return h('section', { class: 's3-smithy', 'data-testid': 's3-smithy', 'aria-label': 'Beim Schmied' }, h('h3', {}, 'Beim Schmied'), h('div', { class: 's3-smithy-row' }, art, say), h('div', { class: 's3-row' }, press, open));
}

// ------------------------------------------------------------------ the robbers, their sacks and the board

const LOOT_LOOK: Record<Loot['kind'], (l: Loot) => CarryLook | 'wax'> = {
  chest: (l) => (l.read ? 'chest-open' : 'chest'),
  key: () => 'key',
  wax: () => 'wax',
  basket: () => 'basket',
};
const LOOT_TITLE: Record<Loot['kind'], (l: Loot) => string> = {
  chest: (l) => `Truhe von ${nameOf(l.of)}${l.read ? ', geöffnet' : ', verschlossen'}`,
  key: (l) => `Schlüssel aus ${nameOf(l.of)}`,
  wax: (l) => `Wachsabdruck von ${nameOf(l.of)}s Schlüssel`,
  basket: (l) => `Korb offener Schlösser für ${nameOf(l.of)}`,
};

function robberFigures(counts: Record<Robber, number>): Figure[] {
  return ROBBERS.map((r) => ({ id: r, at: r, look: 'robber' as const, ...ROBBER_SPOT[r], badge: String(counts[r]), label: ROBBER_NAME[r] }));
}
const countsOf = (sacks: Record<Robber, readonly Loot[]>) =>
  ({ dunkelwald: sacks.dunkelwald.length, tannenwald: sacks.tannenwald.length, furt: sacks.furt.length }) as Record<Robber, number>;

function sackList(sacks: Record<Robber, readonly Loot[]>): HTMLElement {
  return h(
    'ul',
    { class: 's3-sacks', 'data-testid': 's3-sacks', 'aria-label': 'Was die Räuber erbeutet haben' },
    ...ROBBERS.map((r) =>
      h(
        'li',
        { 'data-robber': r, 'data-count': String(sacks[r].length) },
        h('span', { class: 's3-sack-who' }, `${ROBBER_NAME[r]}${keeps(r) ? '' : ' (lässt die Boten ziehen)'}:`),
        sacks[r].length === 0
          ? h('span', { class: 's3-sack-empty' }, 'noch nichts')
          : h('span', { class: 's3-sack-items' }, ...sacks[r].map((l) => carryIcon(LOOT_LOOK[l.kind](l), LOOT_TITLE[l.kind](l)))),
      ),
    ),
  );
}

function boardOf(read: Month['read']): HTMLElement {
  return h(
    'div',
    { class: `s3-board${read.length ? ' has-read' : ''}`, 'data-testid': 's3-board', 'data-read': String(read.length) },
    h('p', { class: 's3-board-title' }, read.length ? 'Gelesene Berichte:' : 'Gelesene Berichte: noch keiner.'),
    read.length ? h('ol', { class: 's3-board-list' }, ...read.map((r) => h('li', {}, `${MONTHS[r.month]}: ${nameOf(r.seat)}`))) : null,
  );
}

const EMPTY: Record<Robber, Loot[]> = { dunkelwald: [], tannenwald: [], furt: [] };

// ------------------------------------------------------------------ Schritt 1: Wie reisen die Berichte?

interface StrategyOption {
  strategy: Strategy;
  /** On the choice button. */
  text: string;
  /** Above the map while the months run. */
  short: string;
  picked: string;
}

export const ORDERS: readonly StrategyOption[] = [
  {
    strategy: 'shared',
    text: 'Ein Schloss für alle Truhen. Jeder Fürst bekommt einen Schlüssel.',
    short: 'Ein Schloss für alle',
    picked: 'Der Schmied baut ein Schloss und dreizehn gleiche Schlüssel: zwölf für die Fürsten, einen für den König.',
  },
  {
    strategy: 'own',
    text: 'Jeder Fürst sein eigenes Schloss. Der König behält von jedem einen zweiten Schlüssel.',
    short: 'Jedem sein Schloss',
    picked: 'Zwölf verschiedene Schlösser mit je zwei Schlüsseln. Einen behält der König, den anderen bringt ein Bote dem Fürsten.',
  },
  {
    strategy: 'escort',
    text: 'Bewaffnete Begleiter für jeden Boten. Die Truhen behalten das eine Schloss für alle.',
    short: 'Bewaffnete Begleiter',
    picked: 'Jeder Bote bekommt zwei Bewaffnete mit. Die Truhen haben weiter dasselbe Schloss, jeder Fürst einen Schlüssel.',
  },
  {
    strategy: 'snap',
    text: 'Schnappschlösser: offen drückt man sie einfach zu. Aufschließen kann sie nur der Schlüssel des Königs, und der bleibt in der Burg.',
    short: 'Schnappschlösser',
    picked: 'Jeder Fürst bekommt einen Korb offener Schnappschlösser und drückt jeden Monat eins an seine Truhe.',
  },
];
const SNAP = ORDERS.findIndex((o) => o.strategy === 'snap');

export function travelGame(ctx: PlayContext): PlayWidget {
  const map = createRealmMap(KINGDOM, { label: 'Karte des Reiches: die Königsburg in der Mitte, zwölf Fürstensitze, drei Räuber' });
  const ms = (slow = false) => (ctx.reducedMotion ? 0 : slow ? SPEED.slow : SPEED.normal);
  const wait = (t: number) => new Promise<void>((r) => setTimeout(r, ctx.reducedMotion ? 0 : t));
  let current: StrategyOption | undefined;
  let months: Month[] = [];
  let shown = 0;
  let busy = false;
  let solved = false;
  /** The run halts once at the month it first goes wrong; after that it runs to the end. */
  let haltedAt: number | undefined;
  let run = 0;
  const tried = new Set<Strategy>();

  const monthLine = h('p', { class: 's3-month', 'data-testid': 's3-month' });
  const readCount = h('strong', { 'data-testid': 's3-read' }, '0');
  const readPlaque = h('p', { class: 's3-plaque', 'data-testid': 's3-plaque', title: 'Berichte, die der Feind gelesen hat' }, carryIcon('chest-open'), h('span', {}, 'Gelesen: '), readCount);
  const pickedLine = h('div', { class: 's3-picked', 'data-testid': 's3-picked', hidden: true });
  const status = h('div', { class: 's3-status' });
  const chronicle = h('ol', { class: 's3-chronicle', 'data-testid': 's3-chronicle', 'aria-label': 'Was geschah' });
  const latest = sceneBox('s3-latest');
  latest.el.setAttribute('aria-live', 'polite');
  const chronicleBox = h('details', { class: 's3-chronicle-box', hidden: true }, h('summary', {}, 'Alle Monate nachlesen'), chronicle);
  const verdict = sceneBox('s3-verdict');
  const slowNote = sceneBox('s3-slow');
  const smith = h('div', { hidden: true });
  const month = h('button', { type: 'button', class: 'primary', 'data-testid': 's3-month-button', hidden: true }, 'Ein Monat vergeht');
  const runAll = h('button', { type: 'button', 'data-testid': 's3-run', hidden: true }, 'Bis August');
  const slow = h('button', { type: 'button', 'data-testid': 's3-slow-button', hidden: true }, 'Noch einmal langsam');
  const repick = h('button', { type: 'button', class: 'link', 'data-testid': 's3-repick' }, 'anders wählen');

  const setRead = (n: number) => {
    if (readCount.textContent !== String(n) && n > 0) {
      readPlaque.classList.remove('bump');
      void readPlaque.offsetWidth;
      readPlaque.classList.add('bump');
    }
    readCount.textContent = String(n);
    readPlaque.classList.toggle('has-read', n > 0);
    readPlaque.classList.toggle('none-read', current !== undefined && shown === months.length && n === 0);
  };

  const running = () => current !== undefined && !(shown >= months.length);
  const paintStatus = () => {
    const done = months.slice(0, shown);
    const sacks = done.at(-1)?.sacks ?? EMPTY;
    map.setFigures(robberFigures(countsOf(sacks)));
    setRead(readSoFar(done).length);
    const read = readSoFar(done);
    status.replaceChildren(...(read.length ? [boardOf(read)] : []), sackList(sacks));
    monthLine.textContent = !current ? 'Noch ist kein Monat vergangen.' : shown === 0 ? 'Noch ist kein Monat vergangen.' : `${MONTHS[shown - 1]}, ${shown}. Monat von ${MONTHS.length}`;
    monthLine.dataset.month = String(shown);
    month.hidden = !current || shown >= months.length;
    runAll.hidden = month.hidden;
    month.disabled = runAll.disabled = busy;
    repick.hidden = shown > 0 || busy;
    // The choices step aside while the months run, so map, buttons and news fit the screen.
    choices.el.hidden = running() || solved;
    for (const [i, b] of choices.buttons.entries()) b.disabled = busy || solved || tried.has(ORDERS[i]!.strategy);
  };

  const pick = (k: number) => {
    current = ORDERS[k]!;
    months = simulate(current.strategy);
    shown = 0;
    haltedAt = undefined;
    choices.buttons.forEach((b, i) => b.classList.toggle('picked', i === k));
    choices.point(undefined);
    pickedLine.hidden = false;
    pickedLine.replaceChildren(
      h('p', {}, h('span', { class: 'key' }, LETTERS[k]!), h('strong', {}, current.short), ' ', repick),
      h('p', { class: 's3-picked-text' }, current.picked),
    );
    verdict.show();
    slowNote.show();
    slow.hidden = true;
    chronicle.replaceChildren();
    chronicleBox.hidden = true;
    latest.show();
    map.clearWalkers();
    map.clearBubbles();
    for (const id of [...ROBBERS, 'burg']) map.markPlace(id, undefined);
    paintStatus();
    scrollTo(pickedLine, ctx);
    month.focus({ preventScroll: true });
  };

  const finish = () => {
    const s = current!.strategy;
    if (s === 'snap') {
      solved = true;
      map.markPlace('burg', 'good');
      map.clearBubbles();
      map.bubble('burg', { text: 'Alles nur für mich!', mood: 'good', dy: -30 });
      for (const r of ROBBERS) map.bubble(r, over(r, 'Alles zu!'));
      latest.show();
      verdict.show(...VERDICT[s]);
      ctx.done();
      return;
    }
    tried.add(s);
    const k = ORDERS.indexOf(current!);
    choices.buttons[k]!.classList.remove('picked');
    choices.buttons[k]!.classList.add('tried');
    verdict.show(...VERDICT[s], h('p', { class: 'advent-again' }, '„Noch einmal langsam“ zeigt, wo es schiefging. Dann wähle unten eine andere Ordnung.'));
    slow.hidden = false;
  };

  /** One month on the map: the read count and the robbers' badges go up the moment it happens. */
  const playMonth = async () => {
    const m = months[shown]!;
    const before = readSoFar(months.slice(0, shown)).length;
    const counts = countsOf(months[shown - 1]?.sacks ?? EMPTY);
    let live = before;
    map.clearBubbles();
    for (const r of ROBBERS) map.markPlace(r, undefined);
    slowNote.show();
    monthLine.textContent = `${m.name}, ${shown + 1}. Monat von ${MONTHS.length}`;
    for (const p of m.phases) {
      await map.walk(
        p.trips.map((t) =>
          walkerOf(t, false, () => {
            const o = t.stop?.outcome;
            if (o === 'read') setRead(++live);
            const r = t.walker === 'thief' ? 'dunkelwald' : t.stop?.at;
            if (r && (t.walker === 'thief' ? t.cargo === 'key' : keeps(r) && (o === 'kept' || o === 'read'))) {
              counts[r]++;
              map.setFigures(robberFigures(counts));
            }
          }),
        ),
        ms(),
      );
    }
    if (months[shown] !== m) return false;
    shown++;
    chronicle.append(h('li', {}, h('strong', {}, m.name), h('ul', {}, ...m.chronicle.map((line) => h('li', {}, line)))));
    chronicleBox.hidden = false;
    latest.show(h('p', {}, h('strong', {}, `Im ${m.name}:`)), h('ul', {}, ...m.chronicle.map((line) => h('li', { 'data-bad': String(/liest|Wachs|Schlüssel in den/.test(line)) }, line))));
    if (shown === months.length) finish();
    return true;
  };

  const afterMonths = () => {
    busy = false;
    paintStatus();
    (shown < months.length ? month : slow.hidden ? undefined : slow)?.focus({ preventScroll: true });
  };

  month.addEventListener('click', async () => {
    if (busy || !current || shown >= months.length) return;
    busy = true;
    paintStatus();
    if (await playMonth()) afterMonths();
  });

  runAll.addEventListener('click', async () => {
    if (busy || !current || shown >= months.length) return;
    busy = true;
    const mine = ++run;
    paintStatus();
    const halt = haltedAt === undefined ? firstMishap(current.strategy, months)?.month : undefined;
    while (shown < months.length) {
      if (!(await playMonth()) || mine !== run) return;
      paintStatus();
      if (halt !== undefined && shown - 1 === halt) {
        haltedAt = halt;
        break;
      }
      if (shown < months.length) await wait(BETWEEN);
    }
    afterMonths();
  });

  slow.addEventListener('click', async () => {
    if (busy || !current) return;
    const mishap = firstMishap(current.strategy, months);
    if (!mishap) return;
    busy = true;
    paintStatus();
    scrollTo(pickedLine, ctx);
    map.clearBubbles();
    latest.show();
    slowNote.show(`Noch einmal langsam: ${MONTHS[mishap.month]}.`);
    const m = months[mishap.month]!;
    const before = months[mishap.month - 1]?.sacks ?? EMPTY;
    map.setFigures(robberFigures(countsOf(before)));
    for (const [p, phase] of m.phases.entries()) {
      if (p < mishap.phase) await map.walk(phase.trips.map((t) => walkerOf(t)), ms(true) / 2);
      else if (p === mishap.phase) {
        const trip = phase.trips[mishap.trip]!;
        await map.walk([walkerOf(trip, true)], ms(true));
        break;
      }
    }
    const trip = m.phases[mishap.phase]!.trips[mishap.trip]!;
    const where = trip.walker === 'thief' ? 'dunkelwald' : trip.stop!.at;
    map.markPlace(where, 'alert');
    slowNote.show(h('p', {}, h('strong', {}, `${MONTHS[mishap.month]}: `), mishap.text));
    busy = false;
    paintStatus();
    month.disabled = false;
  });

  repick.addEventListener('click', () => {
    if (busy || shown > 0) return;
    current = undefined;
    months = [];
    pickedLine.hidden = true;
    choices.buttons.forEach((b) => b.classList.remove('picked'));
    paintStatus();
    choices.buttons.find((b) => !b.disabled)?.focus();
  });

  const choices = choiceRow(
    ORDERS.map((o) => o.text),
    's3-order',
    (k) => {
      if (busy) return;
      pick(k);
    },
  );
  const root = h(
    'div',
    { class: 's3-game', 'data-testid': 's3-travel' },
    pickedLine,
    h('div', { class: 's3-mapbox' }, h('div', { class: 's3-mapbar' }, monthLine, readPlaque), map.root, h('div', { class: 's3-row' }, month, runAll, slow)),
    slowNote.el,
    latest.el,
    verdict.el,
    smith,
    choices.el,
    status,
    chronicleBox,
  );
  paintStatus();
  return {
    root,
    showHelp(level) {
      if (level < 3) return;
      smith.hidden = false;
      smith.replaceChildren(smithy());
      if (!solved && !busy) choices.point(SNAP);
    },
    dispose: () => {
      run++;
      map.dispose();
    },
  };
}

// ------------------------------------------------------------------ Schritt 2: Was erbeutet der Räuber?

const ACTIONS: readonly { action: BasketAction; text: string; say: string; scene: string }[] = [
  {
    action: 'hold',
    text: 'Ein offenes Schloss an die Truhe halten.',
    say: 'Passt nicht!',
    scene: 'Er hält ein offenes Schloss an die Truhe, dreht und drückt. Ein Schloss ist kein Schlüssel. Die Truhe bleibt zu.',
  },
  {
    action: 'press',
    text: 'Ein Schloss zudrücken.',
    say: 'Klick … und jetzt?',
    scene: 'Klick. Jetzt ist das Schloss zu, und er bekommt es nicht mehr auf. Den Schlüssel dazu hat nur der König.',
  },
  {
    action: 'search',
    text: 'Im Korb nach einem Schlüssel suchen.',
    say: 'Kein Schlüssel?!',
    scene: 'Er kippt den Korb aus: nur Schlösser. Ein Schlüssel war nie dabei. Der liegt beim König in der Burg.',
  },
];

const OPEN_LOCK = (x: number, y: number) =>
  `<g transform="translate(${x} ${y})"><path class="s3-shackle-sm" d="M-3 0 v-5 a3 3 0 0 1 6 0 v2"/><rect class="s3-lock-sm" x="-4.5" y="-0.5" width="9" height="7" rx="1.5"/></g>`;
const SHUT_LOCK = (x: number, y: number) =>
  `<g transform="translate(${x} ${y})"><path class="s3-shackle-sm" d="M-3 0 v-3.5 a3 3 0 0 1 6 0 v3.5"/><rect class="s3-lock-sm s3-lock-shut" x="-4.5" y="-0.5" width="9" height="7" rx="1.5"/></g>`;

/** The robber's speech bubble, its tip at his head. */
const robberSays = (text: string, angry: boolean) => {
  const w = text.length * 6.6 + 16;
  return `<g class="s3-say${angry ? ' angry' : ''}" transform="translate(${Math.max(8 + w / 2, 92)} 54)"><g class="s3-say-pop">
    <path d="M${-w / 2} -22 h${w} v18 h${-w / 2 + 6} l-14 10 l2 -10 h${-w / 2 + 6}Z"/><text y="-8.5">${text}</text></g></g>`;
};

function basketScene(b: { open: number; shut: number; thrown: boolean }, act: BasketAction | undefined, say: string | undefined): string {
  const inBasket = Array.from({ length: b.open }, (_, i) => OPEN_LOCK(-14 + (i % 4) * 9.5, -6 - Math.floor(i / 4) * 6)).join('');
  // The newest lock pressed shut drops onto the ground.
  const onGround = Array.from({ length: b.shut }, (_, i) =>
    act === 'press' && i === b.shut - 1 ? `<g class="s3-drop">${SHUT_LOCK(118 + i * 12, 140)}</g>` : SHUT_LOCK(118 + i * 12, 140),
  ).join('');
  const basketBody = `${inBasket}<path class="rm-basket" d="M-20 -4 h40 l-5 18 h-30Z"/><path class="rm-basket-weave" d="M-18 3 h36 M-10 -4 l-2 18 M0 -4 v18 M10 -4 l2 18"/>`;
  const basket = b.thrown
    ? `<g transform="translate(286 112)"><g class="s3-basket s3-fly-river">${basketBody}</g></g>`
    : `<g transform="translate(120 128)"><g class="s3-basket${act === 'search' ? ' s3-tip' : ''}">${basketBody}</g></g>`;
  // The lock he holds to the chest: from the basket to the chest's lock and back.
  const held = act === 'hold' && !b.thrown ? `<g transform="translate(120 116)"><g class="s3-try-hold">${OPEN_LOCK(0, 0)}</g></g>` : '';
  const spilled = act === 'search' && !b.thrown ? `<g class="s3-spill">${OPEN_LOCK(100, 146)}${OPEN_LOCK(140, 148)}${OPEN_LOCK(152, 140)}</g>` : '';
  return `<svg class="s3-basket-art" viewBox="0 0 320 160" role="img" aria-label="Der Räuber im Dunkelwald mit einem Korb offener Schlösser und einer verschlossenen Truhe">
  <rect class="s3-bg" x="0" y="0" width="320" height="160"/>
  <path class="s3-ground" d="M0 120 Q160 110 268 118 V160 H0Z"/>
  <path class="rm-river" d="M300 0 Q270 60 290 160" style="stroke-width:34"/>
  ${[18, 44, 230].map((x, i) => `<g transform="translate(${x} ${96 - (i % 2) * 10}) scale(2.4)"><path class="rm-trunk" d="M0 5 V9"/><path class="rm-tree" d="M0 -8 L6 5 H-6Z"/></g>`).join('')}
  <g transform="translate(76 118)"><g class="s3-robber${say ? ' s3-grumble' : ''}${b.thrown ? ' s3-throw' : ''}"><g transform="scale(2.6)"><path class="rm-body rm-robber" d="M0 -16 Q6 -14 5 -8 L7 5 H-7 L-5 -8 Q-6 -14 0 -16Z"/><circle class="rm-face" cy="-10" r="2.4"/></g></g></g>
  <g transform="translate(196 122) scale(3)"><g class="${act === 'hold' ? 's3-chest-rattle' : ''}"><rect class="rm-chest" x="-6" y="-5" width="12" height="8" rx="1.2"/><path class="rm-chest-band" d="M-6 -1.5 h12"/><rect class="rm-lock" x="-1.6" y="-2.6" width="3.2" height="3" rx="0.6"/></g></g>
  ${onGround}
  ${spilled}
  ${basket}
  ${held}
  ${b.thrown ? '<g class="s3-splash"><path d="M272 104 q4 -10 8 0 M286 100 q4 -12 8 0 M300 104 q4 -10 8 0"/><ellipse cx="286" cy="118" rx="18" ry="5"/></g>' : ''}
  ${act === 'press' && !b.thrown ? '<text class="s3-click" x="118" y="96">Klick!</text>' : ''}
  ${say ? robberSays(say, b.thrown) : ''}
</svg>`;
}

export function basketGame(ctx: PlayContext): PlayWidget {
  let b = newBasket(6);
  const art = h('div', { class: 's3-basket-scene', 'data-testid': 's3-basket' });
  const scene = sceneBox('s3-basket-scene');
  scene.el.setAttribute('aria-live', 'polite');
  const paint = (act?: BasketAction, say?: string) => {
    art.replaceChildren(svg(basketScene(b, act, say)));
    art.dataset.open = String(b.open);
    art.dataset.shut = String(b.shut);
    art.dataset.thrown = String(b.thrown);
  };
  const choices = choiceRow(
    ACTIONS.map((a) => a.text),
    's3-try',
    (k) => {
      const a = ACTIONS[k]!;
      const was = b.thrown;
      b = tryBasket(b, a.action);
      choices.buttons[k]!.classList.add('picked');
      if (b.thrown && !was) {
        paint(a.action, 'Pah! Weg damit!');
        for (const x of choices.buttons) x.disabled = true;
        scene.show(a.scene, 'Der Räuber flucht und wirft den Korb in den Fluss. Die Truhe nimmt er mit, aufbekommen wird er sie nie.');
        ctx.done();
      } else {
        paint(a.action, a.say);
        scene.show(a.scene);
      }
    },
  );
  paint();
  return { root: h('div', { class: 's3-game' }, art, scene.el, choices.el) };
}

// ------------------------------------------------------------------ Schritt 3: Neue Lage

interface GiftOption {
  gift: Gift;
  text: string;
  scene: readonly string[];
}

export const GIFT_OPTIONS: readonly GiftOption[] = [
  {
    gift: 'king',
    text: 'Ein Schloss des Königs.',
    scene: [
      'Bertram bekommt die Truhe nicht auf, den Schlüssel hat nur der König. Also schickt er sie zur Königsburg.',
      'König Balduin öffnet sie. „Ein Geschenk zu meinem Jubiläum? Wie nett.“ Die Überraschung ist dahin.',
    ],
  },
  {
    gift: 'albrecht',
    text: 'Albrechts eigenes Schloss.',
    scene: ['Den Schlüssel zu Albrechts Schloss hat nur Albrecht. Die Truhe steht verschlossen bei Bertram herum.'],
  },
  {
    gift: 'bertram',
    text: 'Ein Schloss von Bertram.',
    scene: [
      'Bertram schickt Albrecht einen Korb seiner offenen Schnappschlösser. Albrecht drückt eins an die Truhe. An der Furt rüttelt der Räuber zweimal vergeblich.',
      'Bertram öffnet die Truhe mit seinem eigenen Schlüssel. Lesen kann sie nur er: nicht der Räuber, nicht einmal der König.',
    ],
  },
  {
    gift: 'key',
    text: 'Bertram soll Albrecht seinen Schlüssel schicken.',
    scene: [
      'Bertrams Schlüssel muss über die Furt. Der Räuber drückt ihn in Wachs und lässt den Boten weiterziehen. Niemand merkt etwas.',
      'Wie bei den Berichten: Ab jetzt kann der Räuber alles öffnen, was mit Bertrams Schloss verschlossen ist.',
    ],
  },
];
const RIGHT_GIFT = GIFT_OPTIONS.findIndex((g) => g.gift === 'bertram');

/** What is said where a trip of the gift arrives. */
function arrivalSay(t: Trip, openedBy: 'bertram' | 'king' | undefined): [string, Bubble] | undefined {
  const end = t.route.at(-1)!;
  if (t.cargo === 'basket') return [end, { text: 'Danke!', dy: -16 }];
  if (t.cargo === 'key') return [end, { text: 'Der Schlüssel!', dy: -16 }];
  if (end === 'burg') return [end, { text: 'Für mich? Wie nett!', mood: 'bad', dy: -30 }];
  if (openedBy === 'bertram') return [end, { text: 'Offen! Nur für mich.', mood: 'good' }];
  return [end, { text: 'Geht nicht auf!', mood: 'bad' }];
}

export function giftGame(ctx: PlayContext): PlayWidget {
  const map = createRealmMap(KINGDOM, { label: 'Karte: Albrechts Burg, die Furt mit dem Räuber, Bertrams Burg und die Königsburg' });
  map.focus(['albrecht', 'furt', 'bertram', 'burg']);
  map.setFigures([{ id: 'furt', at: 'furt', look: 'robber', ...ROBBER_SPOT.furt, label: ROBBER_NAME.furt }]);
  map.markPlace('albrecht', 'from');
  map.markPlace('bertram', 'to');
  const tried = new Set<Gift>();
  let busy = false;
  let solved = false;
  const scene = sceneBox('s3-gift-scene');
  scene.el.setAttribute('aria-live', 'polite');
  const smith = h('div', { hidden: true });
  const mapbox = h('div', { class: 's3-mapbox' }, map.root);
  const choices = choiceRow(
    GIFT_OPTIONS.map((g) => g.text),
    's3-gift',
    async (k) => {
      if (busy || solved) return;
      const o = GIFT_OPTIONS[k]!;
      busy = true;
      choices.point(undefined);
      choices.buttons.forEach((b, i) => {
        b.disabled = true;
        b.classList.toggle('picked', i === k);
      });
      scene.show();
      map.clearBubbles();
      scrollTo(mapbox, ctx);
      const plan = giftPlan(o.gift);
      for (const p of plan.phases) {
        await map.walk(
          p.trips.map((t) => giftWalker(t, plan.openedBy)),
          ctx.reducedMotion ? 0 : SPEED.normal,
        );
        for (const t of p.trips) {
          const said = arrivalSay(t, plan.openedBy);
          if (said) map.bubble(...said);
        }
      }
      busy = false;
      if (plan.secret) {
        solved = true;
        map.markPlace('bertram', 'good');
        scene.show(...o.scene);
        ctx.done();
        return;
      }
      tried.add(o.gift);
      choices.buttons[k]!.classList.remove('picked');
      choices.buttons[k]!.classList.add('tried');
      choices.buttons.forEach((b, i) => (b.disabled = tried.has(GIFT_OPTIONS[i]!.gift)));
      scene.show(...o.scene, h('p', { class: 'advent-again' }, 'Du darfst noch einmal wählen.'));
    },
  );
  const root = h('div', { class: 's3-game', 'data-testid': 's3-gift' }, smith, mapbox, scene.el, choices.el);
  return {
    root,
    showHelp(level) {
      if (level < 3) return;
      smith.hidden = false;
      smith.replaceChildren(smithy());
      if (!solved && !busy) choices.point(RIGHT_GIFT);
    },
    dispose: () => map.dispose(),
  };
}

/** A trip of the gift: the chest opens where it is opened in the end (Bertram's, or the king's castle). */
function giftWalker(t: Trip, openedBy: 'bertram' | 'king' | undefined): Walker {
  const look: CarryLook = t.stop?.outcome === 'copied' ? 'key' : (t.cargo as Cargo);
  const end = t.route.at(-1);
  const opened = t.cargo === 'chest' && ((openedBy === 'king' && end === 'burg') || (openedBy === 'bertram' && end === 'bertram'));
  const say = t.stop ? over('furt', t.stop.outcome === 'copied' ? 'Abdruck!' : t.cargo === 'basket' ? 'Nur Schlösser?' : 'Zu.', t.stop.outcome === 'copied' ? 'bad' : undefined) : undefined;
  return {
    route: t.route,
    carry: t.cargo,
    look: 'messenger',
    ...(t.stop ? { pause: { at: t.stop.at, carry: look, ...(say ? { say } : {}) } } : {}),
    ...(opened ? { arrive: 'chest-open' as const } : {}),
  };
}
