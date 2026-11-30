import type { EnemyDef } from '../layout.ts';
import { chapter, lineCount, mk, T } from './helpers.ts';

/**
 * The duels at the start of Chapter 1: a 9x9 arena, the robot in the middle at (4, 4) looking north, one enemy robot in the top
 * row that shoots back. Its code is short (at most 6 lines) and uses only what the player has written by then, so reading it tells
 * the player when and where it fires: the payoff of the "Gegner-Code" button.
 */
const DUEL_ROBOT: ['^', number, number] = ['^', 4, 4];
/** Quick draw: drives along the top row to the tile in front of the robot, turns to it and fires every round from then on. */
const DRIVER: EnemyDef = { hp: 1, face: 'E', script: 'forward()\nforward()\nforward()\nturn_right()\nwhile True:\n    fire()' };
const QUICK_MAP = mk(9, 9, DUEL_ROBOT, ['D', 1, 1]);
/** The guard stands in front of the robot (3 HP: it outlasts a shoot-out); a wall on its left leaves one side to come from. */
const DUEL_MAP = mk(9, 9, DUEL_ROBOT, ['D', 4, 1], ['#', 3, 1]);
/** Waits two rounds (time to get out of its line, also for the slow-turning medium chassis), then fires straight ahead, every round. */
const GUARD: EnemyDef = { hp: 3, face: 'S', script: 'wait()\nwait()\nwhile True:\n    fire()' };
/**
 * The same guard, but it turns right after every shot: it fires south in round 3, west in 5, north in 7, east in 9, south in 11 ...
 * (each side every 8 rounds).
 */
const TURNER: EnemyDef = { hp: 3, face: 'S', script: 'wait()\nwait()\nwhile True:\n    fire()\n    turn_right()' };

/** Fire in the round it stands in front of you (the 3rd) or while it turns (the 4th); a round later it fires first. */
const R1 = 'wait()\nwait()\nwait()\nfire()';
/** Out of its line (one round to turn, the step comes before its first shot), up the next column and fire from the side. */
const R2 = 'turn_right()\nforward()\nturn_left()\nforward()\nforward()\nforward()\nturn_left()\nfire()\nfire()\nfire()';
/**
 * The same way, but wait below its row until its shot to the east is gone (round 9), then step in and fire. Timed for the start
 * robot: the medium chassis turns slower and needs two waits (`gear.test.ts`). Shorter: step out and back into its line while it
 * looks away (`chapters.test.ts`).
 */
const R3 = 'turn_right()\nforward()\nturn_left()\nforward()\nforward()\nwait()\nwait()\nwait()\nwait()\nforward()\nturn_left()\nfire()\nfire()\nfire()';

const P: ['^', number, number] = ['^', 3, 9];
const NEAR: [string, number, number] = ['D', 3, 6];
/** The rows the runner starts in, one per start of the fight (the first is the map, the others are `variants`). */
const RUNNER_ROWS = [3, 2, 4];
const RIGHT: [string, number, number] = ['3', 7, 7];
const arena = (...items: [string, number, number][]) => mk(8, 10, P, ...items);
/**
 * The runner: a robot behind the near dummy, looking away. It waits three rounds, turns right in the round the near dummy falls
 * and drives two tiles to the right, out of the robot's column. It stands in another row in every start, so the row is known
 * only by measuring while it is still in front (`d = distance()`), and `d` still holds it after it has gone.
 */
const RUNNER: EnemyDef = { hp: 2, face: 'N', script: 'wait()\nwait()\nwait()\nturn_right()\nforward()\nforward()' };
/** One fight from several starts: the same enemies, the runner in another row. */
const startsOf = (enemies: EnemyDef[], ...rest: [string, number, number][]) =>
  RUNNER_ROWS.slice(1).map((row) => ({ map: arena(NEAR, ['2', 3, row], ...rest), enemies }));

/** Each solution is the one before plus new lines. Nothing is printed: numbers and variables win the fights. */
const S1 = 'forward(2)\nfire()\nfire()';
/** Measure while the runner is still in front, drive into its row (it has gone), turn and fire. */
const S2 = `${S1}\nd = distance()\nforward(d)\nturn_right()\nfire()\nfire()`;
/** The same d brings the robot back to its row, where the third one stands on the right. */
const S3 = `${S2}\nturn_right()\nforward(d)\nturn_left()\nfire()\nfire()\nfire()`;

/**
 * Chapter 1: three duels against robots that shoot back (timing with `wait()`, leaving the line of fire, reading the enemy's code
 * to find the safe moment), then numbers, variables and arguments in one 8x10 arena (robot at (3, 9)) with at most three enemies of different
 * hit points; every challenge adds ONE idea (a count; a distance measured from three starts and kept in a variable after the runner
 * has gone; the same variable used again) and its solution is the one before plus new lines.
 */
export const CHAPTER_1 = chapter(1, [
  {
    id: 'roamer',
    title: T('Schnell ziehen', 'Quick Draw'),
    catchLine: T('wait() wartet. Triff sie, bevor sie sich dreht: jeder Schuss muss treffen.', 'wait() waits. Hit it before it turns to you: every shot must hit.'),
    enemies: [DRIVER],
    map: QUICK_MAP,
    needs: { noMiss: true },
    solution: R1,
    breaks: false,
    par: lineCount(R1),
  },
  {
    id: 'dodge',
    title: T('Aus der Schusslinie', 'Out of the Line'),
    catchLine: T('Weich seiner Linie aus, triff ihn von der Seite. Kein Treffer erlaubt.', 'Dodge its line and hit it from the side. You may not be hit.'),
    enemies: [GUARD],
    map: DUEL_MAP,
    needs: { maxDamage: 0 },
    fresh: true,
    solution: R2,
    par: lineCount(R2),
  },
  {
    id: 'turner',
    title: T('Dreher', 'Turner'),
    catchLine: T('Er dreht sich nach jedem Schuss. Wann zielt er wohin? Kein Treffer erlaubt.', 'It turns after every shot. When does it aim where? You may not be hit.'),
    enemies: [TURNER],
    map: DUEL_MAP,
    needs: { maxDamage: 0 },
    solution: R3,
    par: lineCount(R3),
  },
  {
    id: 'two-steps',
    title: T('Zwei Felder', 'Two Tiles'),
    catchLine: T('forward(2) fährt zwei Felder auf einmal.', 'forward(2) drives two tiles at once.'),
    enemies: [{ hp: 2 }],
    map: arena(NEAR),
    fresh: true,
    solution: S1,
    breaks: false,
    par: lineCount(S1),
  },
  {
    id: 'far-dummy',
    title: T('Ausreißer', 'Runaway'),
    catchLine: T('Die hintere fährt weg, jeder Start woanders: erst d = distance().', 'The back one drives off, each start elsewhere: d = distance() first.'),
    enemies: [{ hp: 2 }, RUNNER],
    map: arena(NEAR, ['2', 3, RUNNER_ROWS[0]!]),
    variants: startsOf([{ hp: 2 }, RUNNER]),
    needs: { noMiss: true },
    solution: S2,
    par: lineCount(S2),
  },
  {
    id: 'sign-dummy',
    title: T('Rechts außen', 'Far Right'),
    catchLine: T('Rechts unten wartet eine mit 3 Leben. Zurück fährst du mit d.', 'One with 3 HP waits down on the right. Drive back with d.'),
    enemies: [{ hp: 2 }, RUNNER, { hp: 3 }],
    map: arena(NEAR, ['2', 3, RUNNER_ROWS[0]!], RIGHT),
    variants: startsOf([{ hp: 2 }, RUNNER, { hp: 3 }], RIGHT),
    needs: { noMiss: true },
    solution: S3,
    par: lineCount(S3),
  },
]);
