# Advent doors WD1–WD4: "Wenn – dann"

The accepted prototype `prototypes/wenndann/index.html` (bots roll out of a hatch on their own; the player writes their
program as a list of „Wenn … dann …“ rules, every bot takes the first rule that fits at every step) split over four
doors. Each part stands alone: it has its own story, numbers its levels from 1, starts with its own program and ends
with its own Auflösung. Inside a part the program carries over from level to level, as in the prototype.

| Door | Day | Levels (prototype numbers)                                          | Starts with                         |
|------|-----|---------------------------------------------------------------------|-------------------------------------|
| WD1  | 7   | 1–3: Eine Regel, Das Loch, Der Lückenfüller                          | „Wenn Wand → wählen …“ (prototype)  |
| WD2  | 13  | 4–6: Die Treppe, Wer zuerst passt, Genau hinschauen                  | the winning program of level 3      |
| WD3  | 17  | 7–10: Das Tor, Der Knopf, Zwei Klappen, Die Stufe                    | the winning program of level 6      |
| WD4  | 22  | 11–14: Der Weg zurück, Der Weitsprung, Zwei Knöpfe, Aufräumen        | the winning program of level 10     |

A later part starts with the program a player carries in from the part before; the part's first level breaks it on
purpose, as in the prototype (unit-tested). Its first level intro starts with a short "Kurz zur Erinnerung" recap.

Each door: story → one play step that opens the game full screen (`advent/stage.ts`) → Auflösung. No help, no quiz.

## Code

- `web/src/advent/wenndann/logic.ts`: the prototype's rules without the DOM (`createSim`, `firstMatch`, `runLevel`),
  the 14 levels, a winning program per level (`SOLUTIONS`, from `bot.mjs`) and the four `PARTS`.
- `web/src/advent/wenndann/game.ts`: the view (program list, choice sheet, overlay card, canvas drawing), near line by
  line; `startGame(stage, part)`.
- `web/src/advent/wenndann/doors.ts`: the four doors (story, play step, Auflösung).
- `web/src/advent-wenndann.css`: the prototype's CSS scoped under `.advent-wenndann`, plus a few port rules at the end.
- Calendar: `calendar.ts` (days 7, 13, 17, 22), `doors/index.ts`, `main.ts` (CSS import).

## Differences to the prototype

- Levels are numbered within the part ("1/3 · Das Loch"); the overlay title of parts 2–4 says "Teil N · " first.
- The last level's result card and the end card "Alle Level geschafft / Von vorn" are one, and not shown in the game:
  "Teil N geschafft" with the result, the lesson and the part's own two lines goes to `stage.end()`, onto the door's
  one final page; its "Noch mal" starts the part again with its start program.
- Progress: the reached level and the program are saved in localStorage (`pydra.advent.wenndann.<part>`) at every
  level intro and program change; reopening the door continues there. The save is cleared at the part's end.
- Layout: with five rules the prototype was 14 px taller than 360×740; the controls' margins, the message row's
  minimum height and the bottom padding are a little smaller, so it fits without scrolling.
- Structural: the DOM lives in the stage host (ids prefixed `wd-`, keyframes too); the canvas is sized and the colours
  read on the first frame the host has a width; the animation loop stops in `dispose()` and while the stage is closed.
  The stage's exit button sits at the end of the header. `window.__proto` (the bot hook) stays; `sim`/`simSwitch` run
  `runLevel` from logic.ts.
- `?fast` in the page URL still makes the ticks fast (for scripts).

## Testing

- Unit: `cd web && npx vitest run src/advent` (`wenndann/logic.test.ts`: first match wins, every level's known solution
  wins, the program carried over from the level before fails, every part's start program fails its first level).
  Calendar tests use C7, day 8, as the probe for an unbuilt door.
- e2e: `e2e/advent-wenndann.spec.ts` (door 7 level 1 with one rule, door 13 opens at Teil 2 with its program);
  `e2e/advent.spec.ts` uses day 8 as the unbuilt door.
- Manually: `/?heute=2026-12-24#/advent` → day 7, 13, 17 or 22 → "Los geht’s".
