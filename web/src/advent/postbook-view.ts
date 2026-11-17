/**
 * S13 "Das Postbuch" in the browser, on the Fadenbrett (threads-view.ts); rules in postbook.ts.
 *
 * The board: ten portraits pinned to cork, each letter a thread from sender to receiver (bold for the day the book is
 * open at, faint for the days before; red where the player coloured it), a badge with how many letters someone got.
 * The Postbuch below (beside it on a wide screen): one ribbon per day and "Alle", the page lists the day's letters;
 * tapping a line (or a thread) colours its thread red. When a day passes, the scribe writes each letter into the book
 * the moment it goes out, and a small envelope flies along its thread; the badge bumps when it arrives.
 *
 * - sealGame (Schritt 1): day 1 comes in; break Albrecht's seal (his sister's apple-cake recipe, he warns the others,
 *   the week runs on and the plotters fall silent) or look at the book first.
 * - headGame (Schritt 2): let the days pass ("Ein Tag vergeht" or "Bis Tag 8"), page through the book, drag portraits,
 *   colour threads, then point at someone: "… ist der Kopf!". Wrong picks get the chancellor's word and a bubble;
 *   Hartwig ends the step and the chain plays again in gold.
 * - arrestGame (Schritt 3): tap the portraits to put them on the list for the morning, the chancellor checks it.
 * - kingGame (Schritt 4, Neue Lage): Hartwig at his desk reads the book from day 9 on, after each way of writing to
 *   the king.
 */
import { h, svg } from '../dom.ts';
import type { PlayContext, PlayWidget } from './door.ts';
import {
  accuse,
  arrestObjections,
  ARREST_DAY,
  CHAIN,
  DAYS,
  HEAD,
  hartwigReads,
  inChain,
  keyOf,
  LETTERS,
  lettersOn,
  lettersUntil,
  NAME,
  PEOPLE,
  received,
  sent,
  silencedBook,
  TITLE,
  type Accusation,
  type Letter,
  type Person,
  type Plan,
} from './postbook.ts';
import { ring, type Point } from './threads.ts';
import { createThreadBoard, type ThreadBoard, type ThreadLook } from './threads-view.ts';

const LETTERS_ABCD = 'ABCD';

// ------------------------------------------------------------------ portraits

export type Look = 'calm' | 'smile' | 'worried' | 'shock' | 'smug' | 'yawn' | 'jailed' | 'gone';

const SKIN = '<circle class="s13-skin" cx="0" cy="-3" r="8.5"/>';

/** Robe colour, what is on the head, what is in front, per person (local coordinates, frame -24..24 × -29..29). */
const LOOKS: Record<Person, { robe: string; behind?: string; hat: string; front: string }> = {
  hartwig: {
    robe: '#2f5d46',
    hat: '<path fill="#1c1c22" d="M-10 -9 Q-9 -17 0 -17 Q9 -17 10 -9 Q0 -12 -10 -9Z"/>',
    front:
      '<path fill="#b9b4ad" d="M-5 2 Q0 13 5 2 Q0 5 -5 2Z"/><path fill="none" stroke="#e8b632" stroke-width="1.6" d="M-11 14 Q0 23 11 14"/><circle fill="#e8b632" stroke="#9a7413" stroke-width="0.6" cx="0" cy="20" r="2.6"/>',
  },
  albrecht: {
    robe: '#2c4f8f',
    hat: '<path fill="#e3c26a" d="M-8 -11 Q0 -14 8 -11 L8 -6 Q0 -9 -8 -6Z"/><path fill="#e8b632" stroke="#9a7413" stroke-width="0.5" d="M-8 -10 L-8 -16 L-4 -12.5 L0 -17 L4 -12.5 L8 -16 L8 -10Z"/>',
    front: '<path fill="#f4f1ea" d="M-15 15 Q0 9 15 15 Q0 13 -15 15Z"/>',
  },
  bertram: {
    robe: '#8f2c2c',
    hat: '<rect fill="#5a3a22" x="-9.5" y="-18" width="19" height="8" rx="2"/><path stroke="#e8b632" stroke-width="1.4" d="M-9.5 -11 h19"/>',
    front: '<path fill="#3a2a20" d="M-4.5 1.8 Q-2 0.6 0 1.8 Q2 0.6 4.5 1.8 Q2 3.2 0 2.4 Q-2 3.2 -4.5 1.8Z"/>',
  },
  konrad: {
    robe: '#5b3a7a',
    hat: '<ellipse fill="#2d2440" cx="0" cy="-10" rx="12" ry="2.6"/><path fill="#2d2440" d="M-7 -10 Q-6 -18 0 -18 Q6 -18 7 -10Z"/><path fill="none" stroke="#e05a4a" stroke-width="2" stroke-linecap="round" d="M5 -14 Q14 -22 18 -16"/>',
    front: '',
  },
  gerold: {
    robe: '#7d8288',
    hat: '<path fill="#e9c4a0" d="M-8 -6 Q-8 -12 0 -12 Q8 -12 8 -6Z"/>',
    front:
      '<path fill="#2a1d15" d="M-7 0 Q-7 12 0 13 Q7 12 7 0 Q4 4 0 3.5 Q-4 4 -7 0Z"/><path fill="#6b4a2b" d="M-10 16 H10 V25 H-10Z"/><path stroke="#555" stroke-width="2.2" d="M13 25 L16 13"/><rect fill="#444" x="12" y="9" width="8" height="4.5" rx="1" transform="rotate(14 16 11)"/>',
  },
  ulrich: {
    robe: '#8a919a',
    hat: '<path fill="#a7b0ba" stroke="#5f6770" stroke-width="0.7" d="M-13 -7 Q-11 -10 -8 -10 Q-7 -19 0 -19 Q7 -19 8 -10 Q11 -10 13 -7Z"/>',
    front: '<path fill="#b33a2e" d="M-6 14 H6 V25 H-6Z"/><path stroke="#f4f1ea" stroke-width="1.6" d="M0 14 V25 M-6 19 H6"/>',
  },
  ruprecht: {
    robe: '#7a2340',
    hat: '<path fill="#a8324e" d="M-9 -8 Q-10 -17 0 -16 Q10 -16 12 -12 Q14 -9 10 -8Z"/>',
    front:
      '<circle fill="#e98c8c" opacity="0.7" cx="-5" cy="1" r="2.2"/><circle fill="#e98c8c" opacity="0.7" cx="5" cy="1" r="2.2"/><path fill="#c9a14a" stroke="#7a5a1c" stroke-width="0.5" d="M10 14 h7 l-1 5 q-2.5 2 -5 0Z M12.8 19.5 v3 h-2 h6 h-2 v-3"/>',
  },
  adelheid: {
    robe: '#c45a8a',
    behind: '<path fill="#6b3f22" d="M-10 -6 Q-12 8 -9 12 L-5 12 Q-8 2 -8 -6Z M10 -6 Q12 8 9 12 L5 12 Q8 2 8 -6Z"/>',
    hat: '<path fill="#e7a3c4" stroke="#9c4a72" stroke-width="0.5" d="M-6 -10 L5 -27 L8 -10Z"/><path fill="#f6e3ee" opacity="0.85" d="M5 -27 Q14 -16 13 -4 L10 -6 Q11 -15 5 -25Z"/>',
    front: '',
  },
  hildegard: {
    robe: '#24242a',
    behind: '<path fill="#24242a" d="M-12 12 Q-13 -14 0 -15 Q13 -14 12 12Z"/><path fill="#f4f1ea" d="M-9.5 4 Q-10 -12 0 -12.5 Q10 -12 9.5 4 Q6 10 0 10 Q-6 10 -9.5 4Z"/>',
    hat: '',
    front: '<path stroke="#e8b632" stroke-width="1.6" d="M0 15 V23 M-3 18 H3"/>',
  },
  irmgard: {
    robe: '#b07a2a',
    hat: '<path fill="#3d6fa8" d="M-10 -5 Q-11 -15 0 -15 Q11 -15 10 -5 Q6 -11 0 -11 Q-6 -11 -10 -5Z"/><path fill="#3d6fa8" d="M8 -7 l6 3 l-5 2Z"/>',
    front: '<path fill="none" stroke="#5a4a3a" stroke-width="2" d="M-17 11 V24 H-9"/>',
  },
};

function face(look: Look): string {
  const eyes =
    look === 'smug' || look === 'yawn'
      ? '<path class="s13-ink" d="M-4.4 -3.4 h2.6 M1.8 -3.4 h2.6"/>'
      : `<circle class="s13-eye" cx="-3" cy="-3.6" r="${look === 'shock' ? 1.45 : 1}"/><circle class="s13-eye" cx="3" cy="-3.6" r="${look === 'shock' ? 1.45 : 1}"/>`;
  const brows =
    look === 'worried' || look === 'jailed'
      ? '<path class="s13-ink" d="M-5 -6.6 L-1.8 -7.6 M5 -6.6 L1.8 -7.6"/>'
      : look === 'shock'
        ? '<path class="s13-ink" d="M-5 -7.8 Q-3 -9 -1.4 -7.8 M5 -7.8 Q3 -9 1.4 -7.8"/>'
        : look === 'smug'
          ? '<path class="s13-ink" d="M-5 -6.8 L-1.6 -6.2 M1.6 -7.4 L5 -8.2"/>'
          : '';
  const mouth: Record<Look, string> = {
    calm: '<path class="s13-ink" d="M-2.8 3 Q0 4.4 2.8 3"/>',
    smile: '<path class="s13-ink" d="M-3.6 2.4 Q0 6.2 3.6 2.4"/>',
    worried: '<path class="s13-ink" d="M-2.8 4.4 Q0 2.6 2.8 4.4"/>',
    shock: '<ellipse class="s13-mouth" cx="0" cy="3.8" rx="1.8" ry="2.3"/>',
    smug: '<path class="s13-ink" d="M-2.6 3.4 Q0.6 4.8 3.4 1.8"/>',
    yawn: '<ellipse class="s13-mouth" cx="0" cy="3.6" rx="2.3" ry="3"/>',
    jailed: '<path class="s13-ink" d="M-2.8 4.4 Q0 2.6 2.8 4.4"/>',
    gone: '',
  };
  return eyes + brows + mouth[look];
}

/** A portrait in its frame, centred on 0,0 (48 × 58). */
export function portrait(p: Person, look: Look = 'calm'): string {
  const frame = '<rect class="s13-frame" x="-24" y="-29" width="48" height="58" rx="2.5"/><rect class="s13-canvas" x="-20" y="-25" width="40" height="50" rx="1"/>';
  const pin = '<circle class="s13-tack" cx="0" cy="-27" r="2.6"/>';
  if (look === 'gone') return `${frame}<path class="s13-gone" d="M-12 25 Q-12 10 0 9 Q12 10 12 25 M0 6 a7 7 0 1 1 0.01 0"/><text class="s13-gone-text" x="0" y="-4">fort</text>${pin}`;
  const l = LOOKS[p];
  const body = `<path fill="${l.robe}" d="M-17 25 Q-17 11 0 9.5 Q17 11 17 25Z"/>`;
  const bars = look === 'jailed' ? '<path class="s13-bars" d="M-14 -25 V25 M-5 -25 V25 M5 -25 V25 M14 -25 V25 M-20 -8 H20"/>' : '';
  return `${frame}${l.behind ?? ''}${body}${SKIN}${face(look)}${l.hat}${l.front}${bars}${pin}`;
}

// ------------------------------------------------------------------ the board and the book

/** What survives from one step to the next: where the player put the portraits, which threads he coloured. */
export interface Desk {
  positions?: Record<string, Point>;
  marked: Set<string>;
}
export const newDesk = (): Desk => ({ marked: new Set() });
export function resetDesk(desk: Desk) {
  desk.positions = undefined;
  desk.marked.clear();
}

const BOARD = { w: 360, h: 350, pin: { w: 48, h: 58 } };
/** Around the board; Hartwig is not on top, and the plotters are spread out. */
const RING_ORDER: readonly Person[] = ['albrecht', 'ruprecht', 'hartwig', 'adelheid', 'gerold', 'hildegard', 'bertram', 'irmgard', 'ulrich', 'konrad'];
const RING = ring(RING_ORDER.length, BOARD.w, BOARD.h, { x: 30, y: 40 }, 0.5);
const HOME = Object.fromEntries(RING_ORDER.map((p, i) => [p, RING[i]!])) as Record<Person, Point>;
/** Where the portraits glide once the head is found: the plot as a tree, the innocent along the bottom. */
const TREE: Record<Person, Point> = {
  hartwig: { x: 130, y: 44 },
  ulrich: { x: 240, y: 44 },
  albrecht: { x: 60, y: 150 },
  bertram: { x: 180, y: 150 },
  konrad: { x: 300, y: 150 },
  gerold: { x: 300, y: 268 },
  ruprecht: { x: 36, y: 298 },
  adelheid: { x: 96, y: 298 },
  hildegard: { x: 156, y: 298 },
  irmgard: { x: 216, y: 298 },
};

export interface PostBoard {
  board: ThreadBoard;
  /** Draws the letters as threads. */
  paint(view: ThreadView): void;
}

export interface ThreadView {
  letters: readonly Letter[];
  /** The day the book is open at (its threads bold, earlier ones faint), or all alike. */
  page: number | 'all';
  marked: ReadonlySet<string>;
  /** Only this person's threads stay; the others go faint. */
  selected?: Person;
  /** The chain in gold. */
  gold?: boolean;
}

function lanes(letters: readonly Letter[]): Map<string, number> {
  const seen = new Map<string, number>();
  const out = new Map<string, number>();
  for (const l of letters) {
    const pair = `${l.from}>${l.to}`;
    const n = seen.get(pair) ?? 0;
    seen.set(pair, n + 1);
    out.set(keyOf(l), n);
  }
  return out;
}

export function postBoard(desk: Desk, on: { tap?(p: Person): void; tapThread?(key: string): void } = {}): PostBoard {
  const board = createThreadBoard({
    width: BOARD.w,
    height: BOARD.h,
    pinSize: BOARD.pin,
    label: 'Die Pinnwand des Kanzlers: zehn Bildnisse, jeder Brief ein Faden vom Absender zum Empfänger',
    pins: PEOPLE.map((p) => ({ id: p, at: desk.positions?.[p] ?? HOME[p], label: NAME[p], title: TITLE[p] })),
    drawPin: (id, look) => portrait(id as Person, look as Look),
    ...(on.tap ? { onTap: (id: string) => on.tap!(id as Person) } : {}),
    ...(on.tapThread ? { onTapThread: on.tapThread } : {}),
    onMove: () => {
      desk.positions = board.positions();
    },
  });
  return {
    board,
    paint(v) {
      const lane = lanes(v.letters);
      const threads: ThreadLook[] = v.letters.map((l) => {
        const k = keyOf(l);
        let tone: ThreadLook['tone'] = v.page === 'all' ? 'plain' : l.day === v.page ? 'bold' : 'faint';
        if (v.selected && l.from !== v.selected && l.to !== v.selected) tone = 'faint';
        else if (v.selected && tone === 'faint') tone = 'plain';
        const gold = v.gold && inChain(l);
        if (v.gold && !gold) tone = 'faint';
        if (gold) tone = 'bold';
        const color = v.marked.has(k) ? 'red' : gold ? 'gold' : undefined;
        return { id: k, from: l.from, to: l.to, lane: lane.get(k) ?? 0, tone, ...(color ? { color } : {}) };
      });
      board.setThreads(threads);
    },
  };
}

export interface BookView {
  el: HTMLElement;
  render(v: { days: readonly number[]; open: readonly number[]; page: number | 'all'; entries: readonly Letter[]; marked?: ReadonlySet<string>; fresh?: string; who?: Person; all?: boolean }): void;
}

const entryId = (l: Letter) => `s13-entry-${l.day}-${l.from}-${l.to}`;

/** The Postbuch: a ribbon per day (and "Alle"), the page with the day's letters. */
export function postBook(on: { page(p: number | 'all'): void; entry?(l: Letter): void }): BookView {
  const ribbons = h('div', { class: 's13-ribbons', role: 'tablist', 'aria-label': 'Tage im Postbuch' });
  const head = h('p', { class: 's13-page-head', 'data-testid': 's13-page-head' });
  const list = h('ul', { class: 's13-entries', 'data-testid': 's13-entries' });
  const el = h('section', { class: 's13-book', 'data-testid': 's13-book', 'aria-label': 'Das Postbuch' }, ribbons, h('div', { class: 's13-page' }, head, list));
  return {
    el,
    render(v) {
      ribbons.replaceChildren(
        ...v.days.map((d) =>
          h(
            'button',
            {
              type: 'button',
              role: 'tab',
              class: `s13-ribbon${v.page === d ? ' current' : ''}`,
              'data-testid': `s13-day-${d}`,
              'aria-selected': String(v.page === d),
              disabled: !v.open.includes(d),
              title: `Tag ${d}`,
              onclick: () => on.page(d),
            },
            String(d),
          ),
        ),
        ...(v.all
          ? [
              h(
                'button',
                {
                  type: 'button',
                  role: 'tab',
                  class: `s13-ribbon s13-ribbon-all${v.page === 'all' ? ' current' : ''}`,
                  'data-testid': 's13-day-all',
                  'aria-selected': String(v.page === 'all'),
                  disabled: v.open.length === 0,
                  onclick: () => on.page('all'),
                },
                'Alle',
              ),
            ]
          : []),
      );
      if (v.page === 'all') {
        head.textContent = v.open.length ? `Tag 1 bis ${Math.max(...v.open)}: ${v.entries.length} Briefe` : 'Noch leer.';
        list.replaceChildren(
          ...(v.who
            ? v.entries.filter((l) => l.from === v.who || l.to === v.who).map((l) => entry(l, v, true))
            : [h('li', { class: 's13-entries-note' }, 'Alle Fäden hängen auf der Pinnwand. Tippe auf ein Bildnis, dann stehen hier seine Briefe.')]),
        );
        return;
      }
      head.textContent = v.open.includes(v.page) ? `Tag ${v.page}` : `Tag ${v.page}: noch leer`;
      list.replaceChildren(...v.entries.map((l) => entry(l, v, false)));
    },
  };

  function entry(l: Letter, v: Parameters<BookView['render']>[0], withDay: boolean) {
    const k = keyOf(l);
    const red = v.marked?.has(k) ?? false;
    const mine = v.who !== undefined && (l.from === v.who || l.to === v.who);
    const content = [withDay ? h('span', { class: 's13-entry-day' }, `${l.day}`) : null, h('span', {}, NAME[l.from]), h('span', { class: 's13-arrow', 'aria-label': 'an' }, '→'), h('span', {}, NAME[l.to])];
    const cls = `s13-entry${red ? ' red' : ''}${mine ? ' mine' : ''}${v.fresh === k ? ' fresh' : ''}${l.from === 'kanzler' || l.to === 'koenig' ? ' kanzler' : ''}`;
    return h(
      'li',
      {},
      on.entry
        ? h('button', { type: 'button', class: cls, 'data-testid': entryId(l), 'aria-pressed': String(red), title: red ? 'Faden wieder normal' : 'Faden rot färben', onclick: () => on.entry!(l) }, ...content)
        : h('span', { class: cls, 'data-testid': entryId(l) }, ...content),
    );
  }
}

const DAY_LIST = Array.from({ length: DAYS }, (_, i) => i + 1);

/** Received letters so far, as badges. */
function paintBadges(board: ThreadBoard, letters: readonly Letter[]) {
  for (const p of PEOPLE) {
    const n = received(p, letters);
    board.badge(p, n ? String(n) : undefined);
  }
}

function sceneBox(testId: string) {
  const el = h('div', { class: 'advent-scene', 'data-testid': testId, hidden: true, 'aria-live': 'polite' });
  return {
    el,
    show(...items: (string | Node)[]) {
      el.hidden = items.length === 0;
      el.replaceChildren(...items.map((p) => (typeof p === 'string' ? h('p', {}, p) : p)));
    },
  };
}

const SPEED = { fly: 1000, gap: 300, fastFly: 520, fastGap: 110, between: 350 };

/**
 * Plays one day: the scribe writes each letter as it goes out, the envelope flies, the receiver's badge bumps on
 * arrival. `ms` 0 does it at once.
 */
async function playLetters(board: ThreadBoard, letters: readonly Letter[], fly: number, gap: number, wait: (ms: number) => Promise<void>, onSend: (l: Letter) => void, onArrive: (l: Letter) => void) {
  const flights: Promise<void>[] = [];
  const lane = lanes(letters);
  for (const l of letters) {
    onSend(l);
    flights.push(board.fly(l.from, l.to, { ms: fly, lane: lane.get(keyOf(l)) ?? 0, onArrive: () => onArrive(l) }));
    if (fly > 0) await wait(gap);
  }
  await Promise.all(flights);
}

/** The game's plumbing: a board, the book, the days that have come, what is shown. */
function investigation(ctx: PlayContext, desk: Desk, opts: { onTap?(p: Person): void; onPage?(): void; pageable?: boolean; markable?: boolean }) {
  let alive = true;
  let letters: readonly Letter[] = LETTERS;
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ctx.reducedMotion ? 0 : ms));
  const st = {
    upto: 0,
    page: 1 as number | 'all',
    selected: undefined as Person | undefined,
    gold: false,
    /** Letters of the day being written that are already in the book / have arrived. */
    written: new Set<string>(),
    arrived: new Set<string>(),
    fresh: undefined as string | undefined,
  };
  const toggle = (k: string) => {
    if (!opts.markable) return;
    if (desk.marked.has(k)) desk.marked.delete(k);
    else desk.marked.add(k);
    paint();
  };
  const pb = postBoard(desk, {
    ...(opts.onTap ? { tap: opts.onTap } : {}),
    ...(opts.markable ? { tapThread: toggle } : {}),
  });
  const book = postBook({
    page: (p) => {
      if (!opts.pageable) return;
      st.page = p;
      if (p !== 'all') st.selected = undefined;
      opts.onPage?.();
      paint();
    },
    ...(opts.markable ? { entry: (l: Letter) => toggle(keyOf(l)) } : {}),
  });
  const shown = () => letters.filter((l) => l.day < st.upto || (l.day === st.upto && st.written.has(keyOf(l))));
  const paint = () => {
    const now = shown();
    pb.paint({ letters: now, page: st.page, marked: desk.marked, ...(st.selected ? { selected: st.selected } : {}), gold: st.gold });
    paintBadges(
      pb.board,
      now.filter((l) => l.day < st.upto || st.arrived.has(keyOf(l))),
    );
    for (const p of PEOPLE) pb.board.mark(p, 'selected', p === st.selected);
    const open = DAY_LIST.filter((d) => d <= st.upto);
    const entries = st.page === 'all' ? now : now.filter((l) => l.day === st.page);
    book.render({ days: DAY_LIST, open, page: st.page, entries, marked: desk.marked, ...(st.fresh ? { fresh: st.fresh } : {}), ...(st.selected ? { who: st.selected } : {}), all: true });
  };
  /** Day `d` comes in: page to it, letters go out one by one. */
  const playDay = async (d: number, fast = false) => {
    st.upto = d;
    st.page = d;
    st.written.clear();
    st.arrived.clear();
    paint();
    const fly = ctx.reducedMotion ? 0 : fast ? SPEED.fastFly : SPEED.fly;
    await playLetters(
      pb.board,
      lettersOn(d, letters),
      fly,
      fast ? SPEED.fastGap : SPEED.gap,
      wait,
      (l) => {
        st.written.add(keyOf(l));
        st.fresh = keyOf(l);
        if (alive) paint();
      },
      (l) => {
        st.arrived.add(keyOf(l));
        if (alive) paint();
      },
    );
    st.fresh = undefined;
    if (alive) paint();
  };
  /** Show days 1..d at once. */
  const jumpTo = (d: number, page: number | 'all' = d) => {
    st.upto = d;
    st.page = page;
    st.written = new Set(lettersOn(d, letters).map(keyOf));
    st.arrived = new Set(st.written);
    paint();
  };
  /** Replays a few letters (the envelopes fly again, nothing new is written). */
  const replay = async (letters: readonly Letter[], gap = 260) => {
    const lane = lanes(lettersUntil(DAYS, letters));
    const flights: Promise<void>[] = [];
    for (const l of letters) {
      flights.push(pb.board.fly(l.from, l.to, { ms: ctx.reducedMotion ? 0 : 900, lane: lane.get(keyOf(l)) ?? 0 }));
      await wait(gap);
    }
    await Promise.all(flights);
  };
  return {
    pb,
    book,
    st,
    paint,
    playDay,
    jumpTo,
    replay,
    wait,
    /** Another book from now on (the quiet one after a broken seal). */
    useBook(next: readonly Letter[]) {
      letters = next;
    },
    alive: () => alive,
    dispose() {
      alive = false;
      pb.board.stop();
    },
  };
}

/** The board with what belongs under it, and the book (below it on a phone, on the left on a wide screen). */
function stage(book: HTMLElement, ...column: (HTMLElement | null)[]) {
  return h('div', { class: 's13-stage' }, h('div', { class: 's13-column' }, ...column), book);
}

// ------------------------------------------------------------------ Schritt 1: Siegel brechen?

const RECIPE = `<svg class="s13-letter-art" viewBox="0 0 120 70" aria-hidden="true">
  <path class="s13-paper" d="M4 6 H116 V64 H4Z"/>
  <path class="s13-paper-lines" d="M14 18 H96 M14 26 H104 M14 34 H90 M14 42 H100 M14 50 H70"/>
  <g transform="translate(102 52)"><path class="s13-seal" d="M-9 -2 L-6 -8 L0 -9 L2 -3 L-3 1Z"/><path class="s13-seal" d="M1 -1 L7 -6 L10 1 L5 7 L0 4Z"/></g>
</svg>`;

export function sealGame(ctx: PlayContext, desk: Desk): PlayWidget {
  resetDesk(desk);
  const inv = investigation(ctx, desk, {});
  const { pb } = inv;
  const scene = sceneBox('s13-scene');
  const breakIt = h('button', { type: 'button', class: 'choice', 'data-testid': 's13-break' }, h('span', { class: 'key' }, 'A'), h('span', { class: 'text' }, 'Albrechts Siegel brechen'));
  const look = h('button', { type: 'button', class: 'choice', 'data-testid': 's13-look' }, h('span', { class: 'key' }, 'B'), h('span', { class: 'text' }, 'Erst das Postbuch ansehen'));
  const choices = h('div', { class: 'advent-choices' }, breakIt, look);
  const dayLine = h('p', { class: 's13-dayline', 'data-testid': 's13-dayline' }, 'Tag 1 im Botenamt …');

  let busy = true;
  const setBusy = (b: boolean) => {
    busy = b;
    breakIt.disabled = look.disabled = b;
  };
  setBusy(true);

  void (async () => {
    await inv.wait(400);
    if (!inv.alive()) return;
    await inv.playDay(1);
    if (!inv.alive()) return;
    dayLine.textContent = 'Tag 1: Albrecht hat zwei Briefe bekommen.';
    pb.board.bubble('albrecht', { text: 'Zwei Briefe!' });
    setBusy(false);
  })();

  breakIt.addEventListener('click', async () => {
    if (busy) return;
    setBusy(true);
    look.hidden = true;
    breakIt.classList.add('picked');
    pb.board.clearBubbles();
    const letter = h('div', { class: 's13-letter', 'data-testid': 's13-recipe' }, svg(RECIPE), h('p', {}, '„Liebster Bruder, Mutter lässt grüßen. Hier das Rezept für Apfelkuchen: sechs Äpfel, zwei Hände Mehl, ein Löffel Honig … Deine Adelheid.“'));
    scene.show('Der Kanzler bricht das Siegel des Briefes von Adelheid.', letter);
    pb.board.root.scrollIntoView?.({ block: 'start', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
    await inv.wait(1400);
    if (!inv.alive()) return;
    pb.board.look('albrecht', 'shock');
    pb.board.bubble('albrecht', { text: 'Mein Siegel!', mood: 'bad' });
    scene.show(letter, 'Albrecht sieht das gebrochene Siegel. Noch in der Nacht reitet er los und warnt die anderen.');
    await inv.wait(1600);
    if (!inv.alive()) return;
    pb.board.clearBubbles();
    pb.board.look('albrecht', 'calm');
    // The week runs on, and the plotters stay silent.
    inv.useBook(silencedBook());
    for (let d = 2; d <= DAYS; d++) {
      dayLine.textContent = `Tag ${d}`;
      await inv.playDay(d, true);
      if (!inv.alive()) return;
      await inv.wait(SPEED.between);
    }
    dayLine.textContent = `Tag ${DAYS}: Das Postbuch ist still geworden.`;
    pb.board.bubble('albrecht', { text: 'Man liest mit!', mood: 'bad' });
    scene.show(
      letter,
      'Albrecht sieht das gebrochene Siegel und warnt die anderen. Danach schreibt keiner von ihnen mehr einen Brief: Im Postbuch stehen nur noch der Weinhändler und die Damen.',
      '„Jetzt wissen sie, dass wir suchen“, sagt der Kanzler leise.',
      h('p', { class: 's13-again' }, 'So wäre es gekommen. Zurück zum ersten Tag: Diesmal bleibt jedes Siegel heil.'),
    );
    ctx.done();
  });

  look.addEventListener('click', () => {
    if (busy) return;
    setBusy(true);
    breakIt.hidden = true;
    look.classList.add('picked');
    pb.board.clearBubbles();
    scene.show('„Gut“, sagt der Kanzler. „Kein Siegel wird gebrochen. Wir lesen nur, was der Postschreiber ohnehin aufschreibt.“');
    ctx.done();
  });

  return {
    root: h('div', { class: 's13-game' }, dayLine, stage(inv.book.el, pb.board.root, choices, scene.el)),
    dispose: inv.dispose,
  };
}

// ------------------------------------------------------------------ Schritt 2: Den Kopf finden

/** The chancellor's answer when the player points at someone (as paragraphs), and what that person says. */
export const ACCUSED: Record<Accusation, { say: string; mood?: 'bad' | 'good'; look: Look; scene: (p: Person) => string[] }> = {
  head: {
    say: 'Ich …?!',
    mood: 'bad',
    look: 'shock',
    scene: () => [
      '„Hartwig“, sagt der Kanzler langsam. „Mein eigener Kämmerer. Und keinen einzigen Brief haben wir gelesen.“',
    ],
  },
  busy: {
    say: 'Ich verkaufe Wein!',
    mood: 'bad',
    look: 'shock',
    scene: () => [
      'Die Wache holt den Weinhändler ab. Am Nachmittag stehen zwanzig Leute vor dem Kerker: Halb Ulmenau hat bei Ruprecht bestellt, und er hat einfach allen geschrieben. Der Kanzler lässt ihn mit einer Entschuldigung gehen.',
      '„Viele Briefe heißt nur: viel Arbeit.“',
    ],
  },
  albrecht: {
    say: 'Ich?',
    look: 'worried',
    scene: () => ['„Albrecht schreibt nur einmal etwas Auffälliges, und zwar am Tag, nachdem er selbst Post bekommen hat. Von wem?“'],
  },
  lord: {
    say: 'Ich?',
    look: 'worried',
    scene: (p) => [`„${NAME[p]} schreibt nur einmal etwas Auffälliges, und zwar am Tag, nachdem er selbst Post bekommen hat. Von wem?“`],
  },
  gerold: {
    say: 'Ich schmiede nur!',
    look: 'worried',
    scene: () => ['„Gerold bekommt an einem Tag drei Briefe und schreibt danach genau einem. Wem?“'],
  },
  ulrich: {
    say: 'Ich?',
    look: 'worried',
    scene: () => ['„Ulrich taucht erst ganz am Ende auf. Wer hat ihn geholt?“'],
  },
  unrelated: {
    say: 'Ich?',
    look: 'shock',
    scene: (p) => [`„${NAME[p]}? Ihre Briefe hängen mit keinem der anderen zusammen.“`],
  },
};

export function headGame(ctx: PlayContext, desk: Desk): PlayWidget {
  let busy = false;
  let solved = false;
  let help3 = false;
  const select = (p: Person) => {
    if (busy || solved) return;
    inv.st.selected = inv.st.selected === p ? undefined : p;
    paintAll();
  };
  const inv = investigation(ctx, desk, { onTap: select, onPage: () => paintAll(), pageable: true, markable: true });
  const { pb, st } = inv;
  const scene = sceneBox('s13-scene');
  const dayLine = h('p', { class: 's13-dayline', 'data-testid': 's13-dayline' });
  const nextDay = h('button', { type: 'button', class: 'primary', 'data-testid': 's13-next-day' }, 'Ein Tag vergeht');
  const allDays = h('button', { type: 'button', 'data-testid': 's13-all-days' }, `Bis Tag ${DAYS}`);
  const who = h('p', { class: 's13-who', 'data-testid': 's13-who', 'aria-live': 'polite' });
  const point = h('button', { type: 'button', class: 'primary', 'data-testid': 's13-accuse', hidden: true });
  const controls = h('div', { class: 's13-controls' }, nextDay, allDays);
  const pick = h('div', { class: 's13-pick' }, who, point);

  const paintAll = () => {
    inv.paint();
    const full = st.upto >= DAYS;
    dayLine.textContent = st.upto === 0 ? 'Das Postbuch ist noch leer.' : full ? `Die Woche ist um: ${DAYS} Tage im Postbuch.` : `Tag ${st.upto} von ${DAYS}`;
    dayLine.dataset.day = String(st.upto);
    controls.hidden = full || solved;
    nextDay.disabled = allDays.disabled = busy;
    const p = st.selected;
    const so = lettersUntil(st.upto);
    who.textContent = p
      ? `${TITLE[p]}: schreibt ${sent(p, so)}, bekommt ${received(p, so)}`
      : st.upto === 0
        ? 'Lass die Tage kommen.'
        : full
          ? 'Tippe auf ein Bildnis. Ziehen darfst du sie auch.'
          : 'Tippe auf ein Bildnis, um seine Fäden zu sehen.';
    point.hidden = !p || !full || solved;
    who.hidden = solved;
    point.disabled = busy;
    if (p) point.textContent = `„${NAME[p]} ist der Kopf!“`;
  };

  const runDays = async (fast: boolean, until: number) => {
    busy = true;
    pb.board.clearBubbles();
    paintAll();
    while (st.upto < until && inv.alive()) {
      await inv.playDay(st.upto + 1, fast);
      if (fast && st.upto < until) await inv.wait(SPEED.between);
    }
    busy = false;
    if (inv.alive()) paintAll();
  };
  nextDay.addEventListener('click', () => !busy && st.upto < DAYS && runDays(false, st.upto + 1));
  allDays.addEventListener('click', () => !busy && st.upto < DAYS && runDays(true, DAYS));

  const tried = new Set<Person>();
  point.addEventListener('click', async () => {
    const p = st.selected;
    if (!p || busy || solved) return;
    const a = accuse(p);
    const r = ACCUSED[a];
    pb.board.clearBubbles();
    for (const q of tried) pb.board.look(q, 'calm');
    tried.add(p);
    pb.board.look(p, r.look);
    pb.board.bubble(p, { text: r.say, ...(r.mood ? { mood: r.mood } : {}) });
    if (a !== 'head') {
      scene.show(...r.scene(p), h('p', { class: 'advent-again' }, 'Such weiter.'));
      return;
    }
    // Hartwig: the chain plays again in gold.
    solved = true;
    busy = true;
    st.selected = undefined;
    st.gold = true;
    st.page = 'all';
    paintAll();
    scene.show(...r.scene(p));
    // The board sorts itself: the plot as a tree; what the player arranged comes back in the next step.
    const before = desk.positions;
    await pb.board.glide(TREE, ctx.reducedMotion ? 0 : 1400);
    desk.positions = before;
    if (!inv.alive()) return;
    for (const step of [CHAIN.slice(0, 3), CHAIN.slice(3, 6), CHAIN.slice(6, 7), CHAIN.slice(7, 8), CHAIN.slice(8)]) {
      await inv.replay(step, 200);
      if (!inv.alive()) return;
    }
    busy = false;
    pb.board.bubble('hartwig', { text: 'Ich …?!', mood: 'bad' });
    paintAll();
    ctx.done();
  });

  paintAll();
  return {
    root: h('div', { class: 's13-game' }, dayLine, stage(inv.book.el, pb.board.root, controls, pick, scene.el)),
    async showHelp(level) {
      if (level === 2) {
        if (busy) return;
        if (st.upto < 4) await runDays(true, 4);
        if (!inv.alive()) return;
        busy = true;
        st.selected = undefined;
        st.page = 3;
        paintAll();
        await inv.replay(lettersOn(3));
        await inv.wait(900);
        if (!inv.alive()) return;
        st.page = 4;
        paintAll();
        await inv.replay(lettersOn(4));
        busy = false;
        if (inv.alive()) paintAll();
      }
      if (level === 3 && !help3) {
        help3 = true;
        if (busy) await inv.wait(1500);
        if (st.upto < DAYS) await runDays(true, DAYS);
        if (!inv.alive()) return;
        for (const c of CHAIN) desk.marked.add(keyOf(c));
        st.selected = undefined;
        st.page = 'all';
        paintAll();
        busy = true;
        paintAll();
        await inv.replay(CHAIN, 330);
        busy = false;
        if (inv.alive()) paintAll();
      }
    },
    dispose: inv.dispose,
  };
}

// ------------------------------------------------------------------ Schritt 3: Wer gehört dazu?

/** What someone on the list wrongly, or missing from it, says on the board, and the chancellor's word. */
export const OBJECTION: Record<Person, { say: string; scene: string }> = {
  hartwig: { say: '', scene: '' },
  albrecht: { say: 'Glück gehabt!', scene: 'Albrecht hat an Tag 4 dem Schmied geschrieben, gleich nach Hartwigs Brief. Bleibt er frei, ist er morgen gewarnt.' },
  bertram: { say: 'Glück gehabt!', scene: 'Bertram hat an Tag 4 dem Schmied geschrieben, gleich nach Hartwigs Brief. Bleibt er frei, ist er morgen gewarnt.' },
  konrad: { say: 'Glück gehabt!', scene: 'Konrad hat an Tag 4 dem Schmied geschrieben, gleich nach Hartwigs Brief. Bleibt er frei, ist er morgen gewarnt.' },
  gerold: { say: 'Glück gehabt!', scene: 'Gerold hat drei Briefe bekommen und Hartwig geantwortet. Und wer sonst kommt an die Schwerter aus dem Zeughaus?' },
  ulrich: { say: 'Ich öffne das Tor.', scene: 'Am Festnahmetag hat Ulrich die Burgwache. Wer öffnet Hartwigs Freunden das Tor?' },
  ruprecht: { say: 'Schon wieder ich?', scene: 'Ruprecht schreibt allen, die Wein bestellen. Viele Briefe heißt nur: viel Arbeit.' },
  adelheid: { say: 'Mein Bruder!', scene: 'Adelheid schreibt ihrem Bruder jede Woche, seit Jahren, auch lange vor Tag 3.' },
  irmgard: { say: 'Die Rechnung!', scene: 'Irmgard hat Hartwig eine Rechnung geschickt, und er hat bezahlt. Mehr nicht.' },
  hildegard: { say: 'Ich?', scene: 'Hildegards Briefe hängen mit keinem der anderen zusammen.' },
};

export function arrestGame(ctx: PlayContext, desk: Desk): PlayWidget {
  const list = new Set<Person>([HEAD]);
  let done = false;
  const toggle = (p: Person) => {
    if (done) return;
    if (p === HEAD) {
      inv.pb.board.bubble(p, { text: 'Der Kopf.' });
      return;
    }
    if (list.has(p)) list.delete(p);
    else list.add(p);
    inv.pb.board.bubble(p, undefined);
    paintAll();
  };
  const inv = investigation(ctx, desk, { onTap: toggle, pageable: true, markable: true });
  const { pb, st } = inv;
  inv.jumpTo(DAYS, 'all');
  const scene = sceneBox('s13-scene');
  const go = h('button', { type: 'button', class: 'primary', 'data-testid': 's13-arrest' });
  const names = h('p', { class: 's13-who', 'data-testid': 's13-list', 'aria-live': 'polite' });

  const paintAll = () => {
    inv.paint();
    for (const p of PEOPLE) pb.board.mark(p, 'listed', list.has(p));
    const ordered = PEOPLE.filter((p) => list.has(p));
    names.textContent = `Auf der Liste: ${ordered.map((p) => NAME[p]).join(', ')}`;
    go.textContent = `Diese ${ordered.length} festnehmen`;
    go.hidden = done;
  };

  go.addEventListener('click', async () => {
    if (done) return;
    pb.board.clearBubbles();
    const objections = arrestObjections(list);
    if (objections.length) {
      for (const o of objections) pb.board.bubble(o.who, { text: OBJECTION[o.who].say, mood: o.kind === 'missing' ? 'bad' : undefined });
      scene.show('Der Kanzler schüttelt den Kopf.', h('ul', {}, ...objections.map((o) => h('li', {}, OBJECTION[o.who].scene))), h('p', { class: 'advent-again' }, 'Tippe die Bildnisse an, um die Liste zu ändern.'));
      return;
    }
    done = true;
    st.gold = true;
    paintAll();
    scene.show(
      '„Sechs Namen“, sagt der Kanzler und setzt sein Siegel unter die Liste. „Kein Weinhändler, keine Schwester, keine Baumeisterin. Die Wache steht bereit. Jetzt muss nur noch der König erfahren, an welchem Tag.“',
    );
    for (const p of PEOPLE) if (!list.has(p)) pb.board.look(p, 'smile');
    await inv.replay(CHAIN, 160);
    ctx.done();
  });

  paintAll();
  return {
    root: h('div', { class: 's13-game' }, h('p', { class: 's13-dayline' }, 'Tippe an, wer auf die Liste soll. Hartwig steht schon drauf.'), stage(inv.book.el, pb.board.root, h('div', { class: 's13-pick' }, names, go), scene.el)),
    dispose: inv.dispose,
  };
}

// ------------------------------------------------------------------ Schritt 4: Neue Lage

export const KING_PLANS: readonly { plan: Plan; text: string; scene: string[]; say: (day: number) => string }[] = [
  {
    plan: 'seal',
    text: 'Ein Brief mit einem stärkeren Siegel',
    say: () => 'Kanzler an König? Gerade jetzt?',
    scene: ['Das Siegel hält. Aber im Postbuch steht „Kanzler → König“, zum ersten Mal, seit der König verreist ist. Hartwig flieht in der Nacht.'],
  },
  {
    plan: 'abbess',
    text: 'Über die Äbtissin, die den Brief weitergibt',
    say: () => 'Eine Kette! Wie bei mir.',
    scene: ['Im Postbuch steht „Kanzler → Hildegard“, am nächsten Tag „Hildegard → König“. Genau so eine Kette hast du eben selbst gefunden. Hartwig auch. Er flieht in der Nacht.'],
  },
  {
    plan: 'none',
    text: 'Gar nicht schreiben',
    say: () => 'Alles ruhig.',
    scene: ['Hartwig merkt nichts. Aber der König erfährt auch nichts, und ohne seinen Befehl darf niemand einen Fürsten festnehmen. Als er aus Lindau zurück ist, sind die Schwerter aus dem Zeughaus fort. Die Festnahme kommt zu spät.'],
  },
  {
    plan: 'daily',
    text: 'Der Kanzler schreibt dem König ab sofort jeden Tag einen Brief, ob es etwas zu sagen gibt oder nicht',
    say: (day) => (day === ARREST_DAY ? 'Was …?!' : day > 9 ? 'Schon wieder. Gähn.' : 'Kanzler an König.'),
    scene: [
      'Im Postbuch steht jeden Tag dasselbe: „Kanzler → König“. An welchem Tag etwas Wichtiges drinsteht, sieht man nicht. Es kostet Pergament und Botenlohn, aber Hartwig merkt nichts.',
      `Am Morgen von Tag ${ARREST_DAY} stehen die Männer des Königs vor allen sechs Türen zugleich.`,
    ],
  },
];

export function kingGame(ctx: PlayContext): PlayWidget {
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ctx.reducedMotion ? 0 : ms));
  let alive = true;
  let busy = false;
  let won = false;
  const art = h('div', { class: 's13-hartwig', 'data-testid': 's13-hartwig', 'data-look': 'calm' });
  const bubble = h('p', { class: 's13-say', 'data-testid': 's13-say', hidden: true });
  const lookAs = (look: Look) => {
    art.replaceChildren(svg(`<svg viewBox="-26 -31 52 62" aria-hidden="true">${portrait('hartwig', look)}</svg>`));
    art.dataset.look = look;
  };
  const say = (text: string | undefined, mood?: 'bad' | 'good') => {
    bubble.hidden = !text;
    bubble.textContent = text ?? '';
    bubble.className = `s13-say${mood ? ` ${mood}` : ''}`;
  };
  lookAs('calm');
  const DAYS_LATER = [9, 10, 11, 12];
  let page = 9;
  let entries: Letter[] = [];
  let open: number[] = [];
  const book = postBook({
    page: (p) => {
      if (busy || p === 'all') return;
      page = p;
      paintBook();
    },
  });
  const paintBook = (fresh?: string) => book.render({ days: DAYS_LATER, open, page, entries: entries.filter((l) => l.day === page), ...(fresh ? { fresh } : {}) });
  paintBook();
  const desk = h(
    'div',
    { class: 's13-desk' },
    h('div', { class: 's13-hartwig-box' }, bubble, art, h('p', { class: 's13-caption' }, 'Hartwig liest das Postbuch')),
    book.el,
  );
  const scene = sceneBox('s13-scene');
  const buttons = KING_PLANS.map((k, i) =>
    h(
      'button',
      { type: 'button', class: 'choice', 'data-testid': `s13-plan-${i}`, onclick: () => play(i) },
      h('span', { class: 'key' }, LETTERS_ABCD[i]!),
      h('span', { class: 'text' }, k.text),
    ),
  );

  async function play(i: number) {
    if (busy || won) return;
    busy = true;
    for (const b of buttons) b.disabled = true;
    const k = KING_PLANS[i]!;
    const out = hartwigReads(k.plan);
    scene.show();
    entries = [];
    open = [];
    lookAs('calm');
    say(undefined);
    buttons[i]!.classList.add('picked');
    for (const d of out.days) {
      page = d.day;
      open = [...open, d.day];
      paintBook();
      for (const l of d.letters) {
        entries = [...entries, l];
        paintBook(keyOf(l));
        await wait(450);
        if (!alive) return;
      }
      const kanzler = d.letters.some((l) => l.from === 'kanzler' || l.to === 'koenig');
      if (out.fleesOn === d.day) {
        lookAs('shock');
        say(k.say(d.day), 'bad');
      } else if (k.plan === 'daily') {
        lookAs(d.day === ARREST_DAY ? 'calm' : d.day > 9 ? 'yawn' : 'calm');
        say(k.say(d.day));
      } else {
        lookAs(kanzler ? 'worried' : 'smug');
        say(k.say(d.day));
      }
      await wait(1100);
      if (!alive) return;
    }
    buttons[i]!.classList.remove('picked');
    if (out.fleesOn !== undefined) {
      lookAs('gone');
      say('Hartwig ist fort!', 'bad');
    } else if (!out.kingKnows) {
      lookAs('smug');
      say('Ruhige Tage.');
    } else {
      lookAs('jailed');
      say('Was …?!', 'bad');
    }
    art.dataset.plan = k.plan;
    if (k.plan === 'daily') {
      won = true;
      buttons[i]!.classList.add('picked');
      scene.show(...k.scene);
      ctx.done();
    } else {
      buttons[i]!.classList.add('tried');
      scene.show(...k.scene, h('p', { class: 'advent-again' }, 'Du darfst noch einmal wählen.'));
    }
    busy = false;
    for (const b of buttons) b.disabled = won || b.classList.contains('tried');
  }

  return {
    root: h('div', { class: 's13-game' }, desk, scene.el, h('div', { class: 'advent-choices' }, ...buttons)),
    dispose: () => {
      alive = false;
    },
  };
}
