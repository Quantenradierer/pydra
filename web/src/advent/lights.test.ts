import { describe, expect, it } from 'vitest';
import { TOP, branch, children, linearSearch, search } from './lights.ts';

describe('the Lichterkette: searching a number on the 24-door fir', () => {
  it('knows left and right: of two children the one further left, a single child by where it hangs', () => {
    const kids = children();
    expect(kids.get(11)).toEqual({ left: 10, right: 16 });
    expect(kids.get(10)).toEqual({ left: 6 });
    expect(kids.get(15)).toEqual({ left: 12 }); // straight below
    expect(kids.get(7)).toEqual({ right: 9 });
    expect(kids.get(23)).toEqual({ left: 22, right: 24 });
    expect(kids.get(1)).toEqual({});
  });

  it('a branch is a candle and all that hangs below it', () => {
    expect(branch(10).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(branch(16)).toHaveLength(13);
  });

  it('searches a door number: from the top, one branch at every candle', () => {
    const { looks, found } = search(14);
    expect(found).toBe(14);
    expect(looks.map((l) => [l.day, l.go, l.next])).toEqual([
      [11, 'right', 16],
      [16, 'left', 15],
      [15, 'left', 12],
      [12, 'right', 14],
      [14, 'here', undefined],
    ]);
    expect(TOP).toBe(11);
    expect(search(11)).toEqual({ looks: [{ day: 11, go: 'here' }], found: 11 });
  });

  it('a number that is not a door: the search stops where the branch it needs is empty', () => {
    const { looks, found } = search(25);
    expect(found).toBeUndefined();
    expect(looks.map((l) => [l.day, l.go, l.next])).toEqual([
      [11, 'right', 16],
      [16, 'right', 20],
      [20, 'right', 21],
      [21, 'right', 23],
      [23, 'right', 24],
      [24, 'right', undefined],
    ]);
    expect(search(0).found).toBeUndefined();
    expect(search(100).found).toBeUndefined();
    // Every door finds itself; no search takes more than the six rows.
    for (let d = 1; d <= 24; d++) expect(search(d).found).toBe(d);
    for (let v = 0; v <= 100; v++) expect(search(v).looks.length).toBeLessThanOrEqual(6);
  });

  it('one by one: door 1, 2, 3, … until found, all 24 when the number is not on the tree', () => {
    expect(linearSearch(14)).toEqual({ looks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], found: 14 });
    expect(linearSearch(1)).toEqual({ looks: [1], found: 1 });
    for (const v of [0, 25, 100]) {
      expect(linearSearch(v).found).toBeUndefined();
      expect(linearSearch(v).looks).toHaveLength(24);
    }
    // The tree is quicker, except for a number right at the start of the row.
    expect(search(14).looks.length).toBe(5);
    expect(search(0).looks.length).toBeLessThan(linearSearch(0).looks.length);
    expect(search(1).looks.length).toBeGreaterThan(linearSearch(1).looks.length);
  });
});
