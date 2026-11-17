/**
 * Der Geldwechsler (door G1) in the picture: the table with the old stack on the left, the middle (substacks, or the
 * divider and its piles) and the new stack on the right; above it the hand, the scale with the last weighing, the
 * counter "Wägungen" and one line that says what to do next (the button to press pulses). Only taps, no dragging.
 * The rules are in scale.ts; this file draws the table again after every move.
 */
import { h } from '../dom.ts';
import type { PlayContext, PlayWidget } from './door.ts';
import { Table, levelCoins, levelLabel, levelPlace, mergeSorted, mulberry32, type Chapter, type Level, type Seg, type Weighing } from './scale.ts';
import { explainCards } from './scale-explain.ts';

const WEIGH_MS = 400;
const LEVEL_LIST: readonly Level[] = [1, 2, 3];

/** The player's own best per chapter and level, for as long as the page lives. */
const bests = new Map<string, number>();
const key = (chapter: Chapter, level: Level) => `${chapter}.${level}`;

const gram = (w: number) => `${w} g`;
const weighingText = (w: Weighing & { lighter: boolean }) => `${gram(w.a)} ${w.a < w.b ? '<' : '>'} ${gram(w.b)}`;

const coin = (w: number, extra = '', i = 0) =>
  h('span', { class: `sc-coin${extra}`, 'data-w': String(w), style: `--i:${i};--cw:${40 + Math.round((w - 8) * 0.45)}px` }, gram(w));

/** A stack as coins, top first. */
function stack(coins: readonly number[], cls = '', mark?: (w: number, i: number) => string): HTMLElement {
  return h('div', { class: `sc-stack ${cls}` }, ...coins.map((w, i) => coin(w, mark?.(w, i) ?? '', i)));
}

const BALANCE = `<svg viewBox="0 0 60 30" aria-hidden="true" focusable="false">
  <path class="sc-bal-post" d="M30 8 V27 M20 27 H40"/>
  <g class="sc-bal-beam"><path d="M8 8 H52"/><path d="M8 8 L3 19 H13Z M52 8 L47 19 H57Z"/></g>
</svg>`;

export function scaleGame(chapter: Chapter, ctx: PlayContext): PlayWidget {
  const rand = mulberry32(Math.floor(Math.random() * 2 ** 31));
  let level: Level = 1;
  let table = new Table(chapter, levelCoins(chapter, level), rand, levelPlace(chapter, level));
  let busy = false;
  let shake: number | null = null;
  /** The weighing on the scale, and which way the beam leans (-1 left pan lighter, 1 heavier). */
  let scale: { text: string; tilt: number } | null = null;
  /** Merge being replayed one weighing at a time. */
  let play: {
    at: number;
    skip: number;
    a: number[];
    b: number[];
    out: number[];
    steps: Weighing[];
    k: number;
  } | null = null;
  let selected: number | null = null;
  /** What the last move did, in one short line, and the coin that just arrived (it pops). */
  let note: string | null = null;
  let pop: number | null = null;
  /** The substack end that was just weighed with the hand coin. */
  let cmp: { i: number; end: 'top' | 'bottom' } | null = null;
  /** After a solved level: how it compares with the player's own earlier best. */
  let winNote = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;

  const root = h('div', {
    class: 'sc',
    'data-testid': 'scale',
    'data-chapter': String(chapter),
  });
  const board = h('div', { class: 'sc-board' });
  const cards = explainCards(chapter);
  const explainBox = h('div', { class: 'sc-explains', hidden: true }, ...cards);
  root.append(board, explainBox);

  const hasSolved = () => LEVEL_LIST.some((l) => bests.has(key(chapter, l)));

  function after(ms: number, fn: () => void) {
    if (ctx.reducedMotion || ms <= 0) return fn();
    busy = true;
    timer = setTimeout(() => {
      if (disposed) return;
      busy = false;
      fn();
    }, ms);
  }

  function restart(newLevel: Level) {
    clearTimeout(timer);
    busy = false;
    play = null;
    selected = null;
    scale = null;
    shake = null;
    note = null;
    pop = null;
    cmp = null;
    winNote = '';
    level = newLevel;
    table = new Table(chapter, levelCoins(chapter, level), rand, levelPlace(chapter, level));
    render();
  }

  /** After a move: note a solved level, then draw. */
  function moved() {
    if (table.result) {
      const k = key(chapter, level);
      const n = table.comparisons;
      const best = bests.get(k);
      if (best === undefined) winNote = 'Dein erster Versuch ist geschafft.';
      else if (n < best) winNote = `Neuer Bestwert! Vorher: ${best}.`;
      else if (n === best) winNote = 'So gut wie dein Bestwert.';
      else winNote = `Dein Bestwert: ${best}. Geht es mit weniger?`;
      if (best === undefined || n < best) bests.set(k, n);
      explainBox.hidden = false;
      ctx.done();
    }
    render();
  }

  function weighed(w: (Weighing & { lighter: boolean }) | null, ms = WEIGH_MS) {
    if (w) scale = { text: weighingText(w), tilt: w.a < w.b ? -1 : 1 };
    render();
    after(ms, () => render());
  }

  // ---------------------------------------------------------------- the moves

  const take = () => {
    cmp = null;
    pop = null;
    if (table.take()) render();
  };

  const weighTop = (i: number) => {
    const placed = table.weighTop(i);
    shake = placed ? null : i;
    cmp = { i, end: 'top' };
    const l = table.last!;
    note = placed ? `${gram(l.a)} ist leichter: sie liegt obenauf.` : `${gram(l.a)} ist schwerer: sie passt nicht obenauf.`;
    pop = placed ? l.a : null;
    const last = table.last;
    if (table.result) moved();
    else weighed(last);
  };

  const weighBottom = (i: number) => {
    const placed = table.weighBottom(i);
    shake = placed ? null : i;
    cmp = { i, end: 'bottom' };
    const l = table.last!;
    note = placed ? `${gram(l.a)} ist schwerer: sie rutscht nach unten.` : `${gram(l.a)} ist leichter: sie passt nicht nach unten.`;
    pop = placed ? l.a : null;
    const last = table.last;
    if (table.result) moved();
    else weighed(last);
  };

  const newSub = () => {
    cmp = null;
    note = 'Ein neuer Stapel.';
    pop = table.hand;
    table.newSub();
    moved();
  };

  const tapSub = (i: number) => {
    if (busy) return;
    if (selected === null) {
      selected = i;
      render();
      return;
    }
    if (selected === i) {
      selected = null;
      render();
      return;
    }
    const a = selected;
    selected = null;
    cmp = null;
    const before = table.comparisons;
    const first = Math.min(a, i);
    if (ctx.reducedMotion) {
      table.merge(a, i);
      scale = table.last
        ? {
            text: weighingText(table.last),
            tilt: table.last.a < table.last.b ? -1 : 1,
          }
        : null;
      note = `Gemischt: ${table.comparisons - before} Wägungen.`;
      moved();
      return;
    }
    const { steps } = mergeSorted(table.subs[a]!, table.subs[i]!);
    play = {
      at: first,
      skip: Math.max(a, i),
      a: [...table.subs[first === a ? a : i]!],
      b: [...table.subs[first === a ? i : a]!],
      out: [],
      steps,
      k: 0,
    };
    busy = true;
    const tick = () => {
      if (disposed || !play) return;
      const s = play.steps[play.k]!;
      play.k++;
      scale = {
        text: weighingText({ ...s, lighter: s.a < s.b }),
        tilt: s.a < s.b ? -1 : 1,
      };
      const side = s.a < s.b ? play.a : play.b;
      play.out.push(side.shift()!);
      if (play.k >= play.steps.length) {
        timer = setTimeout(() => {
          if (disposed) return;
          play = null;
          busy = false;
          table.merge(a, i);
          note = `Gemischt: ${steps.length} Wägungen.`;
          moved();
        }, WEIGH_MS);
        // The rest (one side empty) follows for free.
        play.out.push(...play.a.splice(0), ...play.b.splice(0));
      } else timer = setTimeout(tick, WEIGH_MS);
      render();
    };
    tick();
  };

  const drawDivider = () => {
    note = null;
    table.drawDivider();
    render();
  };

  const weighDivider = () => {
    const side = table.weighDivider();
    const last = table.last;
    note = side === 'left' ? `${gram(last!.a)} ist leichter: nach links.` : `${gram(last!.a)} ist schwerer: nach rechts.`;
    pop = last!.a;
    if (table.result) moved();
    else weighed(last);
  };

  const openPile = (i: number) => {
    table.openPile(i);
    render();
  };

  // ---------------------------------------------------------------- drawing

  const btn = (
    label: string,
    testId: string,
    onclick: () => void,
    opts: {
      cls?: string;
      pulse?: boolean;
      disabled?: boolean;
      aria?: string;
    } = {},
  ) =>
    h(
      'button',
      {
        type: 'button',
        class: `sc-btn ${opts.cls ?? ''}${opts.pulse ? ' sc-pulse' : ''}`,
        'data-testid': testId,
        'aria-label': opts.aria,
        disabled: busy || !!opts.disabled,
        onclick,
      },
      label,
    );

  function hint(): string {
    const t = table;
    switch (t.phase) {
      case 'done':
        if (chapter === 4) {
          const u = t.unsorted();
          return `Gefunden: ${t.result![0]} g liegt auf Platz ${t.place}! ${t.comparisons} Wägungen${u > 0 ? `, ${u} Münzen blieben ungeordnet` : ''}. ${winNote}`;
        }
        return `Sortiert! ${t.comparisons} Wägungen. ${winNote}`;
      case 'draw':
        return 'Ziehe einen Teiler aus dem alten Stapel.';
      case 'take':
        return 'Nimm die oberste Münze vom alten Stapel.';
      case 'hold':
        if (chapter >= 3) return 'Wiege die Münze mit dem Teiler: leichter nach links, schwerer nach rechts.';
        if (t.subs.length === 0) return 'Lege die Münze als neuen Stapel hin.';
        return chapter === 1
          ? 'Wiege sie mit einer Stapelspitze oder leg einen neuen Stapel an.'
          : 'Wiege sie mit oben oder unten oder leg einen neuen Stapel an.';
      case 'merge':
        if (play) return 'Die Münzen werden gewogen und gemischt.';
        return selected === null ? 'Alle liegen in Stapeln. Tippe zwei Stapel an: sie werden gemischt.' : 'Tippe den zweiten Stapel an.';
      case 'pick':
        if (chapter === 4) return `Platz ${t.place} liegt im goldenen Stapel. Tippe ihn an: nur den musst du noch ordnen.`;
        return 'Tippe einen Stapel mit mehreren Münzen an: er wird der alte Stapel.';
    }
  }

  const oldColumn = () => {
    const t = table;
    const canTake = t.phase === 'take';
    const top = t.old[0];
    const rest = t.old.slice(1);
    const topEl: HTMLElement | null =
      top === undefined
        ? null
        : canTake
          ? h(
              'button',
              {
                type: 'button',
                class: 'sc-coin sc-take sc-pulse',
                'data-testid': 'sc-old-top',
                'aria-label': `Oberste Münze nehmen: ${gram(top)}`,
                disabled: busy,
                onclick: take,
              },
              gram(top),
            )
          : coin(top);
    return h(
      'div',
      { class: 'sc-col sc-old', 'data-testid': 'sc-old' },
      h('span', { class: 'sc-label' }, 'Alter Stapel'),
      t.old.length === 0 ? h('div', { class: 'sc-stack sc-empty' }) : h('div', { class: 'sc-stack' }, ...(topEl ? [topEl] : []), ...rest.map((w) => coin(w))),
    );
  };

  const newColumn = () =>
    h(
      'div',
      { class: 'sc-col sc-new', 'data-testid': 'sc-new' },
      h('span', { class: 'sc-label' }, chapter === 4 ? 'Gefunden' : 'Neuer Stapel'),
      table.result ? stack(table.result, 'sc-solved-stack') : h('div', { class: 'sc-stack sc-empty' }),
    );

  /** A substack with its buttons (chapters 1, 2) or as one button while merging. */
  function subColumn(coins: readonly number[], i: number): HTMLElement {
    const t = table;
    const merging = t.phase === 'merge' && !play;
    const holding = t.phase === 'hold';
    const body = stack(coins, `${shake === i ? 'sc-shake' : ''}${selected === i ? ' sc-sel' : ''}`, (_w, k) =>
      (cmp?.i === i && holding && (cmp.end === 'top' ? k === 0 : k === coins.length - 1) ? ' sc-cmp' : ''),
    );
    if (merging) {
      const b = h(
        'button',
        {
          type: 'button',
          class: `sc-sub-btn${selected === i ? ' sc-sel' : ''}`,
          'data-testid': `sc-sub-${i}`,
          'aria-pressed': String(selected === i),
          'aria-label': `Stapel ${i + 1} mit ${coins.length} Münzen wählen`,
          disabled: busy,
          onclick: () => tapSub(i),
        },
        body,
      );
      return h('div', { class: 'sc-col sc-sub' }, b);
    }
    return h(
      'div',
      { class: 'sc-col sc-sub', 'data-testid': `sc-col-${i}` },
      holding
        ? btn('▲ oben', `sc-top-${i}`, () => weighTop(i), {
            cls: 'sc-weigh',
            aria: `Mit der obersten Münze von Stapel ${i + 1} wiegen`,
          })
        : h('span', { class: 'sc-gap' }),
      body,
      holding && chapter === 2
        ? btn('▼ unten', `sc-bottom-${i}`, () => weighBottom(i), {
            cls: 'sc-weigh',
            aria: `Mit der untersten Münze von Stapel ${i + 1} wiegen`,
          })
        : h('span', { class: 'sc-gap' }),
    );
  }

  function middleSorting(): HTMLElement[] {
    const t = table;
    const cols: HTMLElement[] = [];
    if (play) {
      for (const [n, s] of t.subs.entries()) {
        if (n === play.skip) continue;
        if (n === play.at) {
          cols.push(
            h('div', { class: 'sc-col sc-sub sc-merging' }, stack(play.a, '', (_w, i) => (i === 0 ? ' sc-cmp' : ''))),
            h('div', { class: 'sc-col sc-sub sc-merging' }, stack(play.b, '', (_w, i) => (i === 0 ? ' sc-cmp' : ''))),
            h('div', { class: 'sc-col sc-sub sc-out' }, stack(play.out, '', (_w, i) => (i === 0 ? ' sc-pop' : ''))),
          );
          continue;
        }
        cols.push(subColumn(s, n));
      }
      return cols;
    }
    t.subs.forEach((s, i) => cols.push(subColumn(s, i)));
    if (t.phase === 'hold') {
      cols.push(
        h(
          'div',
          { class: 'sc-col sc-sub' },
          h('span', { class: 'sc-gap' }),
          btn(t.subs.length === 0 ? 'Neuer Stapel' : '+ Neu', 'sc-newsub', newSub, {
            cls: 'sc-new-btn',
            pulse: t.subs.length === 0,
            aria: 'Als neuen Stapel hinlegen',
          }),
        ),
      );
    }
    return cols;
  }

  function middleRow(): HTMLElement[] {
    const t = table;
    const ranges = t.ranges();
    const goal = t.targetIndex();
    const place = (i: number) => {
      if (chapter !== 4) return null;
      const [a, b] = ranges[i]!;
      return h('span', { class: 'sc-label sc-place' }, a === b ? `Platz ${a}` : `Plätze ${a}–${b}`);
    };
    return t.row.map((s: Seg, i) => {
      if (s.kind === 'open') {
        const holding = t.phase === 'hold';
        return h(
          'div',
          { class: 'sc-zone', 'data-testid': 'sc-zone' },
          h(
            'div',
            { class: 'sc-col sc-left', 'data-testid': 'sc-left' },
            h('span', { class: 'sc-label' }, 'leichter'),
            t.left.length ? stack(t.left) : h('div', { class: 'sc-stack sc-empty' }),
          ),
          h(
            'div',
            { class: 'sc-col sc-divider', 'data-testid': 'sc-divider' },
            h('span', { class: 'sc-label' }, 'Teiler'),
            t.divider === null
              ? t.phase === 'draw'
                ? btn('Teiler ziehen', 'sc-draw', drawDivider, {
                    cls: 'sc-new-btn',
                    pulse: true,
                  })
                : h('div', { class: 'sc-stack sc-empty' })
              : h('div', { class: 'sc-stack' }, coin(t.divider, ' sc-pivot')),
            holding
              ? btn('wiegen', 'sc-weigh-divider', weighDivider, {
                  cls: 'sc-weigh',
                  pulse: true,
                  aria: 'Münze mit dem Teiler wiegen',
                })
              : h('span', { class: 'sc-gap' }),
          ),
          h(
            'div',
            { class: 'sc-col sc-right', 'data-testid': 'sc-right' },
            h('span', { class: 'sc-label' }, 'schwerer'),
            t.right.length ? stack(t.right) : h('div', { class: 'sc-stack sc-empty' }),
          ),
        );
      }
      if (s.kind === 'coin')
        return h(
          'div',
          { class: `sc-col sc-single${chapter === 4 && i === goal ? ' sc-goal-seg' : ''}` },
          place(i),
          h('div', { class: 'sc-stack' }, coin(s.coin, s.divider ? ' sc-pivot' : '')),
        );
      const pick = t.phase === 'pick' && (chapter !== 4 || i === goal);
      const inner = stack(s.coins);
      return h(
        'div',
        { class: `sc-col sc-pile${chapter === 4 ? (i === goal ? ' sc-goal-seg' : ' sc-skip') : ''}` },
        place(i),
        pick
          ? h(
              'button',
              {
                type: 'button',
                class: 'sc-sub-btn',
                'data-testid': `sc-pile-${i}`,
                'aria-label': `Stapel mit ${s.coins.length} Münzen öffnen`,
                disabled: busy,
                onclick: () => openPile(i),
              },
              inner,
            )
          : inner,
      );
    });
  }

  /** The player's own bests for the same three stacks in chapters 1 to 3: the same coins, different ways. */
  function ledger(): HTMLElement {
    const cell = (c: Chapter, l: Level) => {
      const v = bests.get(key(c, l));
      return h('td', { class: c === chapter ? 'sc-here' : '' }, v === undefined ? '·' : String(v));
    };
    return h(
      'table',
      { class: 'sc-ledger', 'data-testid': 'sc-ledger' },
      h('caption', {}, 'Dein Kassenbuch: Wägungen'),
      h('thead', {}, h('tr', {}, h('th', {}), h('th', {}, 'Oben drauf'), h('th', {}, 'Oben/unten'), h('th', {}, 'Teiler'))),
      h('tbody', {}, ...LEVEL_LIST.map((l) => h('tr', {}, h('th', {}, levelLabel(chapter, l)), cell(1, l), cell(2, l), cell(3, l)))),
    );
  }

  function render() {
    if (disposed) return;
    const t = table;
    const best = bests.get(key(chapter, level));
    const shown = t.comparisons - (play ? play.steps.length - play.k : 0);
    const tilt = scale?.tilt ?? 0;
    const bal = h('span', { class: 'sc-bal' });
    bal.innerHTML = BALANCE;
    board.replaceChildren(
      ...([
        h(
          'div',
          { class: 'sc-tabs', role: 'group', 'aria-label': 'Münzen' },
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
              h('b', {}, `${bests.has(key(chapter, l)) ? '✓ ' : ''}${l}`),
              h('small', {}, levelLabel(chapter, l)),
            ),
          ),
        ),
        h(
          'div',
          { class: 'sc-bar' },
          h(
            'div',
            {
              class: 'sc-scale',
              'data-testid': 'sc-scale',
              'data-tilt': String(tilt),
              'aria-live': 'off',
            },
            bal,
            h('span', { class: 'sc-scale-text' }, scale?.text ?? 'Waage leer'),
          ),
          h(
            'div',
            { class: 'sc-counts' },
            h('span', { 'data-testid': 'sc-count' }, `Wägungen: ${shown}`),
            best !== undefined ? h('span', { class: 'sc-best', 'data-testid': 'sc-best' }, `Bestwert: ${best}`) : null,
          ),
        ),
        chapter === 4 && t.place !== null
          ? h('p', { class: 'sc-want', 'data-testid': 'sc-want' }, `Gesucht: Platz ${t.place} von ${t.size}, von leicht nach schwer.`)
          : null,
        h(
          'p',
          {
            class: `sc-hint${t.phase === 'done' ? ' sc-ok' : ''}`,
            'data-testid': 'sc-hint',
            'aria-live': 'polite',
          },
          note && t.phase !== 'done' ? h('span', { class: 'sc-note', 'data-testid': 'sc-note' }, note) : null,
          hint(),
        ),
        h(
          'div',
          { class: 'sc-hand', 'data-testid': 'sc-hand' },
          h('span', { class: 'sc-label' }, 'In der Hand'),
          t.hand !== null ? coin(t.hand, ' sc-held') : h('span', { class: 'sc-hand-empty' }, '–'),
        ),
        h(
          'div',
          { class: 'sc-table' },
          oldColumn(),
          h(
            'div',
            { class: 'sc-middle', 'data-testid': 'sc-middle' },
            ...(chapter >= 3 ? (t.phase === 'done' && chapter === 3 ? [] : middleRow()) : t.phase === 'done' ? [] : middleSorting()),
          ),
          newColumn(),
        ),
        t.result
          ? h(
              'div',
              { class: 'sc-solved', 'data-testid': 'sc-solved' },
              btn('Nochmal', 'sc-again', () => restart(level), {
                cls: 'sc-again',
              }),
              level < 3 ? btn('Nächstes Level', 'sc-nextlevel', () => restart((level + 1) as Level), { cls: 'sc-primary' }) : null,
            )
          : null,
      ].filter((x): x is NonNullable<typeof x> => x !== null)),
    );
    if (chapter < 4 && hasSolved()) board.append(ledger());
    explainBox.hidden = !hasSolved();
    if (pop !== null && !ctx.reducedMotion) {
      board.querySelector(`.sc-table .sc-coin[data-w="${pop}"]`)?.classList.add('sc-pop');
    }
    pop = null;
  }

  render();
  return {
    root,
    dispose() {
      disposed = true;
      clearTimeout(timer);
    },
  };
}
