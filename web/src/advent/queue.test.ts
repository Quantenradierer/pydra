import { describe, expect, it } from 'vitest';
import { Clock, Film, Line, seeded } from './queue.ts';

describe('Clock', () => {
  it('lets things happen in time order, same time in the order planned, and they may plan more', () => {
    const c = new Clock();
    const seen: string[] = [];
    c.at(5, () => seen.push('b'));
    c.at(2, () => {
      seen.push('a');
      c.after(3, () => seen.push('b2'));
    });
    c.at(9, () => seen.push('c'));
    c.run(6);
    expect(seen).toEqual(['a', 'b', 'b2']);
    expect(c.now).toBe(6);
    expect(c.next()).toBe(9);
    c.run();
    expect(seen.at(-1)).toBe('c');
    expect(() => c.at(1, () => {})).toThrow();
  });
});

describe('Line', () => {
  it('first come, first served; remembers since when each one waits', () => {
    const l = new Line(['a', 'b'], 0);
    l.join('c', 4);
    expect(l.next()).toEqual({ item: 'a', since: 0 });
    expect(l.longest(10)).toBe(10);
    expect(l.waitingLongerThan(7, 10)).toEqual(['b']);
    l.joinFront('a', 0);
    expect(l.items()).toEqual(['a', 'b', 'c']);
    expect(l.remove((x) => x !== 'c')).toEqual(['a', 'b']);
    expect(l.length).toBe(1);
  });
});

describe('Film', () => {
  it('gives the last snapshot at or before a time', () => {
    const f = new Film<string>();
    f.record(0, 'x');
    f.record(3, 'y');
    f.record(3, 'y2');
    f.record(7, 'z');
    expect([f.at(-1), f.at(0), f.at(2.9), f.at(3), f.at(100)]).toEqual(['x', 'x', 'x', 'y2', 'z']);
    expect(f.times()).toEqual([0, 3, 7]);
    expect(() => f.record(1, 'w')).toThrow();
  });
});

// The block is meant for N5 and N7 too; two toys in their shape show it fits.

describe('N7-like: the mill', () => {
  it('30 sacks a day arrive, 10 are ground: the pile grows and the old ones lie more than a week', () => {
    const clock = new Clock();
    const yard = new Line<number>();
    let sack = 0;
    for (let day = 0; day < 10; day++) clock.at(day, () => Array.from({ length: 30 }, () => yard.join(sack++, clock.now)));
    for (let day = 0; day < 30; day++) clock.at(day + 0.5, () => Array.from({ length: 10 }, () => yard.next()));
    const film = new Film<{ pile: number; moldy: number }>();
    for (let day = 1; day <= 30; day++) clock.at(day, () => film.record(day, { pile: yard.length, moldy: yard.waitingLongerThan(7, clock.now).length }));
    clock.run();
    expect(film.at(10).pile).toBe(200);
    expect(film.at(10).moldy).toBe(0);
    expect(film.at(12).moldy).toBeGreaterThan(0);
    expect(film.at(30).pile).toBe(0);
  });
});

describe('N5-like: letters with answers and copies', () => {
  it('a lost letter is sent again after five days without an answer, and every letter arrives', () => {
    const clock = new Clock();
    const slips = seeded(7);
    const arrived = new Set<number>();
    const answered = new Set<number>();
    let messengers = 0;
    const send = (n: number) => {
      messengers++;
      const lost = slips() < 0.2;
      if (!lost)
        clock.after(2, () => {
          arrived.add(n);
          clock.after(2, () => answered.add(n));
        });
      clock.after(5, () => {
        if (!answered.has(n)) send(n);
      });
    };
    for (let n = 1; n <= 8; n++) clock.at(n * 3, () => send(n));
    clock.run(200);
    expect(arrived.size).toBe(8);
    expect(messengers).toBeGreaterThanOrEqual(8);
    expect(seeded(7)()).toBe(seeded(7)());
  });
});
