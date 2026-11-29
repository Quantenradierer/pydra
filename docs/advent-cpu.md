# Advent doors CPU1 and CPU2: "Du bist die CPU"

The accepted prototype `prototypes/cpu/index.html` (an x86-64 assembler game: the player is the CPU and executes a
program line by line: tap what changes, type the new value, OK) split over two doors:

- **CPU1 "Du bist die CPU"**, day 5: the intro and levels 1–6 (`mov` … "Der Einkauf"), ending with the game's
  "Was steckt dahinter?" card.
- **CPU2 "Du bist die CPU, Teil 2"**, day 10: the "Teil 2" intro and its 9 levels ("Der Speicher" … "Das Sparschwein"),
  numbered "Teil 2 · Level x/9" as in the prototype. It stands alone (the prototype's `#teil2` entry); door 1 need
  not be played.

Both doors have one play step that opens the game full screen (`advent/stage.ts`), no help and no quiz.

## Code

- `web/src/advent/cpu/game.ts`: a near line-by-line TypeScript port of the prototype's script; `startGame(stage, part)`.
- `web/src/advent/cpu/doors.ts`: the two doors (story, play step, Auflösung).
- `web/src/advent-cpu.css`: the prototype's CSS scoped under `.advent-cpu`, plus a few port rules at the end.
- Calendar: `calendar.ts` (days 5 and 10), `doors/index.ts`, `main.ts` (CSS import).
- `e2e/advent-cpu.spec.ts`: door 5's guided first line and one wrong tap; door 10 opens at Teil 2 level 1.

## Differences to the prototype

- Part 1's end card: "Weiter mit Teil 2" became the door's "Weiter" (Teil 2 is its own door on day 10);
  "Nochmal von vorn" stays. Part 2's end card keeps "Teil 2 nochmal" and gets the door's "Weiter". Both end cards
  call `stage.finish()` (the stage's ✕ turns into a green "Weiter").
- Level 6 "Der Einkauf" overflowed a 360×740 screen by about 30 px while the red explanation showed; in that level the
  explanation now takes the place of the command list (as part 2 already does with hint and list).
- The stage's exit ✕ sits in the play screen's top bar (21 px high there) and in the top right corner of the
  intro/level/result screens.
- Structural: the DOM lives in the stage host (ids prefixed `cpu-`, keyframes too); the host scrolls instead of the
  page (`scrollTo(0,0)` → the host); `body.p2` became `.advent-cpu.p2`; the help modal and the flying numbers live in
  the host; timers are tracked so `dispose()` stops them. `window.__proto` (the bot hook) stays.
- CSS: the app's global `button`, `.screen` (flex with gap) and `h1/h2` line-height are neutralised inside
  `.advent-cpu`.

## Testing

- Unit: `cd web && npx vitest run src/advent` (calendar tests use C7, day 8, as the probe for an unbuilt door).
- e2e: `e2e/advent-cpu.spec.ts`.
- Manually: `/?heute=2026-12-24#/advent` → day 5 or day 10 → "Los geht’s".
