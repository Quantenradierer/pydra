/**
 * What every door of the advent calendar is made of; views/advent.ts plays it in the shared door frame:
 *
 *   story → steps (one after the other) → the final page (the game's end, the Auflösung, "Noch mal", "Zurück zum Kalender")
 *
 * A step is either a decision (`choice`: a few choices, each with the scene that follows; a choice either leads on or
 * sends the player back to choose again) or a game of its own (`play`: the door brings a widget that calls `end()`
 * when the player has made it through; the game shows no end card of its own, its end goes on the final page). Any step may have the three-level help behind the "Rat des Hofgelehrten"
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
  /** The player made it through: the game closes and its end (what it has to say about it) goes on the door's final page. */
  end(summary?: EndSummary): void;
  /** Leave the door and go back to the calendar (the game's ✕ before its end). */
  leave(): void;
  /** Which choice (index) the player took last in an earlier step, by the step's index; undefined if none. */
  chosen(step: number): number | undefined;
  /** The user prefers reduced motion: skip animations and time-lapses. */
  reducedMotion: boolean;
}

/** What a game says at its end, shown on the door's final page above the Auflösung. */
export interface EndSummary {
  /** The heading, e.g. "Fall gelöst!". */
  title: Text;
  /** The game's own words: its result, numbers and explanation. A string is the game's own (trusted) HTML. */
  body?: Node | string;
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

export interface Door {
  /** The door's code as in calendar.ts (DAY_TO_DOOR), e.g. "T4". */
  id: string;
  title: Text;
  /** The story the player reads first. */
  story: readonly Text[];
  steps: readonly Step[];
  /** The Auflösung: the technical term and where it comes from. */
  resolution: readonly Text[];
}
