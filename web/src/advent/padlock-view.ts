/**
 * S3 "Das Schnappschloss" in the browser, on the Karte des Reiches (realm-view.ts); rules in padlock.ts.
 *
 * - travelGame (Schritt 1): pick how the reports travel, then "Ein Monat vergeht" six times: messengers walk, robbers
 *   stop some, their sacks fill, and the board "Berichte, die der Feind gelesen hat" shows what was read. After a
 *   wrong choice "Noch einmal langsam" replays the moment it went wrong, and the player picks again.
 * - basketGame (Schritt 2): the robber with a basket of open snap locks and a locked chest; the player tries.
 * - giftGame (Schritt 3, Neue Lage): which lock goes on Albrecht's chest for Bertram; the trips walk on the map.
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
import { carryIcon, createRealmMap, type CarryLook, type Figure, type RealmMap, type Walker } from './realm-view.ts';

const LETTERS = 'ABCD';
const SPEED = { normal: 2600, slow: 6500 };

/** Where each robber stands, beside his place. */
const ROBBER_SPOT: Record<Robber, { dx: number; dy: number }> = {
  dunkelwald: { dx: 2, dy: 4 },
  tannenwald: { dx: 2, dy: 4 },
  furt: { dx: -22, dy: -4 },
};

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

/** A trip as it walks on the map. `cut`: stop him at his robber and keep him standing there (the slow replay). */
function walkerOf(t: Trip, cut = false): Walker {
  const stop = t.stop;
  const at: CarryLook = stop?.outcome === 'read' ? 'chest-open' : t.cargo;
  if (t.walker === 'thief') return { route: t.route, carry: t.cargo, look: 'thief', vanish: !cut };
  if (!stop) return { route: t.route, carry: t.cargo, look: t.walker, vanish: true };
  const route = cut ? routeUntil(t.route, stop.at) : t.route;
  const ends = route.at(-1) === stop.at;
  return {
    route,
    carry: t.cargo,
    look: t.walker,
    pause: { at: stop.at, carry: at },
    ...(ends ? { arrive: at } : {}),
    vanish: !cut,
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

function robberFigures(sacks: Record<Robber, readonly Loot[]>): Figure[] {
  return ROBBERS.map((r) => ({ id: r, at: r, look: 'robber' as const, ...ROBBER_SPOT[r], badge: String(sacks[r].length), label: ROBBER_NAME[r] }));
}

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
    h('p', { class: 's3-board-title' }, 'Berichte, die der Feind gelesen hat: ', h('strong', { 'data-testid': 's3-read' }, String(read.length))),
    read.length
      ? h('ol', { class: 's3-board-list' }, ...read.map((r) => h('li', {}, `${MONTHS[r.month]}: ${nameOf(r.seat)}`)))
      : null,
  );
}

const EMPTY: Record<Robber, Loot[]> = { dunkelwald: [], tannenwald: [], furt: [] };

// ------------------------------------------------------------------ Schritt 1: Wie reisen die Berichte?

interface StrategyOption {
  strategy: Strategy;
  text: string;
  picked: string;
}

export const ORDERS: readonly StrategyOption[] = [
  {
    strategy: 'shared',
    text: 'Alle Truhen bekommen dasselbe Schloss, jeder Fürst einen Schlüssel.',
    picked: 'Der Schmied baut ein Schloss für alle Truhen und dreizehn gleiche Schlüssel: einen für jeden Fürsten und einen für den König.',
  },
  {
    strategy: 'own',
    text: 'Jeder Fürst bekommt ein eigenes Schloss. Der König behält von jedem einen zweiten Schlüssel.',
    picked: 'Der Schmied baut zwölf verschiedene Schlösser mit je zwei Schlüsseln. Einen behält der König, den anderen bringt ein Bote dem Fürsten.',
  },
  {
    strategy: 'escort',
    text: 'Die Boten bekommen bewaffnete Begleiter. Die Truhen behalten das eine Schloss für alle.',
    picked: 'Jeder Bote bekommt zwei Bewaffnete mit. Die Truhen haben weiter dasselbe Schloss, und jeder Fürst hat einen Schlüssel.',
  },
  {
    strategy: 'snap',
    text: 'Schnappschlösser: offen kann man sie einfach zudrücken, öffnen kann sie nur ein einziger Schlüssel, und der bleibt beim König.',
    picked: 'Der Schmied baut Schnappschlösser. Den einzigen Schlüssel behält der König in der Burg. Jeder Fürst bekommt einen Korb offener Schlösser, und jeden Monat drückt er eins an seine Truhe.',
  },
];
const SNAP = ORDERS.findIndex((o) => o.strategy === 'snap');

export function travelGame(ctx: PlayContext): PlayWidget {
  const map = createRealmMap(KINGDOM, { label: 'Karte des Reiches: die Königsburg in der Mitte, zwölf Fürstensitze, drei Räuber' });
  const ms = (slow = false) => (ctx.reducedMotion ? 0 : slow ? SPEED.slow : SPEED.normal);
  let current: StrategyOption | undefined;
  let months: Month[] = [];
  let shown = 0;
  let busy = false;
  let solved = false;
  const tried = new Set<Strategy>();

  const monthLine = h('p', { class: 's3-month', 'data-testid': 's3-month' });
  const status = h('div', { class: 's3-status' });
  const chronicle = h('ol', { class: 's3-chronicle', 'data-testid': 's3-chronicle', 'aria-live': 'polite', 'aria-label': 'Was geschah' });
  const picked = sceneBox('s3-picked');
  const latest = sceneBox('s3-latest');
  const chronicleBox = h('details', { class: 's3-chronicle-box', hidden: true }, h('summary', {}, 'Alle Monate nachlesen'), chronicle);
  const verdict = sceneBox('s3-verdict');
  const slowNote = sceneBox('s3-slow');
  const smith = h('div', { hidden: true });
  const month = h('button', { type: 'button', class: 'primary', 'data-testid': 's3-month-button', hidden: true }, 'Ein Monat vergeht');
  const slow = h('button', { type: 'button', 'data-testid': 's3-slow-button', hidden: true }, 'Noch einmal langsam');

  const paintStatus = () => {
    const done = months.slice(0, shown);
    const sacks = done.at(-1)?.sacks ?? EMPTY;
    map.setFigures(robberFigures(sacks));
    status.replaceChildren(boardOf(readSoFar(done)), sackList(sacks));
    monthLine.textContent = !current
      ? 'Wähle zuerst, wie die Berichte reisen sollen.'
      : shown === 0
        ? 'Noch ist kein Monat vergangen.'
        : `${MONTHS[shown - 1]}, ${shown === 1 ? 'der erste Monat' : `${shown}. Monat`} von ${MONTHS.length}`;
    monthLine.dataset.month = String(shown);
    month.hidden = !current || shown >= months.length;
    month.disabled = busy;
    for (const [i, b] of choices.buttons.entries()) b.disabled = busy || solved || tried.has(ORDERS[i]!.strategy) || (current !== undefined && shown > 0 && shown < months.length);
  };

  const play = async (phases: readonly Phase[], slowly = false) => {
    for (const p of phases) await map.walk(p.trips.map((t) => walkerOf(t)), ms(slowly));
  };

  const pick = (k: number) => {
    current = ORDERS[k]!;
    months = simulate(current.strategy);
    shown = 0;
    choices.buttons.forEach((b, i) => b.classList.toggle('picked', i === k));
    choices.point(undefined);
    picked.show(current.picked, h('strong', {}, 'Drück sechsmal auf „Ein Monat vergeht“ und sieh zu.'));
    verdict.show();
    slowNote.show();
    slow.hidden = true;
    chronicle.replaceChildren();
    chronicleBox.hidden = true;
    latest.show();
    map.clearWalkers();
    for (const r of ROBBERS) map.markPlace(r, undefined);
    paintStatus();
    month.focus({ preventScroll: true });
  };

  const finish = () => {
    const s = current!.strategy;
    if (s === 'snap') {
      solved = true;
      verdict.show(...VERDICT[s]);
      ctx.done();
      return;
    }
    tried.add(s);
    const k = ORDERS.indexOf(current!);
    choices.buttons[k]!.classList.remove('picked');
    choices.buttons[k]!.classList.add('tried');
    verdict.show(...VERDICT[s], h('p', { class: 'advent-again' }, 'Mit „Noch einmal langsam“ siehst du, wo es schiefging. Dann wähle eine andere Ordnung.'));
    slow.hidden = false;
  };

  month.addEventListener('click', async () => {
    if (busy || !current || shown >= months.length) return;
    busy = true;
    paintStatus();
    const m = months[shown]!;
    await play(m.phases);
    if (!current || months[shown] !== m) return;
    shown++;
    busy = false;
    chronicle.append(h('li', {}, h('strong', {}, m.name), h('ul', {}, ...m.chronicle.map((line) => h('li', {}, line)))));
    chronicleBox.hidden = false;
    latest.show(h('p', {}, h('strong', {}, `Im ${m.name}:`)), h('ul', {}, ...m.chronicle.map((line) => h('li', {}, line))));
    if (shown === months.length) finish();
    paintStatus();
    (shown < months.length ? month : slow.hidden ? choices.buttons.find((b) => !b.disabled) : slow)?.focus({ preventScroll: true });
  });

  slow.addEventListener('click', async () => {
    if (busy || !current) return;
    const mishap = firstMishap(current.strategy, months);
    if (!mishap) return;
    busy = true;
    paintStatus();
    slowNote.show(`Noch einmal langsam: ${MONTHS[mishap.month]}.`);
    const m = months[mishap.month]!;
    const before = months[mishap.month - 1]?.sacks ?? EMPTY;
    map.setFigures(robberFigures(before));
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
    for (const [i, b] of choices.buttons.entries()) b.disabled = solved || tried.has(ORDERS[i]!.strategy);
    month.disabled = false;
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
    choices.el,
    picked.el,
    smith,
    h('div', { class: 's3-mapbox' }, monthLine, map.root, h('div', { class: 's3-row' }, month, slow)),
    latest.el,
    verdict.el,
    slowNote.el,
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
    dispose: () => map.dispose(),
  };
}

// ------------------------------------------------------------------ Schritt 2: Was erbeutet der Räuber?

const ACTIONS: readonly { action: BasketAction; text: string; scene: string }[] = [
  {
    action: 'hold',
    text: 'Ein offenes Schloss an die Truhe halten.',
    scene: 'Der Räuber hält ein offenes Schloss an das Schloss der Truhe, dreht und drückt. Nichts. Ein Schloss ist kein Schlüssel. Die Truhe bleibt zu.',
  },
  {
    action: 'press',
    text: 'Ein Schloss zudrücken.',
    scene: 'Klick. Jetzt hat er ein verschlossenes Schloss. Er zerrt am Bügel, aber es geht nicht mehr auf. Den Schlüssel dazu hat nur der König.',
  },
  {
    action: 'search',
    text: 'Im Korb nach einem Schlüssel suchen.',
    scene: 'Er kippt den Korb aus: nur Schlösser. Ein Schlüssel war nie dabei. Der liegt beim König in der Burg.',
  },
];

function basketScene(b: { open: number; shut: number; thrown: boolean }): string {
  const openLock = (x: number, y: number) =>
    `<g transform="translate(${x} ${y})"><path class="s3-shackle-sm" d="M-3 0 v-5 a3 3 0 0 1 6 0 v2"/><rect class="s3-lock-sm" x="-4.5" y="-0.5" width="9" height="7" rx="1.5"/></g>`;
  const shutLock = (x: number, y: number) =>
    `<g transform="translate(${x} ${y})"><path class="s3-shackle-sm" d="M-3 0 v-3.5 a3 3 0 0 1 6 0 v3.5"/><rect class="s3-lock-sm s3-lock-shut" x="-4.5" y="-0.5" width="9" height="7" rx="1.5"/></g>`;
  const inBasket = Array.from({ length: b.open }, (_, i) => openLock(-14 + (i % 4) * 9.5, -6 - Math.floor(i / 4) * 6)).join('');
  const onGround = Array.from({ length: b.shut }, (_, i) => shutLock(118 + i * 12, 140)).join('');
  const basket = `<g class="s3-basket${b.thrown ? ' thrown' : ''}" transform="translate(${b.thrown ? 286 : 120} ${b.thrown ? 112 : 128})">
      ${inBasket}<path class="rm-basket" d="M-20 -4 h40 l-5 18 h-30Z"/><path class="rm-basket-weave" d="M-18 3 h36 M-10 -4 l-2 18 M0 -4 v18 M10 -4 l2 18"/></g>`;
  return `<svg class="s3-basket-art" viewBox="0 0 320 160" role="img" aria-label="Der Räuber im Dunkelwald mit einem Korb offener Schlösser und einer verschlossenen Truhe">
  <rect class="s3-bg" x="0" y="0" width="320" height="160"/>
  <path class="s3-ground" d="M0 120 Q160 110 268 118 V160 H0Z"/>
  <path class="rm-river" d="M300 0 Q270 60 290 160" style="stroke-width:34"/>
  ${[18, 44, 70, 230].map((x, i) => `<g transform="translate(${x} ${96 - (i % 2) * 10}) scale(2.4)"><path class="rm-trunk" d="M0 5 V9"/><path class="rm-tree" d="M0 -8 L6 5 H-6Z"/></g>`).join('')}
  <g transform="translate(70 118) scale(2.6)"><path class="rm-body rm-robber" d="M0 -16 Q6 -14 5 -8 L7 5 H-7 L-5 -8 Q-6 -14 0 -16Z"/><circle class="rm-face" cy="-10" r="2.4"/></g>
  <g transform="translate(196 122) scale(3)"><rect class="rm-chest" x="-6" y="-5" width="12" height="8" rx="1.2"/><path class="rm-chest-band" d="M-6 -1.5 h12"/><rect class="rm-lock" x="-1.6" y="-2.6" width="3.2" height="3" rx="0.6"/></g>
  ${onGround}
  ${basket}
  ${b.thrown ? '<g class="s3-splash"><path d="M272 104 q4 -10 8 0 M286 100 q4 -12 8 0 M300 104 q4 -10 8 0"/></g>' : ''}
</svg>`;
}

export function basketGame(ctx: PlayContext): PlayWidget {
  let b = newBasket(6);
  const art = h('div', { class: 's3-basket-scene', 'data-testid': 's3-basket' });
  const scene = sceneBox('s3-basket-scene');
  const paint = () => {
    art.replaceChildren(svg(basketScene(b)));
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
      paint();
      if (b.thrown && !was) {
        for (const x of choices.buttons) x.disabled = true;
        scene.show(a.scene, 'Der Räuber flucht, packt den Korb und wirft ihn in den Fluss. Die Truhe nimmt er mit, aufbekommen wird er sie nie.');
        ctx.done();
      } else scene.show(a.scene);
    },
  );
  paint();
  return { root: h('div', { class: 's3-game' }, art, choices.el, scene.el) };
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
      'Die Truhe kommt bei Bertram an, aber er bekommt sie nicht auf. Den Schlüssel hat nur der König.',
      'Also schickt Bertram sie zur Königsburg, und König Balduin öffnet sie. „Ein Geschenk zu meinem Jubiläum? Wie nett.“ Die Überraschung ist dahin.',
    ],
  },
  {
    gift: 'albrecht',
    text: 'Albrechts eigenes Schloss.',
    scene: ['Die Truhe kommt bei Bertram an. Aber den Schlüssel zu Albrechts Schloss hat nur Albrecht.', 'Die Truhe steht verschlossen bei Bertram herum.'],
  },
  {
    gift: 'bertram',
    text: 'Ein Schloss von Bertram.',
    scene: [
      'Zuerst schickt Bertram Albrecht einen Korb seiner eigenen offenen Schnappschlösser. An der Furt wühlt der Räuber im Korb: nur offene Schlösser.',
      'Albrecht drückt eins davon an die Truhe und schickt sie los. Der Räuber rüttelt am Schloss und lässt den Boten ziehen.',
      'Bertram öffnet die Truhe mit seinem eigenen Schlüssel. Lesen kann sie nur er: nicht der Räuber, nicht einmal der König.',
    ],
  },
  {
    gift: 'key',
    text: 'Bertram soll Albrecht seinen Schlüssel schicken.',
    scene: [
      'Bertrams Schlüssel muss über die Furt. Der Räuber hält den Boten an, drückt den Schlüssel in Wachs und lässt ihn weiterziehen. Niemand merkt etwas.',
      'Wie bei den Berichten: Ab jetzt kann der Räuber alles öffnen, was mit Bertrams Schloss verschlossen ist.',
    ],
  },
];
const RIGHT_GIFT = GIFT_OPTIONS.findIndex((g) => g.gift === 'bertram');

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
  const smith = h('div', { hidden: true });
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
      const plan = giftPlan(o.gift);
      for (const p of plan.phases) await map.walk(p.trips.map((t) => giftWalker(t, plan.openedBy)), ctx.reducedMotion ? 0 : SPEED.normal);
      busy = false;
      if (plan.secret) {
        solved = true;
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
  const root = h('div', { class: 's3-game', 'data-testid': 's3-gift' }, smith, choices.el, h('div', { class: 's3-mapbox' }, map.root), scene.el);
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
  return { route: t.route, carry: t.cargo, look: 'messenger', ...(t.stop ? { pause: { at: t.stop.at, carry: look } } : {}), ...(opened ? { arrive: 'chest-open' as const } : {}) };
}
