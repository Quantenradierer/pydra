/**
 * T4 "Das Gold des Drachen": the guessing game against the cunning dragon (pure, no DOM).
 *
 * The dragon never picks a number. After each guess he gives the answer that leaves more gold possible, so there are
 * no lucky hits: a guess wins only when exactly one number is left and it is that number. With halving, 10 tries are
 * enough for 1 to 1000 and 20 for 1 to 1,000,000 (2^10 - 1 = 1023, 2^20 - 1 = 1,048,575); with fewer, never.
 */

export type Answer = 'mehr' | 'weniger' | 'richtig';

export interface Guess {
  value: number;
  answer: Answer;
  /** The guess lay outside what was still possible (the dragon had already ruled it out). */
  wasted: boolean;
  /** How many numbers are still possible after this answer. */
  left: number;
}

export interface Hoard {
  /** The numbers still possible: lo..hi. */
  lo: number;
  hi: number;
  /** The whole pile: 1..max. */
  max: number;
  /** How many tries the sun allows. */
  tries: number;
  guesses: readonly Guess[];
  state: 'playing' | 'won' | 'lost';
}

export const newHoard = (max: number, tries: number): Hoard => ({ lo: 1, hi: max, max, tries, guesses: [], state: 'playing' });

/** How many numbers are still possible. */
export const left = (h: Pick<Hoard, 'lo' | 'hi'>): number => h.hi - h.lo + 1;

/** Tries the sun still allows. */
export const triesLeft = (h: Hoard): number => h.tries - h.guesses.length;

/**
 * The dragon's answer to `value` while lo..hi are possible: "richtig" only if nothing else is left; otherwise the side
 * with more numbers (on a tie: "mehr"). A guess outside lo..hi gets the answer he already gave.
 */
export function dragonAnswer(lo: number, hi: number, value: number): Answer {
  if (lo === hi && value === lo) return 'richtig';
  if (value < lo) return 'mehr';
  if (value > hi) return 'weniger';
  const below = value - lo;
  const above = hi - value;
  return above >= below ? 'mehr' : 'weniger';
}

/** One guess (an integer). Does nothing once the game is over. */
export function guess(h: Hoard, value: number): Hoard {
  if (h.state !== 'playing' || !Number.isInteger(value)) return h;
  const answer = dragonAnswer(h.lo, h.hi, value);
  const wasted = value < h.lo || value > h.hi;
  let { lo, hi } = h;
  if (!wasted && answer === 'mehr') lo = value + 1;
  if (!wasted && answer === 'weniger') hi = value - 1;
  const guesses = [...h.guesses, { value, answer, wasted, left: hi - lo + 1 }];
  const state = answer === 'richtig' ? 'won' : guesses.length >= h.tries ? 'lost' : 'playing';
  return { ...h, lo, hi, guesses, state };
}

/** The middle of what is still possible: the guess after which both answers leave (almost) the same. */
export const middle = (h: Pick<Hoard, 'lo' | 'hi'>): number => Math.floor((h.lo + h.hi) / 2);

/** How many numbers are left after guessing `value`, whichever the dragon says (he says the worse one). */
export function leftAfter(h: Pick<Hoard, 'lo' | 'hi'>, value: number): number {
  if (value < h.lo || value > h.hi) return left(h);
  return Math.max(value - h.lo, h.hi - value);
}

/** Tries needed at most to find one of n numbers by halving: the smallest k with 2^k - 1 >= n. */
export function triesNeeded(n: number): number {
  let k = 0;
  while (2 ** k - 1 < n) k++;
  return k;
}

/** Plays a whole round with a strategy (for tests and Hans' dream). */
export function play(max: number, tries: number, pick: (h: Hoard) => number): Hoard {
  let h = newHoard(max, tries);
  while (h.state === 'playing') h = guess(h, pick(h));
  return h;
}
