import { describe, expect, it } from 'vitest';
import { dragonAnswer, guess, left, leftAfter, middle, newHoard, play, triesNeeded, type Hoard } from './dragon.ts';

/** A seeded random source, so the "any strategy" checks are repeatable. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('the cunning dragon', () => {
  it('says "weniger" to 700 out of 1000 and leaves 699 (the example in the doc)', () => {
    const h = guess(newHoard(1000, 10), 700);
    expect(h.guesses[0]).toMatchObject({ value: 700, answer: 'weniger', left: 699 });
    expect([h.lo, h.hi]).toEqual([1, 699]);
  });

  it('only says "richtig" when a single number is left', () => {
    expect(dragonAnswer(5, 6, 5)).toBe('mehr');
    expect(dragonAnswer(5, 6, 6)).toBe('weniger');
    expect(dragonAnswer(7, 7, 7)).toBe('richtig');
  });

  it('answers a ruled-out guess as before and keeps everything possible (the try is wasted)', () => {
    let h = guess(newHoard(1000, 10), 500); // mehr: 501..1000
    h = guess(h, 300);
    expect(h.guesses[1]).toMatchObject({ answer: 'mehr', wasted: true, left: 500 });
    expect([h.lo, h.hi]).toEqual([501, 1000]);
  });

  it("Hans' way, 1, 2, 3 …: the sun sets after ten tries with 990 numbers still possible", () => {
    const h = play(1000, 10, (x) => x.guesses.length + 1);
    expect(h.state).toBe('lost');
    expect(h.guesses.map((g) => g.value)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(h.guesses.every((g) => g.answer === 'mehr')).toBe(true);
    expect(left(h)).toBe(990);
  });

  it('halving wins 1 to 1000 in exactly 10 tries: 1000 → 500 → 250 → 125 → 62 → 31 → 15 → 7 → 3 → 1', () => {
    const h = play(1000, 10, middle);
    expect(h.state).toBe('won');
    expect(h.guesses).toHaveLength(10);
    expect(h.guesses.map((g) => g.left)).toEqual([500, 250, 125, 62, 31, 15, 7, 3, 1, 1]);
  });

  it('halving wins 1 to 1,000,000 in exactly 20 tries', () => {
    const h = play(1_000_000, 20, middle);
    expect(h.state).toBe('won');
    expect(h.guesses).toHaveLength(20);
    expect(h.guesses.slice(0, 3).map((g) => g.left)).toEqual([500_000, 250_000, 125_000]);
  });

  it('no strategy beats him: with 9 tries for 1000 (or 19 for a million) every way of guessing loses', () => {
    const r = rng(4);
    const strategies: ((h: Hoard) => number)[] = [
      middle,
      (h) => middle(h) + 1,
      (h) => h.lo + Math.floor(r() * left(h)),
      (h) => h.lo + Math.floor(left(h) / 3),
      (h) => Math.max(h.lo, h.hi - 1),
    ];
    for (const s of strategies) {
      expect(play(1000, 9, s).state).toBe('lost');
      expect(play(1_000_000, 19, s).state).toBe('lost');
    }
    // Any guess leaves at least half: nobody gets below that.
    for (let i = 0; i < 200; i++) {
      const lo = 1 + Math.floor(r() * 500);
      const hi = lo + Math.floor(r() * 500);
      const v = lo + Math.floor(r() * (hi - lo + 1));
      if (lo !== hi) expect(leftAfter({ lo, hi }, v)).toBeGreaterThanOrEqual(Math.floor((hi - lo + 1) / 2));
    }
  });

  it('a guess far from the middle loses even with the full ten tries (no lucky hits)', () => {
    expect(play(1000, 10, (h) => h.lo + Math.floor(left(h) / 4)).state).toBe('lost');
    expect(play(1000, 10, (h) => (h.guesses.length === 0 ? 700 : middle(h))).state).toBe('lost');
  });

  it('the help\'s middle leaves the same either way (up to one)', () => {
    const h = { lo: 1, hi: 1000 };
    expect(middle(h)).toBe(500);
    expect(leftAfter(h, middle(h))).toBe(500);
    expect(leftAfter(h, 700)).toBe(699);
  });

  it('tries needed at most: 10 for 1000, 20 for a million (tausendmal mehr Gold, nur zehn Versuche mehr)', () => {
    expect(triesNeeded(1000)).toBe(10);
    expect(triesNeeded(1_000_000)).toBe(20);
    expect(triesNeeded(1)).toBe(1);
    expect(triesNeeded(1023)).toBe(10);
    expect(triesNeeded(1024)).toBe(11);
  });

  it('stops after the game is over and ignores non-integers', () => {
    const lost = play(1000, 10, (x) => x.guesses.length + 1);
    expect(guess(lost, 500)).toBe(lost);
    const h = newHoard(1000, 10);
    expect(guess(h, 2.5)).toBe(h);
  });
});

describe('the "Was steckt dahinter?" cards (dragon-explain.ts)', () => {
  it('linear: counting from 1 finds 427 on the 427th try', () => {
    let versuche = 0;
    for (let zahl = 1; zahl <= 1000; zahl++) {
      versuche++;
      if (zahl === 427) break;
    }
    expect(versuche).toBe(427);
  });

  it('binary: halving finds 427 on the 9th try', () => {
    let [lo, hi, versuche] = [1, 1000, 0];
    for (;;) {
      const mitte = Math.floor((lo + hi) / 2);
      versuche++;
      if (mitte === 427) break;
      if (mitte < 427) lo = mitte + 1;
      else hi = mitte - 1;
    }
    expect(versuche).toBe(9);
  });

  it('log: halving until one is left, plus naming it, is 10, 20 and 33 tries', () => {
    const versuche = (n: number) => {
      let zahl = 0;
      while (n > 1) {
        n = Math.floor(n / 2);
        zahl++;
      }
      return zahl + 1;
    };
    expect([versuche(1000), versuche(1_000_000), versuche(8_000_000_000)]).toEqual([10, 20, 33]);
    expect([versuche(1000), versuche(1_000_000), versuche(8_000_000_000)]).toEqual([triesNeeded(1000), triesNeeded(1_000_000), triesNeeded(8_000_000_000)]);
  });
});
