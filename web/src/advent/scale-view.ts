/**
 * Der Geldwechsler (door G1), version 2, in the picture: the goal line, the scale with the last weighing, one bubble
 * (what the last tap did and what to do next), the table (trays of coins), the shelf with its marks `<` `>` `?`
 * between neighbours, the slate of weighings. Only taps; nothing happens that the player did not tap. The rules are in
 * scale.ts; this file draws everything again after every tap.
 */
import { h } from '../dom.ts';
import type { PlayContext, PlayWidget } from './door.ts';
import {
  CHAPTER_NAME,
  Game,
  LEVELS,
  LEVEL_LIST,
  coinLabel,
  letter,
  slateText,
  type Chapter,
  type Level,
  type Outcome,
  type Tray,
} from './scale.ts';
import { explainCards } from './scale-explain.ts';

/** The player's own best per chapter and level, for as long as the page lives. */
const bests = new Map<string, number>();
const key = (chapter: Chapter, level: Level) => `${chapter}.${level}`;

const NS = 'http://www.w3.org/2000/svg';
const hue = (id: number) => `--id:${id}`;

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
  ...kids: SVGElement[]
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  el.append(...kids);
  return el;
}

/** The scale: the beam leans to the heavier coin; the two weighed coins lie on the pans. */
function balance(w: { left: number; right: number; leftLighter: boolean } | null): SVGElement {
  const tilt = w ? (w.leftLighter ? 9 : -9) : 0;
  const pan = (x: number, id: number | null) => {
    const y = 46;
    return svgEl(
      'g',
      {},
      svgEl('path', {
        class: 'sc-bal-pan',
        d: `M${x - 14} ${y} H${x + 14} M${x - 12} ${y} L${x} 16 L${x + 12} ${y}`,
      }),
      id === null
        ? svgEl('g', {})
        : svgEl(
            'g',
            { style: hue(id) },
            svgEl('circle', {
              class: 'sc-bal-coin',
              cx: x,
              cy: y - 14,
              r: 14,
              style: `fill:hsl(calc(${id} * 47) var(--sc-coin-s) var(--sc-coin-l))`,
            }),
            Object.assign(svgEl('text', { class: 'sc-bal-txt', x, y: y - 14 }), { textContent: letter(id) }),
          ),
    );
  };
  const root = svgEl(
    'svg',
    {
      viewBox: '0 0 240 80',
      'aria-hidden': 'true',
      focusable: 'false',
      style: `--tilt:${tilt}deg`,
    },
    svgEl('path', { class: 'sc-bal-post', d: 'M120 14 V70 M96 70 H144' }),
    svgEl(
      'g',
      { class: 'sc-bal-beam' },
      svgEl('path', { class: 'sc-bal-bar', d: 'M44 14 H196' }),
      pan(44, w?.left ?? null),
      pan(196, w?.right ?? null),
    ),
  );
  return root;
}

export function scaleGame(chapter: Chapter, ctx: PlayContext): PlayWidget {
  let level: Level = 1;
  let game = new Game(chapter, LEVELS[chapter][level]);
  /** The coin in hand (tapped once), the Teiler being picked, the last answer, the scale, the final comparison. */
  let lifted: number | null = null;
  let picking = false;
  let note = '';
  let scale: { left: number; right: number; leftLighter: boolean } | null = null;
  let fresh = false;
  let winNote = '';
  let disposed = false;

  const root = h('div', {
    class: 'sc',
    'data-testid': 'scale',
    'data-chapter': String(chapter),
  });
  const board = h('div', { class: 'sc-board' });
  const explainBox = h('div', { class: 'sc-explains', hidden: true }, ...explainCards(chapter));
  root.append(board, explainBox);

  const hasSolved = () => [1, 2, 3, 4].some((c) => LEVEL_LIST.some((l) => bests.has(key(c as Chapter, l))));

  function restart(newLevel: Level) {
    level = newLevel;
    game = new Game(chapter, LEVELS[chapter][level]);
    lifted = null;
    picking = false;
    note = '';
    scale = null;
    fresh = false;
    winNote = '';
    render();
  }

  // ---------------------------------------------------------------- what a tap does

  /** All pairs the game has proven, as "lo>hi" keys: to say what a weighing taught beyond the pair itself. */
  function provenSet(): Set<string> {
    const s = new Set<string>();
    for (let a = 0; a < game.n; a++) for (let b = 0; b < game.n; b++) if (a !== b && game.proven(a, b) === 'lt') s.add(`${a}<${b}`);
    return s;
  }

  function answer(o: Outcome, before: Set<string>, a: number) {
    if (o.kind === 'known') {
      note = `Das weißt du schon: ${letter(o.lo)} < ${letter(o.hi)}. Keine Wägung.`;
      return;
    }
    scale = {
      left: a,
      right: a === o.lo ? o.hi : o.lo,
      leftLighter: a === o.lo,
    };
    fresh = true;
    note = `${letter(o.lo)} ist leichter als ${letter(o.hi)}.`;
    const learned = [...provenSet()].filter((p) => !before.has(p) && p !== `${o.lo}<${o.hi}`);
    if (learned.length > 0) {
      const text = learned.slice(0, 2).map((p) =>
        p
          .split('<')
          .map((x) => letter(Number(x)))
          .join(' < '),
      );
      note += ` Daraus folgt auch: ${text.join(', ')}${learned.length > 2 ? ` und ${learned.length - 2} mehr` : ''}.`;
    }
  }

  function finish() {
    if (!game.solved) return;
    const k = key(chapter, level);
    const n = game.count;
    const best = bests.get(k);
    if (best === undefined) winNote = 'Dein erster Versuch ist geschafft.';
    else if (n < best) winNote = `Neuer Bestwert! Vorher: ${best}.`;
    else if (n === best) winNote = 'So gut wie dein Bestwert.';
    else winNote = `Dein Bestwert: ${best}. Geht es mit weniger?`;
    if (best === undefined || n < best) bests.set(k, n);
    note = 'Geschafft! Jetzt siehst du die Gewichte.';
    explainBox.hidden = false;
    ctx.done();
  }

  function tapCoin(id: number) {
    if (game.solved) return;
    const s = game.splitting;
    if (s) {
      lifted = null;
      if (s.rest.includes(id)) {
        const before = provenSet();
        const o = game.splitWeigh(id)!;
        answer(o, before, id);
        note += o.lo === id ? ' Sie geht nach links.' : ' Sie geht nach rechts.';
      } else if (id === s.d) note = 'Das ist der Teiler. Tippe die anderen Münzen.';
      else if (game.where(id) === 'shelf' && lifted === null) lifted = id;
      else note = 'Wiege erst alle Münzen mit dem Teiler.';
      return;
    }
    if (picking) {
      if (game.startSplit(id)) {
        picking = false;
        note = `Teiler: ${letter(id)}.`;
      } else note = 'Der Teiler braucht einen Haufen mit mindestens zwei Münzen.';
      return;
    }
    if (lifted === null) {
      lifted = id;
    } else if (lifted === id) lifted = null;
    else {
      const before = provenSet();
      const a = lifted;
      lifted = null;
      answer(game.weigh(a, id), before, a);
    }
  }

  function tapGap(i: number) {
    if (lifted === null || game.solved) return;
    game.place(lifted, i);
    lifted = null;
    note = '';
  }

  const act = (fn: () => void) => () => {
    fn();
    finish();
    render();
  };

  // ---------------------------------------------------------------- the picture

  function coin(id: number, extra = ''): HTMLElement {
    const text = coinLabel(game, id);
    const solved = game.solved;
    const c = h(
      'button',
      {
        type: 'button',
        class: `sc-coin${id === lifted ? ' sc-lift' : ''}${extra}`,
        style: hue(id),
        'data-testid': `sc-coin-${letter(id)}`,
        'aria-label': `Münze ${text}`,
        'aria-pressed': String(id === lifted),
        onclick: act(() => tapCoin(id)),
      },
      letter(id),
      solved ? h('span', { class: 'sc-w' }, `${game.weights[id]} g`) : null,
    );
    return c;
  }

  const pairMark = (a: number, b: number): HTMLElement => {
    const p = game.proven(a, b);
    return h('span', { class: `sc-pairmark${p ? '' : ' sc-none'}`, 'aria-hidden': 'true' }, p === 'lt' ? '<' : p === 'gt' ? '>' : '');
  };

  /** A pile: coins in a row; a mark between two neighbours only where their order is proven. */
  const pile = (ids: readonly number[], extra = ''): HTMLElement =>
    h(
      'div',
      {
        class: `sc-tray${ids.length === 0 ? ' sc-empty' : ''}`,
        'data-testid': 'sc-pile',
      },
      ...(ids.length === 0
        ? ['leer']
        : ids.flatMap((id, i) => (i === 0 ? [coin(id, extra)] : [pairMark(ids[i - 1]!, id), coin(id, extra)]))),
    );

  function splitTray(t: Extract<Tray, { kind: 'split' }>): HTMLElement {
    return h(
      'div',
      { class: 'sc-split', 'data-testid': 'sc-split' },
      h('p', { class: 'sc-label' }, h('span', {}, 'Leichter als der Teiler')),
      pile(t.left),
      h('p', { class: 'sc-label' }, h('span', {}, 'Teiler und noch nicht gewogen')),
      h('div', { class: 'sc-tray' }, coin(t.d, ' sc-teiler'), ...t.rest.map((id) => coin(id))),
      h('p', { class: 'sc-label' }, h('span', {}, 'Schwerer als der Teiler')),
      pile(t.right),
    );
  }

  function table(): HTMLElement {
    const back =
      lifted !== null && game.where(lifted) === 'shelf'
        ? h(
            'button',
            {
              type: 'button',
              class: 'sc-btn',
              'data-testid': 'sc-table-back',
              onclick: act(() => {
                game.unplace(lifted!);
                lifted = null;
                note = '';
              }),
            },
            'Zurück auf den Tisch',
          )
        : null;
    return h(
      'div',
      { class: 'sc-table', 'data-testid': 'sc-table' },
      h('p', { class: 'sc-label' }, h('span', {}, 'Tisch')),
      ...(game.trays.length === 0
        ? [h('div', { class: 'sc-tray sc-empty' }, 'Alle Münzen liegen im Regal.')]
        : game.trays.map((t) => (t.kind === 'split' ? splitTray(t) : pile(t.ids)))),
      back,
    );
  }

  function shelf(): HTMLElement {
    const n = game.shelf.length;
    const drop = lifted !== null && !game.solved;
    const gap = (i: number) => {
      const m = i > 0 && i < n ? game.mark(i) : null;
      return h(
        'button',
        {
          type: 'button',
          class: `sc-gap${drop ? ' sc-drop' : ''}`,
          'data-testid': `sc-gap-${i}`,
          'data-mark': m ?? '',
          'aria-label':
            m === null
              ? 'Lücke am Rand'
              : m === '<'
                ? 'Reihenfolge bewiesen'
                : m === '>'
                  ? 'Reihenfolge falsch bewiesen'
                  : 'Reihenfolge unbekannt',
          disabled: !drop,
          onclick: act(() => tapGap(i)),
        },
        m ?? (drop ? '+' : ''),
      );
    };
    const rows: HTMLElement[] = [];
    if (n === 0)
      rows.push(
        h(
          'div',
          { class: 'sc-row' },
          h(
            'button',
            {
              type: 'button',
              class: `sc-gap sc-wide${drop ? ' sc-drop' : ''}`,
              'data-testid': 'sc-gap-0',
              disabled: !drop,
              onclick: act(() => tapGap(0)),
            },
            drop ? 'Hier ablegen' : 'Das Regal ist leer',
          ),
        ),
      );
    else {
      const per = Math.ceil(n / Math.ceil(n / 4));
      for (let from = 0; from < n; from += per) {
        const ids = game.shelf.slice(from, from + per);
        rows.push(
          h(
            'div',
            { class: 'sc-row' },
            ...ids.flatMap((id, k) => [gap(from + k), coin(id, game.solved ? ' sc-sortedcoin' : '')]),
            from + per >= n ? gap(n) : null,
          ),
        );
        if (game.solved)
          for (const el of rows[rows.length - 1]!.querySelectorAll<HTMLElement>('.sc-coin'))
            el.style.setProperty('--k', String(game.shelf.indexOf(Number(letterToId(el)))));
      }
    }
    return h(
      'div',
      { class: 'sc-shelf', 'data-testid': 'sc-shelf' },
      h('p', { class: 'sc-label' }, h('span', {}, 'leicht'), h('span', {}, 'Regal'), h('span', {}, 'schwer')),
      ...rows,
    );
  }

  const letterToId = (el: HTMLElement) => (el.dataset.testid ?? '').slice(-1).charCodeAt(0) - 65;

  function hint(): string {
    if (game.solved) return winNote;
    if (game.splitting) return 'Tippe die anderen Münzen: leichter geht nach links, schwerer nach rechts.';
    if (picking) return 'Tippe die Münze, die der Teiler sein soll.';
    if (lifted !== null) return 'Tippe eine zweite Münze zum Wiegen oder eine Lücke im Regal.';
    if (game.count === 0 && game.shelf.length === 0)
      return chapter >= 3
        ? 'Tippe eine Münze, dann eine zweite: so wiegst du. Oder nimm den Teiler.'
        : 'Tippe eine Münze, dann eine zweite: so wiegst du.';
    if (game.trays.length > 0) return 'Wiege und lege die Münzen ins Regal: leichte nach links.';
    const marks = game.marks();
    if (marks.includes('>')) return 'Rot: dieses Paar liegt falsch herum. Tippe eine Münze und eine Lücke.';
    return 'Grau: das Paar ist noch nicht bewiesen. Wiege die Nachbarn.';
  }

  function slate(): HTMLElement {
    const items = game.slate.map(slateText).reverse();
    const li = (t: string) => h('li', { class: 'sc-slate-item' }, t);
    return h(
      'div',
      { class: 'sc-slate', 'data-testid': 'sc-slate' },
      h('strong', {}, 'Tafel'),
      items.length === 0 ? h('div', {}, 'Noch nichts gewogen.') : h('ol', {}, ...items.slice(0, 4).map(li)),
      items.length > 4
        ? h('details', {}, h('summary', {}, `Ältere Wägungen (${items.length - 4})`), h('ol', {}, ...items.slice(4).map(li)))
        : null,
    );
  }

  function ledger(): HTMLElement {
    return h(
      'table',
      { class: 'sc-ledger', 'data-testid': 'sc-ledger' },
      h('caption', {}, 'Dein Kassenbuch: Wägungen'),
      h('thead', {}, h('tr', {}, h('th', {}), ...LEVEL_LIST.map((l) => h('th', {}, `Stufe ${l}`)))),
      h(
        'tbody',
        {},
        ...([1, 2, 3, 4] as const).map((c) =>
          h(
            'tr',
            {},
            h('th', {}, CHAPTER_NAME[c]),
            ...LEVEL_LIST.map((l) =>
              h('td', { class: c === chapter && l === level ? 'sc-here' : '' }, String(bests.get(key(c, l)) ?? '·')),
            ),
          ),
        ),
      ),
    );
  }

  function render() {
    if (disposed) return;
    const best = bests.get(key(chapter, level));
    const wrap = h('div', {
      class: `sc-bal${fresh && !ctx.reducedMotion ? ' sc-tip' : ''}`,
      'data-testid': 'sc-scale',
    });
    wrap.append(balance(scale));
    fresh = false;
    const showHint = hint();
    const parts: (Node | null)[] = [
      h(
        'div',
        { class: 'sc-tabs', role: 'group', 'aria-label': 'Stufe' },
        ...LEVEL_LIST.map((l) =>
          h(
            'button',
            {
              type: 'button',
              class: `sc-tab${l === level ? ' current' : ''}${bests.has(key(chapter, l)) ? ' solved' : ''}`,
              'data-testid': `sc-level-${l}`,
              'aria-pressed': String(l === level),
              onclick: () => restart(l),
            },
            LEVELS[chapter][l].label,
          ),
        ),
      ),
      h('p', { class: 'sc-goal', 'data-testid': 'sc-goal' }, 'Ziel: alle Münzen im Regal, leicht links, alle Zeichen grün.'),
      h(
        'div',
        { class: 'sc-bar' },
        wrap,
        h(
          'div',
          { class: 'sc-counts' },
          h('span', { 'data-testid': 'sc-count' }, `Wägungen: ${game.count}`),
          best !== undefined ? h('span', { class: 'sc-best', 'data-testid': 'sc-best' }, `Bestwert: ${best}`) : null,
        ),
      ),
      h(
        'div',
        {
          class: `sc-hint${game.solved ? ' sc-ok' : ''}`,
          'aria-live': 'polite',
          'data-testid': 'sc-hint',
        },
        note ? h('span', { class: 'sc-note', 'data-testid': 'sc-note' }, note) : null,
        h('span', { class: note ? 'sc-more' : '' }, game.solved ? winNote : showHint),
      ),
      table(),
      game.hasDivider && !game.solved
        ? game.splitting
          ? h(
              'button',
              {
                type: 'button',
                class: 'sc-btn',
                'data-testid': 'sc-divider-cancel',
                disabled: !!(game.splitting.left.length || game.splitting.right.length),
                onclick: act(() => {
                  game.cancelSplit();
                  note = '';
                }),
              },
              'Teiler weglegen',
            )
          : h(
              'button',
              {
                type: 'button',
                class: `sc-btn${picking ? ' sc-on' : ''}`,
                'data-testid': 'sc-divider',
                'aria-pressed': String(picking),
                onclick: act(() => {
                  picking = !picking;
                  lifted = null;
                  note = '';
                }),
              },
              picking ? 'Teiler: tippe eine Münze' : 'Teiler',
            )
        : null,
      shelf(),
      slate(),
      game.solved
        ? h(
            'div',
            { class: 'sc-solved', 'data-testid': 'sc-solved' },
            h(
              'button',
              {
                type: 'button',
                class: 'sc-btn',
                'data-testid': 'sc-again',
                onclick: () => restart(level),
              },
              'Nochmal',
            ),
            level < 3
              ? h(
                  'button',
                  {
                    type: 'button',
                    class: 'sc-btn sc-primary',
                    'data-testid': 'sc-nextlevel',
                    onclick: () => restart((level + 1) as Level),
                  },
                  'Nächste Stufe',
                )
              : null,
          )
        : null,
      hasSolved() ? ledger() : null,
    ];
    board.replaceChildren(...parts.filter((x): x is Node => x !== null));
    explainBox.hidden = !LEVEL_LIST.some((l) => bests.has(key(chapter, l)));
  }

  render();
  return {
    root,
    dispose() {
      disposed = true;
    },
  };
}
