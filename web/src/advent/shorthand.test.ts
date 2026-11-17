import { describe, expect, it } from 'vitest';
import {
  advice,
  allCodes,
  best,
  BEST,
  blankTable,
  conflicts,
  content,
  cost,
  counts,
  DRAGON,
  EXAMPLE,
  forEachReadable,
  goal,
  huffman,
  layout,
  NOTKER,
  prefixFree,
  readable,
  readings,
  REALM,
  troubles,
  writtenOut,
  type Code,
} from './shorthand.ts';

describe('N6: the chronicles', () => {
  it('the realm: und 10, der 8, König 5, Burg 3, Ritter 2; written out 103', () => {
    expect(counts(REALM)).toEqual([10, 8, 5, 3, 2]);
    expect(writtenOut(REALM)).toBe(103);
  });

  it('the dragon: Drache 10, und 8, der 6, Feuer 3, König 1', () => {
    expect(counts(DRAGON)).toEqual([10, 8, 6, 3, 1]);
    expect(writtenOut(DRAGON)).toBe(122);
  });
});

describe('N6: Schritt 1, Notker’s table', () => {
  it('makes 63, and the abbot stops at every stretch of more than one stroke', () => {
    expect(cost(REALM, NOTKER)).toBe(63);
    expect(readable(REALM, NOTKER)).toBe(false);
    const runs = layout(REALM, NOTKER).filter((p) => p.kind === 'run');
    for (const r of runs) expect(!!r.trouble).toBe(r.strokes.length > 1);
    expect(troubles(REALM, NOTKER)).toHaveLength(11);
  });

  it('„///“ reads as „König“, „und der“, „der und“ or „und und und“', () => {
    const w = (r: number[]) => r.map((i) => REALM.words[i]).join(' ');
    expect(readings('///', NOTKER).map(w)).toEqual(['König', 'und der', 'der und', 'und und und']);
    // The first place the abbot stops is König Heinrich.
    expect(troubles(REALM, NOTKER)[0]!.strokes).toBe('///');
  });
});

describe('N6: Schritt 2, the player’s table', () => {
  it('the doc’s example makes 61 and the abbot reads everything; 61 is the least there is', () => {
    expect(cost(REALM, EXAMPLE)).toBe(61);
    expect(readable(REALM, EXAMPLE)).toBe(true);
    expect(best(REALM, true)).toBe(61);
    // Discrepancy with the doc: with „der“ written out (three letters, like a three-stroke sign) 59 is possible.
    expect(best(REALM)).toBe(59);
    expect(cost(REALM, ['/', '', '-/', '--/', '---'])).toBe(59);
    expect(content(REALM, ['/', '', '-/', '--/', '---'])).toBe(true);
    expect(content(REALM, NOTKER)).toBe(false);
    expect(advice(REALM, EXAMPLE)).toBeUndefined();
  });

  it('there are several tables with 61', () => {
    let n = 0;
    forEachReadable(5, (t) => {
      if (cost(REALM, t) === 61) n++;
    }, { allSigned: true });
    expect(n).toBeGreaterThan(1);
    expect(cost(REALM, ['//', '/-', '-/', '--/', '---'])).toBe(61);
  });

  it('„/“ for „und“ and „//“ for „der“: the abbot stops, „/“ is the beginning of „//“', () => {
    const t = ['/', '//', '', '', ''];
    expect(readable(REALM, t)).toBe(false);
    expect(conflicts(t)).toEqual([[0, 1]]);
  });

  it('a long sign for „und“ and a short one for „Ritter“ saves little', () => {
    const t = ['----', '', '', '', '/'];
    expect(readable(REALM, t)).toBe(true);
    // „und“ costs 10 more, „Ritter“ 10 less: nothing saved.
    expect(writtenOut(REALM) - cost(REALM, t)).toBe(0);
    expect(advice(REALM, t)).toEqual({ kind: 'written', w: 1 });
  });

  it('the abbot reads every stretch exactly when no sign is the beginning of another (all pairs of signs)', () => {
    const codes = allCodes();
    for (const a of codes)
      for (const b of codes) {
        for (const [i, j] of [
          [0, 1],
          [2, 4],
        ] as const) {
          const t: Code[] = blankTable(REALM);
          t[i] = a;
          t[j] = b;
          expect(readable(REALM, t)).toBe(prefixFree(t));
        }
      }
  });

  it('Notker’s advice: a written-out word, a sign that can lose a stroke, a swap', () => {
    expect(advice(REALM, ['/', '-/', '--/', '---/', ''])).toEqual({ kind: 'written', w: 4 });
    expect(advice(REALM, ['/', '-/', '--/', '---/', '----'])).toBeUndefined();
    expect(advice(REALM, ['/', '-//', '--/', '---/', '----'])).toEqual({ kind: 'shorter', w: 1, to: '-/' });
    expect(advice(REALM, ['-/', '/', '--/', '---/', '----'])).toEqual({ kind: 'swap', often: 0, rare: 1 });
    expect(advice(REALM, ['/', '-//', '-/-', '--/', '---'])).toEqual({ kind: 'more' });
  });
});

describe('N6: Schritt 3, the dragon', () => {
  it('the old table: Drache and Feuer written out, 98', () => {
    expect(cost(DRAGON, ['', '/', '-/', '', '--/'])).toBe(98);
    expect(readable(DRAGON, ['', '/', '-/', '', '--/'])).toBe(true);
  });

  it('its own table, „Drache“ in front: 60, and less is not possible', () => {
    expect(cost(DRAGON, BEST.dragon)).toBe(60);
    expect(readable(DRAGON, BEST.dragon)).toBe(true);
    expect(best(DRAGON, true)).toBe(60);
    expect(best(DRAGON)).toBe(55);
  });
});

describe('N6: the "Was steckt dahinter?" cards', () => {
  it('Huffman’s way gives every word a sign, no sign begins another, and it makes the goal: 61 and 60', () => {
    for (const [ch, n] of [[REALM, 61], [DRAGON, 60]] as const) {
      const t = huffman(ch);
      expect(t.every((c) => c.length > 0)).toBe(true);
      expect(prefixFree(t)).toBe(true);
      expect(readable(ch, t)).toBe(true);
      expect(cost(ch, t)).toBe(n);
      expect(goal(ch)).toBe(n);
    }
  });

  it('the card’s merge loop: summing the two rarest counts again and again gives Huffman’s 60', () => {
    const oft = [...counts(DRAGON)];
    expect([...oft].sort((x, y) => y - x)).toEqual([10, 8, 6, 3, 1]);
    let striche = 0;
    while (oft.length > 1) {
      oft.sort((x, y) => x - y);
      const [a, b] = oft.splice(0, 2) as [number, number];
      striche += a + b;
      oft.push(a + b);
    }
    expect(striche).toBe(60);
    expect(cost(DRAGON, huffman(DRAGON))).toBe(striche);
  });

  it('the stroke-by-stroke reader of the card: „/--/-/“ is und König der', () => {
    const tafel = ['/', '-/', '--/', '---/', '----'];
    expect(readings('/--/-/', tafel)).toEqual([[0, 2, 1]]);
  });

  it('Notker’s table: „König“ and „und der“ give the same strokes', () => {
    expect(NOTKER[2]).toBe(NOTKER[0]! + NOTKER[1]!);
  });
});
