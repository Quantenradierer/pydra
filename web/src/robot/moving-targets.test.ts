import { describe, expect, it } from 'vitest';
import { runBattle } from './battle.ts';
import { ENEMIES } from './content/index.ts';
import { DEFAULT_BUILD, fightEnemy, judge, layoutOf } from './fight.ts';

/**
 * Moving targets: a patrolling enemy (Chapter 2, again in Chapter 4), a shield raised in the enemy's code (Chapter 3) and both at once (Chapter 4). The rule "no shot may miss"
 * means that standing still and shooting, or shooting a fixed number of times, cannot win; the script has to look.
 */
const enemy = (id: string) => ENEMIES.find((e) => e.id === id)!;
const win = (id: string, script: string) => fightEnemy(enemy(id), DEFAULT_BUILD, script);
const PATROLLER = enemy('patroller');
const FLICKER = enemy('flicker');
const LOOK = 'shots = 0\nwhile shots < 2:\n    if see() == "enemy":\n        fire()\n        shots = shots + 1\n    else:\n        wait()\n';

/** The reference solution with the part between "face east" and "face north again" swapped for `block`. */
const swapBlock = (solution: string, block: string): string => {
  const start = solution.indexOf('hits = 0');
  const end = solution.lastIndexOf('turn_left()');
  expect(start).toBeGreaterThan(0);
  expect(end).toBeGreaterThan(start);
  return solution.slice(0, start) + block + solution.slice(end);
};

/** The walker is the enemy that starts at (6, 10); the ids follow the map's reading order. */
const WALKER = 'enemy3';
const eastOf = (challenge: string) => {
  const r = runBattle({ build: DEFAULT_BUILD, script: enemy(challenge).solution, layout: layoutOf(enemy(challenge)) });
  const id = WALKER;
  return r.frames.map((f) => ({ pos: f.robots.find((x) => x.id === id)!.pos, shield: f.robots.find((x) => x.id === id)!.shieldUp, hp: f.robots.find((x) => x.id === id)!.hp }));
};

describe('the patrolling enemy', () => {
  it('has 2 HP, drives column 6 between rows 10 and 11 with its own code (step, turn round, wait), and has no shield', () => {
    expect(PATROLLER.enemies[2]!.hp).toBe(2);
    expect(PATROLLER.enemies[2]!.script).toBe('while True:\n    forward()\n    turn_right()\n    turn_right()\n    wait()');
    const path = eastOf('patroller');
    expect(path.slice(0, 9).map((p) => p.pos.y)).toEqual([10, 11, 11, 11, 11, 10, 10, 10, 10]);
    expect(new Set(path.map((p) => p.pos.x))).toEqual(new Set([6]));
    expect(path.some((p) => p.shield)).toBe(false);
  });

  it('the reference solution looks east and shoots only when it sees the enemy: two hits, no miss', () => {
    const r = win('patroller', PATROLLER.solution);
    expect(r.won).toBe(true);
    const shots = r.fight.battle.frames.flatMap((f) => f.events).filter((e) => e.type === 'shot' && e.by === 'player' && e.to.x > e.from.x);
    expect(shots.length).toBe(2);
    expect(shots.every((e) => e.type === 'shot' && e.hit === WALKER)).toBe(true);
  });

  it('is deterministic: the same script plays the same fight', () => {
    const a = runBattle({ build: DEFAULT_BUILD, script: PATROLLER.solution, layout: layoutOf(PATROLLER) });
    const b = runBattle({ build: DEFAULT_BUILD, script: PATROLLER.solution, layout: layoutOf(PATROLLER) });
    expect(b.frames).toEqual(a.frames);
  });

  it('a fixed number of shots in its row wins only when timed to the round (it stands 3 rounds, then drives off before the shots fly)', () => {
    // It is a robot like the player's: its move comes before the shots of the round, so it is not hit in the round it drives off.
    // Two blind shots the moment the robot faces east happen to land; one round later they do not.
    expect(win('patroller', swapBlock(PATROLLER.solution, 'fire()\nfire()\n')).won).toBe(true);
    for (const block of ['wait()\nfire()\nfire()\n', 'wait()\nwait()\nfire()\nfire()\n']) {
      const r = win('patroller', swapBlock(PATROLLER.solution, block));
      expect(r.won, block).toBe(false);
    }
  });

  it('standing still and shooting blind does not win either', () => {
    const blind = 'shots = 0\nwhile shots < 6:\n    fire()\n    shots = shots + 1\n';
    const r = win('patroller', swapBlock(PATROLLER.solution, blind));
    expect([r.fight.unmet, r.won]).toEqual(['miss', false]);
  });

  it('the script of the challenge before (no turn to the east) cannot win: it never touches the patroller', () => {
    expect(win('patroller', enemy('side-guard').solution).won).toBe(false);
  });
});

describe('Chapter 2: the patrolling dummy', () => {
  const patrol = enemy('patrol-dummy');
  it('has 2 HP and drives column 7 between rows 4 and 5 with its own code (step, turn round)', () => {
    expect(patrol.enemies[1]).toMatchObject({ hp: 2, script: 'while True:\n    forward()\n    turn_right()\n    turn_right()' });
    const r = runBattle({ build: DEFAULT_BUILD, script: patrol.solution, layout: layoutOf(patrol) });
    const ys = r.frames.slice(0, 9).map((f) => f.robots.find((x) => x.id === 'enemy2')!.pos.y);
    expect(ys).toEqual([4, 5, 5, 5, 4, 4, 4, 5, 5]);
  });
  it('as many shots as it has hit points do not win (it is not always in the row); a longer loop does', () => {
    const plain = enemy('tank-dummy').solution + '\nturn_right()\nfire()\nfire()';
    expect(win('patrol-dummy', plain).won).toBe(false);
    expect(win('patrol-dummy', patrol.solution).won).toBe(true);
  });
});

describe('Chapter 3: a shield raised in code', () => {
  const bubble = enemy('bubble');
  it('belongs to a 2 HP robot that does not move: it carries the player\'s shield and raises it every other round', () => {
    expect(bubble.enemies[0]).toMatchObject({ hp: 2, gear: ['blaster', 'shield'], script: 'while True:\n    shield.activate()\n    wait()' });
    const r = runBattle({ build: DEFAULT_BUILD, script: 'wait()\n'.repeat(6), layout: layoutOf(bubble) });
    expect(r.frames.slice(1, 7).map((f) => (f.robots.find((x) => x.id === 'enemy1')!.shieldUp ? 1 : 0))).toEqual([1, 0, 1, 0, 1, 0]);
  });
  it('shooting without looking wastes shots; looking and waiting wins', () => {
    expect(win('bubble', enemy('right-dummy').solution).won).toBe(false);
    expect(win('bubble', bubble.solution).won).toBe(true);
  });
  it('standing still and shooting a fixed number of times does not win either', () => {
    expect(win('bubble', 'fire()\nfire()\nfire()\nfire()').won).toBe(false);
  });
});

describe('the flickering shield', () => {
  it('belongs to the same walker: the patroller\'s code with the shield raised twice in each stop', () => {
    const def = FLICKER.enemies[2]!;
    expect(def.hp).toBe(2);
    expect(def.gear).toContain('shield');
    expect(def.script).toBe(PATROLLER.enemies[2]!.script!.replace('forward()\n', 'forward()\n    shield.activate()\n').replace('wait()', 'shield.activate()\n    wait()\n    wait()'));
  });

  it('the shield is visible in the frames: up for one round after each activation', () => {
    const path = eastOf('flicker');
    expect(path.slice(0, 11).map((p) => (p.shield ? 1 : 0))).toEqual([0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0]);
    // one tile, the shield, two turns, the shield, two waits: 7 rounds a row, the shield up in the second and the fifth
    expect(path.slice(0, 11).map((p) => p.pos.y)).toEqual([10, 11, 11, 11, 11, 11, 11, 11, 10, 10, 10]);
  });

  it('is readable as a sensor: enemy_shielded() reports both states while it is looked at', () => {
    const r = runBattle({ build: DEFAULT_BUILD, script: FLICKER.solution, layout: layoutOf(FLICKER) });
    const seen = new Set(r.frames.flatMap((f) => f.sensors.player ?? []).filter((s) => s.startsWith('enemy_shielded()')));
    expect(seen).toEqual(new Set(['enemy_shielded() → True', 'enemy_shielded() → False']));
  });

  it('the reference solution waits for the shield to drop and wastes no shot', () => {
    const r = win('flicker', FLICKER.solution);
    expect(r.won).toBe(true);
    const shots = r.fight.battle.frames.flatMap((f) => f.events).filter((e) => e.type === 'shot' && e.by === 'player' && e.to.x > e.from.x);
    expect(shots.length).toBe(2);
    expect(shots.every((e) => e.type === 'shot' && e.hit === WALKER && !e.blocked)).toBe(true);
  });

  it('the Patrol solution (shoots whenever it sees the walker) wastes shots on the shield and loses', () => {
    const r = win('flicker', PATROLLER.solution);
    expect(r.won).toBe(false);
  });

  it('standing still and waiting does not help: the walker is in the row only part of the time, the shield only part of the time', () => {
    const waitThenFire = swapBlock(FLICKER.solution, 'wait()\nwait()\nwait()\nfire()\nfire()\n');
    expect(win('flicker', waitThenFire).won).toBe(false);
    const blindWhileDown = swapBlock(FLICKER.solution, LOOK);
    expect(win('flicker', blindWhileDown).won).toBe(false);
  });
});

describe('the "no shot may miss" rule', () => {
  const battle = (script: string) => runBattle({ build: DEFAULT_BUILD, script, layout: { map: ['>.D'], enemies: [{ hp: 3 }], seed: 1 } });
  it('counts a shot into the air as a miss, and a shot that hits as fine', () => {
    expect(judge(battle('fire()\nfire()\nfire()'), { noMiss: true }).won).toBe(true);
    const air = runBattle({ build: DEFAULT_BUILD, script: 'turn_left()\nfire()\nturn_right()\nfire()\nfire()\nfire()', layout: { map: ['>.D'], enemies: [{ hp: 3 }], seed: 1 } });
    expect(judge(air, { noMiss: true })).toMatchObject({ won: false, unmet: 'miss' });
    expect(judge(air, undefined).won).toBe(true);
  });
  it('counts a shot into a raised shield as a miss', () => {
    const shielder = { hp: 2, gear: ['blaster', 'shield'], script: 'shield.activate()' };
    const shielded = runBattle({ build: DEFAULT_BUILD, script: 'wait()\nfire()\nfire()\nfire()', layout: { map: ['>D'], enemies: [shielder], seed: 1, maxTicks: 6 } });
    expect(shielded.frames[2]!.events).toContainEqual(expect.objectContaining({ type: 'shot', by: 'player', blocked: true }));
    expect(judge(shielded, { noMiss: true })).toMatchObject({ won: false, unmet: 'miss' });
  });
});
