import { describe, expect, it } from 'vitest';
import { ARNOLD as A, BERTHOLD as B, COUNCIL_SCRIBE, council, ledger, overwrites, RIGHT } from './ledger.ts';
import { go, isWaiting, newRun, replay, schedules, type Ending } from './timeline.ts';
import type { Ledger } from './ledger.ts';
import { RACE_ORDER } from './ledger-explain.ts';

/** How many complete orders end with which book value. */
const tally = (ends: Ending<Ledger>[]) => {
  const out: Record<number, number> = {};
  for (const e of ends) out[e.run.state.buch] = (out[e.run.state.buch] ?? 0) + 1;
  return out;
};

describe('C2: two scribes, one ledger (the numbers in the doc)', () => {
  it('Arnold first, then Berthold: 110', () => {
    expect(replay(ledger(), [A, A, A, B, B, B]).state.buch).toBe(110);
    expect(RIGHT).toBe(110);
  });

  it('the story: both read 100, Arnold writes 130, then Berthold 80', () => {
    const r = replay(ledger(), [A, B, A, B, A, B]);
    expect(r.state.buch).toBe(80);
    expect(r.events.map((e) => e.text)).toContain('Arnold trägt ein: 130 (vorher 100).');
    expect(r.events.at(-1)!.text).toBe('Berthold trägt ein: 80 (vorher 130).');
  });

  it('there are 20 orders of the six steps: 2 give 110, 9 give 80, 9 give 130', () => {
    const ends = schedules(ledger());
    expect(ends).toHaveLength(20);
    expect(ends.every((e) => e.end === 'finished')).toBe(true);
    expect(tally(ends)).toEqual({ 110: 2, 80: 9, 130: 9 });
    expect(ends.filter((e) => e.run.state.buch === 110).map((e) => e.order)).toEqual([
      [A, A, A, B, B, B],
      [B, B, B, A, A, A],
    ]);
  });

  it('"schneller rechnen": the reckoning card is gone, and 80 still happens when both read before one writes', () => {
    const sc = ledger('quick');
    expect(sc.actors.map((a) => a.cards.length)).toEqual([2, 2]);
    expect(replay(sc, [A, B, A, B]).state.buch).toBe(80);
    expect(tally(schedules(sc))).toEqual({ 110: 2, 80: 2, 130: 2 });
  });

  it('"nachsehen": four cards; a changed book sends him back to the start, but a writer still slips in after the check', () => {
    const sc = ledger('check');
    expect(sc.actors[A]!.cards.map((c) => c.label)).toEqual(['Stand ablesen', 'Rechnen', 'Nachsehen', 'Eintragen']);
    // Arnold checks (all is well), then Berthold writes, then Arnold: 130, the torches are gone.
    const r = replay(sc, [A, A, A, B, B, B, B, A]);
    expect(r.state.buch).toBe(130);
    expect(r.events[2]!.text).toBe('Arnold sieht nach: Es steht noch 100 im Buch, alles stimmt.');
    // A check that finds the book changed starts again from reading.
    const again = replay(sc, [A, A, B, B, B, B, A]);
    expect(again.events.at(-1)!.text).toBe('Arnold sieht nach: 80 statt 100. Also von vorn.');
    expect(again.at[A]).toBe(0);
    expect(replay(sc, [A, A, B, B, B, B, A, A, A, A, A]).state.buch).toBe(110);
    const ends = schedules(sc);
    expect(ends.every((e) => e.end === 'finished')).toBe(true);
    expect(ends.some((e) => e.run.state.buch !== 110)).toBe(true);
  });

  it('"das Buch mitnehmen": the other waits on the bench, and every order ends with 110', () => {
    const sc = ledger('lock');
    const r = go(newRun(sc), A);
    expect(r.state.holder).toBe(A);
    expect(isWaiting(r, B)).toBe(true);
    expect(go(r, B)).toBe(r);
    const ends = schedules(sc);
    expect(ends.map((e) => e.order)).toEqual([
      [A, A, A, B, B, B],
      [B, B, B, A, A, A],
    ]);
    expect(ends.every((e) => e.end === 'finished' && e.run.state.buch === 110)).toBe(true);
  });
});

describe('C2, Neue Lage: the Ratsherren', () => {
  const [G, L] = [1, 2];

  it('with the book rule, one Ratsherr waits while the other has the book (the queue)', () => {
    const r = go(newRun(council('lock')), G);
    expect(isWaiting(r, L)).toBe(true);
    expect(isWaiting(r, COUNCIL_SCRIBE)).toBe(true);
    expect(schedules(council('lock')).every((e) => e.run.state.mostReaders === 0 && e.run.state.buch === 80)).toBe(true);
  });

  it('looking in whenever they want: a Ratsherr reads 100 while Berthold is changing it to 80', () => {
    const r = replay(council('free'), [COUNCIL_SCRIBE, G, COUNCIL_SCRIBE, COUNCIL_SCRIBE]);
    expect(r.state.reads).toEqual([{ who: G, value: 100, stale: true }]);
    expect(r.state.buch).toBe(80);
  });

  it('readers together, a writer alone: both Ratsherren can look in at once, nobody ever reads a stand being changed', () => {
    const sc = council('rw');
    const r = replay(sc, [G, L]);
    expect(r.state.readers).toEqual([G, L]);
    expect(isWaiting(r, COUNCIL_SCRIBE)).toBe(true);
    const w = go(newRun(sc), COUNCIL_SCRIBE);
    expect(isWaiting(w, G) && isWaiting(w, L)).toBe(true);
    const ends = schedules(sc);
    expect(ends.every((e) => e.end === 'finished' && e.run.state.buch === 80)).toBe(true);
    expect(ends.every((e) => e.run.state.reads.every((x) => !x.stale))).toBe(true);
    expect(ends.some((e) => e.run.state.mostReaders === 2)).toBe(true);
  });
});

describe('C2: what the buttons say before a step', () => {
  it('a write is marked as harmful exactly in the orders that end wrong, and the preview names the numbers', () => {
    for (const rule of ['none', 'quick', 'check', 'lock'] as const) {
      const sc = ledger(rule);
      for (const e of schedules(sc)) {
        let r = newRun(sc);
        let harm = false;
        for (const who of e.order) {
          const card = sc.actors[who]!.cards[r.at[who]!]!;
          if (card.label.startsWith('Eintragen') && card.preview?.(r.state, who)?.warn) harm = true;
          r = go(r, who);
        }
        expect(harm, `${rule} ${e.order.join('')}`).toBe(e.run.state.buch !== RIGHT);
      }
    }
    const story = replay(ledger(), [A, B, A, B, A]);
    expect(ledger().actors[B]!.cards[2]!.preview!(story.state, B)).toEqual({ text: 'Buch 130 → 80', warn: true });
    expect(overwrites(story.state, B)).toBe(true);
  });
});

describe('the "Was steckt dahinter?" cards (ledger-explain.ts)', () => {
  it('race: the program on the card is an order of the Zeitleiste and ends at 80; only 2 of 20 orders are right', () => {
    expect(RACE_ORDER.map((w) => (w === 0 ? A : B))).toEqual([A, B, A, B, A, B]);
    expect(replay(ledger('none'), [...RACE_ORDER]).state.buch).toBe(80);
    // The card's lines, run by hand: both read 100, both reckon, Arnold writes, then Berthold.
    let buch = 100;
    let tafelA = buch;
    let tafelB = buch;
    tafelA = tafelA + 30;
    tafelB = tafelB - 20;
    buch = tafelA;
    expect(buch).toBe(130);
    buch = tafelB;
    expect(buch).toBe(80);
    const ends = schedules(ledger('none')).filter((e) => e.end === 'finished');
    expect(ends).toHaveLength(20);
    expect(tally(ends)[RIGHT]).toBe(2);
  });

  it('lock: with the lock every order gives 110', () => {
    const ends = schedules(ledger('lock'));
    expect(ends.every((e) => e.end === 'finished' && e.run.state.buch === RIGHT)).toBe(true);
  });

  it('rw: readers together, a writer alone: no Ratsherr ever reads a stand that is being changed', () => {
    const ends = schedules(council('rw'));
    expect(ends.every((e) => e.end === 'finished' && !e.run.state.reads.some((x) => x.stale))).toBe(true);
  });
});
