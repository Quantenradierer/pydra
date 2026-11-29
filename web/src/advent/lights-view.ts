/**
 * Die Lichterkette (lights.ts) on the calendar's fir: the player taps any number on an in-page keypad and the flame
 * looks for it from the top candle, one branch at every candle. The children say each step in one sentence beside the
 * narrow top of the fir ("14 ist größer als 11. Größere Zahlen hängen rechts, also nach rechts."), a tag on the tree
 * compares ("14 > 11 ↘"), the burnt cord shows the way taken and the branch the search leaves goes dim. At the end the
 * number is found (the candle gets a ring) or the branch it needs is empty (the flame goes out: the number is not on
 * the tree), with the count of candles looked at against all 24. Then the same number one by one (linearSearch): the
 * flame hops through the doors in number order 1, 2, 3, … (quicker, "Schneller" still works; with reduced motion only
 * the result) until it finds the number, or through all 24 when it is not on the tree. Below the keypad two rows of 24
 * dots compare both counts ("Am Baum 5", "Der Reihe nach 14") and the children say the difference in one sentence.
 * Search again as often as one likes, or "Zum Baum"
 * back to the calendar. After a search a folded "Was steckt dahinter?" (lights-explain.ts). The doors stay the
 * calendar's buttons (opened ones without their glow here, so only lit candles glow); the flame never opens one.
 */
import { h, svg } from '../dom.ts';
import { TOP, branch, children, linearSearch, search } from './lights.ts';
import { explainSearch } from './lights-explain.ts';
import { TREE_SIZE, doorBox, doorTree, placeAt } from './tree-view.ts';

const NS = 'http://www.w3.org/2000/svg';
const KIDS = children();

/** The children who search, beside the top of the fir. */
const PORTRAIT = `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <path class="lt-p-kid1" d="M2 40 Q3 30 12 29 Q21 30 22 40Z"/>
    <circle class="lt-p-skin" cx="12" cy="22" r="7"/>
    <path class="lt-p-kid1" d="M5 20 Q6 12 12 12 Q18 12 19 20 Q12 16 5 20Z"/>
    <circle class="lt-p-eye" cx="10" cy="23" r="0.9"/><circle class="lt-p-eye" cx="14" cy="23" r="0.9"/>
    <path class="lt-p-mouth" d="M10 26 Q12 27.6 14 26"/>
    <path class="lt-p-kid2" d="M19 40 Q20 31 28 30 Q37 31 38 40Z"/>
    <circle class="lt-p-skin" cx="28" cy="24" r="6.5"/>
    <path class="lt-p-kid2" d="M21.5 22 Q22 14 28 14 Q34 14 34.5 22 Q28 18 21.5 22Z"/>
    <circle class="lt-p-ball" cx="28" cy="13" r="1.8"/>
    <circle class="lt-p-eye" cx="26" cy="25" r="0.9"/><circle class="lt-p-eye" cx="30" cy="25" r="0.9"/>
    <path class="lt-p-mouth" d="M26 28 Q28 29.6 30 28"/>
  </svg>`;

/** A soft chime per candle (rising), a chord when the number is found, a low puff when it is not. Silent if audio fails. */
class Chimes {
  private ctx: AudioContext | undefined;
  private get audio(): AudioContext | undefined {
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch {
      return undefined;
    }
  }
  /** Call from a tap, so the browser lets the sound play later. */
  wake() {
    void this.audio;
  }
  private tone(freq: number, at = 0, len = 0.5, vol = 0.05, type: OscillatorType = 'sine') {
    const a = this.audio;
    if (!a) return;
    const t = a.currentTime + at;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + len + 0.05);
  }
  candle(i: number) {
    // A pentatonic scale, two octaves, climbing with the chain.
    const steps = [0, 2, 4, 7, 9];
    const n = Math.min(i, 23);
    const semis = steps[n % 5]! + 12 * Math.floor(n / 5);
    this.tone(523.25 * 2 ** ((semis * 0.55) / 12), 0, 0.45, 0.04);
  }
  star() {
    [0, 4, 7, 12].forEach((s, i) => this.tone(659.25 * 2 ** (s / 12), i * 0.09, 0.9, 0.05));
  }
  puff() {
    this.tone(150, 0, 0.35, 0.05, 'triangle');
  }
  close() {
    void this.ctx?.close().catch(() => {});
  }
}

export interface LightsGame {
  root: HTMLElement;
  dispose: () => void;
}

/** One step of the search in plain words: why the flame goes left or right, or that it found the number. */
export function stepSay(value: number, day: number, go: 'here' | 'left' | 'right', empty: boolean): string {
  if (go === 'here') return `${value} = ${day}: da ist sie!`;
  const side = go === 'left' ? 'links' : 'rechts';
  const what = go === 'left' ? 'kleiner' : 'größer';
  if (empty) return `${value} ist ${what} als ${day}. Aber ${side} hängt hier nichts mehr.`;
  return `${value} ist ${what} als ${day}. ${go === 'left' ? 'Kleinere' : 'Größere'} Zahlen hängen ${side}, also nach ${side}.`;
}

/** After both searches: the two counts, and the difference in one plain sentence. */
export function compareSay(value: number, tree: number, row: number, found: boolean): string {
  if (row < tree) return `Diesmal war der Reihe nach schneller: die ${value} hängt ganz vorn. Meistens gewinnt aber der Baum, weil bei jeder Kerze ein ganzer Ast wegfällt.`;
  const counts = row === tree ? `Diesmal gleich viele: ${tree} Kerzen.` : `Am Baum ${tree} Kerzen, der Reihe nach ${row}.`;
  return found
    ? `${counts} Am Baum fällt bei jeder Kerze ein ganzer Ast weg.`
    : `${counts} Der Reihe nach merkst du erst ganz am Ende, dass die ${value} fehlt.`;
}

/**
 * The game. `door(day)` gives the calendar's door buttons (they keep working as in the calendar).
 */
export function lightsGame(door: (day: number) => HTMLElement, opts: { reducedMotion: boolean; onTree?: () => void }): LightsGame {
  const rm = opts.reducedMotion;
  const timers = new Set<number>();
  let disposed = false;
  const wait = (ms: number) =>
    new Promise<void>((resolve) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        resolve();
      }, ms);
      timers.add(id);
    });
  const chimes = new Chimes();

  // ---------------------------------------------------------------- layers over the tree

  const { w: W, h: H } = TREE_SIZE;
  // The way the flame took: a burnt cord from candle to candle.
  const cord = document.createElementNS(NS, 'svg');
  cord.setAttribute('class', 'lt-cord');
  cord.setAttribute('viewBox', `0 0 ${W} ${H}`);
  cord.setAttribute('aria-hidden', 'true');
  const burnt = document.createElementNS(NS, 'path');
  burnt.setAttribute('class', 'lt-burnt');
  cord.append(burnt);

  const sparkLayer = document.createElementNS(NS, 'svg');
  sparkLayer.setAttribute('class', 'lt-sparks');
  sparkLayer.setAttribute('viewBox', `0 0 ${W} ${H}`);
  sparkLayer.setAttribute('aria-hidden', 'true');
  const spark = document.createElementNS(NS, 'g');
  spark.setAttribute('class', 'lt-spark');
  spark.innerHTML = '<circle class="lt-spark-glow" r="6"/><path class="lt-spark-flame" d="M0 -4.5 Q3 -0.5 0 2 Q-3 -0.5 0 -4.5Z"/>';
  const puff = document.createElementNS(NS, 'g');
  puff.setAttribute('class', 'lt-puff');
  puff.innerHTML = '<circle r="3" cx="-2" cy="-1"/><circle r="4" cx="2" cy="-4"/><circle r="2.6" cx="5" cy="1"/>';
  sparkLayer.append(spark, puff);

  const say = h('p', { class: 'lt-bubble', 'data-testid': 'lights-say', 'aria-live': 'polite' });
  const face = h('span', { class: 'lt-face' }, svg(PORTRAIT));
  const speaker = h('div', { class: 'lt-speaker', 'data-testid': 'lights-speaker' }, face, say);

  // The comparison at the candle the search looks at: "14 > 11 ↘".
  const cmp = h('div', { class: 'lt-cmp', 'data-testid': 'lights-cmp', hidden: true });

  const tree = doorTree(door, {
    starLit: false,
    label: 'Die 24 Türchen mit der Lichterkette',
    className: 'lt-tree',
    extras: [sparkLayer, speaker, cmp],
  });
  tree.querySelector('.advent-tree-art')!.after(cord);
  const nodeOf = (day: number) => tree.querySelector<HTMLElement>(`.advent-tree-node[data-day="${day}"]`)!;

  // ---------------------------------------------------------------- controls below
  // The search: the player's number on an in-page keypad (no phone keyboard: the tree stays in view and nothing moves),
  // Suchen (while the flame runs: Schneller, in the same place), how many candles the search looked at, and the way back
  // to the calendar's fir. After a search the next digit starts a new number.
  let entry = '';
  let entryFresh = true; // the shown number is the last search's: the next digit replaces it
  const searchValue = h('output', { class: 'lt-search-value', 'data-testid': 'lights-search-value', 'aria-live': 'polite', 'aria-label': 'Welche Zahl?' }, '?');
  const showEntry = () => {
    searchValue.textContent = entry || '?';
    searchValue.classList.toggle('lt-search-empty', !entry);
  };
  const typeKey = (k: string) => {
    if (running) return;
    chimes.wake();
    if (k === 'back') {
      entry = entryFresh ? '' : entry.slice(0, -1);
    } else {
      if (entryFresh) entry = '';
      // No leading zeros, at most three digits.
      entry = entry === '0' ? k : entry.length < 3 ? entry + k : entry;
    }
    entryFresh = false;
    showEntry();
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0'].map((k) =>
    h(
      'button',
      {
        type: 'button',
        class: `lt-key${k === 'back' ? ' lt-key-back' : ''}${k === '0' ? ' lt-key-0' : ''}`,
        'data-testid': `lights-key-${k}`,
        ...(k === 'back' ? { 'aria-label': 'Löschen' } : {}),
        onclick: () => typeKey(k),
      },
      k === 'back' ? '⌫' : k,
    ),
  );
  const searchGo = h('button', { type: 'button', class: 'primary lt-search-go', 'data-testid': 'lights-search-go', onclick: () => onSearchGo() }, 'Suchen');
  let onSearchGo = () => void runSearch();
  const searchCount = h('p', { class: 'lt-search-count', 'data-testid': 'lights-count', 'aria-live': 'polite' });
  const toTree = h('button', { type: 'button', class: 'lt-to-tree', 'data-testid': 'lights-to-tree', onclick: () => opts.onTree?.() }, 'Zum Baum');
  const searchBox = h(
    'div',
    { class: 'lt-search', 'data-testid': 'lights-search', role: 'group', 'aria-label': 'Eine Zahl suchen' },
    h('div', { class: 'lt-keys' }, ...keys),
    h('div', { class: 'lt-search-side' }, searchValue, searchGo, searchCount, toTree),
  );
  // A hardware keyboard works too: digits, Backspace, Enter.
  const onKey = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (/^[0-9]$/.test(e.key)) typeKey(e.key);
    else if (e.key === 'Backspace') typeKey('back');
    else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) onSearchGo();
    else return;
    e.preventDefault();
  };
  document.addEventListener('keydown', onKey);
  // Both searches side by side: a row of 24 dots each, the candles looked at lit, and the count.
  const vsRow = (key: 'tree' | 'row', label: string) => {
    const dots = Array.from({ length: 24 }, () => h('span', { class: 'lt-vs-dot' }));
    const num = h('span', { class: 'lt-vs-num', 'data-testid': `lights-vs-${key}` });
    const el = h('div', { class: `lt-vs-line lt-vs-${key}` }, h('span', { class: 'lt-vs-label' }, label), h('span', { class: 'lt-vs-dots', 'aria-hidden': 'true' }, ...dots), num);
    return {
      el,
      set: (n: number | undefined) => {
        dots.forEach((d, i) => d.classList.toggle('lt-vs-on', n !== undefined && i < n));
        num.textContent = n === undefined ? '' : String(n);
      },
    };
  };
  const vsTree = vsRow('tree', 'Am Baum');
  const vsLine = vsRow('row', 'Der Reihe nach');
  const vs = h('div', { class: 'lt-vs', 'data-testid': 'lights-vs', hidden: true, role: 'group', 'aria-label': 'Wie viele Kerzen angeschaut' }, vsTree.el, vsLine.el);
  const controls = h('div', { class: 'lt-controls' }, searchBox, vs);
  const explainBody = h('div', { class: 'lt-explain-body' });
  const explainBox = h(
    'details',
    { class: 'lt-explain advent-resolution', 'data-testid': 'lights-explain', hidden: true },
    h('summary', {}, 'Was steckt dahinter?'),
    explainBody,
  );
  explainBox.addEventListener('toggle', () => {
    if (explainBox.open) explainBox.scrollIntoView({ block: 'nearest', behavior: rm ? 'auto' : 'smooth' });
  });
  /** After a search: the first time the card pops in folded; later searches only update it (open or folded). */
  const showExplain = (last: { value: number; looked: number; row: number; found: boolean }) => {
    explainBody.replaceChildren(...explainSearch(last));
    if (!explainBox.hidden) return;
    explainBox.hidden = false;
    if (!rm) explainBox.classList.add('lt-pop');
  };
  const root = h('div', { class: 'lights', 'data-testid': 'lights' }, tree, controls, explainBox);

  // ---------------------------------------------------------------- state

  let running = false;
  let fast = false;

  const speak = (text: string) => {
    say.textContent = text;
    say.classList.remove('lt-pop');
    if (!rm) {
      void say.offsetWidth;
      say.classList.add('lt-pop');
    }
  };

  const pathOf = (days: number[]) => days.map((d, i) => `${i ? 'L' : 'M'}${doorBox(d).x} ${doorBox(d).y}`).join(' ');

  /** Puts out what the last search lit. */
  const putOut = () => {
    for (const n of tree.querySelectorAll('.lt-lit, .lt-skip, .lt-found, .lt-row')) n.classList.remove('lt-lit', 'lt-skip', 'lt-found', 'lt-row');
    burnt.setAttribute('d', '');
    spark.classList.remove('lt-on');
    puff.classList.remove('lt-on');
    cmp.hidden = true;
    delete tree.dataset.looked;
    delete tree.dataset.found;
    delete tree.dataset.row;
  };

  // ---------------------------------------------------------------- the search

  const at = (day: number) => doorBox(day);
  const moveSpark = async (from: { x: number; y: number }, to: { x: number; y: number }, ms: number) => {
    if (rm || ms <= 0) {
      spark.setAttribute('transform', `translate(${to.x} ${to.y})`);
      if (ms > 0) await wait(ms);
      return;
    }
    const t0 = performance.now();
    await new Promise<void>((resolve) => {
      const frame = (now: number) => {
        if (disposed) return resolve();
        const k = Math.min(1, (now - t0) / ms);
        spark.setAttribute('transform', `translate(${from.x + (to.x - from.x) * k} ${from.y + (to.y - from.y) * k})`);
        if (k < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
  };

  /** The comparison tag: the number searched for, the sign, the candle's door number. */
  const showCmp = (day: number, value: number, go: 'here' | 'left' | 'right', empty: boolean) => {
    const sign = go === 'here' ? '=' : go === 'left' ? '<' : '>';
    const arrow = go === 'here' ? '✓' : go === 'left' ? '↙' : '↘';
    placeCmp(day);
    cmp.hidden = false;
    cmp.className = `lt-cmp lt-cmp-${go}${day === TOP ? ' lt-cmp-side' : ''}${empty ? ' lt-cmp-none' : ''}`;
    cmp.replaceChildren(
      h('span', { class: 'lt-cmp-v' }, String(value)),
      h('span', { class: 'lt-cmp-sign' }, sign),
      h('span', { class: 'lt-cmp-k' }, String(day)),
      h('span', { class: 'lt-cmp-arrow', 'aria-hidden': 'true' }, arrow),
      ...(empty ? [h('span', { class: 'lt-cmp-empty' }, 'leer')] : []),
    );
    cmp.dataset.day = String(day);
    cmp.dataset.go = go;
    if (!rm) {
      cmp.classList.remove('lt-pop');
      void cmp.offsetWidth;
      cmp.classList.add('lt-pop');
    }
  };

  /** Where the comparison tag sits: below the candle (beside the top one). */
  const placeCmp = (day: number) => {
    const b = doorBox(day);
    cmp.classList.toggle('lt-cmp-side', day === TOP);
    cmp.setAttribute('style', day === TOP ? placeAt(b.x + b.half + 2, b.y) : placeAt(b.x, b.y + b.half + 1));
  };

  async function runSearch() {
    if (running) return;
    if (!entry) {
      speak('Tipp eine Zahl ein, zum Beispiel 17!');
      return;
    }
    const value = Number(entry);
    entryFresh = true;
    chimes.wake();
    running = true;
    fast = false;
    putOut();
    tree.dataset.running = '1';
    for (const k of keys) k.disabled = true;
    searchCount.textContent = '';
    vsTree.set(undefined);
    vsLine.set(undefined);
    // Suchen becomes Schneller in the same place.
    searchGo.textContent = 'Schneller';
    onSearchGo = () => {
      if (!running) return;
      fast = true;
      searchGo.disabled = true;
    };
    const { looks, found } = search(value);
    const step = () => (fast ? 120 : rm ? 0 : 420);
    const dwell = () => (fast ? 250 : 1300);
    spark.classList.add('lt-on');
    let prev = at(TOP);
    spark.setAttribute('transform', `translate(${prev.x} ${prev.y})`);
    for (let i = 0; i < looks.length; i++) {
      const l = looks[i]!;
      const p = at(l.day);
      if (i > 0) await moveSpark(prev, p, step());
      if (disposed) return;
      prev = p;
      nodeOf(l.day).classList.add('lt-lit');
      tree.dataset.looked = String(i + 1);
      burnt.setAttribute('d', pathOf(looks.slice(0, i + 1).map((x) => x.day)));
      chimes.candle(i * 3);
      showCmp(l.day, value, l.go, l.go !== 'here' && l.next === undefined);
      speak(stepSay(value, l.day, l.go, l.go !== 'here' && l.next === undefined));
      if (l.go !== 'here') {
        // The branch the search leaves goes dim: there it never has to look.
        const other = KIDS.get(l.day)![l.go === 'left' ? 'right' : 'left'];
        if (other !== undefined) for (const d of branch(other)) nodeOf(d).classList.add('lt-skip');
      }
      await wait(dwell());
      if (disposed) return;
    }
    // Everything the search never looked at stays dark.
    const seen = new Set(looks.map((l) => l.day));
    for (let d = 1; d <= 24; d++) if (!seen.has(d)) nodeOf(d).classList.add('lt-skip');
    spark.classList.remove('lt-on');
    if (found !== undefined) {
      nodeOf(found).classList.add('lt-found');
      chimes.star();
    } else {
      puff.setAttribute('transform', `translate(${prev.x} ${prev.y - 8})`);
      puff.classList.add('lt-on');
      chimes.puff();
    }
    const n = looks.length;
    tree.dataset.found = found === undefined ? '' : String(found);
    searchCount.textContent = `${n} von 24 Kerzen angeschaut`;
    vs.hidden = false;
    vsTree.set(n);
    speak(
      found !== undefined
        ? `Gefunden! Nur ${n} von 24 Kerzen angeschaut.`
        : `Die ${value} hängt nicht am Baum. Das war nach ${n} von 24 Kerzen klar.`,
    );
    const row = linearSearch(value);
    if (!rm) {
      await wait(fast ? 500 : 2200);
      if (disposed) return;
      await runRow(value, row.looks);
      if (disposed) return;
    }
    // The result of both: the tree's way stays out, the row's candles stay lit.
    putOut();
    for (const d of row.looks) nodeOf(d).classList.add('lt-row');
    for (let d = 1; d <= 24; d++) if (!row.looks.includes(d)) nodeOf(d).classList.add('lt-skip');
    if (row.found !== undefined) nodeOf(row.found).classList.add('lt-found');
    tree.dataset.found = found === undefined ? '' : String(found);
    tree.dataset.row = String(row.looks.length);
    vsLine.set(row.looks.length);
    speak(compareSay(value, n, row.looks.length, found !== undefined));
    running = false;
    delete tree.dataset.running;
    searchGo.disabled = false;
    searchGo.textContent = 'Suchen';
    onSearchGo = () => void runSearch();
    for (const k of keys) k.disabled = false;
    showExplain({ value, looked: n, row: row.looks.length, found: found !== undefined });
  }

  /** The same number one by one: the flame hops through the doors in number order, quicker than the tree search. */
  async function runRow(value: number, looks: number[]) {
    putOut();
    speak(`Und jetzt ohne den Baum: der Reihe nach, 1, 2, 3 … Wo ist die ${value}?`);
    await wait(fast ? 200 : 1200);
    if (disposed) return;
    spark.classList.add('lt-on');
    let prev = at(looks[0]!);
    spark.setAttribute('transform', `translate(${prev.x} ${prev.y})`);
    for (let i = 0; i < looks.length; i++) {
      const d = looks[i]!;
      const p = at(d);
      if (i > 0) await moveSpark(prev, p, fast ? 40 : 110);
      if (disposed) return;
      prev = p;
      nodeOf(d).classList.add('lt-row');
      const hit = d === value;
      cmp.hidden = false;
      placeCmp(d);
      cmp.className = `lt-cmp lt-cmp-row${hit ? ' lt-cmp-here' : ''}${d === TOP ? ' lt-cmp-side' : ''}`;
      cmp.replaceChildren(h('span', { class: 'lt-cmp-v' }, String(value)), h('span', { class: 'lt-cmp-sign' }, hit ? '=' : '≠'), h('span', { class: 'lt-cmp-k' }, String(d)));
      cmp.dataset.day = String(d);
      vsLine.set(i + 1);
      chimes.candle(Math.min(i, 23));
      await wait(fast ? 40 : hit ? 700 : 140);
      if (disposed) return;
    }
    spark.classList.remove('lt-on');
  }

  // Start: the keypad is there, the children say what to do.
  showEntry();
  speak('Die Türchen hängen sortiert: links die kleineren Zahlen, rechts die größeren. Such dir eine Zahl aus, irgendeine!');

  return {
    root,
    dispose: () => {
      disposed = true;
      document.removeEventListener('keydown', onKey);
      for (const id of timers) clearTimeout(id);
      timers.clear();
      chimes.close();
    },
  };
}
