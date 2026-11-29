import { describe, expect, it } from 'vitest';
import { createSim, firstMatch, LV, PARTS, runLevel, SOLUTIONS, type Rule, type Sense } from './logic.ts';

const none: Sense = { wand: false, hoch: false, loch: false, breit: false, stufe: false, tor: false };

describe('Wenn – dann: rules', () => {
  it('takes the first complete rule whose condition fits', () => {
    const prog: Rule[] = [{ c: 'loch', a: 'springen' }, { c: 'wand', a: 'umdrehen' }, { c: 'wand', a: 'klettern' }];
    expect(firstMatch(prog, { ...none, wand: true })).toBe(1);
    expect(firstMatch(prog, { ...none, wand: true, loch: true })).toBe(0);
    expect(firstMatch(prog, none)).toBe(-1);
  });

  it('skips a rule that is not filled in yet', () => {
    expect(firstMatch([{ c: 'wand', a: null }, { c: 'wand', a: 'umdrehen' }], { ...none, wand: true })).toBe(1);
  });

  it('a bot senses a high wall as a wall too', () => {
    const sim = createSim();
    sim.resetLevel(); // level 1: the outer wall is high everywhere
    const bot = { id: 1, x: 1, y: 5, px: 1, py: 5, dir: -1, pdir: -1, st: 'walk' as const, fall: 0, age: 0, turns: 0, rule: null, born: 0 };
    const s = sim.sense(bot);
    expect(s.wand && s.hoch).toBe(true);
    expect(sim.sense({ ...bot, dir: 1 }).wand).toBe(false);
  });

  it('rule order decides: "Wand → klettern" above "hohe Wand → umdrehen" makes the bots climb', () => {
    const r = runLevel(4, [{ c: 'wand', a: 'klettern' }, { c: 'hoch', a: 'umdrehen' }, { c: 'loch', a: 'springen' }]);
    expect(r.res).toBe('fail');
  });
});

describe('Wenn – dann: levels', () => {
  it('has 14 levels in four parts that cover them in order', () => {
    expect(LV).toHaveLength(14);
    expect(PARTS.map((p) => [p.from, p.to])).toEqual([[0, 3], [3, 6], [6, 10], [10, 14]]);
  });

  LV.forEach((lv, i) => {
    it(`level ${i + 1} "${lv.t}": the known solution wins`, () => {
      expect(runLevel(i, SOLUTIONS[i]!).res).toBe('win');
    });
    if (i > 0) {
      it(`level ${i + 1} "${lv.t}": the program carried over from level ${i} fails`, () => {
        expect(runLevel(i, SOLUTIONS[i - 1]!).res).toBe('fail');
      });
    }
  });

  it('every part starts with a program that fails its first level', () => {
    for (const p of PARTS) expect(runLevel(p.from, p.start).res).toBe('fail');
  });

  it('a level with a gate on two buttons opens only when both are pressed (level 13 solution)', () => {
    const r = runLevel(12, SOLUTIONS[12]!);
    expect(r.log.join(' ')).not.toContain('Das Tor ging nie auf');
    expect(r.planks).toBeGreaterThanOrEqual(2);
  });
});
