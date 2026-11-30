/**
 * A full-screen stage for a door whose game is a self-contained phone game (Netzbau, the Geschichten, the
 * Geheimbotschaft, the Router). Such a game was made for the whole phone screen, so it does not play inside the door
 * frame's column: the play step's widget opens it over the frame, at once, the way the game starts on its own.
 *
 * The game gets a host element that fills the screen, an exit button to put in its own top bar, and one call:
 * `end(summary)` when the game reached its end: the stage closes and the door's final page shows the summary (the
 * game shows no end card of its own). The exit button leaves the door and goes straight back to the calendar.
 */
import { h } from '../dom.ts';
import type { EndSummary, PlayContext, PlayWidget } from './door.ts';

export interface Stage {
  /** Fills the screen while the game is open; the game puts its DOM in here. */
  host: HTMLElement;
  /** Leaves the game and the door, back to the calendar. Put it in the game's top bar. */
  exitButton: HTMLButtonElement;
  /** The game reached its end: the stage closes and the door's final page shows `summary`. Calling it again does nothing. */
  end(summary?: EndSummary): void;
  reducedMotion: boolean;
}

export interface StageGame {
  dispose(): void;
  /** The stage was closed: hold still (a game running in real time). */
  pause?(): void;
  /** The stage was opened again. */
  resume?(): void;
}

/** A play widget that opens `start` full-screen; `cls` is the game's root class (its CSS is scoped to it). */
export function fullscreenGame(ctx: PlayContext, cls: string, start: (stage: Stage) => StageGame): PlayWidget {
  const host = h('div', { class: `advent-stage-game ${cls}` });
  const exitButton = h('button', { type: 'button', class: 'advent-stage-exit', 'data-testid': 'stage-exit', 'aria-label': 'Spiel verlassen', title: 'Spiel verlassen' }, '✕');
  const layer = h('div', { class: 'advent-stage', 'data-testid': 'stage', role: 'dialog', 'aria-modal': 'true', tabindex: -1 }, host);
  const root = h('div', { class: 'advent-stage-slot', 'data-testid': 'stage-slot' }, layer);

  let finished = false;
  let open = false;
  let game: StageGame | undefined;

  const lockPage = (on: boolean) => document.documentElement.classList.toggle('advent-stage-open', on);
  const show = () => {
    open = true;
    layer.hidden = false;
    root.classList.add('playing');
    lockPage(true);
    // At mount the layer is not in the page yet; the frame focuses its heading first.
    setTimeout(() => open && layer.isConnected && layer.focus({ preventScroll: true }));
  };
  const close = () => {
    if (!open) return;
    open = false;
    layer.hidden = true;
    root.classList.remove('playing');
    lockPage(false);
  };

  const stage: Stage = {
    host,
    exitButton,
    reducedMotion: ctx.reducedMotion,
    end(summary) {
      if (finished) return;
      finished = true;
      close();
      ctx.end(summary);
    },
  };

  exitButton.addEventListener('click', () => {
    close();
    ctx.leave();
  });
  layer.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') exitButton.click();
  });

  show();
  game = start(stage);
  return {
    root,
    dispose() {
      close();
      game?.dispose();
    },
  };
}
