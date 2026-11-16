# Adventskalender (advent calendar)

24 doors, one opens each day in December. Every door is a small game of its own with a story set in olden times; the
player decides, there are no points, stars or scores (success shows in the game itself). The content of the doors is
planned in [advent-interactive.md](advent-interactive.md) (the written-out versions are binding).

**Status: frame, the Zeitleiste and the doors T4 and C2 built, the other 22 doors not yet**; the route is `#/advent`, listed first under "Spiele"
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

Paragraphs render `*text*` in italics and `` `text` `` as code.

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

## The Zeitleiste (C2, later C1)

- Rules (pure): `web/src/advent/timeline.ts`. A `Scenario<S>` is a start state and the people, each with cards. A card
  may be `ready` or not (then its person waits on the bench), `run`s on the state and may jump (`goto`, e.g. "von
  vorn"); `says` and `python`/`pythonOf` give the line in the timeline and the program. `go`, `isWaiting`,
  `isFinished`, `isStuck` (nobody can go on: a deadlock, for C1), `schedules` (every order of turns, ending `finished`,
  `stuck`, or `cut` after `maxSteps`, e.g. a livelock), `pathTo` (the turns to a goal, for the scholar's help).
- Screen: `web/src/advent/timeline-view.ts`, `createTimeline({ scenario, center, holding, look, onChange })`: the shared
  thing in the middle (drawn by the door), one column per person (figure, what he holds, "Weiter", the cards with the
  next one marked and the Python under each); a waiting person sits on a bench with an hourglass and his button is
  grey. Below, the timeline as a list or "Als Programm", and "Von vorn". `point(who)` marks a button for the help.

## C2 Zwei Schreiber, ein Kassenbuch

- Rules: `web/src/advent/ledger.ts`. The book starts at 100, Arnold +30, Berthold −20, cards read / reckon / write.
  `ledger(rule)`: `none` (20 orders: 2 give 110, 9 give 80, 9 give 130), `quick` (no reckoning card; 80 and 130 still
  happen), `check` (a fourth card "Nachsehen", back to the start if the book changed; a writer still slips in after the
  check), `lock` (who reads takes the book, the other waits; only 2 orders, both 110). `council(access)`: Berthold and
  the Ratsherren Gotthard and Lambert, `lock` (they queue), `free` (they can read a stand being changed), `rw` (readers
  together, writer alone; no stale read in any order). Unit tests check all of these by trying every order.
- Screen: `web/src/advent/ledger-view.ts` (lectern with the book and its number, wax tablets), door data
  `web/src/advent/doors/c2-ledger.ts`.
- Steps: (1) Nachspielen: tasks 110, 80, 130, then all 20 orders grouped by result (tap one to replay it); (2) "Wer war
  es?" (a choice; wrong suspects get a scene); (3) Eine Regel finden: pick a rule, try to get the book wrong; a broken
  rule is struck through and the player picks again; the book rule ends the step; (4) Neue Lage: with the book rule the
  second Ratsherr has to wait (the queue), then three council rules: not looking (scene only), looking anytime (break
  it: a Ratsherr reads 100 while Berthold changes it to 80), readers together / writer alone (ends the step).
- Help level 3: the scholar makes the first step if nothing has happened yet, then marks the button of whoever goes
  next on a way to the goal (`pathTo`); where there is no way (the right rule), he says so.
- Choices not in the doc: in Neue Lage the scribe is Berthold (−20), so the stale 100 really promises money that is
  gone; the Ratsherren are Gotthard and Lambert (names no other door uses); "Nachsehen" in Python is
  `tafel = alt = buch` … `if buch == alt:`; the reader-writer lock is sketched as `rw.acquire_read()` etc.

## Tests

`web/src/advent/*.test.ts` (dates, override, mapping rules, door data, the dragon's numbers, the Zeitleiste with a
C1-like deadlock toy, C2's counts and rules) and `e2e/advent.spec.ts` (Home card, November/December, T4 and C2 played
to the end with `?heute=`).
