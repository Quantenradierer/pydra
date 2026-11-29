# Advent door 3: Geheimbotschaft knacken (GB)

A code-breaking game: the player intercepts the rival treasure hunters' secret messages and cracks them by counting
signs (frequency analysis). Five messages: a shift (Caesar), two substitutions, a repeating three-key shift
(Vigenère, cracked by colouring every 3rd letter), and finally the player picks a lock for their own message and
watches the gang try to crack it, until the never-repeating key (one-time pad) holds.

It is the port of the accepted prototype `prototypes/geheimbotschaft/index.html` (not `index-v1..v3`).

## Code

| File | What |
| --- | --- |
| `web/src/advent/geheimbotschaft/door.ts` | The door (`geheimbotschaftDoor`, id `GB`): story, one `play` step, "Wo gibt es das heute?", Auflösung |
| `web/src/advent/geheimbotschaft/game.ts` | `startGame(stage)`: the prototype's script, ported almost line by line to TypeScript |
| `web/src/advent-geheimbotschaft.css` | The prototype's CSS, scoped under `.advent-stage .advent-geheimbotschaft` |
| `e2e/advent-geheimbotschaft.spec.ts` | Opens door 3, cracks Botschaft 1 (wrong letter, then E), checks ✕ / "Weiterspielen" |

The play step opens the game full screen via `fullscreenGame` (`web/src/advent/stage.ts`).

## Differences to the prototype

- The DOM is built inside the stage host; the prototype's `#app` is `.gb-app` and every id is prefixed `gb-`
  (`#gb-hint`, `#gb-card`, …). The `$()` helper rewrites `#x` to `#gb-x`, so the code reads as before.
- CSS: `:root` variables and the dark-mode block sit on `.advent-geheimbotschaft`; `html,body` rules on the root;
  `#app` height is `100%` instead of `100dvh`; selectors carry `.advent-stage .advent-geheimbotschaft` in front so
  they beat the app's global `button` styles (min-height, border, hover border colour). The button reset skips the
  stage's exit button and also resets `min-height` and `border-radius` (the app sets them). Keyframes are renamed
  `gb-pop`, `gb-fl`, `gb-kp`, `gb-pu` so they cannot clash with other doors.
- The stage's exit button (✕, later the green "Weiter") sits at the right end of the top bar, 32 px tall with
  negative vertical margins, so the top bar keeps its 32 px height.
- Always starts at Botschaft 1; the `?level=` knob is gone.
- The end card "Sicher!" calls `stage.finish()` when it appears and has a second button "Weiter" (`stage.nextButton`)
  next to "Noch mal von vorn"; on that card both buttons get 4 px side margins so they stay centred when they wrap.
- `card()` takes an optional extra button (used only for the end card) and removes it again for the next card.
- `dispose()` clears all pending timers and removes the `window.__geheim` test hook (kept for the bot).
- No `pause`/`resume`: the game only runs short timed sequences (card delays, the gang's narration in Botschaft 5),
  which simply finish while the stage is closed.

## Testing

- Unit: none of its own (the game has no separate logic module; it is the prototype's script).
- e2e: `e2e/advent-geheimbotschaft.spec.ts` (phone viewport, `?heute=2026-12-24`, day 3).
- Manual: `/?heute=2026-12-03#/advent`, door 3, "Los geht’s".
