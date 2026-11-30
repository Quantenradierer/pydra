import type { App, Screen } from '../app.ts';
import { h, svg } from '../dom.ts';
import { BACK } from '../icons.ts';
import type { MessageKey } from '../i18n.ts';
import { apiEntries } from '../robot/api.ts';
import { INTRODUCED_IN, CHASSIS, addonsFor, type Build, type GearId } from '../robot/build.ts';
import type { EnemyData } from '../robot/content/types.ts';
import type { EnemyReport, FightReport } from '../robot/fight.ts';
import { fightEnemy } from '../robot/fight.ts';
import { precheck } from '../robot/battle.ts';
import { createViewer, DEFAULT_SPEED, type Speed, type Viewer } from './robot-viewer.ts';
import { parseMap } from '../robot/layout.ts';
import { friendlyError } from '../robot/friendly.ts';
import { type RunReport, type Step } from '../robot/game.ts';
import type { RbError } from '../robot/py/errors.ts';
import { createEditor, type Editor } from './robot-editor.ts';
import { subpageHeader } from './header.ts';
import { benchEl } from './robot-bench.ts';
import { createSheet } from './robot-sheet.ts';
import { levelStrip } from './level-strip.ts';
import { iconEl, partIconSpec, chassisIconSpec } from '../robot/art/compose.ts';

const GEAR_ORDER: GearId[] = ['blaster', 'cannon', 'eyes', 'hammer', 'shield', 'gps', 'plates'];

/** Robot Battler: a map of tasks, and for each task the build / code / battle / improve loop. */
export function robotScreen(app: App): Screen {
  const { t, lang } = app;
  const game = app.services.robot;
  const root = h('main', { class: 'screen game robot' });
  const speed: Speed = { level: DEFAULT_SPEED };
  /** Stops whatever is playing on the current screen (set by the battle screen). */
  let cleanup: (() => void) | undefined;
  /** The editors this screen made: once a screen is shown, the ones it no longer holds drop their window listeners. */
  let editors: Editor[] = [];
  const pruneEditors = () => {
    editors = editors.filter((e) => (root.contains(e.el) ? true : (e.dispose(), false)));
  };
  const stop = () => {
    cleanup?.();
    cleanup = undefined;
  };

  const titleOf = (s: Step) => s.enemy!.title[lang];
  /** What the page calls a task: its number in the chapter ("Aufgabe 3", like the pills). */
  const taskLabel = (s: Step, withChapter = false) => {
    const n = game.steps.filter((x) => x.chapter === s.chapter).indexOf(s) + 1;
    if (n <= 0) return titleOf(s);
    // "Aufgabe 1" alone is ambiguous between chapters: name the chapter where the player does not already know it.
    return withChapter ? `${t(`robot.chapter.${s.chapter}` as MessageKey)} · ${t('robot.taskNo', { n })}` : t('robot.taskNo', { n });
  };
  const errorText = (e: RbError) => friendlyError(e, lang);
  const rawError = (e: RbError) => h('details', { class: 'robot-original' }, h('summary', {}, t('robot.original')), h('code', {}, `${e.type}: ${e.detail}`));
  const errorBox = (e: RbError) =>
    h('div', { class: 'robot-error', role: 'alert', 'data-testid': 'robot-error' }, h('p', {}, t('robot.outcome.error', { line: e.line, message: errorText(e) })), rawError(e));

  function show(...children: (Node | null)[]) {
    stop();
    root.classList.remove('robot-workmode');
    root.replaceChildren(...(children.filter(Boolean) as Node[]));
    pruneEditors();
    window.scrollTo(0, 0);
  }

  /** The task page: on a desktop it fills the viewport in two columns; on a phone it is one column. */
  function showWork(el: HTMLElement) {
    stop();
    root.classList.add('robot-workmode');
    root.replaceChildren(el);
    pruneEditors();
    window.scrollTo(0, 0);
  }

  // ---------------------------------------------------------------- the map of tasks

  function showMap() {
    const p = game.progress();
    const chapters = [...new Set(game.steps.map((s) => s.chapter))];
    const upNext = game.steps.find((st) => game.unlocked(st.id) && !p.solved.includes(st.id));
    /** One round pill per task (1..N of its chapter), like the level pills of every game; the name is its label. */
    const pill = (s: Step, i: number) => {
      const solved = p.solved.includes(s.id);
      const open = game.unlocked(s.id);
      const stars = p.stars[s.id] ?? 0;
      const state = solved ? t('robot.step.solved') : open ? '' : t('robot.step.locked');
      const label = [titleOf(s), state, stars > 0 ? t('robot.step.stars', { n: stars }) : ''].filter(Boolean).join(', ');
      return h(
        'button',
        {
          class: `level-dot${solved ? ' solved' : ''}${s.id === upNext?.id ? ' next' : ''}`,
          'aria-label': `${i + 1}: ${label}`,
          title: label,
          'data-testid': `robot-step-${s.id}`,
          disabled: !open,
          onclick: () => {
            game.open(s.id);
            showStep(s.id);
          },
        },
        String(i + 1),
      );
    };
    /** The tasks of a chapter; a chapter in progress is open, finished and locked ones fold away. */
    const sections = chapters.map((chapter) => {
      const list = game.steps.filter((s) => s.chapter === chapter);
      const done = list.filter((s) => p.solved.includes(s.id)).length;
      const anyOpen = list.some((s) => game.unlocked(s.id));
      const inProgress = list.some((s) => game.unlocked(s.id) && !p.solved.includes(s.id));
      return h(
        'details',
        { class: `robot-chapter${done === list.length ? ' complete' : ''}${anyOpen ? '' : ' locked'}`, open: inProgress, 'data-testid': `robot-chapter-${chapter}` },
        h('summary', {}, h('h2', { class: 'robot-chapter-name' }, t(`robot.chapter.${chapter}` as MessageKey)), h('span', { class: 'robot-chapter-count' }, anyOpen ? t('robot.chapter.count', { done, n: list.length }) : t('robot.step.locked'))),
        h('div', { class: 'level-strip robot-pills' }, ...list.map(pill)),
      );
    });
    /** "Continue" resumes where the player is: the open challenge, or the one after it once that is solved; only then the first unsolved. */
    const cur = p.current ? game.step(p.current) : undefined;
    const target = cur && game.unlocked(cur.id) ? (p.solved.includes(cur.id) ? (nextStep(cur) ?? upNext) : cur) : upNext;
    const resume = target
      ? h('button', { class: 'primary robot-continue', 'data-testid': 'robot-continue', onclick: () => (game.open(target.id), showStep(target.id)) }, h('small', {}, t(p.solved.length === 0 ? 'robot.start' : 'robot.continue')), h('span', {}, taskLabel(target, true)))
      : null;
    show(
      subpageHeader(app, t('lesson.robot.title')),
      h('div', { class: 'robot-map', 'data-testid': 'robot-map' }, resume, ...sections),
    );
  }

  // ---------------------------------------------------------------- build panel

  /** The panel closes when the screen redraws after a change; remember to open it again, with the last note. */
  let buildNote = '';
  /** What is picked on the robot picture, and which parts were just plugged in (they snap in once). */
  let benchSel: string | undefined;
  let snapIds: string[] = [];

  function buildPanel(onChange: () => void): { bench: HTMLElement; parts: HTMLElement } {
    const build = game.build();
    const note = h('p', { class: 'robot-note', 'aria-live': 'polite', 'data-testid': 'robot-build-note' }, buildNote);
    const noteCopy = h('p', { class: 'robot-note' }, buildNote);
    buildNote = '';
    const used = build.gear.length;
    const slots = CHASSIS[build.chassis].slots;
    /** Applies a change; refused builds explain why. */
    const apply = (next: Build) => {
      const withAddons: Build = { ...next, addons: addonsFor(next.gear) };
      snapIds = [...withAddons.gear.filter((g) => !build.gear.includes(g)), ...(withAddons.locomotion !== build.locomotion ? [withAddons.locomotion] : []), ...(withAddons.blasterMark === 2 && build.blasterMark !== 2 ? ['blaster'] : [])];
      buildNote = game.setBuild(withAddons) ? '' : t('robot.build.full');
      onChange();
    };
    const isNew = (chapter: number) => chapter > 0 && chapter === Math.min(game.level(), 4);
    const newTag = (chapter: number) => (isNew(chapter) ? h('span', { class: 'robot-tag', 'data-testid': 'robot-new' }, t('robot.new')) : null);
    const radio = (name: string, value: string, label: string, checked: boolean, ok: boolean, intro: number, change: () => void) =>
      h(
        'label',
        { class: `robot-option${ok ? '' : ' locked'}` },
        h('input', { type: 'radio', name, value, checked, disabled: !ok, 'data-testid': `robot-${name}-${value}`, onchange: change }),
        iconEl(name === 'chassis' ? chassisIconSpec(value) : partIconSpec(value), 40),
        label,
        newTag(intro),
      );
    const snap = snapIds;
    snapIds = [];
    const bench = h(
      'div',
      { class: 'robot-bench-wrap' },
      benchEl({
        t,
        build,
        apply,
        selected: benchSel,
        select: (sel) => {
          benchSel = sel;
          onChange();
        },
        snap,
      }),
      noteCopy,
    );
    const parts = h(
      'div',
      { class: 'robot-build', 'data-testid': 'robot-build' },
      h('fieldset', {}, h('legend', {}, t('robot.build.chassis')), ...(['light', 'medium'] as const).map((c) => radio('chassis', c, t(`robot.chassis.${c}`), build.chassis === c, build.gear.length <= CHASSIS[c].slots, INTRODUCED_IN.chassis[c], () => apply({ ...build, chassis: c })))),
      h('fieldset', {}, h('legend', {}, t('robot.build.locomotion')), ...(['wheels', 'legs', 'treads'] as const).map((l) => radio('locomotion', l, t(`robot.loco.${l}`), build.locomotion === l, true, INTRODUCED_IN.locomotion[l], () => apply({ ...build, locomotion: l })))),
      h(
        'fieldset',
        {},
        h('legend', {}, t('robot.build.gear', { used, n: slots })),
        ...GEAR_ORDER.map((g) => {
          const on = build.gear.includes(g);
          return h(
            'label',
            { class: 'robot-option' },
            h('input', { type: 'checkbox', checked: on, 'data-testid': `robot-gear-${g}`, onchange: (e: Event) => apply({ ...build, gear: (e.target as HTMLInputElement).checked ? [...build.gear, g] : build.gear.filter((x) => x !== g) }) }),
            iconEl(partIconSpec(g), 40),
            t(`robot.gear.${g}`),
            newTag(INTRODUCED_IN.gear[g]),
          );
        }),
        build.gear.includes('blaster')
          ? h('label', { class: 'robot-option' }, h('input', { type: 'checkbox', checked: build.blasterMark === 2, onchange: (e: Event) => apply({ ...build, blasterMark: (e.target as HTMLInputElement).checked ? 2 : 1 }) }), t('robot.mk2'), newTag(INTRODUCED_IN.blasterMark2))
          : null,
      ),
      build.addons.length > 0 ? h('p', { class: 'robot-addons' }, `${t('robot.build.addons')}: ${build.addons.map((a) => t(`robot.addon.${a}` as MessageKey)).join(', ')}`) : null,
      note,
    );
    return { bench, parts };
  }

  // ---------------------------------------------------------------- the editor

  function editor(initial: string, build: () => Build, onInput: (text: string) => void, testId = 'robot-code'): Editor {
    const ed = createEditor(t as (key: MessageKey) => string, initial, build, onInput, testId, () => apiEntries(build()).map((e) => ({ sig: e.sig, desc: t(`robot.api.${e.id}` as MessageKey) })));
    editors.push(ed);
    return ed;
  }

  // ---------------------------------------------------------------- the fight

  /** Why a fight was not won, in words. */
  function unmetText(unmet: NonNullable<FightReport['unmet']>, enemy: EnemyData): string {
    const words = (list: string[] | undefined) => (list ?? []).map((w) => `"${w}"`).join(', ');
    switch (unmet) {
      case 'damage':
        return enemy.needs?.maxDamage ? t('robot.outcome.damage', { max: enemy.needs.maxDamage }) : t('robot.outcome.hit');
      case 'waste':
        return t('robot.outcome.waste');
      case 'miss':
        return t('robot.outcome.miss');
      case 'uses':
        return t('robot.outcome.uses', { words: words(enemy.needs?.uses) });
      case 'without':
        return t('robot.outcome.without', { words: words(enemy.needs?.without) });
      case 'repeat':
        return t('robot.outcome.repeat');
    }
  }

  /** Where the one fight of a task is shown. */
  interface Mount {
    arena: HTMLElement;
    explain: HTMLElement;
    controls: HTMLElement;
    listing: HTMLElement;
  }

  /** The pause between two starts of one fight, so the player sees the arena change. */
  const NEXT_START_MS = 1000;

  /**
   * Plays the task's one fight on the arena, slowly, line by line. A challenge with several starts plays them one after the
   * other (the same script, the enemies placed anew) up to the first one lost; `onStart` tells which start is on the arena.
   * `onFinished` fires when the deciding start reached its end (playing or skipping).
   */
  function playFight(enemy: EnemyData, build: Build, script: string, mount: Mount, onFinished: () => void, onStart: (k: number, report: EnemyReport) => void = () => {}): { toEnd: () => void; dispose: () => void; readonly viewer: Viewer; show: (k: number) => void } {
    const report = fightEnemy(enemy, build, script, true);
    const last = report.shown;
    let current = 0;
    let viewer: Viewer | undefined;
    let pending: ReturnType<typeof setTimeout> | undefined;
    let finished = false;
    const ended = (k: number) => {
      if (k < last && !finished) pending = setTimeout(() => show(k + 1, true), NEXT_START_MS);
      else if (k === last) (finished = true), onFinished();
    };
    function show(k: number, autoplay: boolean) {
      clearTimeout(pending);
      const watched = viewer?.watching();
      viewer?.dispose();
      current = k;
      viewer = createViewer(report.starts[k]!.battle, script, { t, speed, onEnd: () => ended(k) });
      if (watched && watched !== 'player') viewer.watch(watched);
      mount.arena.replaceChildren(viewer.el);
      mount.explain.replaceChildren(viewer.explain);
      mount.controls.replaceChildren(viewer.controls);
      mount.listing.replaceChildren(viewer.listing);
      onStart(k, report);
      if (autoplay) viewer.play();
    }
    show(0, true);
    return {
      toEnd: () => {
        if (current !== last) show(last, false);
        viewer!.toEnd();
      },
      dispose: () => (clearTimeout(pending), viewer!.dispose()),
      get viewer() {
        return viewer!;
      },
      // After the verdict a played start can be watched again.
      show: (k: number) => show(k, false),
    };
  }

  // ---------------------------------------------------------------- a battle step

  function outcomeFor(run: RunReport, report: EnemyReport, enemy: EnemyData): { text: string; ok: boolean; extra: Node[]; rule?: Node } {
    const extra: Node[] = [];
    if (run.won) {
      // A missed star says what exactly to aim for next time: fewer lines, or not getting hit.
      const missed = [
        ...(report.lines > enemy.par ? [t('robot.stars.missLines', { lines: report.lines, par: enemy.par })] : []),
        ...(report.damage > 0 ? [t('robot.stars.missDamage', { n: report.damage })] : []),
      ];
      const rule = missed.length > 0 ? h('ul', { class: 'robot-note rb-missed', 'data-testid': 'robot-missed' }, ...missed.map((m) => h('li', {}, m))) : undefined;
      return { text: t(run.firstWin ? 'robot.outcome.firstWin' : 'robot.outcome.win'), ok: true, extra, ...(rule ? { rule } : {}) };
    }
    if (report.tooLong) return { text: t('robot.outcome.tooLong', { lines: report.lines, max: enemy.needs?.maxLines ?? 0 }), ok: false, extra };
    const { fight } = report;
    const b = fight.battle;
    if (fight.unmet) return { text: unmetText(fight.unmet, enemy), ok: false, extra };
    if (b.error) {
      extra.push(rawError(b.error));
      return { text: t('robot.outcome.stop', { line: b.error.line, message: errorText(b.error) }), ok: false, extra };
    }
    if (b.budgetLine !== undefined) return { text: t('robot.outcome.budget', { line: b.budgetLine, message: t('robot.err.loop-budget') }), ok: false, extra };
    return { text: t(b.reason === 'dead' ? 'robot.outcome.dead' : b.reason === 'ended' ? 'robot.outcome.ended' : 'robot.outcome.timeout'), ok: false, extra };
  }

  /** How a battle screen runs its fight and where it leads: the task map. */
  interface BattleOpts {
    run: () => RunReport | undefined;
    next: () => { label: string; go: () => void } | undefined;
    back: () => void;
  }

  /**
   * One task = one page, like every other game: header with the level pills (the only list), the equipment row, the goal line, the arena
   * (a preview before the fight), the run controls, the script editor and ONE primary button:
   * "Kampf starten", then "Weiter" after a win or "Skript verbessern" after a loss. No zones, steps or tabs.
   */
  function showBattle(step: Step, opts: BattleOpts = taskOpts(step)) {
    const enemy = step.enemy!;
    /** idle: the script can be run; playing: the fight is on the arena and the verdict is still hidden; won / lost: the verdict shows. */
    let state: 'idle' | 'playing' | 'won' | 'lost' = 'idle';
    let nextAction: { label: string; go: () => void } | undefined;
    let fighting: ReturnType<typeof playFight> | undefined;
    let ed: Editor | undefined;
    let area: HTMLTextAreaElement;
    /** Whose code is shown: undefined = the player's, else the id of an enemy robot. `debugView` is the fight made only to look at it before the real one. */
    let viewing: string | undefined;
    let debugView: ReturnType<typeof createViewer> | undefined;
    const sheetClose = t('work.close');

    // ---- the equipment row (the only way to change the robot) and the goal line
    const partsSheet = createSheet(t('robot.build'), sheetClose, 'robot-parts-sheet');
    const equipIcons = h('span', { class: 'rb-equip-icons', 'aria-hidden': 'true' });
    const partsBtn = h('button', { type: 'button', class: 'run-control rb-equip', 'data-testid': 'robot-build-open', 'aria-haspopup': 'dialog', onclick: partsSheet.open }, h('span', { class: 'rb-equip-label' }, t('work.parts')), equipIcons);
    /** The enemy's code: the listing (and the steps) follow one enemy's script instead of the player's, which the editor keeps. */
    const enemyBtn = h('button', { type: 'button', class: 'run-control rb-enemy-code', 'data-testid': 'robot-enemy-code', 'aria-pressed': 'false', onclick: () => cycleEnemy() }, t('work.enemyCode'));
    /** A dummy has no code: the button is there only when an enemy of this challenge (or of one of its starts) has a script. */
    const enemyHasCode = [enemy.enemies, ...(enemy.variants ?? []).map((v) => v.enemies)].some((list) => list.some((d) => d.script !== undefined));
    const equipRow = h('div', { class: 'rb-equip-row', 'data-testid': 'robot-equipment' }, partsBtn, ...(enemyHasCode ? [enemyBtn] : []));
    /** The goal in plain words, and what is special about this task: two short sentences at most. */
    const task = h('p', { class: 'rb-task-text', 'data-testid': 'robot-catch' }, goalText(enemy), ' ', h('span', { class: 'rb-task-hint' }, enemy.catchLine[lang]));
    /**
     * Several starts (`variants`): the same fight with the enemies placed anew; a numbered pill per start. Before the fight a tap
     * shows where they stand in that start; the fight plays them in order and marks each won (✓) or lost (✗); afterwards a tap
     * shows a played start again.
     */
    const startCount = 1 + (enemy.variants?.length ?? 0);
    let previewStart = 0;
    let marks: ('won' | 'lost' | undefined)[] = [];
    let decided = 0;
    const startBtns = Array.from({ length: startCount }, (_, k) => h('button', { type: 'button', class: 'rb-start', 'data-testid': `robot-start-${k + 1}`, 'aria-label': t('robot.starts.pill', { n: k + 1 }), onclick: () => pickStart(k) }) as HTMLButtonElement);
    const startsStrip = startCount > 1 ? h('div', { class: 'rb-starts', 'data-testid': 'robot-starts' }, h('span', { class: 'rb-starts-label' }, t('robot.starts.label')), ...startBtns) : null;
    function paintStarts(current: number) {
      startBtns.forEach((b, k) => {
        b.setAttribute('aria-pressed', String(k === current));
        b.dataset.mark = marks[k] ?? '';
        b.textContent = `${k + 1}${marks[k] === 'won' ? ' ✓' : marks[k] === 'lost' ? ' ✗' : ''}`;
        b.disabled = state === 'playing' || (state !== 'idle' && k > decided);
      });
    }
    function pickStart(k: number) {
      if (state === 'idle') {
        previewStart = k;
        ownCode();
        drawPreview();
      } else if (state !== 'playing' && fighting && k <= decided) fighting.show(k);
      paintStarts(k);
    }

    function drawRobot() {
      const focused = (document.activeElement as HTMLElement | null)?.dataset?.testid;
      const { bench, parts } = buildPanel(drawRobot);
      partsSheet.body.replaceChildren(bench, parts);
      const b = game.build();
      equipIcons.replaceChildren(...[b.locomotion, ...b.gear].map((id) => iconEl(partIconSpec(id), 22)));
      ed?.refresh();
      if (state === 'idle') drawPreview();
      if (focused) root.querySelector<HTMLElement>(`[data-testid="${focused}"]`)?.focus({ preventScroll: true });
    }

    // ---- the arena, the run controls, the fight pills, the verdict
    const arenaHolder = h('div', { class: 'robot-viewer rb-arena' });
    const explainHolder = h('div', { class: 'rb-explain' });
    const controlsHolder = h('div', { class: 'rb-controls-holder' });
    const controlRow = h('div', { class: 'rb-controlrow' }, controlsHolder);
    const result = h('div', { class: 'robot-result', 'data-testid': 'robot-result', hidden: true });
    const listingMount = h('div');

    // ---- the script: the editor, or the listing with the running line while a fight is shown
    const errorHolder = h('div', { class: 'robot-error-holder' });
    const listingHolder = h('div', { class: 'robot-listing-holder', hidden: true, role: 'button', tabindex: 0, 'aria-label': t('work.edit'), title: t('work.edit'), 'data-testid': 'robot-view-toggle' });
    listingHolder.append(listingMount);
    const edit = () => (viewing === undefined ? showEditor(true) : undefined);
    listingHolder.addEventListener('click', edit);
    listingHolder.addEventListener('keydown', (e) => ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') && (e.preventDefault(), edit()));
    ed = editor(game.script(), () => game.build(), (text) => (game.setScript(text), toIdle()));
    area = ed.area;
    area.addEventListener('focus', toIdle);

    function showEditor(edit: boolean) {
      ed!.el.hidden = !edit;
      listingHolder.hidden = edit;
      if (edit) area.focus();
    }

    // ---- the one primary button
    const primary = h('button', { type: 'button', class: 'primary rb-primary' }) as HTMLButtonElement;
    function paintPrimary() {
      const label = state === 'idle' ? t('robot.run') : state === 'playing' ? t('robot.skip') : state === 'lost' ? t('work.improve') : (nextAction?.label ?? t('robot.toMap'));
      const id = state === 'idle' ? 'robot-run' : state === 'playing' ? 'robot-skip' : state === 'lost' ? 'robot-improve' : 'robot-next';
      primary.textContent = label;
      primary.setAttribute('data-testid', id);
      primary.dataset.state = state;
    }
    primary.addEventListener('click', () => {
      if (state === 'idle') return (game.setScript(area.value), fight());
      if (state === 'playing') return fighting?.toEnd();
      if (state === 'lost') return showEditor(true);
      if (nextAction) nextAction.go();
      else opts.back();
    });
    /** Editing the script starts the next try: the fight on the arena stops, the verdict goes, the primary is "Kampf starten" again. */
    /** Back to the player's own code: the debug fight (if there was one) goes, the editor and the preview come back. */
    function ownCode() {
      if (viewing === undefined) return;
      viewing = undefined;
      enemyBtn.setAttribute('aria-pressed', 'false');
      enemyBtn.textContent = t('work.enemyCode');
      if (debugView) {
        debugView.dispose();
        debugView = undefined;
        drawPreview();
        showEditor(true);
      } else fighting?.viewer.watch('player');
    }
    /** The button: the first enemy's code, the next enemy's code, ..., then the player's code again. */
    function cycleEnemy() {
      const v = debugView ?? fighting?.viewer;
      if (!v && state !== 'idle') return;
      if (!v) {
        // Nothing has been fought yet: a fight with the player's script (or with none when it does not run) is made to look at the enemy.
        const code = precheck(game.build(), area.value) ? '' : area.value;
        debugView = createViewer(fightEnemy(enemy, game.build(), code, true).starts[previewStart]!.battle, code, { t, speed });
        arenaHolder.replaceChildren(debugView.el);
        explainHolder.replaceChildren(debugView.explain);
        controlsHolder.replaceChildren(debugView.controls);
        listingMount.replaceChildren(debugView.listing);
        showEditor(false);
      }
      const view = (debugView ?? fighting?.viewer)!;
      const ids = view.enemies;
      const next = viewing === undefined ? 0 : ids.indexOf(viewing) + 1;
      if (next >= ids.length) return ownCode();
      viewing = ids[next]!;
      view.watch(viewing);
      enemyBtn.setAttribute('aria-pressed', 'true');
      enemyBtn.textContent = ids.length > 1 ? t('work.enemyN', { n: next + 1, total: ids.length }) : t('work.myCode');
    }
    function toIdle() {
      ownCode();
      if (state === 'idle') return;
      stop();
      fighting = undefined;
      state = 'idle';
      result.hidden = true;
      paintPrimary();
      marks = [];
      drawPreview();
      paintStarts(previewStart);
    }
    paintPrimary();
    paintStarts(previewStart);

    /** The arena before the first fight: both robots on the field, the controls waiting. */
    function drawPreview() {
      try {
        const viewer = createViewer(fightEnemy(enemy, game.build(), '', true).starts[previewStart]!.battle, '', { t, speed, preview: true });
        arenaHolder.replaceChildren(viewer.el);
        explainHolder.replaceChildren();
        controlsHolder.replaceChildren(viewer.controls);
      } catch {
        // no preview: the fight shows the arena
      }
    }

    function fight() {
      viewing = undefined;
      debugView?.dispose();
      debugView = undefined;
      enemyBtn.setAttribute('aria-pressed', 'false');
      enemyBtn.textContent = t('work.enemyCode');
      const run = opts.run();
      if (!run) return;
      errorHolder.replaceChildren();
      if (run.error) {
        errorHolder.replaceChildren(errorBox(run.error));
        showEditor(true);
        errorHolder.scrollIntoView({ block: 'nearest' });
        return;
      }
      const report = run.report!;
      const outcome = outcomeFor(run, report, enemy);
      const { ok, extra, rule } = outcome;
      // With several starts the verdict names the start that decided it, or that all of them were won.
      const text = startCount === 1 || report.tooLong ? outcome.text : ok ? `${outcome.text} ${t('robot.starts.all', { n: startCount })}` : `${t('robot.starts.which', { n: report.shown + 1, total: startCount })} ${outcome.text}`;
      stop();
      // The fight plays first; the verdict (and the points) only come when it has been watched or skipped.
      state = 'playing';
      result.hidden = true;
      let revealed = false;
      const reveal = () => {
        if (revealed) return;
        revealed = true;
        run.award?.();
        state = ok ? 'won' : 'lost';
        nextAction = ok ? opts.next() : undefined;
        marks[report.shown] = report.fight.won ? 'won' : 'lost';
        paintStarts(report.shown);
        result.hidden = false;
        result.replaceChildren(
          h('p', { class: `verdict ${ok ? 'correct' : 'wrong'}`, 'data-testid': 'robot-outcome', 'data-state': ok ? 'won' : 'lost', 'aria-live': 'polite' }, text, run.won ? h('span', { class: 'rb-stars', 'data-testid': 'robot-stars', title: t('robot.stars', { n: run.stars }) }, ` ${'★'.repeat(run.stars)}`, h('span', { class: 'rb-star-off' }, '☆'.repeat(3 - run.stars))) : null),
          ...(report.tooLong ? [h('p', { class: 'robot-loss' }, t('robot.outcome.tooLong', { lines: report.lines, max: enemy.needs?.maxLines ?? 0 }))] : []),
          ...extra,
          ...(rule ? [rule] : []),
          ...(!ok && report.shown > 0 && !report.tooLong ? [h('p', { class: 'robot-note', 'data-testid': 'robot-starts-note' }, t('robot.starts.elsewhere'))] : []),
        );
        paintPrimary();
        // On a phone the verdict and the button sit below the arena: bring them into view (nothing moves when they are already visible).
        requestAnimationFrame(() => primary.scrollIntoView({ block: 'nearest' }));
      };
      decided = report.shown;
      marks = [];
      fighting = playFight(enemy, game.build(), game.script(), { arena: arenaHolder, explain: explainHolder, controls: controlsHolder, listing: listingMount }, reveal, (k) => {
        marks = report.starts.map((_r, j) => (j < k ? 'won' : marks[j]));
        paintStarts(k);
      });
      cleanup = fighting.dispose;
      paintPrimary();
      showEditor(false);
      requestAnimationFrame(() => arenaHolder.scrollIntoView({ block: 'start' }));
    }

    const left = h('div', { class: 'rb-main' }, task, startsStrip, arenaHolder, controlRow, explainHolder);
    const right = h('div', { class: 'rb-code' }, errorHolder, ed.el, listingHolder, result, primary);
    const page = h('div', { class: 'rb-page', 'data-testid': 'robot-work' }, left, right, partsSheet.dialog);
    drawRobot();
    showWork(h('div', { class: 'rb-work' }, stepBar(step, opts), equipRow, page));
  }

  /** The task in one or two sentences: what to do and what winning means (the catch of this task follows in the page). */
  function goalText(enemy: EnemyData): string {
    const n = parseMap(enemy.map).enemies.length;
    return t(n === 1 ? 'robot.goal.one' : 'robot.goal.many', { n });
  }

  function taskOpts(step: Step): BattleOpts {
    return {
      run: () => game.run(step.id, true),
      next: () => {
        const n = nextStep(step);
        return n ? { label: `${t('robot.next')}: ${taskLabel(n, n.chapter !== step.chapter)}`, go: () => (game.open(n.id), showStep(n.id)) } : undefined;
      },
      back: () => (game.open(step.id), showMap()),
    };
  }

  /** The next unsolved battle after this step, for the "Next" button. */
  function nextStep(step: Step): Step | undefined {
    const i = game.steps.indexOf(step);
    return game.steps.slice(i + 1).find((s) => game.unlocked(s.id) && !game.progress().solved.includes(s.id));
  }

  /** The header of a task: back, the level pills of its chapter (like the other games), no title row. */
  function stepBar(step: Step, opts: BattleOpts): HTMLElement {
    const header = h(
      'header',
      { class: 'subpage-header' },
      h('button', { class: 'icon-button', 'aria-label': t('nav.back'), title: t('nav.back'), onclick: opts.back }, svg(BACK)),
      h('h1', { tabindex: -1, 'data-testid': 'robot-step-title' }, titleOf(step)),
    );
    const progress = game.progress();
    const chapter = game.steps.filter((s) => s.chapter === step.chapter);
    const strip = levelStrip(
      t,
      chapter.map((s) => ({
        solved: progress.solved.includes(s.id),
        open: game.unlocked(s.id),
        current: s.id === step.id,
        go: () => (game.open(s.id), showStep(s.id)),
      })),
    );
    return h('div', { class: 'game-bar' }, header, strip);
  }

  function showStep(id: string) {
    const step = game.step(id)!;
    game.open(id);
    // Nothing here touches the script: it is the player's one script, whatever challenge is opened.
    showBattle(step);
    root.querySelector<HTMLElement>('[data-testid="robot-step-title"]')?.focus();
  }

  // A brand-new player starts in the first fight, not on the list of chapters (the back arrow leads there).
  const fresh = game.progress();
  if (fresh.solved.length === 0 && fresh.runs === 0 && game.steps[0]) showStep(game.steps[0].id);
  else showMap();
  return { root, dispose: stop };
}

