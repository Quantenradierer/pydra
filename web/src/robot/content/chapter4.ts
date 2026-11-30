import { chapter, lineCount, mk, T } from './helpers.ts';

/** The Chapter 4 frame: an open hall 8 wide and 14 tall, the robot at (3, 12) looking north. At most three enemies at a time. */
const hall = (...items: [string, number, number][]) => mk(8, 14, ['^', 3, 12], ...items);
const FAR: [string, number, number] = ['D', 3, 5];
const ARMOR: [string, number, number] = ['2', 3, 2];
const THIRD: [string, number, number] = ['3', 0, 10];
/** Where the patroller starts: it drives between rows 10 and 11 of column 6 and turns round and waits in the robot's row (10), so it stands there for 3 rounds. */
const PATROL: [string, number, number] = ['3', 6, 10];

/**
 * Armor plates (the player's part): each of the first 5 hits only dents them, so the shots it takes are not its hit points
 * (3 hit points, 8 shots). A dummy without code; it replaced the Regenerator, which healed by a rule no player robot has.
 */
const ARMORED = { hp: 3, gear: ['blaster', 'plates'] };
/**
 * One tile, turn round (two right turns), wait; again and again: a round trip of 8 rounds. It moves before the shots of a round
 * fly, so a shot in the round it drives off misses; the rhythm (8) keeps the flicker shield (3) from lining up the same way twice.
 */
const PATROLLER = { hp: 2, face: 'S' as const, script: 'while True:\n    forward()\n    turn_right()\n    turn_right()\n    wait()' };
/**
 * The same walker with the player's shield (2 rounds to charge): when it arrives it raises it, turns round, raises it again and
 * waits. It stands 7 rounds in each row, the shield up in the second and the fifth (each the round after an activation), so a
 * script that only times its shots does not get through: it has to look with enemy_shielded().
 */
const FLICKER = { ...PATROLLER, gear: ['blaster', 'shield'], script: 'while True:\n    forward()\n    shield.activate()\n    turn_right()\n    turn_right()\n    shield.activate()\n    wait()\n    wait()' };

/** Each solution is the one before plus new lines. */
const S1 = 'while see() != "enemy":\n    forward()\nfire()';
const S2 = `${S1}\nforward(3)\nwhile alive():\n    fire()`;
const S3 = S2.replace('forward(3)', 'turn_left()\nwhile see() == "enemy":\n    fire()\nturn_right()\nforward(3)');
/** Face east and wait at the walker's row; leave the loop after two hits. */
const S4 = S3.replace('turn_right()', 'turn_right()\nturn_right()\nhits = 0\nwhile True:\n    if see() == "enemy":\n        fire()\n        hits = hits + 1\n    else:\n        wait()\n    if hits == 2:\n        break\nturn_left()');
const S5 = S4.replace('        fire()\n        hits = hits + 1\n', '        if not enemy_shielded():\n            fire()\n            hits = hits + 1\n        else:\n            wait()\n');

/** Chapter 4: while loops and booleans. One open hall, at most three enemies; every challenge adds ONE thing, and its solution is the one before plus new lines. */
export const CHAPTER_4 = chapter(4, [
  {
    id: 'far-far-dummy',
    title: T('Ganz-weit-weg-Attrappe', 'Far-Far Dummy'),
    catchLine: T('Die Attrappe steht weit weg. Geh, bis du sie siehst.', 'The dummy stands far away. Walk until you see it.'),
    enemies: [{ hp: 1 }],
    map: hall(FAR),
    solution: S1,
    par: lineCount(S1),
  },
  {
    id: 'armored',
    title: T('Gepanzert', 'Armored'),
    catchLine: T('Der hintere trägt Panzerplatten. Zähl nicht, schieß, solange du lebst.', 'The one behind wears armor plates. Don\'t count, fire while you\'re alive.'),
    enemies: [{ hp: 1 }, ARMORED],
    map: hall(FAR, ARMOR),
    solution: S2,
    par: lineCount(S2),
  },
  {
    id: 'side-guard',
    title: T('Seitenwache', 'Side Guard'),
    catchLine: T('Links, weit weg, steht noch einer. Schieß, solange du ihn siehst.', 'Far to the left stands one more enemy. Shoot while you see it.'),
    enemies: [{ hp: 1 }, ARMORED, { hp: 3 }],
    map: hall(FAR, ARMOR, THIRD),
    solution: S3,
    par: lineCount(S3),
  },
  {
    id: 'patroller',
    title: T('Patrouille', 'Patrol'),
    catchLine: T('Rechts patrouilliert einer. Kein Schuss darf danebengehen.', 'One patrols on the right. No shot may miss.'),
    enemies: [{ hp: 1 }, ARMORED, PATROLLER],
    map: hall(FAR, ARMOR, PATROL),
    needs: { noMiss: true },
    solution: S4,
    par: lineCount(S4),
  },
  {
    id: 'flicker',
    title: T('Flackerschild', 'Flicker Shield'),
    catchLine: T('Sein Schild flackert im eigenen Takt. Kein Schuss daneben.', 'Its shield flickers at its own pace. No shot may miss.'),
    enemies: [{ hp: 1 }, ARMORED, FLICKER],
    map: hall(FAR, ARMOR, PATROL),
    needs: { noMiss: true },
    solution: S5,
    par: lineCount(S5),
  },
]);
