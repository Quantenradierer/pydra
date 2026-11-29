/**
 * What every door of the advent calendar is made of; views/advent.ts plays it in the shared door frame:
 *
 *   story → steps (one after the other) → "Wo gibt es das heute?" → Auflösung
 *
 * A step is either a decision (`choice`: a few choices, each with the scene that follows; a choice either leads on or
 * sends the player back to choose again) or a game of its own (`play`: the door brings a widget that calls `done()`
 * when the player has made it through). Any step may have the three-level help behind the "Rat des Hofgelehrten"
 * button; a play widget is told the level, so level 3 ("der Hofgelehrte zeigt es vor") can show it in the game.
 *
 * All texts are German, the door's own words; no points, no stars: success shows in the game itself.
 */

/** A paragraph. `„…“` quotes are kept as they are written; `*text*` renders in italics, `` `text` `` as code. */
export type Text = string;

/** The help behind "Rat des Hofgelehrten": (1) what to look at, (2) a concrete suggestion, (3) he shows it once. */
export type Help = readonly [Text, Text, Text];

export interface Choice {
  text: Text;
  /** What happens after this choice. */
  scene: readonly Text[];
  /** True: the story goes on after the scene. False: back to choosing (the choice stays marked as tried). */
  next: boolean;
}

export interface ChoiceStep {
  kind: 'choice';
  title: Text;
  /** The situation and the question, as paragraphs. */
  prompt: readonly Text[];
  choices: readonly Choice[];
  help?: Help;
}

export interface PlayContext {
  /** The player made it through: the frame shows the button to go on. */
  done(): void;
  /** Go on in the door, as the frame's "Weiter" button does; only after `done()`. */
  next(): void;
  /** Which choice (index) the player took last in an earlier step, by the step's index; undefined if none. */
  chosen(step: number): number | undefined;
  /** The user prefers reduced motion: skip animations and time-lapses. */
  reducedMotion: boolean;
}

export interface PlayWidget {
  root: HTMLElement;
  /** The player asked for help at this level (1-3); the frame shows the text, the widget may show more. */
  showHelp?(level: 1 | 2 | 3): void;
  dispose?(): void;
}

export interface PlayStep {
  kind: 'play';
  title: Text;
  /** Shown above the game. */
  prompt?: readonly Text[];
  mount(ctx: PlayContext): PlayWidget;
  help?: Help;
}

export type Step = ChoiceStep | PlayStep;

export interface TodayAnswer {
  text: Text;
  correct?: boolean;
  /** Shown when this (wrong) answer is picked; the player picks again. */
  reply?: Text;
}

export interface Door {
  /** The door's code as in calendar.ts (DAY_TO_DOOR), e.g. "T4". */
  id: string;
  title: Text;
  /** The story the player reads first. */
  story: readonly Text[];
  steps: readonly Step[];
  /** "Wo gibt es das heute?": one question, four answers, one of them right. Without it the last step leads straight to the Auflösung. */
  today?: { question: Text; answers: readonly TodayAnswer[] };
  /** The Auflösung: the technical term and where it comes from. */
  resolution: readonly Text[];
}
