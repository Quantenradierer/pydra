# Adventskalender (advent calendar)

24 doors, one opens each day in December. Every door is a small game of its own with a story set in olden times; the
player decides, there are no points, stars or scores (success shows in the game itself). The content of the doors is
planned in [advent-interactive.md](advent-interactive.md) (the written-out versions are binding).

**Status: frame, the Zeitleiste, the Karte des Reiches and the doors T4, C2 and S3 built, the other 21 doors not yet**; the route is `#/advent`, listed first under "Spiele"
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

## The Karte des Reiches (S3, later S5 and T6)

- Data and rules (pure): `web/src/advent/realm.ts`. A `Realm` is places (`castle`, `seat`, `village`, `monastery`,
  `ford`, `bridge`, `forest`, `crossroads`, each with a position on the drawing and optionally a `lord`), roads with a
  `length` (days, or T6's hours) and the river as a line. `neighbours`, `routeLength`, `shortestRoute` (Dijkstra; roads
  can be closed, for T6's flood), `routeOf`, `passes`, `routeUntil`, `pointAlong` (where a messenger is on the drawing).
  `KINGDOM` is King Balduin's realm shared by S3 and S5: the Königsburg, twelve seats, the Dunkelwald (St. Gallus
  beyond it), the Tannenwald, the Graue Fluss with Furt (on the way to Bertram) and Brücke (on the way to Konrad). T6
  brings its own section (a unit test checks its 13 / 10 / 12 hours with this module).
- Screen: `web/src/advent/realm-view.ts`, `createRealmMap(realm, { lengths, onPlace })`: draws everything with names;
  `setFigures` (robbers with a sack and a count, a hut), `walk(walkers, ms)` (messengers, escorts, thieves carrying a
  chest, an opened chest, a key, a basket or a letter; they can be stopped at a place for a while, vanish on arrival;
  `ms` 0 for reduced motion), `markPlace`/`markRoad`, `tag` (T6's tablets), `focus(ids)` (zoom to a few places, S5),
  `overlay` (S5's threads). `carryIcon` draws one carried thing for lists below the map.

## S3 Das Schnappschloss

- Rules: `web/src/advent/padlock.ts`. Six months (März–August), every month twelve chests to the castle. Three
  robbers: Dunkelwald (Ried, Adelheid, Friedrich pass him) and Tannenwald (Kunigunde, Ottokar, Walburga) keep what
  they catch; the one at the Furt (Bertram, Ruthard) is a spy: he looks, copies keys in wax and lets the messenger go.
  Who is stopped when (`AMBUSHES`) and the burglary at Burg Ried in June are the same for every choice; only what the
  loot is good for differs. Read reports per month: one lock for all 0, 0, 0, 1, 4, 7 (with the shared key the
  Dunkelwald stops everyone on his road); own locks 4 (Bertram's key copied on its way out in March, plus the Ried key
  for Ried's chest); armed men 2 (two lost fights, and the robber has the Ried key); snap locks 0 (Adelheid's basket is
  taken and replaced, the thieves find no key). `firstMishap` gives the moment "Noch einmal langsam" stops at.
  `tryBasket` (step 2) and `giftPlan` (step 3) are pure too. Unit tests check all of it.
- Screen: `web/src/advent/padlock-view.ts`, door data `web/src/advent/doors/s3-padlock.ts`.
- Steps: (1) pick an order, "Ein Monat vergeht" six times: messengers walk, robbers' badges and the sack list fill,
  the board "Berichte, die der Feind gelesen hat" lists each read report; a wrong order is struck through, "Noch
  einmal langsam" replays the month it went wrong and halts at the place (ring), then the player picks again; snap
  locks end the step. (2) The robber's basket: hold a lock to the chest, press one shut (it lies on the ground), look
  for a key; after the first two he throws the basket into the river. (3) Neue Lage on the zoomed map (Albrecht,
  Furt, Bertram, Königsburg): the king's lock (he opens it), Albrecht's own (stays shut), Bertram's key (copied at the
  Furt), Bertram's snap lock (basket there, chest back; ends the step).
- Help level 3 (steps 1 and 3): "Beim Schmied", a snap lock to press shut and open with the king's key, and the right
  choice gets a dashed outline.
- Choices not in the doc: the twelve lords' names (Ried, Adelheid, Friedrich, Leopold, Mathilde, Albrecht, Bertram,
  Ruthard, Konrad, Kunigunde, Ottokar, Walburga: Ottokar and Kunigunde as in S10/N12, Ruthard as in S5); the robber
  at the Furt lets messengers go (as in the doc's wax scene), so he never keeps chests; the burglary at Ried happens
  in every order (with own locks it costs only Ried's chest; with snap locks there is no key to steal); with armed
  men the shared lock stays; the months are März–August.

## Tests

`web/src/advent/*.test.ts` (dates, override, mapping rules, door data, the dragon's numbers, the Zeitleiste with a
C1-like deadlock toy, C2's counts and rules, the realm's routes and T6's numbers, S3's six months for every order) and `e2e/advent.spec.ts`
(Home card, November/December, T4, C2 and S3 played to the end with `?heute=`).
