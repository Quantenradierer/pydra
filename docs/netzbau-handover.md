# Handover: "Netzbau" (network game prototype)

Status 2026-11-19: the user played the prototype and said **"The networking game is good."** It is the first of 13+ game attempts in Pydra the user has accepted. Nothing of it is in the app yet; it is a throwaway single HTML file.

## Where it is

- `prototypes/netzbau/index.html`: the current version (single file, inline CSS/JS, about 520 lines, no external requests). Open it in a browser. `?speed=4` runs the simulation faster for testing.
- `prototypes/netzbau/index-before-start-pass.html` and `index-v1.html`: older versions, for comparison only.
- `prototypes/netzbau/shot-*.png`: screenshots made by agents.
- These files are untracked; the repo is clean otherwise (main at 20333db, not pushed).

## The game

Phone portrait (390×844), tap only, German, dark and light mode, reduced motion respected. Genre: network building in the spirit of minimalist transit builders; it must stay original (genre and mechanics only, no names, art or look of any existing game).

- Houses appear on the map and want to go online. Tap a house, then the data centre (or another online house) to lay a cable. A cable has a limited reach.
- **Houses pass data on**: a house out of the data centre's reach can be connected through a house that is already online. This is the core lesson (relaying/routing).
- Online houses earn "Daten" (the score, with "+1" floats). Houses waiting too long drain a ring; when it runs out a life is lost (3 lives).
- An excavator ("Bagger") warns about 7 s ahead with a "!" and cuts a cable. Houses with a second path stay online (redundancy); lost houses are labelled. A mesh scores about 2.5 to 4 times a tree in bot runs.
- Cables can be removed. Thick cables / congestion exist in the code.

**Opening (first-seconds pass):** the first cable is guided; then a second house appears out of the data centre's reach but within reach of house 1, with a pulsing target and dashed line. Its ring doesn't drain during the guide. Hints: "Neues Haus! Tippe es an." → "Das Rechenzentrum ist zu weit. Tippe das erste Haus an." → green banner "Häuser leiten Daten weiter!". The first excavator comes 18 s later at the earliest.

**Known weak points (from the agent that made the opening, not confirmed by the user):**
- The third house is unguided; a player who does nothing loses a life at about 20 s.
- Data packets are nearly invisible in light mode.
- Thick cables, removing cables and the second path against the excavator are taught only by text.

## The user's working rules (important)

- **The first seconds decide.** All earlier games failed in the very first seconds and actions. Every change must keep the opening clear and fun.
- **Prototype first, user plays, then build.** Never judge fun from screenshots. Say plainly what you played yourself and what you didn't.
- **Builds go to Opus agents.** For open-ended tasks ("make it more fun", "better UX") give the agent only goal and constraints, **no idea lists**; the agent plays first and decides itself. "More fun" means bold, game-level changes, not polish.
- Keep agents token-lean: Playwright at deviceScaleFactor 1, few screenshots.
- Commit or push only when the user asks.

## If it becomes an Advent door

The Advent calendar framework is in the repo but has no built door:

- `web/src/advent/door.ts`: a door is story → steps → "Wo gibt es das heute?" → Auflösung. A `play` step mounts a widget (`mount(ctx)` returns `{ root, showHelp?, dispose? }`) and calls `ctx.done()` when the player made it; `ctx.reducedMotion` is passed in. Three help levels ("Rat des Hofgelehrten").
- `web/src/advent/doors/index.ts`: `DOORS = {}` (empty).
- `web/src/advent/calendar.ts`: `DAY_TO_DOOR`, day 1 is `'T4'` (provisional). Every open day currently shows "wird noch gebaut".
- `web/src/views/advent.ts`: plays a door in the shared frame.
- The earlier door "Der Geldwechsler" (commits 66fc152…0cf5191, reverted in 20333db) shows how a door with logic, view, tests, e2e and a `docs/*.md` was wired in; use it as a wiring reference only.

The door frame is medieval-themed (Hofgelehrter, etc.); whether Netzbau fits that theme, stays standalone, or gets its own place in the app is **not decided**.

## Next step

Ask the user what they want next (e.g. more play-testing and changes on the prototype, or building it into the app, and where). Don't start a build on your own.
