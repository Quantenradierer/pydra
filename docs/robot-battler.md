# Robot Battler

Pydra's fifth game (route `#/robot`, Home card "Roboter-Kampf" / "Robot Battler"). The player builds a robot, writes
**one** Python script that drives it, watches the battle as a replay with the active code line highlighted, and improves
the same script enemy after enemy. The design is the Claude Doc "Robot Battler – Game Design Document"; this file is the
status and the handover. Everything lives in `web/src/robot/` (engine, interpreter, content) plus `web/src/views/robot.ts`.

Decisions for the doc's open questions: the UI is Pydra's de/en with **English function names**; player-vs-player is out
of scope; `try / except` stays outside the subset (friendly "not available" message).

## Status: the MVP content is complete (Chapters 0-4, both Proving Grounds)

| Done | Where |
| --- | --- |
| Deterministic grid/tick engine: HP, armor, walls, rubble, pits, simultaneous resolution, shields (regeneration and the shield cycle are gone since rb29; walking and shielding enemies are scripts since rb28/rb29), push, armor plates, seeded RNG, tick limit | `engine.ts`, `rng.ts`, `layout.ts` (ASCII maps, seeded mirroring) |
| Python interpreter for the teaching subset, **resumable** (generators pause at action calls, per-tick step budget), friendly errors (de/en) with did-you-mean, pre-battle checker, CPython golden tests (200 snippets) | `py/` (`lexer`, `parser`, `interp`, `builtins`, `values`, `check`, `errors`), `friendly.ts`, `messages-errors.ts` |
| Parts as host objects: wheels, spider legs, **treads** (+3 armor, 2-tick turns, `push()`), blaster (+ burst Mk II), cannon (power 1-2, recharge power + 1), eyes (+ wide-angle, shield scanner), hammer, shield, GPS, **armor plates** (free like all gear), `clock`; "not equipped" messages; uncharged actions lose the tick | `parts.ts`, `build.ts` |
| Battle runner recording frames (positions, events, script line, sensor reads, print() bubbles) | `battle.ts` |
| Robot art: registry + sockets + renderer, used by the build screen, arena, cards, Home (see *Robot art*) | `robot/art/`, `views/robot-bench.ts`, `views/robot-gallery.ts` |
| Canvas replay viewer: scrub/step/play, code line highlight, sensors, text log of every tick | `replay.ts`, `views/robot.ts` |
| **Line-by-line fights**: the interpreter emits a deterministic **trace** (`py/trace.ts`: line, call with args/result, set, branch/loop pass, enter/leave) that `runBattle({trace: true})` stores per tick in `Frame.trace` (`Frame.after` = lines after the winning action; capped at `TRACE_CAP`, off for fast checks). `stepper.ts` cuts frames into *beats* (one per executed line, one `resolve` per tick) and computes variables, call stack and per-line hints at any beat; `narration.ts` words them. The viewer (`views/robot-viewer.ts`): highlighted line with inline hints (`distance() → 3`, ✓ wahr, `x = 3`), call pills and move ghost on the arena, variable strip, call stack, "what happens now", sensors/print, play/pause, one step (line or round), restart, to the end, speed button (default 800 ms per step, `SPEED_MS`), "Tick N" + "Zeile L · Schritt n von m". Plays at once when the fight starts; the listing replaces the editor in the same box, the arena sits under the task sentence | `py/trace.ts`, `stepper.ts`, `narration.ts`, `views/robot-viewer.ts`, `replay.ts` |
| **One fight per challenge** (rb21): every challenge is exactly one fight on one map; there is no fight list, no `Kampf k von n`, no earlier-enemy re-test. The level pills of the game bar are the only list | `fight.ts` (`fightEnemy`, `layoutOf`), `views/robot.ts` (`playFight`) |
| **Challenges** in one linear chain, no side branches: Chapter 0 (5), 1 (6), 2 (4), 3 (5), 4 (5) (rb30; the review chapters are gone, see rb26); one map each (`map`; `far-dummy` and `sign-dummy` are played from three starts, see rb31). See *rb23: one script, one chain* | `content/chapter0.ts` ... `chapter4.ts`, `proving1.ts`, `proving2.ts`, test `chain.test.ts` |
| Build/code/battle/improve loop; "never a blank file" persistence; stars; script history with restore; points/XP via the existing points system (`game: 'robot'`); **Basics Certificate** banner after the Final Exam | `game.ts`, `fight.ts` |
| **No other kinds of task** (rb23): there are no bug hunts (Glitch), special rules (Constraint) or side missions (`side`). Every task is a fight against an enemy on the normal battle screen; rules inside a fight stay as `needs` | `content/*.ts` |
| Tests: 500+ robot unit tests (incl. `trace.test.ts`, `stepper.test.ts`) (every enemy is won by its solution and not won by the previous solution; chapter-specific rule tests in `chapters.test.ts`), Playwright `e2e/robot-order.spec.ts` (page order, one list, no fight list, bug-hunt text), `e2e/robot.spec.ts` (one-page layout, loop, builder, bug-hunt fight, Chapter 3, Chapter 4 to the certificate, stepping view on phone and desktop, call stack) | |

Deviations from the doc, on purpose: chassis HP is 8/10 (the table), not "10 default"; battles run on the main thread (they
are tiny: the engine is pure and worker-ready, see Remaining work); the editor is a `<textarea>` (no CodeMirror
dependency); `wait()` costs one tick ("free" in the doc means "needs no part"); `distance()` returns 0 when nothing is in
range; a win ends the battle at once, but free statements right after the winning action (e.g. a `print`) still run.
Chapter 3 uses a 9x8 arena (robot at (4, 6)) so left and right are symmetric; every fight is won with the default build; shield and hammer are optional
(the medium chassis has three slots). Practice Field I and the Exams are review fights: each takes the map and enemies of one Chapter 2 / 3 / 4 enemy (`like` in `proving1.ts` / `proving2.ts`) and is won by one general script (the last solution of Chapter 2, `FINAL_SCRIPT` for the Exams).

**One fight per challenge (rb21)**: an enemy has ONE `map` (it was three layouts) and the earlier enemies of the chapter are no longer re-run; the chosen map is the one that still teaches the topic (Peekaboo: enemy to the right, Three-Way: to the left). Old saves keep working: they only store solved ids, stars and script; ids that no longer exist are dropped by `parseProgress`.

### Screen layout (information architecture)

**One task = one page, the same pattern as the other games** (`views/robot.ts` `showBattle`; styles `robot-work.css`; texts
`robot/messages-work.ts`, `messages-ui.ts`). Nothing on it is decoration: every element is something the player asked for.
Shared pieces reused from the other games: `game-bar` (back arrow + level pills, `views/level-strip.ts`), the `.run-controls` icon buttons,
`button.primary`, the `verdict correct|wrong` line, `.level-dot` pills, and the native-`<dialog>` bottom sheet `views/robot-sheet.ts`.

Top to bottom on a phone (one scrolling column):

1. **Header** (`game-bar`): back + the pills 1..N of the chapter's tasks: the ONLY list on the page (one fight per task, so there is no fight list).
   The h1 (task name) is there for screen readers only.
2. **Equipment row** (`robot-equipment`): directly under the pills, one compact button "Ausrüstung / Equipment" with the equipped parts (drive + gear) as small
   icons; it opens the parts sheet.
3. **Goal line** (`robot-catch`, at most two lines on a phone, `task-text.test.ts` limits it to 96 characters): `robot.goal.one|many` ("Zerstöre den Gegner.") + the
   task's one short catch sentence (`catchLine`). A rule inside a fight (line limit) is part of the catch sentence;
   ("Höchstens 3 Zeilen Code."). Nothing generated, nothing about the bug.
4. **Arena**: a preview with both robots before the fight; the fight afterwards (same widget).
5. **Run controls**: ↺ restart, ▶/⏸ play / pause, → step (one code line), ⇥ to the end, and the **speed button** (`⏱ mittel`, cycles
   langsam 1200 ms / mittel 800 / schnell 450 / sehr schnell 150 per step; `SPEED_MS`, `DEFAULT_SPEED`). "What happens now" under it.
6. **Script**: the editor (suggestion strip + `?` help sheet) or, while a fight shows, the listing with the executing line highlighted.
7. **Verdict** (`robot-outcome`, stars, the star rule) and **ONE primary button**: `Kampf starten` -> while the fight plays `Zum Ergebnis`
   (skips to the end) -> after a win `Weiter: Aufgabe n` (or back to the tasks) / after a loss `Skript verbessern`. Editing the script (or
   focusing the editor) stops the fight, hides the verdict and makes it `Kampf starten` again.

**Desktop (>= 960 px)**: pills and equipment row on top, then two columns (left: goal, arena, controls; right: script, verdict, primary); the page does not scroll at 1280x800.

**The fight (rb19)**: pressing `Kampf starten` plays the fight at once, slowly (`playFight` calls `viewer.play()`; before this
fix the fight loaded *paused* and the verdict showed at once, so "nothing happened"). Each step lights the code line, shows the call pill and
the move / shot on the arena; a command line is followed by its round. The verdict, the stars and the points
(`RobotGame.run(id, true)` returns `award()`, which the screen calls when the verdict shows, so the +XP toast does not spoil the result)
come when the fight reached its end or was skipped. Nothing advances by itself. A lost fight gives the reason in the verdict line (unmet rule, error with line, `robot.outcome.dead|timeout`).

**Removed in rb21**: the second list (fight pills, `Kampf k von n`, the loss reason per fight, `variations.ts`), the re-run of earlier chapter enemies (`broken`, `earlierEnemies`, `robot.regression.*`), the three layouts per enemy and `mix`, the 3-sentence goal block, the generated bug description of a bug hunt (the whole bug hunt type went in rb23), the equipment button next to the text (it is the row under the pills now).

**Removed in rb19 (never asked for)**: the two-robots row and the "Teile" button above the arena (the equipment button remains, renamed),
the *Mehr* sheet (fights summary, next / skip / skip all, **"Automatisch weiter"** / `robot.vq.auto`, speed slider, step size, variables, call
stack, sensors, log, script versions), the variation-queue menu, the chapter / task name as text on the task page (the map's start card and the
primary button read `Aufgabe n`). There is no share, export or achievement UI in Robot Battler (the `+XP` toast is the app-wide points system
and now comes with the verdict). Script history is still stored by `RobotGame` but has no screen.

**Inserting code** (`suggest.ts` `insertSnippet`, pure, unit-tested): commands and block snippets never share a line with other code.
Empty line: goes there (one level in after a line ending with `:`); a partly typed word that the snippet completes is replaced; behind
code or mid-line: a new line below with the current indent (+4 after a colon); a selection is replaced; operators and sensor values
(`x = ` + `distance()`) go in at the caret. Block snippets leave the caret in their body.

Tests: `e2e/robot-fight.spec.ts` (samples the arena at several times during a fight: robot positions, highlighted line and step counter
change, no verdict at t=0, verdict last; pause / step / speed / skip; points toast only with the verdict; no share / automatic / pictures
row / chapter name), `e2e/robot.spec.ts` (`expectOneNavigation`, desktop no-scroll, phone one column), `e2e/robot-controls.spec.ts` (dead
controls), `e2e/robot-ux.spec.ts`, `e2e/robot-editor.spec.ts` (tap forward() then backward() = two lines), `e2e/helpers.ts` (`startFight`, `runFight` = start + skip).
Not changed: the Home screen (shared by all games). Still open: no keyboard shortcut for stepping.

**rb20 playtest fixes** (hostile first-time play at 360x740 and 1280x800, de and en, screenshots every 500 ms during fights):
* A lost fight whose script had ended played 200 empty rounds at 800 ms (~160 s of nothing). `stepper.ts` `isIdleBeat` / `idleRunEnd`: a run of rounds with no line,
  no event and no speech is one step (the narration line stays empty), the playback and the → button jump over it; any fight is played at the fastest speed
  after `SLOW_STEPS` (40) steps so a never-ending loop does not take minutes (the first steps stay at the chosen speed).
* On a phone the verdict and the primary button were below the fold when a fight ended: the page now scrolls them into view (`scrollIntoView({block:'nearest'})`, no move when visible).
* (The bug-hunt fallback script of that fix is gone with the bug hunts, rb23.)
  The map card and the next button read "Kapitel 1: Zahlen und Variablen · Aufgabe 1" when the chapter is not the current one ("Aufgabe 1" alone was ambiguous).
* Constraint tasks said their rule twice (prompt + `rule` sentence): the `rule` field is gone. The `Python-Meldung` disclosure has an arrow (it looked like a dead label). The Training
  buttons have a gap. The armor plates label no longer shows "ab 12 Sternen" (the lock was removed long ago).
* Known and left: the strip chips are labelled `forward(1)` but insert `forward()` with the caret inside; the points toast (app-wide) stays 4.5 s and can cover the pills.

## Robot art (modular images)

Everything that shows a robot or a part - build screen, part lists and icons, arena, replay, enemy card,
Home card - goes through **one renderer**: `web/src/robot/art/compose.ts` (`robotSvg` / `robotEl` / `iconEl`). Top-down SVG,
100 x 100 box, the robot faces east; the arena rotates the whole picture for N/E/S/W. No binary images, no fonts.

* `types.ts` - `ChassisArt` (hull SVG, six named **sockets** `top front back left right underside`, each with `x, y, rot, scale, layer`,
  plus the gear `slots` in fill order), `PartArt` (`draw(tier)`, `fits` sockets, optional `muzzle`), `RobotSpec`.
* `sockets.ts` - socket transform, `anchorPoint` (a part point in the chassis box), `assignSockets` (which gear sits in which slot:
  a small backtracking match over `fits`), `emptySockets`, `paintOrder` (layer order; the locomotion layer is behind the body).
* `chassis/{light,medium,heavy}.ts`, `parts/*.ts` (wheels, legs, treads, hover, blaster, cannon, eyes, hammer, shield, gps, plates) -
  **one file per image**; `registry.ts` is the list. `heavy` and `hover` are art for Chapter 5+ (the game has no such ids yet).
* Palette and state classes: `robot-art.css` (CSS variables `--rb-*`; shapes use `f-body f-hi f-lo f-metal f-dark f-acc f-glow f-hot f-light`
  and `ln`; the enemy palette is `.rb-enemy`). The robot always sits on a dark "stage" (`.rb-stage`), so it reads in light and dark mode.
  Tiers: Mk II blaster, wide and scanner eyes are drawn differently (`Tier` argument).
* Build screen (`views/robot-bench.ts`): the big robot has tap targets on every socket and the drive strip; empty slots are dashed plug
  outlines; tapping one lists the gear that would click into it (`gearForSocket`), tapping a part offers "Remove", tapping the strip
  chooses the drive. New parts get the snap-in animation (`.rb-snap`, off with `prefers-reduced-motion`).
* Arena (`robot/art/arena.ts`): an absolutely positioned layer over the board canvas; each robot is built from `BattleResult.builds`,
  moves/turns with CSS transitions, shows HP, shield bubble (`shield-up`), the destroyed state (`dead`) and one-tick effects from the
  engine events (`fx-fire` muzzle flash, `fx-smash` hammer swing, `fx-hit` flash, `fx-move`). Shots start at the weapon's muzzle.
* Dev gallery: `#/dev/robots` (not linked anywhere) shows every chassis and part at 24-240 px, player and enemy, in light and dark.

**Adding the artwork for a new part is an art-only change**: write `parts/<id>.ts` exporting a `PartArt` (draw around the origin, +x
pointing away from the robot, use the `kit.ts` helpers and `f-*` classes) and add it to `PART_LIST` in `registry.ts`; check it in the
gallery. For a new chassis add `chassis/<id>.ts` and a line in `CHASSIS_ART`. The game side (`build.ts`, `parts.ts`) only needs the id.
`art.test.ts` fails if a game part id has no art.

## Architecture

```
script ──parse──▶ AST ──checkProgram──▶ friendly error?
                    │
build ─▶ createEnv (parts.ts): globals + objects (host functions)       tick loop (battle.ts)
                    ▼                                                     per tick, per robot:
        Program.runUntilAction(1000) ◀──── Brain ◀────────────────────── intent (Step[] queue)
                    │ ActionRequest (pauses mid-expression)               ▼
                    └──────────────────────────────────────────────▶ World.step(intents) ─▶ events ─▶ Frame
```

* **Interpreter** – a generator-based tree walker (`interp.ts`). `Program.runUntilAction(maxSteps, resume)` runs until a
  host function returns an `ActionRequest`, the script ends, fails or burns the budget (1 000 statements/calls per tick →
  "loop that never acts" message). Values: ints are JS numbers, floats `PyFloat`, plus `PyTuple`, `PyDict`, `PyRange`.
  Supported: int/float/str/bool/None, arithmetic incl. `//` `%` `**`, chained comparisons, `and/or/not/in/is`, ternary,
  `if/elif/else`, `for` (range, list, str, dict, tuples unpacking), `while`, `break/continue`, `def` (defaults, kwargs,
  closures, `global`), recursion limit, lists/tuples/dicts with methods, slicing, f-strings with format specs, `print`
  (→ speech bubble). Not available (friendly message): import, try/except, lambda, class, with, comprehensions, yield, async.
* **Golden tests** – `py/golden-snippets.ts` holds the snippets, `py/golden.json` the CPython 3.14 output (stdout, error
  type, error line), recorded by `npm run golden -w web` (`scripts/golden.mjs` + `scripts/golden-runner.py`).
  `py/py.test.ts` runs every snippet in the TS interpreter and compares; it also re-runs CPython when `python3` exists.
* **Parts** – `createEnv()` in `parts.ts` returns the Python globals for a build. An action method returns a list of
  steps (one per tick; a step may be a function evaluated when its tick comes, so cooldowns are right). Cooldown `N` means
  usable again `N` ticks later; a shield raised on tick t blocks on tick t+1.
* **Engine** – `World.step(intents)`: turns/shields, then moves (conflicts fail), then all attacks at once, damage applied
  together; win = all enemies down and the player standing; time out (200 ticks, or `maxTicks`) = loss.
* **Progress** – `RobotGame` (`game.ts`) stores `{build, script, history, solved, stars, misses, runs, wins}` under
  `pydra.v1.robot` (`GAME_DATA_KEYS`), parsed defensively. `stats()` feeds Home and the points context; a first win calls
  `onPoints({type:'level', game:'robot', id, clean})`. Gear is free (see *Free gear* below); `INTRODUCED_IN` in `build.ts` only names which chapter introduces a part (level =
  chapter of the first unsolved main battle).
* **PWA/offline** – nothing is fetched; all content is bundled in the main chunk and precached like the rest.

## Data format: adding content

An enemy is a plain object (`content/types.ts` → `EnemyData`) appended to `ENEMIES` in `content/index.ts` (order = play order):

```ts
{
  id: 'peekaboo', title: T('Guck-guck', 'Peekaboo'), catchLine: T('…', '…'), // catchLine = the task card
  enemies: [{ hp: 2, armor: 0, face: 'W', gear: ['blaster','eyes'], script: 'fire()' }],   // 'D' = enemies[0], '1'-'9' = n-th
  map: mk(8, 8, ['^', 3, 7], ['D', 3, 4]),            // the ASCII map (. # ~ rubble o pit, ^ > v < player, D/1-9 enemies)
  maxTicks: 30,                                       // optional, loses at this tick
  needs: { maxLines: 6,
           maxDamage: 4, noWaste: true, uses: ['while'], without: ['for'], noRepeatedNumber: true },
  solution: '…',                                      // a script that beats this enemy with the DEFAULT build (light chassis, wheels, blaster + eyes)
  breaks: true,                                       // the previous solution must NOT win (set false for practice enemies)
  par: 5,                                             // lines for the "few lines" star
}
```

`enemies.test.ts` checks automatically that the solution wins the fight and that the previous solution does not win.
Enemy scripts use the same API as the player (`script`, `gear`, `locomotion`); a failing enemy script throws in tests.
`layout.ts` can mirror a map per seed (`mirror: true` on the layout) – unused so far because Chapters 0-2 are fixed-pose.
Chapter text: add `robot.chapter.N` in `messages-ui.ts`; `unlockLevel()` in `game.ts` maps chapter 25 (Proving Grounds I) to 2 and 45 (Proving Grounds II) to 4.
`needs` rules: `maxDamage` (HP lost in the fight), `noWaste` (no shot into a raised shield), `uses` / `without` (words in the code, comments and strings ignored; `"while True"` and `"fire(i)"` work), `noRepeatedNumber`.
Every new step also needs nothing else: `RobotGame` builds its step list from the two data files, and Home/points/profile
pick the new total up automatically.

## Script editor suggestions

The editor is a plain `<textarea>` of **fixed height** (`clamp(5.5rem, 31dvh, 13.5rem)`, about 9 lines on a tall phone, text scrolls
inside) with line numbers, ONE suggestion strip under it and a help sheet (`views/robot-editor.ts`, DOM only; logic in the pure
module `robot/suggest.ts`, `suggest.test.ts`; e2e `e2e/robot-editor.spec.ts` on phone, desktop, 360x420 keyboard simulation, de/en).
They are tools, not answers: they list commands and Python shapes, never what a task needs.

- **Line numbers** (`robot-code-lines`), scrolled with the text; no wrapping.
- **Suggestion strip** (`robot-code-strip`, chips `strip-chip`): a single 44 px row directly under the text, horizontally
  scrollable, never wraps, never grows. While a word is typed (or after `part.`) it shows the completions (`completionAt`; `data-mode="complete"`);
  otherwise the most useful next templates for the gear (`nextSnippets`: weapon first (`fire()` is visible without scrolling on a phone), then moving, eyes, if/while/for/else, `data-mode="next"`).
  No floating popup; focusing opens only the keyboard and the strip. Tap inserts (pointerdown keeps the focus). Keys: **Tab / Enter**
  accept the active chip, **ArrowUp/Down** move through the chips, **Esc** clears the completions, **Ctrl+Space** asks for all;
  without completions Tab indents.
- **`?` button** (`robot-code-more`, accessible name *Hilfe*) at the start of the strip opens a **bottom sheet** (`createSheet`, `robot-code-sheet`, max 72 dvh,
  scrolls inside itself, Esc / `×` / backdrop close; the title once, no hint line, a fading tab row): all templates by group (`snippet-group-*`, `snippet`) and the
  **Befehle deines Roboters** list (`robot-code-help`, entries `cmd`; the only place that lists the commands). Tapping an entry inserts it
  at the caret from before the sheet opened and closes it. Nothing of this is inline, so the page height is the same open or closed.
- **Phone keyboard**: on focus and on `visualViewport` resize the editor and strip are scrolled into view together; with
  the editor and strip stay in view at 360x420 (e2e).
- Page height (code zone body, 360x740): editor block 1189 px -> 280 px.
- The build is read through a getter, so the strip and sheet follow the parts sheet (`Editor.refresh`).

## Free gear

The player can equip **any** part at any time (chassis, drive, gear, Mk II); only slot count and duplicates are refused. No
`locked` state exists any more (`buildProblem` returns `slots` / `duplicate` only, `RobotGame.can` is gone, the 12-star gate of
the armor plates is gone). Chapters only *introduce* parts: `INTRODUCED_IN` (`build.ts`) puts a small "neu / new" tag on the part
in the builder in the chapter that brings it. The eyes' wide-angle and scanner add-ons are part of every pair of eyes
(`see_left()`, `see_right()`, `enemy_shielded()` work from Chapter 0; `addonsFor(gear)`).

**Rule for content: no battle or challenge needs a specific part.** `EnemyData.solution` must win with the *default build*
(`DEFAULT_BUILD` = `START_BUILD`: light chassis, wheels, blaster + eyes); `solutionBuild` no longer exists and rules such as
`uses: ['gps']`, a power argument, or HP-based conditions that only a weak chassis reaches are avoided. Parts that a chapter is "about" are optional
shortcuts: Chapter 1 now works with the blaster (the cannon is an extra, armor is no longer used by the dummies), Staircase is a
walled staircase that wheels climb with turns (spider legs are the `move_north()` shortcut), Growing Shots uses a nested loop
instead of `fire(i)`, Charger / Gatekeeper / Run to the Wall are won with blaster, eyes and wheels (hammer, shield, GPS lower
the damage or save code). The burst blaster (Mk II) is a different tool, not a drop-in: scripts must watch `blaster.heat()`.
Tests: `gear.test.ts` (per chapter: every reference solution wins with the default build; the same solutions still win with
the medium chassis and with each other part added; challenges are solvable with the default build; nothing is locked in the
builder), `chapters.test.ts` (optional-gear alternatives: shield, hammer, spider legs), `enemies.test.ts` (all solutions run
on the default build), `e2e/robot.spec.ts` (builder without locks, "neu" tag, Chapter 3 and 4 on the starting robot).

## Wording audit (German / English UI)

Rules: German in Du-form with the plain imperative (`Starte`, `Wähle`, `Versuche`, never `Drück`/`Klick`); short, concrete
words; no English terms in the German UI except the part names (Blaster, GPS, Mk II). Time is a **Runde** (round: what an
action command such as `fire()` costs, then the arena moves); the only counter on screen is `Runde n von m`. "Tick" does not appear in the UI any more
(`clock.tick()` is the Python function name and stays).

| Old term (de / en) | New term (de / en) |
|---|---|
| Tick / tick | Runde / round |
| Variante / variation | removed (one fight per challenge) |
| Trainingsgelände / Training Grounds | Training / Training |
| Übungsplatz II / Proving Grounds II | Prüfungen / Exams |
| Proving Grounds I | Übungsplatz I / Practice Field I |
| Auflage / Constraint | Sonderregel / Special rule |
| Burst-Blaster / Burst blaster | Salven-Blaster / Salvo blaster |
| Originalfehler / Original error | Python-Meldung / Python message |
| Was passiert / What happens (log) | Verlauf / Log |
| Protokoll | Verlauf |
| Teile / Parts (button, read as "Share!") | Ausrüstung / Equipment |
| Bereiche / Areas; "Dein Weg in vier Schritten" | Bildschirmteile / Screen parts; "Wo du gerade bist" |
| Steckplatz / Platz (mixed) | Platz |
| Code / Script (mixed, en tab) | Script (en tab and text), Skript (de) |
| Drück / Klick / Versuch (colloquial) | Starte / Wähle / Versuche |
| Der Dreh / The twist | Der Haken / The catch |
| Karteikarten / concept cards | removed |

## Dead-controls smoke test

`e2e/robot-controls.spec.ts` visits the task map, the task page before and after a lost and a won fight, the sheets (parts, help, more), and challenges. It
presses every visible, enabled, uncovered button and summary and requires that the DOM, the route, a text field or the
saved game changes; otherwise the control must be disabled. Found and fixed: the replay buttons "Zeile zurück", "Eine
Runde zurück", "Von vorn" at the start and "Zum Ende" / forward at the end did nothing, now disabled.

## Remaining work

1. **Engineering** (not started, deliberately left): run battles in a **Web Worker** (`runBattle`/`fightEnemy` are pure; move
   them behind a worker with `postMessage`, keep `Frame` JSON-serialisable - `RbError` needs a plain-object form); a
   **CodeMirror 6** editor with gutter line numbers and error marks (the textarea has gutter line numbers, but no error marks). Everything fits in a few
   milliseconds on the main thread today, so neither blocks a release.
2. **Not built from the design doc**: Crate Courier and Battery Sorter (need a gripper and crates: the engine has no items);
   the other ~18 optional gear items (railgun, flamethrower, hook, EMP, mines, boomerang, ears, thermal camera, analyzer,
   hacking module, smoke, cloak, decoy, turbo, jump jets, teleporter, scout drone, repair drone) and cosmetics earned with
   stars - armor plates (`plates` in `build.ts`) is the template for a passive item, `parts.ts` for an active one;
   Throwback and bonus enemies; the trace is not shown for *enemy* scripts (only the player's); reading the enemy's
   source after beating it (tier >= 3); seeded `mirror` layouts for Chapters 3+ (the Chapter 3-4 layouts are fixed so that
   each side is tested on purpose); script history has no diff view.
3. **Chapters 5-9** (functions, lists, dictionaries, state, Arena League), Mk III upgrades and the Chapter 5+ parts
   (hover jets, repair kit, radar, missile pod, heavy chassis, directional shield, ...). The parser rejects `class` today
   (needed for Chapter 8).
4. **Tests to add with new content**: nothing new is needed for enemies/challenges (the data-driven tests pick them up);
   add golden snippets to `py/golden-snippets.ts` and run `npm run golden -w web` for every new Python feature. Rules that are
   the point of a catch deserve an explicit case in `chapters.test.ts` (see Bubble: blind shooting; Gatekeeper: waiting).

## rb27: the first minute (opening)

Played as a new player before this pass: the game opened on a list of chapters; First Contact was finished code and one button (no own
move, a silent dummy, 3 seconds); a script that ended without winning idled to "Runde 200 von 200 · Zeit abgelaufen"; dummies never fought
back, so order and wasted lines cost nothing and every fight gave ★★★ (and `☆` looked like `★` in the UI font).

* **A new player lands in the first fight** (no solved task, no run yet; `robotScreen` calls `showStep`); the back arrow leads to the chapters.
* **The first three challenges are dummies without code** (rb28; an earlier version of this pass had charging turrets there, removed).
* **The starter script is `forward()`**: First Contact asks the player to add `fire()` (their first own line).
* **From the Side**: appending `turn_right()` + `fire()` to the old script wins, but the leftover `fire()` hits nothing: ★★☆ with the line
  "4 Zeilen: es geht mit 3. Welche Zeile tut nichts?"; the clean solution drops that line (`forward() turn_right() fire()`, par 3).
* **A fight is cut when the player's code ran out** (`BattleInput.endWhenIdle`, set by `fightEnemy`): `ENDED_GRACE` (3) rounds after the first idle
  round a lost fight ends with reason `ended` ("Dein Code ist zu Ende, aber der Gegner steht noch."); raw `runBattle` calls (tests) still play to the end.
* **Feedback**: missed stars are dimmed (`.rb-star-off`) and each missed star gets one line (`robot.stars.missLines|missDamage`, list `robot-missed`)
  instead of the generic star rule; a hit on the player is narrated (`narr.hurt`) and its damage number is drawn big beside the robot.
* Tests: `opening.test.ts`, `game.test.ts`, `narration.test.ts`; e2e `robot.spec.ts` (fresh start lands in the fight).

## rb22: no filler text

* **Fight narration** is ONE short line under the controls (keys `narr.*`, `narration.ts` `describeAction`, unit-tested in
  `narration.test.ts`): what the player's action just did ("Du fährst einen Schritt vor.", "Du schießt: Treffer!", "Du stößt an die Wand.",
  "Du schießt: daneben."). It shows only once the action plays out (the round's arena beat) and is empty otherwise; the highlighted line
  and the arena already tell the rest. No coordinates, no generic sentences, no box. The old `robot.narr.*`, `robot.where*`,
  `robot.motion.*`, `robot.ev.*` texts, `describeFrame` and the `Arena · Schritt n von m` label are deleted; the only counter is `Runde n von m`.
* **Audit of every screen** (map, task, fight, win / loss / error verdicts, training, help and equipment sheets; de and en;
  360x740 and 1280x800; screenshots and a text dump per state). Removed or shortened: "Starte den Kampf und schau zu" (the button shows it),
  "Nächste Aufgabe frei" (the `Weiter` button shows it), the star rule on a three-star win (still shown below three stars), the equipment
  instruction paragraph (`robot.bench.help`), the help sheet's repeated heading "Befehle deines Roboters", the training intro and the
  training task text (now `Zufall: <enemy>.`), "Die Gegner sind besiegt, aber ..." prefixes in the verdict, "Die Zeit lief ab, bevor der
  Gegner besiegt war" (now "Zeit abgelaufen."). Task goals that carry a rule or a catch (line limits, hit counts) stay: they are the task.
* e2e `no filler sentences` guards the removals.

## rb23: one script, one chain

The player has **one script** (`RobotProgress.script`, saved on every edit). Nothing but the player's own editing changes it: opening a challenge, the
pills, `Weiter`, a fight (win or loss), a reload and the map never rewrite it. There is no starter per challenge, no `solution` preload, no bug that is put
into it. (A blank script becomes `STARTER_SCRIPT` = `forward()`, the First Contact script without its shot, only because a blank file is never handed out; `restore()` is the player's own action.)
Training fights read the script and never write it. e2e `the script is ONE script ...` (robot.spec.ts) and `game.test.ts` pin this down.

**Removed**: all 15 `side: true` battles (Backstep Dummy, Square Patrol, Spiral Hallway, Staircase, Growing Shots, Wall or Not, Rhythm Dummy, Order Matters,
Health Check, Not Today, Run to the Wall, Countdown, Patroller, Sentry Duty, Break Out; three of them came back as steps of a chain: `right-dummy`, `health-check`, `countdown`, `break-out`
with a new map and solution), **9 Glitch** challenges (gl-foward, gl-parens, gl-indent, gl-variable, gl-text-plus-number, gl-indent-2, gl-equals, gl-colon, gl-infinite) and
**5 Constraint** challenges (cn-row-3, cn-tank-3, cn-no-repeat, cn-double-5, cn-maze-no-for): 29 in all, 76 steps before, 42 now. With them went `content/challenges.ts`, `challenges.ts`, `challenges.test.ts`, `Step.kind` / `Step.challenge`,
`fightOf`, the `challenges` argument of `RobotGame`, the `side` field of `EnemyData`, `robot.side`, the dashed `.level-dot.side` pill and the glitch code in
`views/robot.ts` (`checkGlitch`, `injectGlitch`, `glitchSeen`). Old saves keep working: `parseProgress` drops ids that no longer exist (solved, stars, misses, current)
and keeps the script, the build and the history (`game.test.ts`, e2e `an old save with removed challenge ids`).

**The chain rule** (`chain.test.ts`, for Chapters 0-4): in a chapter every challenge adds exactly ONE thing to the one before (a hit point, a dummy, a wall,
a rule, a branch, a block), and

* `solution[n]` contains `solution[n-1]` as a subsequence of its lines (indentation ignored, so a new `for` / `if` that wraps old lines only adds its own line),
* the old solution still runs on the new map without an error (it usually loses; `breaks` stays on),
* the map is the same frame (size, start, every wall and every enemy of the last map are still there) and gets at most one more enemy.

So the script never has to be rebuilt: what was right for challenge n-1 is the first part of what is right for n. Loops are therefore *added*:
a second `for` for the next dummy, a `for` around the old loop for the big dummy. Rules that would force a rewrite (line limits that
need a loop instead of lines) are used only where the old lines are kept (`maxLines` 12 in Dummy Army counts the old lines plus the one new `for`).
A chapter boundary may start something new (`for`, `if`, `while`) but the script of the chapter before is still in the editor and still runs.


Dropped because they cannot be added to a chain without a rewrite: the Chapter 3 Charger and Gatekeeper (two enemies that fight back in the same lane as the dummies), Maze
Runner / Hide & Seek / Sentry / Patroller (walls turn the open hall into a corridor and change the frame), Math Dummy / Armored Dummy (a line limit or a bigger number replaces lines),
Twin Armor and Obstacle Course as they were (they moved dummies). Gear is still optional: every solution wins with the default build (`gear.test.ts`, which also runs them with the
medium chassis and each other part). Ids that changed meaning keep their name where the position in the chain is the same (`move-and-turn` is now the second dummy).

**Balance (rb24):** weapon, chassis and enemy numbers and the rules behind them are in `docs/robot-balance.md`; `balance.test.ts` fails when ranged out-damages melee, a part dominates another, a fight leaves the round window or enemy HP jumps. Cannon: power 1-2, recharge power + 1; medium chassis: 10 HP, turns slowly; Chapter 2 dummies 3 HP (loops of 3), big dummy 6; shield dummy 2, sniper 4, armored 3 (+ plates; was the regenerator 4).

## rb25: moving targets

More enemies is not a new idea, so the chain got mechanics where the script has to *look*, and the dummies stopped being 2 HP each.

**Engine** (`engine.ts`, tick-based, deterministic, no RNG; `EnemyDef` fields in `layout.ts`):

* (rb28: replaced) `patrol` is gone; a walker is an enemy `script` like `while True: forward() turn_right() turn_right()`. Its step comes **before** the attacks of the round, like the player's, so a script that looks and then fires misses in the round the walker drives off; walkers that are to be hit stand still for a few rounds (turns, `wait()`).
* (until rb29) `shieldCycle: { up, down }` - a shield that is down for `down` rounds, then up for `up` rounds, forever, with a rhythm of its own (independent of the patrol; choose periods that are not multiples of each other, or the two stay in step and the window never opens). While up it blocks every shot and is **not used up** (the part shield is). It shows in the arena as the normal shield bubble (`Frame.robots[].shieldUp`) and the script reads it with `enemy_shielded()` (already there since Chapter 3).
* `needs.noMiss` (`fight.ts`, verdict `robot.outcome.miss`) - every shot of the player must hit; a shot into the air or into a raised shield is a miss. This is what makes "stand still and shoot" and fixed counts lose: the blaster has no recharge, so without the rule spamming `fire()` would win by luck.

**Challenges** (end of Chapter 4, the hall of Break Out plus one more thing each; `content/chapter4.ts`):

| Id | New thing | Enemy | Script |
| --- | --- | --- | --- |
| `patroller` | walks down column 6 between rows 9 and 11 and back (4 rounds) | 2 HP | face east, `while shots < 2:` fire when `see() == "enemy"`, else `wait()` |
| `flicker` | the same walker with the player's shield, raised twice per stop (rb29, see Enemy code) | 2 HP | `if not enemy_shielded():` around the shot, else `wait()` |

The loop needs an `else: wait()`: a pass without an action is the "loop that never acts" error. An exactly tuned run of `fire()`/`wait()` can still win by luck of the phase (the game is deterministic); `moving-targets.test.ts` shows that one round more or less before it makes it miss. Tests: engine tests for the patrol path / `every` / blocked / dead / determinism in `engine.test.ts` (the shield cycle tests went with the cycle in rb29), the two challenges (path, shield visible in frames, sensor values, naive scripts fail, `noMiss`) in `moving-targets.test.ts`, chain and "previous solution loses" in `chain.test.ts` / `enemies.test.ts`.

**Hit points** (balance): Chapter 0 dummies are 2 / 1 / 3 / 1 / 2 (first lesson 1, second 2), Chapter 1 2 / 2+2 / 2+2+3 (rb31: the runner is a moving robot, 2 HP), Chapter 4 1 / 3 + plates (armored) / 3 / 2 (patroller); Chapter 2 stays at 3 (the loops are `range(3)`) and Chapter 3 at 1 / 2 / 4. `balance.test.ts` checks that the last challenge of Chapters 0, 1, 3, 4 has at most half of its enemies at exactly 2 HP and that every moving or shielded enemy has 2 HP.

Not built (ideas, same pattern): a gate that opens on a rhythm (needs a tile state in the frames and the canvas), an enemy that retreats when approached or turns to face you.

## rb26: few enemies, real situations, no padding

* **At most 3 enemies per challenge**, never "the last one plus one more dummy": a challenge that adds an enemy must also add a construct, a wall or an enemy behaviour (`chain.test.ts`). The chain may swap an enemy for another (`patroller`, `sniper`).
* **Mechanics early:** the wall in Chapter 0 (`tough-walker`: shots bounce, drive around), the patrol in Chapter 2 (`patrol-dummy`), a shield in Chapter 3 (`bubble`, raised every other round in its code) and a shooting enemy (`sniper`), patrol + shield together in Chapter 4 (`flicker`).
* **No required output, and no speech function (rb27):** the old speech/log function is removed completely (engine, host API, help, editor suggestions, the matching `needs` flags, the narration key prefix is now `narr.*`). Old saved scripts that call it fail with the ordinary unknown-name error (tested in `battle.test.ts`). `print()` still works and shows a bubble. Chapter 1 has three challenges without output (`two-steps`: `forward(2)`; `far-dummy` and `sign-dummy`: `d = distance()`, see *rb31*). The Chapter 4 countdown and the Chapter 1 counter are removed; `break-out` became the wait loop of `patroller`.
* **Review chapters removed** (Practice Field I, Exams, `final-exam`, the certificate): 13 challenges with 2 scripts. Old saves keep working (unknown ids are dropped). The Training Grounds were removed later.
* **HP bar:** the arena draws one segment per hit point (`art/arena.ts`, `hpSegments`), so a 1 HP and a 3 HP enemy look different (unit test in `art/arena.test.ts`, e2e in `robot-fight.spec.ts`).

## Training Grounds removed

The Training Grounds (random and daily fights, `training.ts`, the map button, the stats in the save) are gone. Old saves keep working: the `training` field is ignored.

## The duels (start of Chapter 1, rb30)

Played before this pass (save with Chapter 0 solved, phone 360x740): task 6 (`roamer`) was a counting puzzle whose 13-line enemy code
showed only 5 lines in the phone box (its stop-aim-fire part was below the fold) and was not needed to win; task 7 (`ring-search`) asked
for `if`, `see()`, `==` and a loop at once (none taught; Chapter 2 teaches `for`, Chapter 3 `if`); task 8 (`ring-shooter`) was already won
by the task 7 script; task 9 (`four-spots`) was won with ★★★ by the task 8 script (no new decision); and the loop script even won
`two-steps`, the first number task. **Removed:** `ring-search`, `ring-shooter`, `four-spots` (old saves drop the ids). The `variants`
field (several starts of one fight) stays in the engine; since rb31 `far-dummy` and `sign-dummy` use it.

Chapter 1 now opens with three duels in a 9x9 arena (robot at (4, 4) looking north). Every enemy shoots back, its code is at most 6 lines
and reading it tells the player *when* and *where* it fires. Then the number challenges follow as before (`two-steps` is `fresh`).

| Challenge | Enemy (code) | Rule | What the player decides |
|---|---|---|---|
| `roamer` "Schnell ziehen" / Quick Draw | 1 HP, from (1, 1): 3× `forward()`, `turn_right()`, `while True: fire()` | `noMiss` | fire in round 3 or 4 (`wait()` ×2-3); earlier misses, later it fires first (a hit, ★★); the Chapter 0 script drives into its line and is destroyed |
| `dodge` "Aus der Schusslinie" / Out of the Line | 3 HP guard at (4, 1), wall at (3, 1): `wait()` `wait()` `while True: fire()` | `maxDamage: 0` | a shoot-out costs a hit; leave its line (the step comes before its first shot), go up column 5, fire from the side (`fresh`: new idea) |
| `turner` "Dreher" / Turner | the same guard plus `turn_right()` in its loop: fires S in round 3, W 5, N 7, E 9, S 11 ... | `maxDamage: 0` | the old way is hit by the shot to the east in round 9: wait below its row (4× `wait()`), or step out and back into its line while it looks away (9 lines) |

* `maxDamage: 0` has its own verdict (`robot.outcome.hit`); the `noMiss` verdict no longer starts with "Gewonnen, aber".
* Timed scripts count rounds: with the slow-turning medium chassis `turner` needs 2 waits instead of 4 (`gear.test.ts` / `balance.test.ts`
  use `timedFor`); the guard waits two rounds so that `dodge` works with every build.
* Tests: `chapters.test.ts` (*Chapter 1: the duels*), e2e `the duels after Chapter 0` (`robot-fight.spec.ts`).

## rb31: distance() pays off (several starts)

Played before this pass (phone 360x740, save up to `two-steps`): in `far-dummy` the hard-coded `forward(4)` won with ★★★ like
`forward(d - 1)`, and so did firing without driving at all (the far dummy was in blaster range, 5); in `sign-dummy` the hard-coded
`forward(4)` ... `forward(3)` script won ★★★ with *fewer* lines than the `distance()` solution, and its second `forward(d - 1)` was
not needed either (the right dummy was in range). Nothing in the fight ever changed, so a counted number was always as good as a measured one.

**Mechanic change: several starts.** A challenge with `variants` is one fight played from several starts (same script, same enemies,
the enemies placed anew). `fightEnemy` returns every start (`starts`) and the deciding one (`shown`: the first lost, else the last);
the star damage is the worst of the played starts. On the task page a pill row **Start 1 2 3** sits under the task line: before the
fight a tap shows that start on the arena (and Gegner-Code uses it); the fight plays the starts one after the other (1 s between) up to the
first lost one, marks each ✓ / ✗ and outlines the one on the arena; skipping jumps to the deciding start; after the verdict a played start
can be watched again. The verdict names the start (`Start 2 von 3: ...` / `Alle 3 Starts geschafft.`), and a loss after a won start adds
"Davor hat es gepasst. Hier stehen die Gegner anders: eine feste Zahl passt nur zu einem Start." (`robot.starts.*`). Only Chapter 1 uses it.

**Runaway** (`far-dummy`, was "Fernattrappe"): behind the near dummy stands a robot (2 HP, looking away) whose row differs per start
(rows 3, 2, 4). Its code: `wait()` ×3, `turn_right()`, `forward()` ×2: it turns in the round the near dummy falls and drives off to the
right, out of the robot's column. So the row is known only by measuring right then (`d = distance()`), and `d` still holds it after the
runner has gone: `forward(d)`, `turn_right()`, `fire()` ×2. `noMiss` makes blind shots at every row lose. **Far Right** (`sign-dummy`):
a 3 HP dummy on the right of row 7 (where the near dummy fell); the same `d` brings the robot back (`turn_right()`, `forward(d)`,
`turn_left()`, `fire()` ×3). A fixed number wins exactly one start (`chapters.test.ts`, *Chapter 1: distance() pays off*; e2e in
`robot-fight.spec.ts`). Known loophole: on the way back, `forward(9)` to the bottom edge plus `backward(2)` also works, but costs a line (★★).

## Enemy code (rb28: enemies are robots like the player)

Every enemy is a robot like the player's (`web/src/robot/enemy-script.ts`):

* **Same parts, same functions.** `enemyBuild()` gives it the player's start robot (light chassis, wheels, blaster, eyes; more gear = medium
  chassis). Its script gets exactly the functions those parts give the player. There are no enemy-only functions any more (`walk()`,
  `player_in_line()`, `shoot_player()` and the `stride` intent that took a step after the round's attacks are gone), and no `patrol` / `aim`
  shorthand: a challenge writes the enemy's `script` itself. A blaster enemy hits only what is straight ahead, like the player's.
* **Code does not repeat on its own.** An enemy's script runs once from top to bottom; one that keeps acting says `while True:`.
* **No code = a dummy.** An enemy without `script` has no brain, stands still, and the **Gegner-Code** button is not shown when no enemy of the
  challenge (or of its starts) has code (`views/robot.ts`, `enemyHasCode`).
* **Readable.** An enemy's script uses only what the player has written in a solution by that challenge. Exceptions (rb29): `while True:`,
  `turn_left()` (obvious next to `turn_right()`) and `shield.activate()` (Bubble and Flicker: shield use is new to the player there, the
  task text names the shield). Tested in `enemy-script.test.ts`. On a mirrored map `turn_/see_left` and `_right` swap.
* **No enemy-only properties (rb29).** `regen` and `shieldCycle` are gone from engine, layout and content. A shield enemy carries the
  player's shield part (`gear: ['blaster', 'shield']`, light chassis) and raises it in its script with the part's real 2-round recharge;
  an enemy whose `gear` has `plates` gets armor plates like the player (`layout.ts`). The Regenerator became **Armored** (`armored`):
  a 3 HP dummy with plates (the first 5 hits only dent them, 8 shots in all), so `while alive(): fire()` still beats counting.

| Challenge | Enemy code |
|---|---|
| `first-contact`, `side-dummy`, `move-and-turn` | none (dummies) |
| `circle-dummy` (first enemy with code) | `while True:` `forward()` `turn_right()` |
| `tough-walker` | `while True:` `forward()` `turn_right()` `turn_right()` |
| `roamer` | 3× `forward()`, `turn_right()`, `while True:` `fire()` (rb30: was a 13-line quarter of the ring) |
| `dodge` | `wait()` `wait()` `while True:` `fire()` |
| `turner` | the same with `turn_right()` after the shot |
| `far-dummy`, `sign-dummy` (runner) | `wait()` `wait()` `wait()` `turn_right()` `forward()` `forward()` (rb31; runs once, then stands) |
| `patrol-dummy` .. `dummy-army` | `while True:` `forward()` `turn_right()` `turn_right()` (rows 4-5) |
| `bubble`, `sniper` (shield robot) | `while True:` `shield.activate()` `wait()` (shield up every other round) |
| `sniper` | `while True:` `fire()` |
| `patroller` | `while True:` `forward()` `turn_right()` `turn_right()` `wait()` (rows 10-11, stands 3 rounds in the robot's row) |
| `flicker` | `while True:` `forward()` `shield.activate()` `turn_right()` `turn_right()` `shield.activate()` `wait()` `wait()` (stands 7 rounds, shield up in the 2nd and 5th) |
| `armored` .. `flicker` (plated robot) | none (dummy with `gear: ['blaster', 'plates']`) |

**Feel changes**: a walker now moves *before* the round's shots (like the player), so a shot in the round it drives off misses; walkers that must
be hit pause (turning takes a round, `wait()`). (The rb29 ring enemies are replaced by the rb30 duels, see above.) The flicker stands 7
rounds instead of 3 (its fight is a few rounds longer, 23); in `patroller` two blind shots timed to the round can win. Turning enemies take a round per turn, so circles and patrols are slower (circle 8 rounds instead of 4).

On the task page the **Gegner-Code** button swaps the listing (and the line-by-line steps) from the player's code to one enemy's code, enemy by enemy,
and back. The enemy shown is outlined in the arena, and its calls and move ghost are drawn over it (`DrawExtras.watched`; before rb28 they always sat over the player). Before the first fight a fight with the current script is made only for looking; nothing counts.
