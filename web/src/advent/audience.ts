/**
 * C7 "Die Sanduhr der Audienz" (pure, no DOM), on the Warteschlange (queue.ts): Queen Mechthild's Thursday audience
 * from 8 o'clock to the evening bell at 6, twenty petitioners in line, Gerbrand first.
 *
 * A turn is stepping forward and bowing (1 minute), speaking, and stepping back (1 minute): `BOW` = 2 minutes a turn.
 * The rules the player can pick (`Rule`):
 * - line:     first come, each speaks until he is done (Gerbrand talks all day: 0 of 20).
 * - rank:     the most important first: Graf Eberhard, then Gerbrand (he supplies the court with wool), then the rest.
 * - shortest: the queen asks how long each one needs. Everyone says "nur ganz kurz", so the order stays as it is.
 * - sentence: one sentence each (1 minute). Who has a simple matter (under `SIMPLE` minutes) says it in one sentence;
 *             the others go home through the left door: half of them, the ones with hard matters.
 * - slice:    the hourglass: each speaks while it runs; who is not done goes to the back of the line and goes on next
 *             round (round robin). Nobody starts a turn he cannot even bow in before the bell.
 *
 * At the evening bell (`DAY` minutes after 8) whoever still waits, or is still speaking, goes home through the left
 * door. `audience` plays the day and keeps a film for the view; `hallAt` says where everybody is at any minute.
 */
import { Clock, Film, Line } from './queue.ts';

export interface Petitioner {
  id: string;
  /** How the story calls him, with the article where it needs one ("die Witwe", "Gerbrand"). */
  name: string;
  /** How long his matter takes, in minutes. */
  minutes: number;
  /** What he has come for, one line. */
  about: string;
}

/** Gerbrand's wool prices of ten years, year by year, kind by kind: more than a whole audience day. */
export const GERBRAND_MINUTES = 720;
/** Years in Gerbrand's account (for the scribe's sheet: where he stopped). */
export const GERBRAND_YEARS = 10;

/** In line, front first, as in the doc. */
export const PETITIONERS: readonly Petitioner[] = [
  { id: 'gerbrand', name: 'Gerbrand', minutes: GERBRAND_MINUTES, about: 'die Wollpreise der letzten zehn Jahre' },
  { id: 'witwe', name: 'die Witwe', minutes: 10, about: 'ihr Dach ist eingestürzt' },
  { id: 'junge', name: 'der Junge', minutes: 2, about: 'die Brücke ist morsch' },
  { id: 'baecker', name: 'der Bäcker', minutes: 8, about: 'das Mehl ist teurer geworden' },
  { id: 'fischer', name: 'der Fischer', minutes: 5, about: 'wer am Weiher fischen darf' },
  { id: 'graf', name: 'Graf Eberhard', minutes: 40, about: 'Streit um einen Wald an der Grenze' },
  { id: 'bauer', name: 'der Bauer', minutes: 6, about: 'eine Kuh ist ihm zugelaufen' },
  { id: 'haendlerin', name: 'die Händlerin', minutes: 12, about: 'ein Platz auf dem Markt' },
  { id: 'gerber', name: 'der Gerber', minutes: 90, about: 'die Nachbarn klagen über den Gestank' },
  { id: 'muellerin', name: 'die Müllerin', minutes: 7, about: 'der Bach führt zu wenig Wasser' },
  { id: 'schmied', name: 'der Schmied', minutes: 15, about: 'ein Lehrling ist davongelaufen' },
  { id: 'pilger', name: 'der Pilger', minutes: 3, about: 'ein Segen für die Reise' },
  { id: 'weber', name: 'der Weber', minutes: 60, about: 'die Zunft will ihn nicht aufnehmen' },
  { id: 'hirte', name: 'der Hirte', minutes: 4, about: 'Wölfe am Waldrand' },
  { id: 'zimmermann', name: 'der Zimmermann', minutes: 20, about: 'Holz für die neue Scheune' },
  { id: 'wirt', name: 'der Wirt', minutes: 9, about: 'ein Gast hat nicht bezahlt' },
  { id: 'kaufmann', name: 'der Kaufmann', minutes: 120, about: 'Zölle auf dem Weg nach Süden' },
  { id: 'magd', name: 'die Magd', minutes: 5, about: 'ihr Lohn ist ausgeblieben' },
  { id: 'faehrmann', name: 'der Fährmann', minutes: 8, about: 'ein Loch im Fährboot' },
  { id: 'bader', name: 'der Bader', minutes: 25, about: 'Kräuter aus dem Klostergarten' },
];

export const byId = (id: string): Petitioner => {
  const p = PETITIONERS.find((x) => x.id === id);
  if (!p) throw new Error(`no petitioner ${id}`);
  return p;
};

/** The audience starts at 8 (minutes after midnight). */
export const OPEN = 8 * 60;
/** Minutes from 8 o'clock to the evening bell at 6. */
export const DAY = 10 * 60;
/** Stepping forward, bowing and stepping back, each turn. */
export const BOW = 2;
/** Matters shorter than this fit into one sentence. */
export const SIMPLE = 10;
/** One sentence. */
export const SENTENCE = 1;

/** The hourglasses on the slider: 1 minute, then every 5 minutes up to two hours. */
export const SLICES: readonly number[] = [1, ...Array.from({ length: 24 }, (_, i) => 5 * (i + 1))];
/** The big hourglass from the treasury the queen tries first (Schritt 2). */
export const BIG_GLASS = 120;

export type Rule = { kind: 'line' } | { kind: 'rank' } | { kind: 'shortest' } | { kind: 'sentence' } | { kind: 'slice'; minutes: number };

export interface Turn {
  who: string;
  /** Steps forward (minutes after 8). */
  start: number;
  /** Starts speaking after his bow. */
  speakFrom: number;
  /** Stops speaking (the matter is done, the hourglass ran out, or the bell rang). */
  speakTo: number;
  /** Has stepped back. */
  end: number;
  /** What was still left of his matter when he stepped forward. */
  restBefore: number;
  /** His matter is done: he leaves through the right door. */
  done: boolean;
  /** Sent home after his one sentence (the sentence rule). */
  refused?: boolean;
  /** The hourglass (minutes) he spoke by, if any. */
  glass?: number;
}

/** The hall when a turn starts (or the day ends). */
export interface Hall {
  /** Who waits, front first (not the one speaking). */
  line: string[];
  /** The turn going on. */
  turn?: Turn;
  /** What is left of each one's matter at the start of this turn. */
  rest: Record<string, number>;
  /** Through the right door, content, and when. */
  right: { who: string; at: number }[];
  /** Through the left door, head hanging, and when. */
  left: { who: string; at: number }[];
}

export interface Day {
  rule: Rule;
  turns: Turn[];
  /** Who was done, when (minutes after 8). */
  finished: Record<string, number>;
  /** Who went home through the left door. */
  home: string[];
  /** Minutes that went into stepping forward, bowing and stepping back. */
  bowing: number;
  /** When the hall is empty (the bell, or earlier if everybody was through). */
  end: number;
  /** The line as it stood at 8. */
  start: string[];
  film: Film<Hall>;
}

export interface Waiter {
  id: string;
  minutes: number;
}

const DEFAULT_LINE: readonly Waiter[] = PETITIONERS.map((p) => ({ id: p.id, minutes: p.minutes }));

/** "Wie lange brauchst du?" Everyone says the same. */
export const CLAIM = 'Nur ganz kurz, Majestät.';

/** The order a rule puts the line in. */
export function orderFor(rule: Rule, line: readonly Waiter[]): Waiter[] {
  if (rule.kind === 'rank') {
    const first = ['graf', 'gerbrand'];
    return [...first.flatMap((id) => line.filter((w) => w.id === id)), ...line.filter((w) => !first.includes(w.id))];
  }
  if (rule.kind === 'shortest') {
    // Sorted by what each one says he needs: all say "nur ganz kurz", so nobody moves.
    const claim = (_w: Waiter) => CLAIM.length;
    return [...line].sort((a, b) => claim(a) - claim(b));
  }
  return [...line];
}

/** How long one may speak at a time under this rule. */
const sliceOf = (rule: Rule) => (rule.kind === 'slice' ? rule.minutes : rule.kind === 'sentence' ? SENTENCE : Infinity);

/** Plays one audience day. `line`: who stands in line at 8 and how much each has to say (default: the doc's twenty). */
export function audience(rule: Rule, line: readonly Waiter[] = DEFAULT_LINE): Day {
  const order = orderFor(rule, line);
  const rest: Record<string, number> = Object.fromEntries(order.map((w) => [w.id, w.minutes]));
  const clock = new Clock(0);
  const waiting = new Line(
    order.map((w) => w.id),
    0,
  );
  const film = new Film<Hall>();
  const turns: Turn[] = [];
  const finished: Record<string, number> = {};
  const right: Hall['right'] = [];
  const left: Hall['left'] = [];
  const slice = sliceOf(rule);
  let end = DAY;

  const snapshot = (turn?: Turn) => film.record(clock.now, { line: waiting.items(), ...(turn ? { turn } : {}), rest: { ...rest }, right: [...right], left: [...left] });

  const close = () => {
    for (const who of waiting.remove(() => true)) left.push({ who, at: clock.now });
    end = clock.now;
    snapshot();
  };

  const nextTurn = () => {
    const w = waiting.next();
    if (!w) return close();
    const start = clock.now;
    const before = rest[w.item]!;
    const speak = Math.min(slice, before, DAY - start - BOW);
    if (speak <= 0) {
      // Not even time to bow before the bell: he stays in line and goes home with the others.
      waiting.joinFront(w.item, w.since);
      return close();
    }
    const refused = rule.kind === 'sentence' && before >= SIMPLE;
    const after = rule.kind === 'sentence' ? (refused ? before : 0) : before - speak;
    const done = after === 0;
    const turn: Turn = {
      who: w.item,
      start,
      speakFrom: start + BOW / 2,
      speakTo: start + BOW / 2 + speak,
      end: start + BOW + speak,
      restBefore: before,
      done,
      ...(refused ? { refused } : {}),
      ...(rule.kind === 'slice' ? { glass: rule.minutes } : {}),
    };
    turns.push(turn);
    // The film shows what was left when he stepped forward; hallAt counts it down while he speaks.
    snapshot(turn);
    rest[w.item] = after;
    clock.at(turn.end, () => {
      if (done) {
        finished[w.item] = clock.now;
        right.push({ who: w.item, at: clock.now });
      } else if (refused || clock.now >= DAY) left.push({ who: w.item, at: clock.now });
      else waiting.join(w.item, clock.now);
      nextTurn();
    });
  };

  clock.at(0, nextTurn);
  clock.run();
  return {
    rule,
    turns,
    finished,
    home: left.map((l) => l.who),
    bowing: turns.length * BOW,
    end,
    start: order.map((w) => w.id),
    film,
  };
}

/** Where the speaker is in his turn. */
export type TurnPhase = 'forward' | 'speak' | 'back';

export interface HallNow extends Hall {
  /** The one in front of the queen, and how far he is. */
  speaker?: {
    who: string;
    phase: TurnPhase;
    /** What is left of his matter right now. */
    rest: number;
    /** How much of the hourglass has run (0..1), if he speaks by one. */
    sand?: number;
  };
  /** The evening bell has rung (or the hall is empty). */
  over: boolean;
}

/** Everybody's place at minute `t` (after 8). */
export function hallAt(day: Day, t: number): HallNow {
  const at = Math.max(0, Math.min(t, day.end));
  const hall = day.film.at(at);
  const over = at >= day.end;
  const turn = hall.turn;
  if (!turn || at >= turn.end || over) {
    const rest = { ...hall.rest };
    if (turn && at >= turn.end) rest[turn.who] = turn.done ? 0 : turn.refused ? turn.restBefore : turn.restBefore - (turn.speakTo - turn.speakFrom);
    return { line: hall.line, rest, right: hall.right, left: hall.left, over };
  }
  const spoken = Math.max(0, Math.min(at, turn.speakTo) - turn.speakFrom);
  const restNow = turn.refused ? turn.restBefore : Math.max(0, turn.restBefore - spoken);
  const phase: TurnPhase = at < turn.speakFrom ? 'forward' : at < turn.speakTo ? 'speak' : 'back';
  return {
    ...hall,
    rest: { ...hall.rest, [turn.who]: restNow },
    speaker: { who: turn.who, phase, rest: restNow, ...(turn.glass ? { sand: Math.min(1, spoken / turn.glass) } : {}) },
    over,
  };
}

/** "9:09": minutes after 8 as the time of day. */
export function clockText(t: number): string {
  const m = OPEN + Math.round(t);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}

/** The queen's aim for Schritt 3: the widow and the boy done before 9, and at least 18 through the right door. */
export const GOAL = { by: 60, done: 18 } as const;

export interface Outcome {
  done: number;
  junge?: number;
  witwe?: number;
  bowing: number;
  /** Widow and boy before 9, at least 18 done. */
  met: boolean;
}

export function outcome(day: Day): Outcome {
  const junge = day.finished.junge;
  const witwe = day.finished.witwe;
  const done = Object.keys(day.finished).length;
  const early = (x: number | undefined) => x !== undefined && x < GOAL.by;
  return {
    done,
    ...(junge !== undefined ? { junge } : {}),
    ...(witwe !== undefined ? { witwe } : {}),
    bowing: day.bowing,
    met: done >= GOAL.done && early(junge) && early(witwe),
  };
}

/** One Thursday on the scribe's sheet for Gerbrand. */
export interface Thursday {
  week: number;
  /** Minutes he spoke that day. */
  spoke: number;
  /** What is left after it. */
  rest: number;
}

/**
 * Gerbrand comes back every Thursday and goes on where he stopped (Neue Lage). Whoever was not done comes back too, in
 * front (they were there first); the others are new petitioners with the same matters as this week.
 */
export function thursdays(slice: number, maxWeeks = 30): Thursday[] {
  const out: Thursday[] = [];
  let carried: Waiter[] = [{ id: 'gerbrand', minutes: GERBRAND_MINUTES }];
  for (let week = 1; week <= maxWeeks; week++) {
    const ids = carried.map((w) => w.id);
    const line = [...carried, ...DEFAULT_LINE.filter((w) => !ids.includes(w.id))];
    const day = audience({ kind: 'slice', minutes: slice }, line);
    const restOf = (id: string) => {
      const before = line.find((w) => w.id === id)!.minutes;
      const spoke = day.turns.filter((t) => t.who === id).reduce((s, t) => s + (t.speakTo - t.speakFrom), 0);
      return { spoke, rest: before - spoke };
    };
    const g = restOf('gerbrand');
    out.push({ week, ...g });
    if (g.rest === 0) break;
    carried = day.home.map((id) => ({ id, minutes: restOf(id).rest })).sort((a, b) => line.findIndex((w) => w.id === a.id) - line.findIndex((w) => w.id === b.id));
  }
  return out;
}

/** Which year of his ten Gerbrand has got to after speaking this many minutes (1-based, at most 10). */
export const gerbrandYear = (spoken: number) => Math.min(GERBRAND_YEARS, Math.floor((spoken * GERBRAND_YEARS) / GERBRAND_MINUTES) + 1);
