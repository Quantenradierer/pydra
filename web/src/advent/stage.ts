/**
 * A full-screen stage for a door whose game is a self-contained phone game (Netzbau, the Geschichten, the
 * Geheimbotschaft, the Router). Such a game was made for the whole phone screen, so it does not play inside the door
 * frame's column: the play step's widget opens it over the frame, at once, the way the game starts on its own.
 *
 * The game gets a host element that fills the screen, an exit button to put in its own top bar, and two calls:
 * `finish()` when the game reached its end (the frame then may go on; the exit button turns into "Weiter") and
 * `next()` to leave the game and go on in the door (for a "Weiter" button on the game's own end card).
 * The exit button before the end closes the stage; the frame then shows "Weiterspielen", which opens it again with
 * the game as it was (`pause`/`resume` let a game that runs in real time hold still meanwhile).
 */
import { h } from '../dom.ts';
import type { PlayContext, PlayWidget } from './door.ts';

export interface Stage {
  /** Fills the screen while the game is open; the game puts its DOM in here. */
  host: HTMLElement;
  /** Leaves the game (before its end: closes it, it can be resumed). Put it in the game's top bar. */
  exitButton: HTMLButtonElement;
  /** The game reached its end: the door may go on. Calling it again does nothing. */
  finish(): void;
  /** Leave the game and go on in the door. */
  next(): void;
  /** A button for the game's own end card that calls `next()`; style it like the game's buttons. */
  nextButton(label?: string): HTMLButtonElement;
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
  const resumeButton = h('button', { type: 'button', class: 'primary', 'data-testid': 'stage-resume' }, 'Weiterspielen');
  const note = h('p', {}, 'Das Spiel ist unterbrochen.');
  const root = h('div', { class: 'advent-stage-slot', 'data-testid': 'stage-slot' }, note, resumeButton, layer);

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
    finish() {
      if (finished) return;
      finished = true;
      exitButton.textContent = 'Weiter';
      exitButton.classList.add('ready');
      exitButton.setAttribute('aria-label', 'Weiter im Türchen');
      exitButton.title = 'Weiter im Türchen';
      note.textContent = 'Geschafft! Du kannst weiterspielen oder im Türchen weitergehen.';
      ctx.done();
    },
    next() {
      close();
      ctx.next();
    },
    nextButton(label = 'Weiter') {
      return h('button', { type: 'button', class: 'advent-stage-next', 'data-testid': 'stage-next', onclick: () => stage.next() }, label);
    },
  };

  exitButton.addEventListener('click', () => {
    if (finished) stage.next();
    else {
      close();
      game?.pause?.();
    }
  });
  resumeButton.addEventListener('click', () => {
    show();
    game?.resume?.();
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
