import { describe, expect, it } from 'vitest';
import {
  CHAIN,
  CHRISTMETTE,
  DEADLINE,
  earliest,
  firstFault,
  free,
  holdsUp,
  IRMGARD_ROW,
  JOST_ROW,
  longer,
  RAIN,
  needsText,
  rainPlan,
  schedule,
  SPEEDUPS,
  TABLETS,
  tablet,
  toFront,
  totalWeeks,
  waitedOnChain,
  WORKS,
  type Speedup,
  type Work,
} from './chapel.ts';

/** Every row in which each tablet comes after what it needs (26,730 of them). */
function allRows(): Work[][] {
  const rows: Work[][] = [];
  const rec = (row: Work[]) => {
    if (row.length === WORKS.length) return void rows.push([...row]);
    for (const w of WORKS)
      if (!row.includes(w) && tablet(w).needs.every((n) => row.includes(n))) {
        row.push(w);
        rec(row);
        row.pop();
      }
  };
  rec([]);
  return rows;
}
const ROWS = allRows();

describe('T14 Irmgard’s tablets', () => {
  it('has the doc’s thirteen works, weeks and needs', () => {
    expect(TABLETS.map((t) => [t.name, t.weeks, t.needs.length])).toEqual([
      ['Fundament legen', 2, 0],
      ['Glocke gießen', 3, 0],
      ['Mauern hochziehen', 4, 1],
      ['Turm mauern', 5, 1],
      ['Lehrgerüst bauen', 1, 1],
      ['Fensterrahmen aus Stein', 1, 1],
      ['Dachstuhl zimmern', 2, 1],
      ['Dach decken', 2, 1],
      ['Gewölbe mauern', 3, 2],
      ['Glas einsetzen', 1, 2],
      ['Boden pflastern', 1, 1],
      ['Altar aufstellen', 1, 1],
      ['Glocke aufhängen', 1, 2],
    ]);
    expect(tablet('gewoelbe').needs).toEqual(['dach', 'geruest']);
    expect(tablet('glas').needs).toEqual(['rahmen', 'gewoelbe']);
    expect(tablet('haengen').needs).toEqual(['turm', 'giessen']);
  });

  it('adds up to 27 weeks; the longest chain is 15, the Christmette in 16', () => {
    expect(totalWeeks()).toBe(27);
    expect(earliest()).toBe(15);
    expect(CHAIN.reduce((s, w) => s + tablet(w).weeks, 0)).toBe(15);
    expect(CHRISTMETTE).toBe(16);
    expect(DEADLINE).toBe(15);
  });

  it('Jost’s alphabetical row fails at once: the altar needs the floor', () => {
    expect(JOST_ROW[0]).toBe('altar');
    expect(firstFault(JOST_ROW)).toEqual({ at: 0, work: 'altar', missing: ['boden'] });
    expect(needsText('altar', ['boden'])).toBe('Altar aufstellen braucht: Boden');
    expect(free([])).toEqual(['fundament', 'giessen']);
    expect(free(['fundament', 'mauern'])).toEqual(['giessen', 'turm', 'geruest', 'rahmen', 'dachstuhl']);
  });

  it('with one crew every row that holds takes 27 weeks', () => {
    for (const row of [IRMGARD_ROW, ...ROWS.filter((_, i) => i % 997 === 0)]) {
      expect(firstFault(row)).toBeUndefined();
      expect(schedule(row, 1).finish).toBe(27);
    }
  });
});

describe('T14 three crews', () => {
  it('a sensible row is finished in week 15; a fourth crew changes nothing and mostly sits', () => {
    expect(schedule(IRMGARD_ROW, 3).finish).toBe(15);
    const four = schedule(IRMGARD_ROW, 4);
    expect(four.finish).toBe(15);
    expect(four.idle[3]).toBeGreaterThanOrEqual(10);
  });

  it('every row ends in week 15 or 16 with three crews, in 15 with four', () => {
    const finishes = new Map<number, number>();
    for (const row of ROWS) {
      const f = schedule(row, 3).finish;
      finishes.set(f, (finishes.get(f) ?? 0) + 1);
      expect(schedule(row, 4).finish).toBe(15);
    }
    expect(Object.fromEntries(finishes)).toEqual({ 15: 23760, 16: 2970 });
  });

  it('a late row is late because the roof truss waited behind centering and window frames; to the front with it', () => {
    const tableOrder = [...WORKS];
    const plan = schedule(tableOrder, 3);
    expect(plan.finish).toBe(16);
    expect(waitedOnChain(plan)).toEqual({ work: 'dachstuhl', ready: 6, start: 7, instead: ['geruest', 'rahmen'] });
    for (const row of ROWS) if (schedule(row, 3).finish === 16) expect(schedule(toFront(row, 'dachstuhl'), 3).finish).toBe(15);
  });
});

describe('T14 what holds everything up', () => {
  it('a week longer on the chain makes the chapel a week late; anywhere else it does not (for every row that makes week 15)', () => {
    expect(holdsUp(IRMGARD_ROW)).toEqual([...CHAIN]);
    expect(longer(IRMGARD_ROW, 'turm')).toBe(15);
    expect(longer(IRMGARD_ROW, 'dachstuhl')).toBe(16);
    for (const row of ROWS) if (schedule(row, 3).finish === 15) expect(holdsUp(row)).toEqual([...CHAIN]);
  });
});

describe('T14 Neue Lage: rain and two speedups', () => {
  const pairs: Speedup[][] = [];
  for (let i = 0; i < SPEEDUPS.length; i++) for (let j = i + 1; j < SPEEDUPS.length; j++) pairs.push([SPEEDUPS[i]!.id, SPEEDUPS[j]!.id]);

  it('the vault two weeks longer: week 17', () => {
    expect(rainPlan([]).finish).toBe(17);
  });

  it('only the bought roof truss and the second roofers help, a week each; both together make week 15', () => {
    for (const p of pairs) {
      const good = p.filter((s) => s === 'dachstuhl' || s === 'dach').length;
      expect(rainPlan(p).finish, p.join('+')).toBe(17 - good);
    }
    expect(rainPlan(['dachstuhl', 'dach']).finish).toBe(15);
  });

  it('the same for every row that makes week 15', () => {
    for (const row of ROWS.filter((r, i) => i % 7 === 0 && schedule(r, 3).finish === 15))
      for (const p of pairs) expect(rainPlan(p, row).finish).toBe(17 - p.filter((s) => s === 'dachstuhl' || s === 'dach').length);
  });
});

describe('"Was steckt dahinter?"', () => {
  // The numbers in the cards' Python (chapel-explain.ts): the longest chain, with the rain and the speedups.
  it('fertig("Altar") is 15, 17 in the rain, still 17 with the faster tower, 15 with roof truss and roof', () => {
    expect(earliest()).toBe(15);
    expect(earliest(RAIN)).toBe(17);
    expect(earliest({ ...RAIN, turm: 3 })).toBe(17);
    expect(earliest({ ...RAIN, turm: 3, dachstuhl: 1, dach: 1 })).toBe(15);
  });
});
