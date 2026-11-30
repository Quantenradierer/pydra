# Advent door 3: Geheimbotschaft knacken (GB)

A code-breaking game: the player intercepts the rival treasure hunters' secret messages and cracks them by counting
signs (frequency analysis). Five messages: a shift (Caesar), two substitutions, a repeating three-key shift
(Vigenère, cracked by colouring every 3rd letter), and finally the player picks a lock for their own message and
watches the gang try to crack it, until the never-repeating key (one-time pad) holds.

It is the port of the accepted prototype `prototypes/geheimbotschaft/index.html` (not `index-v1..v3`).

## Code

| File | What |
| --- | --- |
| `web/src/advent/geheimbotschaft/door.ts` | The door (`geheimbotschaftDoor`, id `GB`): story, one `play` step, Auflösung |
| `web/src/advent/geheimbotschaft/game.ts` | `startGame(stage)`: the prototype's script, ported almost line by line to TypeScript |
| `web/src/advent-geheimbotschaft.css` | The prototype's CSS, scoped under `.advent-stage .advent-geheimbotschaft` |
| `e2e/advent-geheimbotschaft.spec.ts` | Opens door 3, cracks Botschaft 1 (wrong letter, then E), checks that ✕ goes back to the calendar |

The play step opens the game full screen via `fullscreenGame` (`web/src/advent/stage.ts`).

## Differences to the prototype

- The DOM is built inside the stage host; the prototype's `#app` is `.gb-app` and every id is prefixed `gb-`
  (`#gb-hint`, `#gb-card`, …). The `$()` helper rewrites `#x` to `#gb-x`, so the code reads as before.
- CSS: `:root` variables and the dark-mode block sit on `.advent-geheimbotschaft`; `html,body` rules on the root;
  `#app` height is `100%` instead of `100dvh`; selectors carry `.advent-stage .advent-geheimbotschaft` in front so
  they beat the app's global `button` styles (min-height, border, hover border colour). The button reset skips the
  stage's exit button and also resets `min-height` and `border-radius` (the app sets them). Keyframes are renamed
  `gb-pop`, `gb-fl`, `gb-kp`, `gb-pu` so they cannot clash with other doors.
- The stage's exit button (✕) sits at the right end of the top bar, 32 px tall with
  negative vertical margins, so the top bar keeps its 32 px height.
- Always starts at Botschaft 1; the `?level=` knob is gone.
- The end card "Sicher!" is not shown in the game: its text goes to `stage.end()`, onto the door's one final page,
  whose "Noch mal" replaces "Noch mal von vorn".
- `dispose()` clears all pending timers and removes the `window.__geheim` test hook (kept for the bot).
- The crack reveal (new, after playtest feedback "one letter solves everything at once, looks weird"): wherever one
  action fills in many letters, they no longer just flip in; they roll into place word by word through the message
  (`reveal()` in `game.ts`, classes `.cell.roll` / `.cell.land`). In shift-based cracks every letter counts back
  through the alphabet from its secret sign to its letter (Botschaft 1: d, c, b, a), so the player sees the same shift
  on every letter; otherwise letters roll through random letters. A whole message takes about 2 s. Input is blocked
  while it plays (`anim`), and the result (hint, green words, "Geknackt!", the card) only comes when the last letter
  has landed. Used for: Botschaft 1 (right and wrong shift), Botschaft 4 per colour (right and wrong), the rest of
  Botschaft 2/3 at "Den Rest liest du jetzt von selbst!", and the gang's "Lesbar!" steps in Botschaft 5 (the hint
  shows only the question while the letters roll). Single-sign picks and word chips keep the quick flip. With reduced
  motion everything is instant as before.
- No `pause`/`resume`: the game only runs short timed sequences (card delays, the gang's narration in Botschaft 5),
  which simply finish while the stage is closed.

## Testing

- Unit: none of its own (the game has no separate logic module; it is the prototype's script).
- e2e: `e2e/advent-geheimbotschaft.spec.ts` (phone viewport, `?heute=2026-12-24`, day 3).
- Manual: `/?heute=2026-12-03#/advent`, door 3, "Los geht’s".
