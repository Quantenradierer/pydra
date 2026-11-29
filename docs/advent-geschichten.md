# Advent doors: the Geschichten ("man in the middle" stories)

Seven Advent doors share one game engine. In every story you sit in the line between two people, read along,
change, drop or forge their messages, and learn one security idea per stage (five stages per story).

| Day | Door | Story id | Export | Story |
| --- | ---- | -------- | ------ | ----- |
| 2 | `PK` | `post` | `postDoor` | Die Postkarten (brute force, frequency analysis, known plaintext, metadata) |
| 6 | `FA` | `fass` | `fassDoor` | Die Fässer (malleability, checksum vs. MAC, ECB, unsealed address, dropping) |
| 9 | `LT` | `turm` | `turmDoor` | Der Leuchtturm (one-time pad reuse, double shift, downgrade, timing side channel, forward secrecy) |
| 11 | `LW` | `los` | `losDoor` | Das Losungswort (replay, challenge-response, relay, predictable nonce) |
| 15 | `KA` | `anz` | `anzDoor` | Die Kleinanzeigen (steganography, book code, hash guessing, secret sharing, reflection) |
| 18 | `GM` | `mask` | `maskDoor` | Die Goldmaske (Kerckhoffs, key chain, forging, MAC with a leaked key) |
| 21 | `UE` | `hand` | `handDoor` | Die Übergabe, part 2 of Die Goldmaske (MITM key exchange, safety numbers, replay, padding, guessable password) |

Ported from `prototypes/mitm/geschichten.html` (the accepted version; `-v1..v6` and `index*.html` are older).

## Code

- `web/src/advent/geschichten/engine.ts`: the prototype's first `<script>` (bubbles, the flying envelope, the
  panel, `pick`/`waitK`, clue words, cards, stage flow) plus `mountGeschichte(stage, id, story)`.
- One file per story: `post.ts`, `fass.ts`, `turm.ts`, `los.ts`, `anz.ts`, `mask.ts`, `hand.ts`;
  `maske-shared.ts` holds what Goldmaske and Übergabe share (keys, seals, `editMsg`, `rewrite`).
- `doors.ts`: the seven `Door`s (story, one `play` step, "Wo gibt es das heute?", Auflösung).
- `web/src/advent-geschichten.css`: the prototype's CSS, scoped under `.advent-geschichten`.
- `e2e/advent-geschichten.spec.ts`: one test per door (open, intro card, first action of stage 1).

The engine keeps the prototype's globals as module state (one stage is open at a time). `mountGeschichte` resets it;
`dispose` bumps `RUN`, clears every timeout and the idle interval, and removes the click listener (on the host).
All timeouts go through one `timer()` helper so they can be cleared and held while the stage is closed.

## Differences to the prototype

- The top bar's "Geschichten" button (story picker) is replaced by the stage's exit button (✕, later "Weiter"),
  sized to the old button's 30 px height. The picker, its link to `index.html`, `?st=` and the boot script are gone.
- The last card ("Fall gelöst!") calls `stage.finish()` when it appears; its first button is "Weiter"
  (`stage.next()`, testid `stage-next`) instead of "Andere Geschichte". "Nochmal spielen" stays.
- DOM ids are prefixed `gs-` (`#gs-log`, `#gs-hint`, …; the trucks are `#gs-tJ`/`#gs-tR`), because the app
  already has an `#app`. Keyframes are prefixed `gs-` (they are global in CSS).
- CSS: `:root`/`html,body` rules sit on the root class; `#app` has `height:100%` instead of `100dvh`. The app's
  global `button`/`h2` styles are reverted inside the root (low-specificity `:where()` rule), so the prototype's
  rules land on browser defaults as before. `.envl .meta` gets `display:block` because the app has a global
  `.meta` flex rule. The app's desktop-only `button:hover` border colour still applies (phones are unaffected).
- `RM` comes from `stage.reducedMotion` (the same media query). `?speed=` is kept (tests use it);
  `window.__g` is kept (bot hook) and removed on dispose.
- `pause()`/`resume()`: while the stage is closed, timeouts that fire are held and run on resume, so a story does
  not play on unseen. The prototype had no such case.
- `waitK`'s unused timeout argument is dropped; `pick`'s `o.ms` likewise. No story used them.

## Testing

- Typecheck: `npx tsc -p web` and `npx tsc -p e2e`.
- e2e: `npm run test:e2e` (runs `e2e/advent-geschichten.spec.ts` with the others).
- Full playthrough: a scratch Playwright bot played all seven doors at `?speed=6` with the correct moves, through
  every stage, the final card's "Weiter", the today question and the Auflösung, with no page errors.
