# Advent door RS: Router-Schalter

Door 4 of the advent calendar (`RS`). The player is the router of a house: network packets arrive as cards and go to
the right device window (Day 1) or get stamped Wohnhaus / Büro / Internet / Verwerfen (Days 2 and 3). The story
thread is Oma's 80th birthday surprise. The door frame shows story → the game (full screen) → "Wo gibt es das heute?"
→ Auflösung (router, IP address, private network 192.168).

## Code
- `web/src/advent/router/door.ts`: the door (texts, one `play` step via `fullscreenGame(ctx, 'advent-router', …)`).
- `web/src/advent/router/game.ts`: the game, a near line-by-line TypeScript port of `prototypes/router/index.html`.
- `web/src/advent-router.css`: the prototype's CSS, scoped under `.advent-router`.
- `e2e/advent-router.spec.ts`: opens the door, starts Day 1, delivers the first packet, leaves and resumes.

## Flow
Start screen → memo Day 1 → Day 1 (19 scripted cards) → summary (here `stage.finish()` is called: the door may go on)
→ memo/shift/summary Days 2 and 3 (optional play-on) → end screen "Samstag, 15 Uhr" with "Nochmal spielen" and
`stage.nextButton('Weiter')`.

## Differences to the prototype
- DOM lives in the stage host (`.rs-app` inside `.advent-router`); `document.querySelector` queries the host.
- Ids carry the prefix `rs-` (`#rs-top`, `#rs-pc`, `#rs-w-papa`, …), keyframes too (`rs-pop`, …), to avoid clashes.
- `:root` variables and the dark `@media` sit on `.advent-router`; `html,body` rules on the root; `#app` height
  100dvh → 100%. Extra reset rules undo the app's global `button`, `h1/h2` line-height, `.stats` colour and `.info`
  (absolute positioning, which would hit the Day-2 buffer slip) styles, and keep `.win`'s border on hover.
- Reduced motion comes from `stage.reducedMotion` (the frame's matchMedia) instead of the prototype's own matchMedia.
- The stage's exit button: in the top bar on the shift screens (right of the score, in a `.rs-right` wrapper, shrunk
  to 30px so the bar keeps its height); on start, memo, summary and end screens in the top right corner (absolute,
  10px from the edges), where the vertically centred content leaves room.
- `stage.finish()` on every summary (first time = Day 1); end screen gets a "Weiter" (`.big` look) next to
  "Nochmal spielen", both in a centred wrapping row.
- All timeouts are tracked and cleared in `dispose`; `pause`/`resume` stop and restart the real-time loop of Days 2/3.
- `window.__game` and `window.__speed` are kept as test hooks (`__game` is removed on dispose).

## Testing
- Unit: none of its own (the calendar test checks the door is complete).
- e2e: `e2e/advent-router.spec.ts` (Pixel 7). Run against a dev server with a scratch config.
- Manual: `/?heute=2026-12-24#/advent` → door 4 → "Los geht’s".
