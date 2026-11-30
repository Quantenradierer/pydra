import { describe, expect, it } from 'vitest';
import { ENDED_GRACE, runBattle } from './battle.ts';
import { CHAPTER_0 } from './content/chapter0.ts';
import { DEFAULT_BUILD, fightEnemy } from './fight.ts';
import { STARTER_SCRIPT } from './game.ts';

/** The first minute: two dummies without code, a starter script that lacks the shot, and fights that end when the code ran out. */
const [first, side] = CHAPTER_0 as [(typeof CHAPTER_0)[0], (typeof CHAPTER_0)[0]];
const fight = (e: typeof first, script: string) => fightEnemy(e, DEFAULT_BUILD, script, true);

describe('the opening', () => {
  it('the first challenges are dummies without code: nothing to show under "Gegner-Code"', () => {
    for (const e of [first, side, CHAPTER_0[2]!]) {
      expect(e.enemies.every((d) => d.script === undefined), e.id).toBe(true);
      expect(fight(e, 'forward()').fight.battle.scripts).toEqual({});
    }
  });

  it('the starter script loses First Contact: the code ends and the fight is cut soon after', () => {
    const r = fight(first, STARTER_SCRIPT);
    expect(r.won).toBe(false);
    expect(r.fight.battle.reason).toBe('ended');
    expect(r.fight.battle.frames.length).toBeLessThanOrEqual(1 + 1 + ENDED_GRACE + 1);
  });

  it('adding fire() wins it', () => {
    const r = fight(first, `${STARTER_SCRIPT}\nfire()`);
    expect(r.won).toBe(true);
    expect(r.damage).toBe(0);
  });

  it('From the Side: appending the turn wins, but the old shot hits nothing and costs the line star; without it the script is clean', () => {
    const appended = fight(side, 'forward()\nfire()\nturn_right()\nfire()');
    expect(appended.won).toBe(true);
    expect(appended.lines).toBeGreaterThan(side.par);
    const misses = appended.fight.battle.frames.flatMap((f) => f.events).filter((e) => e.type === 'shot' && e.by === 'player' && !e.hit);
    expect(misses.length).toBe(1);
    const clean = fight(side, side.solution);
    expect(clean.won).toBe(true);
    expect(clean.damage).toBe(0);
    expect(clean.lines).toBe(side.par);
  });

  it('a raw battle (no endWhenIdle) still plays to its end', () => {
    const r = runBattle({ build: DEFAULT_BUILD, script: 'forward()', layout: { map: first.map, enemies: first.enemies, seed: 1, maxTicks: 20 } });
    expect(r.reason).toBe('timeout');
    expect(r.frames.length).toBe(21);
  });
});
