/**
 * The Warteschlange (pure, no DOM): a clock with things that happen at set times, a line where people (letters,
 * sacks) wait, and a film of what the scene looked like, so a view can play a day (a month, an autumn) as a
 * time-lapse. Used by C7 (the audience: petitioners, the queen, the hourglass); built so N5 (letters in transit, lost
 * ones, answers, copies after a wait) and N7 (sacks arriving at the mill, a pile that grows and molds) plug in:
 *
 * - `Clock`: `at(time, what)` / `after(delay, what)` and `run(until)`. Whatever happens runs in time order (same time:
 *   in the order it was planned), and may plan more (a turn ends and plans the next; a letter arrives and plans its
 *   answer). `run` can be called again and again with a later time, so a player can act while time runs (N5's
 *   "Abschrift schicken" plans a messenger at `clock.now`).
 * - `Line<T>`: first come, first served, remembering since when each one waits: `waited`, `waitingLongerThan` (N7's
 *   sacks that lie in the rain for more than a week), `back` for one who has to queue again.
 * - `Film<S>`: snapshots by time; `at(t)` is the last one taken at or before t.
 * - `seeded(seed)`: the same "random" every time (N5: which messenger slips at the river), so a door can be replayed
 *   and tested.
 *
 * Time is just a number; each door says what it means (C7 minutes since 8 o'clock, N5 and N7 days).
 */

interface Planned {
  at: number;
  seq: number;
  what: () => void;
}

export class Clock {
  /** The time of the last thing that happened (or what `run` was told to run until). */
  now: number;
  private planned: Planned[] = [];
  private seq = 0;

  constructor(start = 0) {
    this.now = start;
  }

  /** Plans something for this time; never in the past. */
  at(time: number, what: () => void): void {
    if (time < this.now) throw new Error(`cannot plan for ${time}, it is already ${this.now}`);
    const p: Planned = { at: time, seq: this.seq++, what };
    let i = this.planned.length;
    while (i > 0 && this.planned[i - 1]!.at > time) i--;
    this.planned.splice(i, 0, p);
  }

  after(delay: number, what: () => void): void {
    this.at(this.now + delay, what);
  }

  /** When the next planned thing happens (undefined: nothing planned). */
  next(): number | undefined {
    return this.planned[0]?.at;
  }

  /** Lets everything happen that is due up to `until` (inclusive); then the time is `until` (if it is finite). */
  run(until = Infinity): this {
    for (let p = this.planned[0]; p && p.at <= until; p = this.planned[0]) {
      this.planned.shift();
      this.now = p.at;
      p.what();
    }
    if (Number.isFinite(until) && until > this.now) this.now = until;
    return this;
  }
}

export interface Waiting<T> {
  item: T;
  /** Since when it waits. */
  since: number;
}

/** First come, first served. */
export class Line<T> {
  private waiting: Waiting<T>[] = [];

  constructor(items: readonly T[] = [], now = 0) {
    for (const item of items) this.join(item, now);
  }

  /** Joins at the end. */
  join(item: T, now: number): void {
    this.waiting.push({ item, since: now });
  }

  /** Joins at the front (one who was there first and comes back). */
  joinFront(item: T, now: number): void {
    this.waiting.unshift({ item, since: now });
  }

  /** The first one leaves the line; undefined if nobody waits. */
  next(): Waiting<T> | undefined {
    return this.waiting.shift();
  }

  /** Takes these out of the line (they give up, the bell rings). */
  remove(pred: (item: T) => boolean): T[] {
    const gone = this.waiting.filter((w) => pred(w.item)).map((w) => w.item);
    this.waiting = this.waiting.filter((w) => !pred(w.item));
    return gone;
  }

  get length(): number {
    return this.waiting.length;
  }

  /** Who waits, front first. */
  items(): T[] {
    return this.waiting.map((w) => w.item);
  }

  entries(): readonly Waiting<T>[] {
    return this.waiting;
  }

  /** How long the one who has waited longest has waited (0 if nobody waits). */
  longest(now: number): number {
    return this.waiting.reduce((m, w) => Math.max(m, now - w.since), 0);
  }

  /** Who has waited longer than `limit` by now. */
  waitingLongerThan(limit: number, now: number): T[] {
    return this.waiting.filter((w) => now - w.since > limit).map((w) => w.item);
  }
}

/** Snapshots of a scene by time, for playing it back. */
export class Film<S> {
  private frames: { t: number; state: S }[] = [];

  /** Takes a snapshot; one taken at the same time as the last replaces it. Times must not go back. */
  record(t: number, state: S): void {
    const last = this.frames.at(-1);
    if (last && t < last.t) throw new Error(`film goes back from ${last.t} to ${t}`);
    if (last && last.t === t) last.state = state;
    else this.frames.push({ t, state });
  }

  /** The last snapshot taken at or before t (the first one before that). */
  at(t: number): S {
    const f = this.frames;
    if (f.length === 0) throw new Error('empty film');
    let lo = 0;
    let hi = f.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (f[mid]!.t <= t) lo = mid;
      else hi = mid - 1;
    }
    return f[lo]!.state;
  }

  get length(): number {
    return this.frames.length;
  }

  /** The times snapshots were taken. */
  times(): number[] {
    return this.frames.map((f) => f.t);
  }
}

/** A small seeded random generator (mulberry32): numbers in [0, 1), the same for the same seed. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
