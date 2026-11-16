import { describe, expect, it } from 'vitest';
import { go, isFinished, isStuck, isWaiting, movers, newRun, pathTo, replay, schedules, type Card, type Scenario } from './timeline.ts';

/** A toy like C1: two brothers, one ink pot and one quill; each needs both. `who` names the brother. */
interface Desk {
  ink?: number;
  quill?: number;
  written: number;
}
const take = (thing: 'ink' | 'quill'): Card<Desk> => ({
  label: `${thing} nehmen`,
  ready: (s) => s[thing] === undefined,
  run: (s, who) => ({ ...s, [thing]: who }),
});
const write: Card<Desk> = { label: 'schreiben', run: (s) => ({ ...s, written: s.written + 1 }) };
const putBack: Card<Desk> = { label: 'zurückstellen', run: (s) => ({ written: s.written }) };
const desk = (benno: ('ink' | 'quill')[]): Scenario<Desk> => ({
  start: { written: 0 },
  actors: [
    { name: 'Anselm', cards: [take('ink'), take('quill'), write, putBack] },
    { name: 'Benno', cards: [...benno.map(take), write, putBack] },
  ],
});

describe('the Zeitleiste', () => {
  it('the player picks who goes next; the timeline records it', () => {
    const r = replay(desk(['quill', 'ink']), [0, 0, 0, 0, 1, 1, 1, 1]);
    expect(isFinished(r)).toBe(true);
    expect(r.state.written).toBe(2);
    expect(r.events.map((e) => e.who)).toEqual([0, 0, 0, 0, 1, 1, 1, 1]);
    expect(r.events[0]!.text).toBe('Anselm: ink nehmen');
  });

  it('who may not go on waits; when nobody can, the run is stuck (a deadlock)', () => {
    const r = replay(desk(['quill', 'ink']), [0, 1]);
    expect(isWaiting(r, 0) && isWaiting(r, 1)).toBe(true);
    expect(isStuck(r)).toBe(true);
    expect(movers(r)).toEqual([]);
    expect(go(r, 0)).toBe(r);
  });

  it('schedules tries every order: with the same order of things, nobody gets stuck', () => {
    expect(schedules(desk(['quill', 'ink'])).some((e) => e.end === 'stuck')).toBe(true);
    const same = schedules(desk(['ink', 'quill']));
    expect(same.every((e) => e.end === 'finished' && e.run.state.written === 2)).toBe(true);
  });

  it('a card may send its actor elsewhere (goto); endless back and forth is cut', () => {
    const polite: Scenario<{ n: number }> = { start: { n: 0 }, actors: [{ name: 'A', cards: [{ label: 'nochmal', run: (s) => ({ state: { n: s.n + 1 }, goto: 0 }) }] }] };
    const ends = schedules(polite, 5);
    expect(ends).toHaveLength(1);
    expect(ends[0]).toMatchObject({ end: 'cut', run: { state: { n: 5 } } });
  });

  it('pathTo finds the turns to a goal, or says there is none', () => {
    const sc = desk(['quill', 'ink']);
    const path = pathTo(newRun(sc), isStuck)!;
    expect(isStuck(replay(sc, path))).toBe(true);
    expect(pathTo(newRun(desk(['ink', 'quill'])), isStuck)).toBeUndefined();
  });
});
