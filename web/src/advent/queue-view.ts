/**
 * The Warteschlange in the browser (rules in queue.ts): what every door with a clock needs around its own scene.
 *
 * - `createTimeLapse({ from, to, rate, pace, onTime })`: lets the time run from `from` to `to` (`rate` units a second,
 *   `pace(t)` times faster where nothing happens, faster still on demand) and calls `onTime(t)` every frame; the door
 *   draws its scene at t (from a `Film`, or by running its `Clock` up to t, so a player can act while it runs, as in
 *   N5). Reduced motion jumps straight to the end.
 * - `timeControls(lapse)`: "Schneller" and "Bis zum Ende" while it runs.
 * - `createBoard(columns)`: the board after each run (C7: hourglass, done, when the boy and the widow were done,
 *   bowing; N7: with or without tokens), one row per run, the latest marked.
 *
 * Used by C7; N5 and N7 can plug their scenes in the same way.
 */
import { h } from '../dom.ts';

export interface TimeLapseOptions {
  from: number;
  to: number;
  /** Units of time per second at normal speed. */
  rate: number;
  /** How much faster "Schneller" is. */
  fast?: number;
  /**
   * How much faster than `rate` the time runs at t (default 1): a door lets dull stretches pass quickly (C7: someone
   * talking on and on) and slows down where something happens (someone steps forward, a letter arrives).
   */
  pace?(t: number): number;
  reducedMotion: boolean;
  onTime(t: number): void;
}

export interface TimeLapse {
  /** Runs from the start (or goes on from where it stopped); resolves when it reaches the end or is stopped. */
  play(): Promise<void>;
  /** Jumps to the end. */
  finish(): void;
  /** Stops where it is (e.g. the step is left); `play` resolves. */
  stop(): void;
  setFast(on: boolean): void;
  readonly running: boolean;
  readonly time: number;
}

export function createTimeLapse(o: TimeLapseOptions): TimeLapse {
  let t = o.from;
  let fast = false;
  let frame: number | undefined;
  let last: number | undefined;
  let resolve: (() => void) | undefined;
  const end = () => {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    last = undefined;
    const r = resolve;
    resolve = undefined;
    r?.();
  };
  const tick = (now: number) => {
    const dt = last === undefined ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;
    t = Math.min(o.to, t + dt * o.rate * (o.pace?.(t) ?? 1) * (fast ? (o.fast ?? 4) : 1));
    o.onTime(t);
    if (t >= o.to) end();
    else frame = requestAnimationFrame(tick);
  };
  return {
    play() {
      if (t >= o.to) t = o.from;
      if (resolve) return Promise.resolve();
      const done = new Promise<void>((r) => (resolve = r));
      o.onTime(t);
      if (o.reducedMotion) {
        t = o.to;
        o.onTime(t);
        end();
      } else frame = requestAnimationFrame(tick);
      return done;
    },
    finish() {
      t = o.to;
      o.onTime(t);
      end();
    },
    stop: end,
    setFast(on) {
      fast = on;
    },
    get running() {
      return resolve !== undefined;
    },
    get time() {
      return t;
    },
  };
}

/** "Schneller" (toggles) and "Bis zum Ende"; hidden while the lapse does not run. Call `sync()` after play/finish. */
export function timeControls(lapse: TimeLapse, labels = { fast: 'Schneller', end: 'Bis zum Ende' }) {
  const fast = h('button', { type: 'button', 'data-testid': 'queue-fast', 'aria-pressed': 'false' }, labels.fast);
  const skip = h('button', { type: 'button', 'data-testid': 'queue-skip' }, labels.end);
  const el = h('div', { class: 'queue-controls' }, fast, skip);
  const sync = () => {
    el.hidden = !lapse.running;
  };
  fast.addEventListener('click', () => {
    const on = fast.getAttribute('aria-pressed') !== 'true';
    fast.setAttribute('aria-pressed', String(on));
    lapse.setFast(on);
  });
  skip.addEventListener('click', () => lapse.finish());
  sync();
  return { el, sync };
}

export interface Column<R> {
  label: string;
  value(row: R): string;
}

/** A board with one row per run. */
export function createBoard<R>(caption: string, columns: readonly Column<R>[], testId = 'queue-board') {
  const body = h('tbody');
  const table = h(
    'table',
    { class: 'queue-board', 'data-testid': testId },
    h('caption', {}, caption),
    h('thead', {}, h('tr', {}, ...columns.map((c) => h('th', { scope: 'col' }, c.label)))),
    body,
  );
  const wrap = h('div', { class: 'queue-board-wrap', hidden: true }, table);
  return {
    el: wrap,
    /**
     * Adds a run and marks it as the latest; a row with the same `key` is replaced. Rows are kept in the order of
     * `order` (e.g. the size of the hourglass), else in the order they were added.
     */
    add(row: R, key: string, order = Infinity, attrs: Record<string, string> = {}) {
      body.querySelector(`tr[data-key="${CSS.escape(key)}"]`)?.remove();
      for (const tr of body.querySelectorAll('tr')) tr.classList.remove('latest');
      const tr = h('tr', { class: 'latest', 'data-key': key, 'data-order': String(order), ...attrs }, ...columns.map((c) => h('td', {}, c.value(row))));
      const after = [...body.querySelectorAll('tr')].find((x) => Number(x.dataset.order) > order);
      body.insertBefore(tr, after ?? null);
      wrap.hidden = false;
    },
    get rows() {
      return body.querySelectorAll('tr').length;
    },
  };
}
