import { describe, expect, it } from 'vitest';
import { START_BUILD } from './build.ts';
import { enemyBuild, runBattle } from './battle.ts';
import { ENEMIES } from './content/index.ts';
import { enemyScript } from './enemy-script.ts';
import type { EnemyDef } from './layout.ts';
import { createEnv } from './parts.ts';
import { World } from './engine.ts';

const fight = (rows: string[], enemy: EnemyDef, script = '', n = 12, trace = false) => runBattle({ build: START_BUILD, script, layout: { map: rows, enemies: [enemy], seed: 1, maxTicks: n }, trace });
const path = (rows: string[], enemy: EnemyDef, n = 12) => fight(rows, enemy, '', n).frames.slice(1).map((f) => f.robots.find((r) => r.id === 'enemy1')!.pos);
const FREE = ['.....', '.....', '..^..', '.....', 'D....'];
const CIRCLE: EnemyDef = { hp: 1, face: 'E', script: 'while True:\n    forward()\n    turn_right()' };

describe('the script of an enemy', () => {
  it('a dummy has no code at all: no script, no line, nothing to show', () => {
    expect(enemyScript({ hp: 1 })).toBeUndefined();
    const r = fight(FREE, { hp: 1 }, '', 3);
    expect(r.scripts).toEqual({});
    expect(r.frames.slice(1).every((f) => f.lines.enemy1 === undefined)).toBe(true);
    expect(path(FREE, { hp: 1 }, 3)).toEqual([{ x: 0, y: 4 }, { x: 0, y: 4 }, { x: 0, y: 4 }]);
  });
  it('an explicit script is used as it is; on a mirrored map left and right swap', () => {
    expect(enemyScript({ hp: 1, script: 'fire()' })).toBe('fire()');
    expect(enemyScript({ hp: 1, script: 'turn_right()\nif see_left() == "enemy":\n    turn_left()' }, true)).toBe('turn_left()\nif see_right() == "enemy":\n    turn_right()');
  });
  it('runs once from top to bottom: without a loop the enemy stops when its code ends', () => {
    expect(path(FREE, { hp: 1, face: 'E', script: 'forward()\nforward()' }, 4).map((p) => p.x)).toEqual([1, 2, 2, 2]);
  });
  it('`while True:` keeps it going: one step and one turn walk a square, one round each', () => {
    const rows = ['.....', '.D...', '.....', '..^..', '.....'];
    expect(path(rows, CIRCLE, 8).map((p) => `${p.x},${p.y}`)).toEqual(['2,1', '2,1', '2,2', '2,2', '1,2', '1,2', '1,1', '1,1']);
  });
  it('the script is what runs: the line of the enemy is recorded each round, and traced', () => {
    const r = fight(FREE, CIRCLE, '', 3, true);
    expect(r.scripts!.enemy1).toBe(CIRCLE.script);
    expect(r.frames.slice(1).map((f) => f.lines.enemy1)).toEqual([2, 3, 2]);
    expect(r.frames[1]!.traces!.enemy1!.some((e) => e.k === 'call' && e.fn === 'forward')).toBe(true);
  });
  it('a player script cannot use the old enemy functions', () => {
    expect(fight(FREE, { hp: 1 }, 'walk("east")', 2).reason).toBe('error');
  });
});

describe('enemies are robots like the player: no enemy-only functions', () => {
  const env = (id: string) => createEnv({ world: new World({ tiles: [['floor']], robots: [], seed: 0 }), id, build: enemyBuild({ hp: 1 }), sensorLog: [] });
  it('an enemy has exactly the functions the player has with the same parts', () => {
    expect(env('enemy1').known.sort()).toEqual(env('player').known.sort());
    for (const name of ['walk', 'player_in_line', 'shoot_player']) expect(env('enemy1').known).not.toContain(name);
  });
  it('an enemy script that calls an old enemy function is a content error', () => {
    for (const script of ['walk("east")', 'player_in_line()', 'shoot_player()']) expect(() => fight(FREE, { hp: 1, script }, '', 3)).toThrow(/NameError/);
  });
  it('a shooting enemy is a blaster: it hits only what is straight ahead', () => {
    const r = fight(['..^..', '.....', '.....', '.....', 'D....'], { hp: 3, face: 'N', script: 'while True:\n    fire()' }, 'wait()', 4);
    expect(r.damageTaken).toBe(0);
    const ahead = fight(['..^..', '.....', '..D..'], { hp: 3, face: 'N', script: 'while True:\n    fire()' }, 'wait()', 3);
    expect(ahead.damageTaken).toBeGreaterThan(0);
  });
});

/** Names a script calls or uses as keywords (`for`, `if`, `while`, ...), without strings. */
const used = (src: string): Set<string> => {
  const code = src.replace(/"[^"]*"|'[^']*'/g, '');
  return new Set([...code.matchAll(/\b(for|while|if|elif|else|not|and|or|break|in|range|True|False)\b|\b([a-z_][a-z_0-9]*)\s*\(/g)].map((m) => m[1] ?? m[2]!));
};

describe('every enemy can be read by the player (Gegner-Code)', () => {
  it('an enemy script uses only what the player has written in a solution by that challenge (exceptions: while True:, turn_left() and shield.activate())', () => {
    // `turn_left()` is obvious next to `turn_right()`; the shield (Bubble, Flicker) is new to the player there and explained by the task.
    const learned = new Set<string>(['turn_left', 'activate']);
    for (const e of ENEMIES) {
      for (const n of used(e.solution)) learned.add(n);
      const defs = [...e.enemies, ...(e.variants ?? []).flatMap((v) => v.enemies)];
      for (const d of defs) {
        if (d.script === undefined) continue;
        const unknown = [...used(d.script.replace(/^(\s*)while True:/gm, '$1'))].filter((n) => !learned.has(n));
        expect(unknown, `${e.id}: ${d.script}`).toEqual([]);
      }
    }
  });
  it('the first enemies are dummies without code, and the first enemy with code moves with a very short script', () => {
    const first = ENEMIES.findIndex((e) => e.enemies.some((d) => d.script !== undefined));
    expect(first).toBeGreaterThanOrEqual(2);
    for (const e of ENEMIES.slice(0, first)) expect(e.enemies.every((d) => d.script === undefined), e.id).toBe(true);
    const script = ENEMIES[first]!.enemies.find((d) => d.script)!.script!;
    expect(script.startsWith('while True:\n')).toBe(true);
    expect(script.split('\n').length).toBeLessThanOrEqual(3);
    expect(script).toMatch(/forward\(\)/);
  });
});

describe('stepping through an enemy script', () => {
  it('beats follow the enemy: its lines, its calls', async () => {
    const { buildBeats, stateAt } = await import('./stepper.ts');
    const r = fight(FREE, CIRCLE, '', 4, true);
    const beats = buildBeats(r.frames, 'enemy1');
    expect(beats.filter((b) => b.kind === 'resolve').map((b) => b.line)).toEqual([2, 3, 2, 3]);
    const last = beats.length - 1;
    expect([...stateAt(beats, last).hints.values()].some((h) => h.call?.startsWith('turn_right('))).toBe(true);
  });
});
