import { describe, expect, it } from 'vitest';
import {
  accuse,
  arrestObjections,
  CHAIN,
  DAYS,
  hartwigReads,
  inChain,
  isPlotter,
  kanzlerLines,
  keyOf,
  LETTERS,
  lettersOn,
  lettersUntil,
  mostReceived,
  mostSent,
  PEOPLE,
  PLOTTERS,
  received,
  sent,
  silencedBook,
  type Letter,
  type Person,
} from './postbook.ts';

const pairs = (ls: readonly Letter[]) => ls.map((l) => `${l.from}>${l.to}`);

describe('S13: the Postbuch', () => {
  it('has the doc’s table day by day (plus Adelheid → Albrecht on days 6 and 7), one letter per pair and day', () => {
    expect(pairs(lettersOn(1))).toEqual(['ruprecht>albrecht', 'ruprecht>hildegard', 'adelheid>albrecht', 'irmgard>hartwig']);
    expect(pairs(lettersOn(3))).toEqual(['hartwig>albrecht', 'hartwig>bertram', 'hartwig>konrad', 'ruprecht>irmgard']);
    expect(pairs(lettersOn(4))).toEqual(['albrecht>gerold', 'bertram>gerold', 'konrad>gerold', 'ruprecht>ulrich', 'adelheid>albrecht']);
    expect(pairs(lettersOn(6))).toEqual(['gerold>hartwig', 'hartwig>irmgard', 'ruprecht>gerold', 'adelheid>albrecht']);
    expect(pairs(lettersOn(7))).toEqual(['hartwig>ulrich', 'ruprecht>bertram', 'adelheid>hildegard', 'adelheid>albrecht']);
    expect(pairs(lettersOn(8))).toEqual(['ulrich>hartwig', 'ruprecht>konrad', 'albrecht>adelheid']);
    expect(LETTERS).toHaveLength(31);
    expect(new Set(LETTERS.map(keyOf)).size).toBe(LETTERS.length);
    expect(Math.max(...LETTERS.map((l) => l.day))).toBe(DAYS);
  });

  it('false trails: Ruprecht writes by far the most, Albrecht gets the most, also on day 1 when the chancellor says so', () => {
    expect(mostSent(LETTERS)).toEqual(['ruprecht']);
    expect(sent('ruprecht', LETTERS)).toBe(11);
    expect(Math.max(...PEOPLE.filter((p) => p !== 'ruprecht').map((p) => sent(p, LETTERS)))).toBe(5);
    expect(mostReceived(LETTERS)).toEqual(['albrecht']);
    expect(received('albrecht', LETTERS)).toBe(6);
    expect(mostReceived(lettersUntil(1))).toEqual(['albrecht']);
    expect(received('albrecht', lettersUntil(1))).toBe(2);
    // His sister writes him again and again, before day 3 too.
    expect(LETTERS.filter((l) => l.from === 'adelheid' && l.to === 'albrecht').map((l) => l.day)).toEqual([1, 4, 6, 7]);
    // Hartwig ↔ Irmgard: a bill and its payment.
    expect(LETTERS.filter((l) => [l.from, l.to].sort().join() === 'hartwig,irmgard').map((l) => l.day)).toEqual([1, 6]);
  });

  it('the real pattern is in time: Hartwig → three lords (3) → Gerold (4) → Hartwig (6) → Ulrich (7) → Hartwig (8)', () => {
    expect(CHAIN.every((c) => LETTERS.some((l) => keyOf(l) === keyOf(c)))).toBe(true);
    expect(CHAIN.map((c) => c.day)).toEqual([3, 3, 3, 4, 4, 4, 6, 7, 8]);
    const lords: Person[] = ['albrecht', 'bertram', 'konrad'];
    // The three lords never write each other.
    expect(LETTERS.filter((l) => lords.includes(l.from as Person) && lords.includes(l.to as Person))).toEqual([]);
    // Gerold gets three letters on one day and then writes exactly one: to Hartwig.
    expect(received('gerold', lettersOn(4))).toBe(3);
    expect(LETTERS.filter((l) => l.from === 'gerold').map((l) => l.to)).toEqual(['hartwig']);
    // Albrecht's only odd letter comes the day after he got Hartwig's.
    expect(LETTERS.filter((l) => l.from === 'albrecht' && l.to !== 'adelheid')).toEqual([{ day: 4, from: 'albrecht', to: 'gerold' }]);
    // Ulrich turns up only at the very end, fetched by Hartwig.
    expect(LETTERS.filter((l) => l.from === 'ulrich').map((l) => l.day)).toEqual([8]);
    expect(LETTERS.find((l) => l.to === 'ulrich' && l.from !== 'ruprecht')).toEqual({ day: 7, from: 'hartwig', to: 'ulrich' });
    // Ruprecht writes plotters too, but never on a day of the chain's next step to them.
    const ruprechtToPlotters = LETTERS.filter((l) => l.from === 'ruprecht' && isPlotter(l.to));
    expect(ruprechtToPlotters.length).toBeGreaterThan(4);
    for (const l of ruprechtToPlotters) expect(inChain(l)).toBe(false);
    // The innocent write nothing in the chain.
    expect(CHAIN.every((c) => isPlotter(c.from) && isPlotter(c.to))).toBe(true);
  });

  it('a broken seal on day 1: from day 2 on no plotter writes, the book goes quiet', () => {
    const quiet = silencedBook();
    expect(lettersOn(1, quiet)).toEqual(lettersOn(1));
    expect(quiet.filter((l) => l.day > 1 && isPlotter(l.from))).toEqual([]);
    expect(quiet.some(inChain)).toBe(false);
    expect(quiet.length).toBeLessThan(LETTERS.length);
  });

  it('pointing at the head: only Hartwig; the others get the doc’s replies', () => {
    expect(PEOPLE.filter((p) => accuse(p) === 'head')).toEqual(['hartwig']);
    expect(accuse('ruprecht')).toBe('busy');
    expect(accuse('albrecht')).toBe('albrecht');
    expect(accuse('gerold')).toBe('gerold');
    expect(accuse('ulrich')).toBe('ulrich');
    for (const p of ['adelheid', 'hildegard', 'irmgard'] as const) expect(accuse(p)).toBe('unrelated');
  });

  it('who else to arrest: exactly the five, the chancellor objects to innocents and to anyone missing', () => {
    const five = new Set<Person>(PLOTTERS.filter((p) => p !== 'hartwig'));
    expect(five.size).toBe(5);
    expect(arrestObjections(five)).toEqual([]);
    expect(arrestObjections(new Set([...five, 'adelheid', 'ruprecht']))).toEqual([
      { who: 'ruprecht', kind: 'innocent' },
      { who: 'adelheid', kind: 'innocent' },
    ]);
    expect(arrestObjections(new Set(['albrecht', 'bertram', 'konrad', 'gerold']))).toEqual([{ who: 'ulrich', kind: 'missing' }]);
  });

  it('Neue Lage: a seal or the abbess shows Hartwig a new line or a chain and he flees; daily letters all look alike', () => {
    const seal = hartwigReads('seal');
    expect(seal.fleesOn).toBe(10);
    expect(seal.days.flatMap((d) => d.letters).filter((l) => l.from === 'kanzler')).toEqual([{ day: 10, from: 'kanzler', to: 'koenig' }]);
    const abbess = hartwigReads('abbess');
    expect(abbess.fleesOn).toBe(11);
    expect(pairs(abbess.days.flatMap((d) => d.letters).filter((l) => l.from === 'kanzler' || l.to === 'koenig'))).toEqual(['kanzler>hildegard', 'hildegard>koenig']);
    const none = hartwigReads('none');
    expect(none.fleesOn).toBeUndefined();
    expect(none.kingKnows).toBe(false);
    const daily = hartwigReads('daily');
    expect(daily.fleesOn).toBeUndefined();
    expect(daily.kingKnows).toBe(true);
    expect(daily.days.map((d) => d.day)).toEqual([9, 10, 11, 12]);
    expect(new Set(kanzlerLines(daily))).toEqual(new Set(['kanzler>koenig']));
  });
});
