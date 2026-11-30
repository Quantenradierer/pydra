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
- `e2e/advent-cpu.spec.ts`: door 5's guided first line, no mark on the next mov, and one wrong tap; door 10 opens at Teil 2 level 1 and marks `[8]` on the first `mov [8], rax`.

## Differences to the prototype

- The last level's "Geschafft!" card and the "Was steckt dahinter?" card are one, and not shown in the game: both
  texts go to `stage.end()`, onto the door's one final page ("Noch mal" replaces "Nochmal von vorn"/"Teil 2 nochmal";
  "Weiter mit Teil 2" is gone, Teil 2 is its own door on day 10).
- Level 6 "Der Einkauf" overflowed a 360×740 screen by about 30 px while the red explanation showed; in that level the
  explanation now takes the place of the command list (as part 2 already does with hint and list).
- The stage's exit ✕ sits in the play screen's top bar (21 px high there) and in the top right corner of the
  intro/level/result screens.
- Coach for every new instruction (the prototype guided only the very first line): the first time a line with a
  given instruction comes up, `coach()` marks each handgrip in turn with the pulsing outline and a one-line reason in the
  framed hint: the element to tap (register, memory cell, flag, rip target line, `rsp`/stack cell), then each digit,
  then OK. Kinds (`kindOf`): `mov` with a number / from a register / into `[addr]` / from `[addr]`, `add`, `sub`,
  `inc`, `dec`, `cmp`, `jmp`, `je`, `jne`, `jl`, `jg`, `push`, `pop`, `call`, `ret`, `hlt`. A kind counts as learned
  once its line is done (`S.coached`); repeats get the plain question, mistakes keep their red explanation. Teil 2
  can be played alone, so it coaches every kind the first time it comes up, the part-1 ones too.
- Structural: the DOM lives in the stage host (ids prefixed `cpu-`, keyframes too); the host scrolls instead of the
  page (`scrollTo(0,0)` → the host); `body.p2` became `.advent-cpu.p2`; the help modal and the flying numbers live in
  the host; timers are tracked so `dispose()` stops them. `window.__proto` (the bot hook) stays.
- CSS: the app's global `button`, `.screen` (flex with gap) and `h1/h2` line-height are neutralised inside
  `.advent-cpu`.

## Testing

- Unit: `cd web && npx vitest run src/advent` (calendar tests use C7, day 8, as the probe for an unbuilt door).
- e2e: `e2e/advent-cpu.spec.ts`.
- Manually: `/?heute=2026-12-24#/advent` → day 5 or day 10 → "Los geht’s".
