/**
 * The code an enemy runs. An enemy is a robot like the player's: the same parts (`enemyBuild` in battle.ts), the same functions
 * (only those its parts give, there are no enemy-only functions) and the same interpreter, one action per round. Like the
 * player's code, an enemy's script runs once from top to bottom; an enemy that keeps acting says `while True:`.
 * An enemy without `script` is a dummy: it has no code at all and just stands there.
 *
 * Rule for content: an enemy's script uses only what the player has learned by that challenge, so "Gegner-Code" can always be read.
 * Exceptions: `while True:` (the loop that keeps an enemy going before the player writes one), `turn_left()` (obvious next to
 * `turn_right()`) and `shield.activate()` (the shield enemies of Bubble and Flicker; their task text explains the shield).
 */
import type { EnemyDef } from './layout.ts';

/** The enemy's code, or undefined for a dummy. On a mirrored map left and right swap, so the enemy still walks its path. */
export function enemyScript(def: EnemyDef, mirrored = false): string | undefined {
  if (def.script === undefined) return undefined;
  if (!mirrored) return def.script;
  return def.script.replace(/(turn|see)_(left|right)\b/g, (_, f: string, side: string) => `${f}_${side === 'left' ? 'right' : 'left'}`);
}
