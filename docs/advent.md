# Adventskalender (advent calendar)

24 doors, one opens each day in December. Every door is a small game of its own with a story set in olden times; the
player decides, there are no points, stars or scores (success shows in the game itself). The content of the doors is
planned in [advent-interactive.md](advent-interactive.md) (the written-out versions are binding).

**Status: frame and door T4 built, the other 23 doors not yet**; the route is `#/advent`, listed first under "Spiele"
on Home. The calendar is German only; its Home card is translated.

## Which day, which door

- `web/src/advent/calendar.ts`, `DAY_TO_DOOR`: day → door code. **Provisional order** (T4 on day 1); the rules kept so
  far: map days (S3, S5, T6) and timeline days (C1, C2) not next to each other, S5 after S3 (a unit test checks them).
- `web/src/advent/doors/index.ts`, `DOORS`: the doors that are built. A day whose door is not built shows "wird noch
  gebaut" once its date has come.

## Dates

- Day d opens on December d. In November all doors are shut (Home and the calendar count down to December 1); from
  December 25 until the end of October all 24 stay open (the last season's calendar).
- "Today" is injected (`AdventCalendar(storage, today)`). Override it with a query parameter before the hash:
  `http://localhost:5173/?heute=2026-12-05#/advent`, or with `VITE_ADVENT_TODAY=2026-12-05 npm run dev`. The query
  parameter wins. Invalid dates are ignored.

## The door frame

`web/src/advent/door.ts` describes a door as data; `web/src/views/advent.ts` plays it:

1. **Geschichte**: the story paragraphs, "Los geht’s".
2. **Steps**, one after the other, each with "Schritt n: Titel":
   - `choice`: prompt and choices; each choice has its scene. `next: true` leads on ("Weiter"), `next: false` shows the
     scene and lets the player choose again (the tried choice is struck through).
   - `play`: the door's own widget (`mount(ctx)`); it calls `ctx.done()` when the player made it, then "Weiter" shows.
     `ctx.chosen(step)` reads an earlier choice, `ctx.reducedMotion` asks to skip animations.
   - `help` (optional, three texts): the button "Rat des Hofgelehrten" shows one level per press; a play widget also
     gets `showHelp(level)` (level 3: the scholar shows it in the game).
3. **Wo gibt es das heute?**: one question, four answers (shuffled), one right. A wrong answer shows its `reply`
   and the player picks again; the right one shows the **Auflösung** and marks the door finished.

A row of phases on top shows where the player is. Progress: only the finished door codes, under the storage key
`advent` (`{ finished: ["T4"] }`); a door is played in one go and starts from its story when reopened.

## T4 Das Gold des Drachen

- Rules (pure): `web/src/advent/dragon.ts`. The dragon never picks a number: he answers so that the bigger part stays
  possible (tie: "mehr"), and says "richtig" only when one number is left and it is guessed. A guess he already ruled
  out gets the same answer and wastes a try. Halving needs exactly 10 tries for 1–1000 and 20 for 1–1,000,000; fewer
  never win (unit tests).
- Screen: `web/src/advent/dragon-view.ts` (scene SVG with Glutberg, dragon, Hans and the sun that sinks one step per
  try; the gold pile as a number line that turns grey and zooms in once the gold is less than a third; "Noch möglich"
  with the trail 1.000 → 500 → …), door data `web/src/advent/doors/t4-dragon.ts`.
- Steps: (1) Hans’ dream, a time-lapse of 1, 2, 3 … (990 left at sunset), (2) guess 1–1000 with 10 tries, (3) the
  estimate "Wie viele Versuche brauchst du jetzt höchstens?" (every answer leads on with the dragon’s reaction), (4)
  guess 1–1,000,000 with 20 tries; the win compares what was needed with the estimate. A lost round can be played again.
- Help level 3 marks the middle of the golden part, after every answer again.

## Tests

`web/src/advent/*.test.ts` (dates, override, mapping rules, door data, the dragon's numbers) and
`e2e/advent.spec.ts` (Home card, November/December, T4 played to the end with `?heute=`).
