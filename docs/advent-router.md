# Advent door RS: Router-Schalter

Door 4 of the advent calendar (`RS`). The player is the router of a house: network packets arrive as cards and go to
the right device window or the Internet strip. Days 2 and 3 use the same houses and add a "✖ Verwerfen" bin beside
the Internet strip. The story
thread is Oma's 80th birthday surprise. The door frame shows story → the game (full screen) →
→ Auflösung (router, IP address, private network 192.168).

## Code
- `web/src/advent/router/door.ts`: the door (texts, one `play` step via `fullscreenGame(ctx, 'advent-router', …)`).
- `web/src/advent/router/game.ts`: the game, a near line-by-line TypeScript port of `prototypes/router/index.html`.
- `web/src/advent-router.css`: the prototype's CSS, scoped under `.advent-router`.
- `e2e/advent-router.spec.ts`: opens the door, starts Day 1, delivers the first packet, leaves; jumps to Day 2
  (`__game.memo(2)`) and checks the Day-1 layout with the bin.

## Flow
Start screen → memo Day 1 → Day 1 (19 scripted cards) → summary
→ memo/shift/summary Days 2 and 3 (optional play-on, 20 cards each) → end "Samstag, 15 Uhr", which goes to
`stage.end()`: the door's one final page (the door counts as played only there, after Day 3).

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
- The end screen is not shown in the game: its text goes to `stage.end()`; the final page's "Noch mal" replaces
  "Nochmal spielen".
- All timeouts are tracked and cleared in `dispose`. No `pause`/`resume`: nothing runs without a tap.
- `window.__game` is the test hook (`cur1`, `curN`, `why`, `memo`; removed on dispose).

## Days 2 and 3 (reworked, no longer as in the prototype)
- Same screen as Day 1 (`worldHtml`, `bind1`, `revealFly`, `routeRule`, `slip1`, `bubble`, `chat1` are shared): one
  card at a time, tap a window, the Internet strip or the bin (`#rs-bin`, right of the strip). No queue, no buffer,
  no real-time loop. The party board is replaced by the drop rules (`#rs-drules`), the chat shows the story packets.
- `buildDeckN(day)`: the day's `STORY` rows at their times, each `BURSTS` entry as ceil(n/2) fridge-bot cards, the
  rest `makePacket(day)` fillers spread over the evening. Each card carries its clock time, so Day 3's 20:00 rule
  (`why`) moves with the cards. Packets are made when they reach the desk (Day 2's "Das war nicht Oma!" reads
  `fakeThrough`).
- The card shows "kam durch 🏠/🏢/🌐" next to the sender (needed for the fake-Oma rule); local receivers are hidden
  until the tap as on Day 1, Internet receivers (Supermarkt vs ❓ unbekannt) are shown. The first card of each drop
  reason carries a hint line.

## Testing
- Unit: none of its own (the calendar test checks the door is complete).
- e2e: `e2e/advent-router.spec.ts` (Pixel 7). Run against a dev server with a scratch config.
- Manual: `/?heute=2026-12-24#/advent` → door 4 → "Los geht’s".
