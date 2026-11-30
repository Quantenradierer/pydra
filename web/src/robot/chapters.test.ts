import { describe, expect, it } from 'vitest';
import { ENEMIES } from './content/index.ts';
import { START_BUILD, type Build } from './build.ts';
import { DEFAULT_BUILD, fightEnemy } from './fight.ts';

const enemy = (id: string) => ENEMIES.find((e) => e.id === id)!;
const run = (id: string, script: string, build: Build = DEFAULT_BUILD) => fightEnemy(enemy(id), build, script);
const SHIELD_BUILD: Build = { ...START_BUILD, chassis: 'medium', gear: ['blaster', 'eyes', 'shield'] };

describe('Chapter 2', () => {
  it('Tank Dummy: three plain shots win too, a for loop is not required', () => {
    expect(run('tank-dummy', 'forward(4)\nfire()\nfire()\nfire()').won).toBe(true);
  });
  it('Corner Dummy: the corner dummy is not in any line of the robot, it has to walk', () => {
    expect(run('corner-dummy', enemy('patrol-dummy').solution + '\nturn_right()\nturn_right()\nfor i in range(4):\n    fire()').won).toBe(false);
  });
  it('Boss Dummy: the loop around the loop wins within the line limit; the line limit is real', () => {
    expect(run('dummy-army', enemy('dummy-army').solution).won).toBe(true);
    const spam = enemy('dummy-army').solution.replace('for k in range(2):', 'fire()\nfire()\nfire()\nfire()\nfire()\nfor k in range(2):');
    const r = run('dummy-army', spam);
    expect([r.fight.battle.outcome, r.tooLong]).toEqual(['win', true]);
  });
});

describe('Chapter 3', () => {
  it('Bubble: blind shooting wastes shots on the shield', () => {
    const r = run('bubble', enemy('right-dummy').solution);
    expect(r.won).toBe(false);
  });
  it('Bubble: waiting while the shield is up wins', () => {
    expect(run('bubble', enemy('bubble').solution).won).toBe(true);
  });
  it('Right or Ahead: code that only fires ahead loses once an enemy is on the side', () => {
    expect(run('right-dummy', 'fire()\nfire()').won).toBe(false);
  });
  it('Three-Way: without the else branch the enemy behind is never found', () => {
    expect(run('three-way', enemy('right-dummy').solution).won).toBe(false);
  });
  it('Sniper: the sniper shoots every round; whoever deals with the others first loses', () => {
    const r = run('sniper', enemy('bubble').solution);
    expect([r.won, r.fight.battle.outcome]).toEqual([false, 'loss']);
    expect(run('sniper', enemy('sniper').solution).won).toBe(true);
  });
  it('Sniper: the same script also wins with a shield added', () => {
    expect(run('sniper', enemy('sniper').solution, SHIELD_BUILD).won).toBe(true);
  });
});

describe('Chapter 1: the duels', () => {
  const R = 'turn_right()\nforward()\nturn_left()\nforward()\nforward()\nforward()\nturn_left()\nfire()\nfire()\nfire()';
  it('Quick Draw: fire in round 3 or 4 wins clean; a round later it fires first; firing early misses', () => {
    expect(run('roamer', 'wait()\nwait()\nfire()').won).toBe(true);
    expect(run('roamer', 'wait()\nwait()\nwait()\nfire()').damage).toBe(0);
    const late = run('roamer', 'wait()\nwait()\nwait()\nwait()\nfire()');
    expect([late.won, late.damage]).toEqual([true, 1]);
    expect(run('roamer', 'fire()\nfire()\nfire()\nfire()').fight.unmet).toBe('miss');
  });
  it('Quick Draw: the last script of Chapter 0 loses (it drives into the line of fire)', () => {
    expect(run('roamer', enemy('tough-walker').solution).won).toBe(false);
  });
  it('Out of the Line: a shoot-out from the start costs a hit and loses; the wall closes the left side', () => {
    expect(run('dodge', 'fire()\nfire()\nfire()').fight.unmet).toBe('damage');
    expect(run('dodge', R).won).toBe(true);
    const left = R.replace(/turn_right/g, 'x').replace(/turn_left/g, 'turn_right').replace(/x/g, 'turn_left');
    expect(run('dodge', left).won).toBe(false);
  });
  it('Turner: the old way runs into its shot to the east; waiting below its row, or stepping out and back into its line, wins', () => {
    expect(run('turner', R).fight.unmet).toBe('damage');
    expect(run('turner', enemy('turner').solution).won).toBe(true);
    expect(run('turner', 'turn_right()\nforward()\nturn_right()\nturn_right()\nforward()\nturn_right()\nfire()\nfire()\nfire()').won).toBe(true);
    expect(run('turner', 'fire()\nfire()\nfire()').won).toBe(false);
  });
});

describe('Chapter 1: distance() pays off (several starts)', () => {
  const runner = (id: string) => enemy(id).enemies.find((d) => d.script !== undefined)!;
  /** Where each start puts the runner (its row): the fight is the same, only that number changes. */
  const rows = (id: string) => [enemy(id).map, ...(enemy(id).variants ?? []).map((v) => v.map)].map((m) => m.findIndex((r) => r.includes('2')));
  it('Runaway and Far Right are fought from three starts, the runner in a different row in each', () => {
    for (const id of ['far-dummy', 'sign-dummy']) {
      expect(new Set(rows(id)).size, id).toBe(3);
      expect(run(id, enemy(id).solution).starts.map((r) => r.won), id).toEqual([true, true, true]);
    }
  });
  it('the runner is a robot like the player: it waits, turns and drives off, out of the robot\'s column', () => {
    expect(runner('far-dummy').script).toBe('wait()\nwait()\nwait()\nturn_right()\nforward()\nforward()');
  });
  it('Runaway: a hard-coded distance wins one start and loses the others; distance() wins all three', () => {
    const solution = enemy('far-dummy').solution;
    expect(solution).toContain('d = distance()');
    for (const n of [3, 4, 5]) {
      const fixed = solution.replace('d = distance()\n', '').replace('forward(d)', `forward(${n})`);
      const r = run('far-dummy', fixed);
      expect(r.won, `forward(${n})`).toBe(false);
      expect(r.starts.filter((s) => s.won).length, `forward(${n})`).toBe(1);
    }
    expect(run('far-dummy', solution).won).toBe(true);
  });
  it('Runaway: without driving there is nothing to hit (the runner leaves the line), and blind shots break "every shot must hit"', () => {
    expect(run('far-dummy', 'forward(2)\nfire()\nfire()\nfire()\nfire()').won).toBe(false);
    expect(run('far-dummy', 'forward(2)\nfire()\nfire()\nforward(9)\nturn_right()\nfire()\nfire()').won).toBe(false);
  });
  it('Runaway: measured too late, the runner has gone; measured too early, the near dummy is in the way', () => {
    const solution = enemy('far-dummy').solution;
    expect(run('far-dummy', solution.replace('d = distance()\n', '').replace('forward(2)', 'forward(2)\nd = distance()')).won).toBe(false);
    expect(run('far-dummy', solution.replace('d = distance()', 'wait()\nd = distance()')).won).toBe(false);
  });
  it('Far Right: the same d brings the robot back; a fixed number for the way back loses two starts', () => {
    const solution = enemy('sign-dummy').solution;
    expect(solution.match(/forward\(d\)/g)).toHaveLength(2);
    const fixed = solution.replace(/forward\(d\)(?![\s\S]*forward\(d\))/, 'forward(4)');
    const r = run('sign-dummy', fixed);
    expect(r.won).toBe(false);
    expect(r.starts.filter((s) => s.won).length).toBe(1);
    expect(run('sign-dummy', solution).won).toBe(true);
  });
  it('the deciding start is the first one lost: its fight, its number', () => {
    const r = run('far-dummy', enemy('far-dummy').solution.replace('d = distance()\n', '').replace('forward(d)', 'forward(4)'));
    expect(r.shown).toBe(1);
    expect(r.fight).toBe(r.starts[1]);
  });
});

describe('Chapter 4', () => {
  it('Armored: the old script stops after one shot and loses', () => {
    expect(run('armored', enemy('far-far-dummy').solution).won).toBe(false);
  });
  it('Patrol: no shot may miss', () => {
    expect(run('patroller', enemy('side-guard').solution).won).toBe(false);
  });
});
