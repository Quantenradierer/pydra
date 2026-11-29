/**
 * The advent calendar (route `#/advent`): 24 doors, one opens each day in December, and the shared door frame every
 * door is played in: story → steps (decisions with their scenes, or the door's own game) → "Wo gibt es das heute?" →
 * Auflösung. The "Rat des Hofgelehrten" button gives the current step's help one level at a time.
 *
 * The calendar is German only (its stories are written in German); only its card on Home is translated.
 */
import type { App, Screen } from '../app.ts';
import { daysUntilStart, openDays, type DayEntry } from '../advent/calendar.ts';
import type { ChoiceStep, Door, PlayStep, PlayWidget, Text } from '../advent/door.ts';
import { lightsGame } from '../advent/lights-view.ts';
import { doorTree } from '../advent/tree-view.ts';
import { h, svg } from '../dom.ts';
import { BACK } from '../icons.ts';

const LETTERS = 'ABCD';

/** A paragraph; `*text*` is set in italics, `` `text` `` as code. */
function para(text: Text, attrs: Record<string, string> = {}): HTMLParagraphElement {
  const italics = (t: string) => t.split('*').map((part, i) => (i % 2 === 1 ? h('em', {}, part) : part));
  return h('p', attrs, ...text.split('`').flatMap((part, i) => (i % 2 === 1 ? [h('code', {}, part)] : italics(part))));
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** The status line on top of the calendar (and on Home, translated there). */
function todayLine(app: App): string {
  const today = app.services.advent.today();
  const open = openDays(today);
  if (open === 0) {
    const n = daysUntilStart(today);
    return n === 1 ? 'Morgen geht das erste Türchen auf.' : `Noch ${n} Tage, dann geht das erste Türchen auf. Ab dem 1. Dezember jeden Tag eins.`;
  }
  if (today.month === 12 && today.day <= 24) {
    // A built door is named; one still being built only counted.
    const title = app.services.advent.days()[today.day - 1]?.door?.title;
    return `Heute ist der ${today.day}. Dezember: Türchen ${today.day} ist offen${title ? ` – ${title}` : ''}.`;
  }
  return 'Alle 24 Türchen sind offen.';
}

export function adventScreen(app: App, random: () => number = Math.random): Screen {
  const cal = app.services.advent;
  const root = h('main', { class: 'screen advent' });
  let cleanup: (() => void) | undefined;
  const stop = () => {
    cleanup?.();
    cleanup = undefined;
  };

  function show(...children: Node[]) {
    stop();
    root.replaceChildren(...children);
    window.scrollTo(0, 0);
    root.querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true });
  }

  const header = (title: Node | string, back: () => void, backLabel: string) =>
    h(
      'header',
      { class: 'subpage-header' },
      h('button', { class: 'icon-button', 'aria-label': backLabel, title: backLabel, 'data-testid': 'advent-back', onclick: back }, svg(BACK)),
      h('h1', { tabindex: -1 }, title),
    );

  // ---------------------------------------------------------------- the calendar

  /** A door on the tree: it opens its game, or says why not in `notice`. `todayDay` glows. */
  const doorButton = (e: DayEntry, notice: HTMLElement, todayDay: number | undefined) => {
    const label =
      e.status === 'locked'
        ? `Türchen ${e.day}, öffnet sich am ${e.day}. Dezember`
        : e.status === 'building'
          ? `Türchen ${e.day}, wird noch gebaut`
          : `Türchen ${e.day}: ${e.door!.title}${e.status === 'finished' ? ', schon gespielt' : ''}`;
    const playable = e.status === 'open' || e.status === 'finished';
    return h(
      'button',
      {
        type: 'button',
        class: `advent-door ${e.status}${e.day === todayDay ? ' today' : ''}`,
        'data-testid': `advent-day-${e.day}`,
        'data-status': e.status,
        'aria-label': label,
        ...(e.day === todayDay ? { 'aria-current': 'date' } : {}),
        title: playable ? e.door!.title : undefined,
        onclick: () => {
          if (e.status === 'locked') notice.textContent = `Geduld! Türchen ${e.day} öffnet sich am ${e.day}. Dezember.`;
          else if (e.status === 'building') notice.textContent = `Hinter Türchen ${e.day} wird noch gebaut. Schau bald wieder vorbei.`;
          else showDoor(e.day, e.door!);
        },
      },
      h('span', { class: 'advent-door-n' }, String(e.day)),
    );
  };

  function showCalendar(note = '') {
    const days = cal.days();
    const now = cal.today();
    const todayDay = now.month === 12 && now.day <= 24 ? now.day : undefined;
    const notice = h('p', { class: 'advent-notice', 'data-testid': 'advent-notice', 'aria-live': 'polite' }, note);
    // The Lichterkette: by the tub, always there (no date).
    const lights = h(
      'button',
      { type: 'button', class: 'advent-lights-entry', 'data-testid': 'advent-lights', onclick: () => showLights() },
      h('span', { class: 'advent-lights-bulbs', 'aria-hidden': 'true' }),
      'Lichterkette',
    );
    show(
      header('Adventskalender', () => app.back(), app.t('nav.back')),
      para('Du bist der Hofgelehrte. Hinter jedem Türchen wartet ein Rätsel aus alten Zeiten, und du entscheidest, was zu tun ist.', { class: 'advent-intro' }),
      para(todayLine(app), { class: 'advent-today', 'data-testid': 'advent-today' }),
      doorTree((day) => doorButton(days[day - 1]!, notice, todayDay), { starLit: days[23]!.status !== 'locked', label: 'Die 24 Türchen', extras: [lights] }),
      notice,
    );
  }

  /** Die Lichterkette on the same tree; the doors keep working (today's door does not glow here, to keep it calm). */
  function showLights() {
    const days = cal.days();
    const notice = h('p', { class: 'advent-notice', 'data-testid': 'advent-notice', 'aria-live': 'polite' });
    const game = lightsGame((day) => doorButton(days[day - 1]!, notice, undefined), { reducedMotion: reducedMotion(), onTree: () => showCalendar() });
    show(header('Lichterkette', () => showCalendar(), 'Zurück zum Kalender'), game.root, notice);
    cleanup = game.dispose;
  }

  // ---------------------------------------------------------------- a door

  function showDoor(day: number, door: Door) {
    const chosen: (number | undefined)[] = [];
    const phases = ['Geschichte', ...door.steps.map((s) => s.title), door.today ? 'Heute' : 'Auflösung'];
    const title = h('span', { class: 'advent-door-heading' }, h('small', {}, `Türchen ${day}`), door.title);

    const frame = (phase: number, ...body: (Node | null)[]) => {
      const trail = h(
        'ol',
        { class: 'advent-phases', 'aria-label': 'Ablauf' },
        ...phases.map((p, i) => h('li', { class: i < phase ? 'done' : i === phase ? 'current' : '', ...(i === phase ? { 'aria-current': 'step' } : {}) }, p)),
      );
      show(header(title, () => showCalendar(), 'Zurück zum Kalender'), trail, h('section', { class: 'advent-body', 'data-testid': 'advent-door', 'data-door': door.id, 'data-phase': String(phase) }, ...body));
      // On a phone the trail is one line that scrolls sideways: keep the current phase in sight.
      const current = trail.children[phase] as HTMLElement | undefined;
      if (current) trail.scrollLeft += current.getBoundingClientRect().left - trail.getBoundingClientRect().left - 16;
    };

    const nextButton = (label: string, onclick: () => void, testId = 'advent-next') => h('button', { type: 'button', class: 'primary advent-next', 'data-testid': testId, onclick }, label);

    const story = () =>
      frame(0, ...door.story.map((p) => para(p)), nextButton('Los geht’s', () => step(0)));

    /** The help of a step: each press of the button shows one level more. */
    const helpBox = (hints: readonly Text[] | undefined, onLevel: (level: 1 | 2 | 3) => void) => {
      if (!hints) return null;
      let level = 0;
      const list = h('ol', { class: 'advent-hints', 'data-testid': 'advent-hints', 'aria-live': 'polite' });
      const button = h('button', { type: 'button', class: 'advent-help', 'data-testid': 'advent-help' }, 'Rat des Hofgelehrten');
      button.addEventListener('click', () => {
        if (level >= 3) return;
        level++;
        list.append(para(hints[level - 1]!, { 'data-level': String(level) }));
        onLevel(level as 1 | 2 | 3);
        if (level >= 3) {
          button.disabled = true;
          button.textContent = 'Mehr Rat hat der Hofgelehrte nicht';
        }
      });
      return h('aside', { class: 'advent-helpbox' }, button, list);
    };

    const step = (i: number) => {
      const s = door.steps[i];
      if (!s) return today();
      const goOn = () => step(i + 1);
      if (s.kind === 'choice') choiceStep(i, s, goOn);
      else playStep(i, s, goOn);
    };

    const stepHeading = (i: number, t: string) => h('h2', { tabindex: -1 }, `Schritt ${i + 1}: ${t}`);

    const choiceStep = (i: number, s: ChoiceStep, goOn: () => void) => {
      const scene = h('div', { class: 'advent-scene', 'data-testid': 'advent-scene', hidden: true });
      const next = nextButton('Weiter', goOn);
      next.hidden = true;
      const buttons = s.choices.map((c, k) =>
        h(
          'button',
          {
            type: 'button',
            class: 'choice',
            'data-testid': `advent-choice-${k}`,
            onclick: () => {
              chosen[i] = k;
              scene.hidden = false;
              scene.replaceChildren(...c.scene.map((p) => para(p)), c.next ? '' : para('Du darfst noch einmal wählen.', { class: 'advent-again' }));
              buttons[k]!.classList.add(c.next ? 'picked' : 'tried');
              buttons[k]!.disabled = true;
              if (c.next) {
                for (const b of buttons) b.disabled = true;
                next.hidden = false;
                next.focus({ preventScroll: true });
              }
            },
          },
          h('span', { class: 'key' }, LETTERS[k] ?? String(k + 1)),
          h('span', { class: 'text' }, c.text),
        ),
      );
      frame(i + 1, stepHeading(i, s.title), ...s.prompt.map((p) => para(p)), h('div', { class: 'advent-choices' }, ...buttons), scene, next, helpBox(s.help, () => {}));
    };

    const playStep = (i: number, s: PlayStep, goOn: () => void) => {
      const next = nextButton('Weiter', goOn);
      next.hidden = true;
      let mounted = false;
      const w: PlayWidget = s.mount({
        done: () => {
          // Already shown: done() may come again (e.g. a door that lets the player play on).
          if (!next.hidden) return;
          next.hidden = false;
          if (!mounted) return;
          // The way on must not hide below the help box or off-screen; bring it up once the scene has had a moment.
          setTimeout(() => next.isConnected && next.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }), reducedMotion() ? 0 : 600);
        },
        next: () => {
          if (!next.hidden && next.isConnected) goOn();
        },
        chosen: (k) => chosen[k],
        reducedMotion: reducedMotion(),
      });
      frame(i + 1, stepHeading(i, s.title), ...(s.prompt ?? []).map((p) => para(p)), w.root, next, helpBox(s.help, (level) => w.showHelp?.(level)));
      mounted = true;
      cleanup = () => w.dispose?.();
    };

    const today = () => {
      const q = door.today;
      const reply = h('div', { class: 'advent-scene', 'data-testid': 'advent-reply', hidden: true });
      const resolution = h(
        'section',
        { class: 'advent-resolution', 'data-testid': 'advent-resolution', hidden: true },
        h('h2', { tabindex: -1 }, 'Auflösung'),
        ...door.resolution.map((p) => para(p)),
        nextButton('Zurück zum Kalender', () => showCalendar(), 'advent-done'),
      );
      if (!q) {
        resolution.hidden = false;
        cal.finish(door.id);
        frame(phases.length - 1, resolution);
        resolution.querySelector('h2')?.focus();
        return;
      }
      const answers = shuffled(q.answers, random);
      const buttons = answers.map((a, k) =>
        h(
          'button',
          {
            type: 'button',
            class: 'choice',
            'data-testid': `advent-answer-${k}`,
            'data-correct': a.correct ? 'true' : undefined,
            onclick: () => {
              const b = buttons[k]!;
              b.disabled = true;
              if (a.correct) {
                b.classList.add('correct');
                for (const x of buttons) x.disabled = true;
                reply.hidden = true;
                resolution.hidden = false;
                cal.finish(door.id);
                resolution.querySelector('h2')?.focus();
              } else {
                b.classList.add('wrong');
                reply.hidden = false;
                reply.replaceChildren(para(a.reply ?? 'Das passt nicht ganz. Denk an das, was du eben selbst gemacht hast.'));
              }
            },
          },
          h('span', { class: 'key' }, LETTERS[k]!),
          h('span', { class: 'text' }, a.text),
        ),
      );
      frame(phases.length - 1, h('h2', { tabindex: -1 }, 'Wo gibt es das heute?'), para(q.question), h('div', { class: 'advent-choices' }, ...buttons), reply, resolution);
    };

    story();
  }

  showCalendar();
  return { root, dispose: stop };
}
