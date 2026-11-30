import { START_BUILD, type Build } from './build.ts';
import { runBattle, type BattleResult } from './battle.ts';
import type { EnemyData, Needs } from './content/types.ts';
import { SEED } from './content/types.ts';
import type { EnemyDef, LayoutSpec } from './layout.ts';

/** Lines of code: blank lines and comment-only lines do not count. */
export const codeLines = (script: string): number => script.split('\n').filter((l) => l.trim() !== '' && !l.trim().startsWith('#')).length;

/** The one fight of an enemy: its map, its enemies and the seed. */
export function layoutOf(enemy: EnemyData, variant?: { map: string[]; enemies: EnemyDef[] }): LayoutSpec {
  return { map: variant?.map ?? enemy.map, enemies: variant?.enemies ?? enemy.enemies, seed: SEED, ...(enemy.maxTicks ? { maxTicks: enemy.maxTicks } : {}) };
}

export interface FightReport {
  battle: BattleResult;
  /** Won: every enemy down and the extra conditions met. */
  won: boolean;
  /** Why not, when the enemy is down but a condition failed. */
  unmet?: 'damage' | 'waste' | 'miss' | 'uses' | 'without' | 'repeat';
}

export interface EnemyReport {
  fight: FightReport;
  /** The fight won and the script short enough. */
  won: boolean;
  tooLong: boolean;
  lines: number;
  /** HP lost in the fight. */
  damage: number;
  /** Every start of the fight in order (one unless the challenge has `variants`); `fight` is `starts[shown]`. */
  starts: FightReport[];
  /** The start that decides: the first one lost, else the last one. */
  shown: number;
}

/** The code without comments and string contents, for word and number checks. */
export function bareCode(script: string): string {
  return script
    .split('\n')
    .map((line) => line.replace(/"[^"]*"|'[^']*'/g, '""').replace(/#.*$/, ''))
    .join('\n');
}

export const usesWord = (script: string, word: string): boolean => new RegExp(`(^|[^A-Za-z0-9_])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')}($|[^A-Za-z0-9_])`).test(bareCode(script));

/** Whether some number literal is written more than once. */
export function repeatsNumber(script: string): boolean {
  const seen = new Set<string>();
  for (const m of bareCode(script).matchAll(/(?<![A-Za-z_0-9.])\d+(?:\.\d+)?/g)) {
    if (seen.has(m[0])) return true;
    seen.add(m[0]);
  }
  return false;
}

export function judge(battle: BattleResult, needs: Needs | undefined, script = ''): FightReport {
  if (battle.outcome !== 'win') return { battle, won: false };
  if (needs?.maxDamage !== undefined && battle.damageTaken > needs.maxDamage) return { battle, won: false, unmet: 'damage' };
  if (needs?.noWaste && battle.frames.some((f) => f.events.some((e) => e.type === 'shot' && e.by === 'player' && e.blocked))) return { battle, won: false, unmet: 'waste' };
  if (needs?.noMiss && battle.frames.some((f) => f.events.some((e) => e.type === 'shot' && e.by === 'player' && (e.hit === undefined || e.blocked)))) return { battle, won: false, unmet: 'miss' };
  if (needs?.uses?.some((w) => !usesWord(script, w))) return { battle, won: false, unmet: 'uses' };
  if (needs?.without?.some((w) => usesWord(script, w))) return { battle, won: false, unmet: 'without' };
  if (needs?.noRepeatedNumber && repeatsNumber(script)) return { battle, won: false, unmet: 'repeat' };
  return { battle, won: true };
}

/** The fight of an enemy with the player's build and script, judged against the enemy's extra conditions. `trace` records the line-by-line trace for the viewer. */
export function fightEnemy(enemy: EnemyData, build: Build, script: string, trace = false): EnemyReport {
  // Every start of the fight must be won; the report shows the first one that was lost, else the last one.
  const reports = [undefined, ...(enemy.variants ?? [])].map((v) => judge(runBattle({ build, script, layout: layoutOf(enemy, v), endWhenIdle: true, ...(trace ? { trace } : {}) }), enemy.needs, script));
  const lost = reports.findIndex((r) => !r.won);
  const shown = lost >= 0 ? lost : reports.length - 1;
  const fight = reports[shown]!;
  const lines = codeLines(script);
  const tooLong = enemy.needs?.maxLines !== undefined && lines > enemy.needs.maxLines;
  return { fight, won: fight.won && !tooLong, tooLong, lines, damage: Math.max(...reports.slice(0, shown + 1).map((r) => r.battle.damageTaken)), starts: reports, shown };
}

/** The robot every battle must be winnable with: the starting build (light chassis, wheels, blaster and eyes). */
export const DEFAULT_BUILD: Build = START_BUILD;
