import { chapter, lineCount, mk, T } from './helpers.ts';

const P: ['^', number, number] = ['^', 3, 7];
/** Straight ahead of the robot. */
const AHEAD: [string, number, number] = ['D', 3, 4];
/** Beside the robot: it has to turn after one step forward. */
const SIDE: [string, number, number] = ['D', 7, 6];
/** Further up on the right: two steps forward, then turn. */
const FAR_SIDE: [string, number, number] = ['D', 7, 5];
/** A walker on a small square (2x2 tiles, (6, 4) to (7, 5)) that passes the robot's row again and again; it starts in that row. */
const CIRCLE: [string, number, number] = ['D', 7, 5];
/** A robot that drives up and down column 7 and is in the robot's row only part of the time. */
const WALKER: [string, number, number] = ['D', 7, 6];

/**
 * The first enemy with code: one step, one turn, again and again (a square of 2x2 tiles). It is a robot like the player's and uses
 * only what the player already wrote (`forward()`, `turn_right()`); `while True:` keeps it going.
 */
const CIRCLER = { hp: 1, face: 'W' as const, script: 'while True:\n    forward()\n    turn_right()' };
/** To and fro in column 7: one step, then turn round (two right turns). */
const WALKER_BOT = { hp: 2, face: 'N' as const, script: 'while True:\n    forward()\n    turn_right()\n    turn_right()' };

/**
 * The player keeps ONE script and changes it. The first three challenges are dummies without code. The first is won by adding the
 * shot to the starter script (`forward()`); the second asks the player to turn, and the shot left over from the first challenge
 * now hits nothing: the fight is won, but the line is one too many (a star), so the clean solution drops it.
 */
const S1 = 'forward()\nfire()';
const S2 = 'forward()\nturn_right()\nfire()';
const S3 = 'forward()\nfire()\nforward()\nturn_right()\nfire()';
const S4 = `${S3}\nfire()\nfire()`;
const S5 = `${S4}\nfire()`;

/**
 * Chapter 0: calling functions, one after the other. Wheels, blaster, eyes. One 8x8 arena frame with one dummy per challenge
 * (the dummy changes, the robot stays where it is): one in front, one at the side, one that needs a step first, one robot with code that
 * drives in a circle, one that drives to and fro and takes two hits. Each solution is the one before plus a few lines.
 */
export const CHAPTER_0 = chapter(0, [
  {
    id: 'first-contact',
    title: T('Erster Kontakt', 'First Contact'),
    catchLine: T('Die Attrappe steht vor dir. Füg fire() an und schieß!', 'The dummy stands ahead. Add fire() and shoot!'),
    enemies: [{ hp: 1 }],
    map: mk(8, 8, P, AHEAD),
    solution: S1,
    par: lineCount(S1),
  },
  {
    id: 'side-dummy',
    title: T('Von der Seite', 'From the Side'),
    catchLine: T('Die Attrappe steht rechts neben dir. Dreh dich.', 'The dummy stands to your right. Turn.'),
    enemies: [{ hp: 1 }],
    map: mk(8, 8, P, SIDE),
    solution: S2,
    par: lineCount(S2),
  },
  {
    id: 'move-and-turn',
    title: T('Erst fahren, dann drehen', 'Move, then Turn'),
    catchLine: T('Die Attrappe steht weiter oben. Fahr hin und dreh dich dann.', 'The dummy stands further up. Drive there, then turn.'),
    enemies: [{ hp: 1 }],
    map: mk(8, 8, P, FAR_SIDE),
    solution: S3,
    par: lineCount(S3),
  },
  {
    id: 'circle-dummy',
    title: T('Rundläufer', 'Circler'),
    catchLine: T('Er fährt im Kreis: sieh dir seinen Code an. Schieß, wenn er vorbeikommt.', 'It drives in a circle: look at its code. Shoot when it passes.'),
    enemies: [CIRCLER],
    map: mk(8, 8, P, CIRCLE),
    solution: S4,
    par: lineCount(S4),
  },
  {
    id: 'tough-walker',
    title: T('Zäher Läufer', 'Tough Walker'),
    catchLine: T('Er fährt hin und her und hält 2 Treffer aus.', 'It drives to and fro and takes 2 hits.'),
    enemies: [WALKER_BOT],
    map: mk(8, 8, P, WALKER),
    solution: S5,
    par: lineCount(S5),
  },
]);
