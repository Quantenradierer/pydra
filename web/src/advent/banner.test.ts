import { describe, expect, it } from 'vitest';
import {
  agreement,
  blank,
  COPIES,
  daysText,
  FINENESS,
  HAND_COPIES,
  inTime,
  letter,
  letterLine,
  lion,
  LION_12,
  lookAlikeFromTheDoor,
  looksBlockyFromTheDoor,
  pages,
  pagesText,
  PAINTED,
  painterGrid,
  paletteLines,
  rasterize,
  readLetter,
  sameGrid,
  scribeDays,
  squares,
  translated,
  verdict,
  WORD_LIONS,
  type Grid,
} from './banner.ts';

const count = (g: Grid, w: string) => g.flat().filter((x) => x === w).length;

describe('N12: the lion as squares', () => {
  it('rasterizes to the fineness asked for, with red, gold and black', () => {
    for (const n of FINENESS) {
      const g = painterGrid(n);
      expect(g).toHaveLength(n);
      expect(g.every((row) => row.length === n)).toBe(true);
      expect(count(g, 'red')).toBeGreaterThan(0.25 * n * n);
      expect(count(g, 'gold')).toBeGreaterThan(0.3 * n * n);
      expect(count(g, 'black')).toBeGreaterThan(0);
    }
  });

  it('the hand-drawn 12 × 12 lion agrees with the painter’s picture on two squares of three', () => {
    expect(agreement(LION_12, rasterize(PAINTED, 12))).toBeGreaterThanOrEqual(0.65 * 144);
    expect(painterGrid(12)).toBe(LION_12);
  });

  it('copying the painting by hand drifts: Arras and Tournai are much further off than Brügge; the three described lions all differ', () => {
    const fine = (l: object) => rasterize(lion(l), 48);
    const original = rasterize(PAINTED, 48);
    const drift = HAND_COPIES.map((l) => 2304 - agreement(fine(l), original));
    expect(drift[0]).toBeGreaterThan(0);
    expect(drift[1]).toBeGreaterThan(drift[0]!);
    expect(drift[2]).toBeGreaterThan(drift[0]!);
    const words = WORD_LIONS.map(fine);
    expect(sameGrid(words[0]!, words[1]!) || sameGrid(words[1]!, words[2]!) || sameGrid(words[0]!, words[2]!)).toBe(false);
  });
});

describe('N12: the letter', () => {
  it('names the colour of every square, row by row, in words or in numbers', () => {
    const g = blank(12);
    g[0]![3] = 'red';
    g[0]![4] = 'black';
    expect(letterLine(g, 0, 'words')).toBe('Reihe 1: Gold, Gold, Gold, Rot, Schwarz, Gold, Gold, Gold, Gold, Gold, Gold, Gold');
    expect(letterLine(g, 0, 'numbers')).toBe('Reihe 1: 1 1 1 2 3 1 1 1 1 1 1 1');
    expect(letterLine(g, 0, 'described')).toContain('dunkles Rot wie Kirschen');
    expect(paletteLines()).toEqual(['1 = Gold', '2 = Rot', '3 = Schwarz']);
  });

  it('a letter in numbers can be copied any number of times and still weaves the same lion', () => {
    let copy = letter(LION_12, 'numbers');
    for (let i = 0; i < 3; i++) copy = [...copy];
    expect(sameGrid(readLetter(copy), LION_12)).toBe(true);
  });

  it('three translations give three different banners', () => {
    const [b, a, t] = translated(LION_12);
    expect(sameGrid(b!.grid, LION_12)).toBe(true);
    expect(a!.gold).toBe('yellow');
    expect(sameGrid(t!.grid, LION_12)).toBe(false);
    expect(t!.grid).toHaveLength(12);
  });
});

describe('N12: how fine (the doc’s table)', () => {
  it('12, 24, 48 squares a row: 144, 576, 2304 squares; half a page, 2 and 8 pages', () => {
    expect(FINENESS.map(squares)).toEqual([144, 576, 2304]);
    expect(FINENESS.map(pages)).toEqual([0.5, 2, 8]);
    expect(FINENESS.map(pagesText)).toEqual(['eine halbe Seite', '2 Seiten', '8 Seiten']);
  });

  it('a page a day and three copies: 24 × 24 in six days, 48 × 48 over three weeks', () => {
    expect(COPIES).toBe(3);
    expect(FINENESS.map(scribeDays)).toEqual([1.5, 6, 24]);
    expect(scribeDays(48)).toBeGreaterThan(21);
    expect(daysText(12)).toBe('anderthalb Tage');
  });

  it('twice as fine is four times the letter', () => {
    expect(pages(24) / pages(12)).toBe(4);
    expect(pages(48) / pages(24)).toBe(4);
  });

  it('from the chapel door 12 looks blocky and 24 and 48 look the same; only 24 is right', () => {
    expect(looksBlockyFromTheDoor(12)).toBe(true);
    expect(looksBlockyFromTheDoor(24)).toBe(false);
    expect(lookAlikeFromTheDoor(24, 48)).toBe(true);
    expect(lookAlikeFromTheDoor(12, 24)).toBe(false);
    expect(FINENESS.map(verdict)).toEqual(['blocks', 'right', 'too-slow']);
  });

  it('the messenger rides after a week: 12 and 24 are copied in time, 48 is not; only 24 meets both goals', () => {
    expect(FINENESS.map(inTime)).toEqual([true, true, false]);
    expect(FINENESS.filter((n) => inTime(n) && !looksBlockyFromTheDoor(n))).toEqual([24]);
  });
});
