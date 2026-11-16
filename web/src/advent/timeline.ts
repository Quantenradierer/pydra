/**
 * The Zeitleiste (pure, no DOM): people side by side, each with his steps as cards; the player is chance and decides
 * who does his next step. Shared by the doors C2 (two scribes, one ledger) and C1 (ink and quill).
 *
 * A scenario is a start state and the people (actors) with their cards. A card may only be done when it is `ready`;
 * otherwise its actor waits (sits on the bench). Doing a card changes the state and moves the actor on to his next
 * card, or to another one (`goto`, e.g. "von vorn"). When nobody can go on but somebody is not finished, the run is
 * `stuck` (a deadlock). `schedules` tries every order of turns, so a door can prove what can and cannot happen.
 * The door view is in timeline-view.ts.
 */

export interface Card<S> {
  /** What the card says, e.g. "Stand ablesen". */
  label: string;
  /** The matching line(s) of Python, shown small under the card. */
  python?: string;
  /** May the actor do this card now? If not, he waits. Default: always. */
  ready?(s: S, who: number): boolean;
  /** Does the card: the new state, and optionally which card the actor does next (default: the following one). */
  run(s: S, who: number): S | { state: S; goto: number };
  /** One line for the Zeitleiste: what happened (the state before and after). */
  says?(before: S, after: S, who: number): string;
  /** The Python for this time, if it depends on the state (default: `python`). */
  pythonOf?(before: S, who: number): string;
  /**
   * What the card will do now, in a few characters (e.g. "Buch 130 → 80"), shown on the person's button before the
   * player taps it; `warn` marks it when it does harm (e.g. writes over somebody else's entry).
   */
  preview?(s: S, who: number): { text: string; warn?: boolean } | undefined;
}

export interface Actor<S> {
  name: string;
  cards: readonly Card<S>[];
}

export interface Scenario<S> {
  start: S;
  actors: readonly Actor<S>[];
}

export interface TimelineEvent {
  /** Who did it (actor index), which card (index). */
  who: number;
  card: number;
  /** What happened, in words. */
  text: string;
  /** The card's Python. */
  python?: string;
}

export interface Run<S> {
  scenario: Scenario<S>;
  state: S;
  /** Each actor's next card; `cards.length` once he is finished. */
  at: readonly number[];
  events: readonly TimelineEvent[];
}

export const newRun = <S>(scenario: Scenario<S>): Run<S> => ({ scenario, state: scenario.start, at: scenario.actors.map(() => 0), events: [] });

/** The actor has done all his cards. */
export const isDone = <S>(r: Run<S>, who: number): boolean => r.at[who]! >= r.scenario.actors[who]!.cards.length;

/** The actor's next card, if any. */
export const nextCard = <S>(r: Run<S>, who: number): Card<S> | undefined => r.scenario.actors[who]!.cards[r.at[who]!];

/** The actor may do his next card now. */
export function canGo<S>(r: Run<S>, who: number): boolean {
  const card = nextCard(r, who);
  return !!card && (card.ready?.(r.state, who) ?? true);
}

/** The actor is not finished but may not go on: he sits on the bench. */
export const isWaiting = <S>(r: Run<S>, who: number): boolean => !isDone(r, who) && !canGo(r, who);

/** Everybody is finished. */
export const isFinished = <S>(r: Run<S>): boolean => r.scenario.actors.every((_, who) => isDone(r, who));

/** Somebody is not finished, but nobody can go on: a deadlock. */
export const isStuck = <S>(r: Run<S>): boolean => !isFinished(r) && r.scenario.actors.every((_, who) => !canGo(r, who));

/** Who may go on now. */
export const movers = <S>(r: Run<S>): number[] => r.scenario.actors.map((_, who) => who).filter((who) => canGo(r, who));

/** The actor does his next card. Does nothing if he may not. */
export function go<S>(r: Run<S>, who: number): Run<S> {
  const card = nextCard(r, who);
  if (!card || !canGo(r, who)) return r;
  const out = card.run(r.state, who);
  const moved = typeof out === 'object' && out !== null && 'goto' in out && 'state' in out;
  const state = moved ? (out as { state: S }).state : (out as S);
  const goto = moved ? (out as { goto: number }).goto : r.at[who]! + 1;
  const at = r.at.map((n, i) => (i === who ? goto : n));
  const text = card.says?.(r.state, state, who) ?? `${r.scenario.actors[who]!.name}: ${card.label}`;
  const python = card.pythonOf?.(r.state, who) ?? card.python;
  const event: TimelineEvent = { who, card: r.at[who]!, text, ...(python ? { python } : {}) };
  return { ...r, state, at, events: [...r.events, event] };
}

/** Plays a given order of turns from the start (turns that are not allowed are skipped). */
export function replay<S>(scenario: Scenario<S>, order: readonly number[]): Run<S> {
  return order.reduce((r, who) => go(r, who), newRun(scenario));
}

/** The order of turns a run took. */
export const orderOf = <S>(r: Run<S>): number[] => r.events.map((e) => e.who);

export interface Ending<S> {
  order: number[];
  run: Run<S>;
  /** finished: everybody done; stuck: deadlock; cut: still going after `maxSteps` turns (e.g. a livelock). */
  end: 'finished' | 'stuck' | 'cut';
}

/** Every possible order of turns from `from` (default: the start) to its end. */
export function schedules<S>(scenario: Scenario<S>, maxSteps = 40, from: Run<S> = newRun(scenario)): Ending<S>[] {
  const out: Ending<S>[] = [];
  const walk = (r: Run<S>) => {
    if (isFinished(r)) return void out.push({ order: orderOf(r), run: r, end: 'finished' });
    if (isStuck(r)) return void out.push({ order: orderOf(r), run: r, end: 'stuck' });
    if (r.events.length >= maxSteps) return void out.push({ order: orderOf(r), run: r, end: 'cut' });
    for (const who of movers(r)) walk(go(r, who));
  };
  walk(from);
  return out;
}

/**
 * A way from `r` to a run that meets `goal` (checked after every turn), as the turns still to take; undefined if
 * there is none within `maxSteps` turns. The scholar's "ich zeige es dir" uses its first turn.
 */
export function pathTo<S>(r: Run<S>, goal: (r: Run<S>) => boolean, maxSteps = 40): number[] | undefined {
  const start = r.events.length;
  const walk = (x: Run<S>): number[] | undefined => {
    if (goal(x)) return orderOf(x).slice(start);
    if (x.events.length - start >= maxSteps) return undefined;
    for (const who of movers(x)) {
      const found = walk(go(x, who));
      if (found) return found;
    }
    return undefined;
  };
  return walk(r);
}
