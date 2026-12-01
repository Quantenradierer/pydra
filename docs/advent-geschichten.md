# Advent doors: the Geschichten ("man in the middle" stories)

Seven Advent doors share one game engine. In every story you sit in the line between two people, read along,
change, drop or forge their messages, and learn one security idea per stage (five stages per story).

| Day | Door | Story id | Export | Story |
| --- | ---- | -------- | ------ | ----- |
| 2 | `LW` | `los` | `losDoor` | Das Losungswort (replay, challenge-response, relay, predictable nonce) |
| 6 | `GM` | `mask` | `maskDoor` | Die Goldmaske (Kerckhoffs, key chain, forging, MAC with a leaked key) |
| 9 | `LT` | `turm` | `turmDoor` | Der Leuchtturm (one-time pad reuse, double shift, downgrade, timing side channel, forward secrecy) |
| 11 | `PK` | `post` | `postDoor` | Die Postkarten (brute force, frequency analysis, known plaintext, metadata) |
| 15 | `KA` | `anz` | `anzDoor` | Die Kleinanzeigen (steganography, book code, hash guessing, secret sharing, reflection) |
| 18 | `FA` | `fass` | `fassDoor` | Die Fässer (malleability, checksum vs. MAC, ECB, unsealed address, dropping) |
| 21 | `UE` | `hand` | `handDoor` | Die Übergabe, part 2 of Die Goldmaske (MITM key exchange, safety numbers, replay, padding, guessable password) |

Ported from `prototypes/mitm/geschichten.html` (the accepted version; `-v1..v6` and `index*.html` are older).

## Code

- `web/src/advent/geschichten/engine.ts`: the prototype's first `<script>` (bubbles, the flying envelope, the
  panel, `pick`/`waitK`, clue words, cards, stage flow) plus `mountGeschichte(stage, id, story)`.
- One file per story: `post.ts`, `fass.ts`, `turm.ts`, `los.ts`, `anz.ts`, `mask.ts`, `hand.ts`;
  `maske-shared.ts` holds what Goldmaske and Übergabe share (keys, seals, `editMsg`, `rewrite`).
- `doors.ts`: the seven `Door`s (story, one `play` step, Auflösung).
- `web/src/advent-geschichten.css`: the prototype's CSS, scoped under `.advent-geschichten`.
- `e2e/advent-geschichten.spec.ts`: one test per door (open, intro card, first action of stage 1).

The engine keeps the prototype's globals as module state (one stage is open at a time). `mountGeschichte` resets it;
`dispose` bumps `RUN`, clears every timeout and the idle interval, and removes the click listener (on the host).
All timeouts go through one `timer()` helper so they can be cleared and held while the stage is closed.

## Differences to the prototype

- The top bar's "Geschichten" button (story picker) is replaced by the stage's exit button (✕),
  sized to the old button's 30 px height. The picker, its link to `index.html`, `?st=` and the boot script are gone.
- The last card ("Fall gelöst!") is not shown in the game: its text (result, lesson, talk) goes to
  `stage.end()`, onto the door's one final page; its "Noch mal" replaces "Nochmal spielen" and "Andere Geschichte".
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
- The cipher reveal (new, after playtest feedback "the encryption instantly decrypts", same idea as door 3's
  roll-in): `roll()` in `geschichten/roll.ts` turns a message's letters in place, word by word, instead of swapping
  the whole text. `'back'` counts each letter back through the alphabet to its plain letter (a shift of 4 shows four
  steps; a key word like UHR shows each letter its own distance; long shifts are sampled to at most 8 steps),
  `'fwd'` counts forward (encrypting again), `'flip'` turns each letter in one step (A↔Z), `'swap'` reverses the
  text by swapping the outer letters first. Turning letters are purple on the key colour, landed letters dark and
  bold; then the bubble switches to the normal words and its tag ("mit Schlüssel 4 gelesen") comes. The story's
  `await` waits for it, so reading time starts after the reveal and no question comes while the text is unreadable
  (taps outside a `waitK` are ignored anyway). About 1–2 s per message. Reduced motion: no letter steps, the words
  turn one after another (≤ 0.7 s), so there is still a before → after.
  Used for: Goldmaske/Übergabe (`maske-shared.ts`: `openMsg()` for every message a held key opens, including
  `past` messages at a chapter start and messages opened by a newly tapped key, one after another, scrolled into
  view; `lock()` for re-encrypting after `editMsg`/`rewrite`), Goldmaske stage 1 (a known trick reads a message
  with its own movement; every trick try in `crack()` plays on both messages at once, a wrong one ends in salad,
  then snaps back to the cipher), Übergabe stage 5 (each password try counts back by that word's number, the seal
  verdict comes after), Postkarten (Bruno's reply with 7, the UHR cards, the wrong and right weekday words),
  Leuchtturm (Greta's reply, the KRAKE recordings and the last light). The player's own dials (Postkarten,
  Leuchtturm) and the letter-by-letter substitution already were a visible process and stay as they were.
- The key does not stop the talk (Goldmaske stage 2, after playtest feedback): `offerKey()` marks the purple
  number and returns at once; while it waits untapped, the next scripted messages still come, 4 s later than
  normal each (`SLOW` in `km()`), and stay locked ("verschlüsselt, Schlüssel ?"). A tap puts the key on the ring and
  opens every message locked with it, one after another. `untilKey()` stops the story before anything that needs
  the opened text (the questions, and the next key, which hides inside a message locked with this one); if the key
  is still untapped there, the hint says so and the log scrolls back to the key. Übergabe has no such key wait (its
  waits are decisions), so it is unchanged there.

## Testing

- Typecheck: `npx tsc -p web` and `npx tsc -p e2e`.
- e2e: `npm run test:e2e` (runs `e2e/advent-geschichten.spec.ts` with the others).
- Full playthrough: a scratch Playwright bot played all seven doors at `?speed=6` with the correct moves, through
  every stage, the final card's "Weiter" and the Auflösung, with no page errors.
