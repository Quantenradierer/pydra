/**
 * Geheimbotschaft knacken: ported almost line by line from prototypes/geheimbotschaft/index.html (the accepted version).
 * Differences: the DOM lives in the stage host (ids prefixed `gb-`), the stage's exit button sits in the top bar,
 * the game always starts at Botschaft 1 (no `?level=`), and the last card ("Sicher!") is not shown in the game: its
 * text goes to `stage.end()`, onto the door's final page (whose "Noch mal" starts again at Botschaft 1). Timers are cleared on dispose.
 */
import type { Stage, StageGame } from '../stage.ts';

type Kind = 'caesar' | 'sub' | 'roll' | 'final';
interface Level { kind: Kind; plain: string; shift?: number; seed?: number; shifts?: number[] }
interface Opts { shift?: number; seed?: number; shifts?: number[] }
interface Cell { p: string; c: string; li: number; w: number }
interface Word { cells: number[]; punct: string }
interface Sel { c: string; col: number | null }
interface Game {
  n: number; cells: Cell[]; words: Word[]; map: Record<string, string>; shift: number | null; P: number | null;
  colShift: (number | undefined)[]; phase: 'A' | 'P' | null; sel: Sel | null; moves: number; misses: number; aTries: number;
  done: boolean; say: string | null; full: boolean; prev: string[]; okW: Set<number>; lock: string | null;
  cracked: Set<string>; spyKn: string[]; spy: 'cracked' | 'try' | 'safe' | null; busy: boolean; seenP: Set<number>;
  focus?: number | null; usedSugg?: boolean; toldGreen?: boolean;
}

const HTML = `<div class="gb-app">
  <div id="gb-top"><span id="gb-lvl"></span><span id="gb-prog"><span class="track"><span class="fill"></span><span class="goal"></span></span><span id="gb-pct"></span></span></div>
  <div id="gb-hint" data-testid="gb-hint"></div>
  <div id="gb-mine"></div>
  <div id="gb-sugg"></div>
  <div id="gb-msg"></div>
  <div class="sec" id="gb-barsec">
    <h3 id="gb-barh"></h3>
    <div id="gb-per" class="hidden"></div>
    <div id="gb-charts"></div>
  </div>
  <div class="sec" id="gb-keysec">
    <h3 id="gb-keyh"></h3>
    <div id="gb-keys"></div>
  </div>
  <div id="gb-card" class="hidden" data-testid="gb-card"><h2 id="gb-cT"></h2><div id="gb-cB"></div><button id="gb-cBtn" data-testid="gb-card-button"></button></div>
</div>`;

export function startGame(stage: Stage): StageGame {
const host = stage.host;
host.innerHTML = HTML;
host.querySelector('#gb-top')!.appendChild(stage.exitButton);
const $ = <T extends HTMLElement = HTMLElement>(s: string): T => host.querySelector<T>(s.replace(/#/g, '#gb-'))!;
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ix = (c: string) => c.charCodeAt(0) - 65, ch = (i: number) => A[(i % 26 + 26) % 26]!;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DE: Record<string, number> = { E: 17.4, N: 9.8, I: 7.6, S: 7.3, R: 7.0, A: 6.5, T: 6.2, D: 5.1, H: 4.8, U: 4.4, L: 3.4, C: 3.1, G: 3.0, M: 2.5, O: 2.5, B: 1.9, W: 1.9, F: 1.7, K: 1.2, Z: 1.1, P: .8, V: .7, J: .3, Y: .1, X: .1, Q: .1 };
const DEK = Object.keys(DE);
const CN = ['Rot', 'Blau', 'Gelb', 'Lila', 'Grün'];
const GOAL = 0.8; // share of letters in finished words at which the rest reads itself

const LEVELS: Level[] = [
  { kind: 'caesar', plain: 'DER SCHATZ LIEGT UNTER DER ALTEN EICHE AM SEE. KOMMT HEUTE NACHT, ABER LEISE.', shift: 3 },
  { kind: 'sub', plain: 'TREFFEN HEUTE UM ZEHN AN DER ALTEN MUEHLE. BRINGT DIE KARTE MIT. NIEMAND DARF UNS SEHEN, DENN DIE ANDEREN SUCHEN DEN SCHATZ AUCH. ERST WENN ES DUNKEL IST, GRABEN WIR.', seed: 7 },
  { kind: 'sub', plain: 'DIE TRUHE IST LEER. JEMAND WAR SCHNELLER ALS WIR. ER HAT SPUREN IM SAND HINTERLASSEN, SIE FUEHREN ZUM FLUSS. WIR FOLGEN IHNEN NOCH IN DIESER NACHT.', seed: 11 },
  { kind: 'roll', plain: 'WIR HABEN DIE TRUHE. DIESEN CODE KNACKT IHR NIE, DENN DER SCHLUESSEL WECHSELT BEI JEDEM BUCHSTABEN. ZAEHLEN HILFT EUCH NICHT MEHR. DIE BEUTE GEHOERT JETZT UNS.', shifts: [1, 23, 18] },
  { kind: 'final', plain: 'DIE ECHTE BEUTE WAR NIE IN DER TRUHE. SIE LIEGT HINTER DER ALTEN MUEHLE UNTER DEM GROSSEN STEIN.' },
];
const LOCKS = [
  { id: 'shift', name: 'Verschieben', sub: 'wie Botschaft 1' },
  { id: 'sub', name: 'Ersetzen', sub: 'wie Botschaft 2 und 3' },
  { id: 'roll', name: '3 Schlüssel im Wechsel', sub: 'wie Botschaft 4' },
  { id: 'otp', name: 'Jeder Buchstabe ein neuer Schlüssel', sub: 'der Schlüssel wiederholt sich nie' },
];

function rng(s: number) { return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; }
function derange(seed: number): number[] { const r = rng(seed); for (;;) { const p = [...Array(26).keys()]; for (let i = 25; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j]!, p[i]!]; } if (p.every((v, i) => v !== i)) return p; } }
const OTP = (() => { const r = rng(4242); return Array.from({ length: 200 }, () => Math.floor(r() * 26)); })();

function parse(plain: string) {
  const cells: Cell[] = [], words: Word[] = []; let cur: Word | null = null, li = 0;
  for (const c of plain) {
    if (/[A-Z]/.test(c)) { if (!cur) { cur = { cells: [], punct: '' }; words.push(cur); } cur.cells.push(cells.length); cells.push({ p: c, c: '', li: li++, w: words.length - 1 }); }
    else if (c === ' ') cur = null; else if (cur) cur.punct += c;
  }
  return { cells, words };
}
function encrypt(cells: Cell[], kind: string, o: Opts) {
  const perm = kind === 'sub' ? derange(o.seed!) : null;
  cells.forEach(x => { const p = ix(x.p); x.c = ch(kind === 'caesar' ? p + o.shift! : kind === 'sub' ? perm![p]! : kind === 'roll' ? p + o.shifts![x.li % o.shifts!.length]! : p + OTP[x.li % OTP.length]!); });
}

let L!: Level, G!: Game, timers: ReturnType<typeof setTimeout>[] = [];
// The crack reveal: when one action fills in many letters, they roll into place word by word (see reveal()).
let fx: { mode: 'shift' | 'rand'; end: number } | null = null, anim = false;
const later = (fn: () => void, ms: number) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
function load(n: number) {
  timers.forEach(clearTimeout); timers = []; fx = null; anim = false;
  L = LEVELS[n]!;
  const { cells, words } = parse(L.plain);
  if (L.kind !== 'final') encrypt(cells, L.kind, L);
  G = { n, cells, words, map: {}, shift: null, P: null, colShift: [], phase: L.kind === 'roll' ? 'A' : null, sel: null,
    moves: 0, misses: 0, aTries: 0, done: false, say: null, full: false, prev: cells.map(() => ''), okW: new Set(),
    lock: null, cracked: new Set(), spyKn: cells.map(() => ''), spy: null, busy: false, seenP: new Set() };
  $('#card').classList.add('hidden');
  render();
}

// ---------- model ----------
const colorMode = () => !!G.P && (G.phase === 'P' || L.kind === 'final');
const colOf = (x: Cell) => colorMode() ? x.li % G.P! : null;
function counts(list: Cell[]): [string, number][] { const k: Record<string, number> = {}; for (const x of list) k[x.c] = (k[x.c] || 0) + 1; return Object.entries(k).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); }
function shown(i: number): string {
  const x = G.cells[i]!;
  if (G.full) return x.p;
  if (L.kind === 'final') return G.lock ? G.spyKn[i]! : x.p;
  if (L.kind === 'caesar') return G.shift == null ? '' : ch(ix(x.c) - G.shift);
  if (G.phase === 'P') { const s = G.P ? G.colShift[x.li % G.P] : null; return s == null ? '' : ch(ix(x.c) - s); }
  return G.map[x.c] || '';
}
function wordState(w: number) {
  const cs = G.words[w]!.cells; let filled = true, right = true;
  for (const i of cs) { const s = shown(i); if (!s) filled = false; if (s !== G.cells[i]!.p) right = false; }
  return right ? 'ok' : filled && cs.length >= 3 ? 'bad' : '';
}
function readShare() { let k = 0; G.words.forEach((wd, w) => { if (wordState(w) === 'ok') k += wd.cells.length; }); return k / G.cells.length; }
function allRight() { return G.cells.every((x, i) => shown(i) === x.p); }
function selCells() { if (!G.sel) return []; const sel = G.sel; return G.cells.map((x, i) => i).filter(i => G.cells[i]!.c === sel.c && (sel.col == null || colOf(G.cells[i]!) === sel.col)); }
const truthOf = (c: string) => G.cells.find(x => x.c === c)!.p;
const wordStr = (w: number) => G.words[w]!.cells.map(i => shown(i) || '_').join('');
function topFree() { const cs = counts(G.cells); const f = cs.find(([c]) => !G.map[c]); return f && f[0]; }
function sureSigns() { const s = new Set<string>(); G.words.forEach((wd, w) => { if (wordState(w) === 'ok') wd.cells.forEach(i => s.add(G.cells[i]!.c)); }); return s; }
// common German short words, most frequent first (the chips show the first ones that fit)
const SMALL: Record<number, string[]> = {
  2: 'ES ER IN ZU DA SO AN AM IM UM JA DU WO OB AB JE NA OH EI'.split(' '),
  3: ('DIE DER UND DAS DEN IST ICH SIE MIT DEM EIN AUF DES VON AUS WIR WAR HAT BEI NUR ALS WIE WAS MAN ' +
    'ZUM ZUR IHR UNS BIS NUN WER IHM IHN MIR DIR MAL GUT NEU NIE WEN WEG ALT OFT HIN HER TAG BIN ' +
    'GAR SAH KAM GAB LAG TUN ORT ART NOT ROT ARM SEE TAT RAT TOD OHR UHR EIS MUT TEE ACH LOS NAH ' +
    'HUT BUS AST ELF RAD TOR ZOO').split(' ') };
const MAXCHIPS = 5; // one row on a 390 px phone
function suggestions(w: number | null | undefined): string[] | null { // German 2- and 3-letter words that fit the letters the player trusts in word w
  if (w == null || L.kind !== 'sub' || G.done) return null;
  const cs = G.words[w]!.cells, n = cs.length; if (!SMALL[n] || wordState(w) === 'ok') return null;
  // a full 2-letter word never turns red, so offering words for it would tell that it is wrong
  if (n === 2 && cs.every(i => shown(i))) return null;
  const red = wordState(w) === 'bad', sure = sureSigns();
  const fixed = cs.map(i => { const t = shown(i); return t && (!red || sure.has(G.cells[i]!.c)) ? t : ''; });
  if (!fixed.some(Boolean)) return null;
  const sg = cs.map(i => G.cells[i]!.c);
  return SMALL[n].filter(W => {
    for (let j = 0; j < n; j++) {
      if (fixed[j] && fixed[j] !== W[j]) return false;
      for (let k = 0; k < n; k++) if ((sg[j] === sg[k]) !== (W[j] === W[k])) return false;
      const o = signOf(W[j]!); if (!fixed[j] && o && o !== sg[j] && sure.has(o)) return false;
    }
    return true; });
}
function useWord(W: string) {
  const w = G.focus; if (w == null || anim) return;
  const before = okNow(), beforeBad = badNow();
  const cs = G.words[w]!.cells; let wrong = false;
  cs.forEach((i, j) => { const c = G.cells[i]!.c, p = W[j]!; if (G.map[c] === p) return; const o = signOf(p); if (o) delete G.map[o]; G.map[c] = p; if (truthOf(c) !== p) wrong = true; });
  G.moves++; if (wrong) G.misses++; G.usedSugg = true; G.sel = null; G.focus = null;
  afterAssign(before, beforeBad, '');
}
const okNow = () => new Set(G.words.map((_, w) => w).filter(w => wordState(w) === 'ok'));
const badNow = () => new Set(G.words.map((_, w) => w).filter(w => wordState(w) === 'bad'));
function signOf(p: string) { return Object.keys(G.map).find(c => G.map[c] === p); }

// ---------- player actions ----------
function select(c: string, col: number | null, w?: number) {
  if (G.done || G.busy || anim || L.kind === 'final') return;
  if (G.phase === 'P' && G.P == null) { G.say = '<span>Wähle erst unten, <b>wie viele Farben</b>.</span>'; render(); return; }
  if (G.sel && G.sel.c === c && G.sel.col === col && (w == null || w === G.focus)) { G.sel = null; G.focus = null; G.say = null; render(); return; }
  G.sel = { c, col }; G.say = null; G.focus = w == null ? null : w;
  render();
}
function guess(p: string) {
  if (G.done || G.busy || anim || L.kind === 'final') return;
  if (!G.sel) { G.say = '<span>Tippe zuerst ein <b>Geheimzeichen</b> an: einen Balken oder ein Zeichen in der Botschaft.</span>'; render(); return; }
  const c = G.sel.c;
  const before = okNow(), beforeBad = badNow(); G.focus = null;
  if (L.kind === 'caesar') {
    const sh = (ix(c) - ix(p) + 26) % 26;
    if (G.shift === sh) return;
    G.shift = sh; G.moves++; G.say = null;
    const wrong = sh !== L.shift; if (wrong) G.misses++;
    reveal('shift', () => {
      if (allRight()) { win(); return; }
      if (wrong) G.say = `<span><span class="ci">${c}</span> = ${p}? Dann heißt es <span class="pat">${wordStr(0)} ${wordStr(1)} …</span> <span class="bad">Kein Deutsch.</span></span>`;
      render();
    });
    return;
  }
  if (G.phase === 'P') {
    const col = G.sel.col!, sh = (ix(c) - ix(p) + 26) % 26;
    G.colShift[col] = sh; G.moves++; G.sel = null;
    const mine = G.cells.map((x, i) => i).filter(i => G.cells[i]!.li % G.P! === col);
    const good = mine.every(i => shown(i) === G.cells[i]!.p);
    if (!good) G.misses++;
    G.say = null;
    reveal('shift', () => {
    if (good && allRight()) { win(); return; }
    G.say = good ? `<span class="ok">${CN[col]} ist geknackt! Ein Buchstabe genügte.</span>`
      : G.P === 3 ? `<span>${CN[col]} mit <span class="ci">${c}</span> = ${p}: <span class="bad">kein Deutsch.</span> Welcher Balken ist in ${CN[col]} am höchsten?</span>`
        : `<span>${CN[col]} ergibt so <span class="bad">kein Deutsch</span>. Bei ${G.P} Farben ragt kein Balken heraus.</span>`;
    render();
    });
    return;
  }
  // substitution (and phase A of the rolling key): a pencilled guess for one sign
  if (G.map[c] === p) { delete G.map[c]; G.say = `<span><span class="ci">${c}</span> ist wieder offen.</span>`; G.sel = null; render(); return; }
  const old = signOf(p); if (old) delete G.map[old];
  G.map[c] = p; G.moves++;
  if (L.kind === 'sub' && truthOf(c) !== p) G.misses++;
  G.sel = null;
  if (G.phase === 'A') {
    G.aTries++;
    G.say = G.aTries === 1 ? `<span>Hm. Kein einziges Wort ergibt Sinn. Noch ein Zeichen?</span>` : `<span class="bad">Wieder nichts.</span>`;
    render();
    if (G.aTries >= 2) later(whyCard, RM ? 700 : 1500);
    return;
  }
  afterAssign(before, beforeBad, old && old !== c ? ` (${p} war vorher <span class="ci">${old}</span>)` : '');
}
function afterAssign(before: Set<number>, beforeBad: Set<number>, moved: string) {
  const nowOk = [...okNow()].filter(w => !before.has(w)), nowBad = [...badNow()].filter(w => !beforeBad.has(w));
  if (nowOk.length) { const ws = [...new Set(nowOk.map(wordStr))]; G.say = `<span><span class="ok">Lesbar: ${ws.slice(0, 3).join(', ')}${ws.length > 3 ? ' …' : ''}</span>${moved}${!G.toldGreen && L.kind === 'sub' ? '<br>Grün ist sicher, blau nur geraten.' : ''}</span>`; G.toldGreen = true; }
  else if (nowBad.length) G.say = `<span><span class="pat bad">${wordStr(nowBad[0]!)}</span> passt nicht. Ein <b>blauer</b> Buchstabe darin stimmt nicht.${moved}</span>`;
  else G.say = null;
  render();
  if (readShare() >= GOAL) finishRead();
}
function finishRead() {
  G.done = true; G.sel = null;
  later(() => { G.full = true; G.say = '<span class="ok">Den Rest liest du jetzt von selbst!</span>'; reveal('rand', () => later(win, RM ? 600 : 1000)); }, RM ? 400 : 900);
}
// Render, letting every letter that changes roll into place, word by word through the message ('shift': it counts
// back through the alphabet from its secret sign, so the player sees the same shift on every letter; 'rand': it
// rolls through random letters). Input is blocked until the last letter has landed, then `after` runs.
// With reduced motion it is the plain instant render.
function reveal(mode: 'shift' | 'rand', after: () => void) {
  if (RM) { render(); after(); return; }
  fx = { mode, end: 0 }; anim = true;
  render();
  const end = fx.end; fx = null;
  later(() => { anim = false; after(); }, end);
}
const FRAME = 85; // ms per rolling letter
function rollFrames(c: string, to: string, mode: 'shift' | 'rand'): string[] {
  if (mode === 'rand') return Array.from({ length: 5 }, () => { let r: string; do r = ch(Math.floor(Math.random() * 26)); while (r === to); return r; });
  const s = (ix(c) - ix(to) + 26) % 26, n = Math.min(s, 6);
  return Array.from({ length: n }, (_, k) => ch(ix(c) - Math.round(k * s / n)));
}
function setP(p: number) {
  if (G.done || G.busy || anim) return;
  G.P = p; G.sel = null; G.colShift = []; G.seenP.add(p);
  G.say = p === 3 ? '<span>Jede Farbe hat wieder <b>einen Balken, der herausragt</b>. Tippe ihn an.</span>'
    : `<span>Hm, bei ${p} Farben sind alle Balken <b>flach</b>.${G.seenP.size === 1 ? ' Probier eine andere Zahl.' : ''}</span>`;
  render();
}

// ---------- cards ----------
const WIN: [string, string][] = [
  ['Geknackt!', '<p>Jeder Buchstabe war um <b>3 Stellen</b> verschoben: aus A wurde d, aus E wurde h.</p><p>Darum verriet ein einziges Zeichen, das häufigste, alle anderen.</p><p class="m">Nächste Botschaft: Jetzt bekommt jeder Buchstabe ein eigenes, zufälliges Zeichen.</p>'],
  ['Geknackt!', '<p>Ein Treffer verrät jetzt nur sich selbst. Aber die höchsten Balken passten wieder zu E und N, und den Rest haben die Wörter verraten.</p><p class="m">Das klappt nur bei langen Botschaften: In drei Wörtern gibt es kaum etwas zu zählen.</p>'],
  ['Geknackt!', '<p>Hohe Balken zuerst, dann die Wörter lesen: So knackt man jede Ersetzung, egal wie wild die Zeichen aussehen.</p><p class="m">Die Bande hat das auch gemerkt. Ihre nächste Botschaft ist anders …</p>'],
  ['Geknackt!', '<p>Drei Schlüssel im Wechsel, und jede Farbe war wieder so einfach wie Botschaft 1.</p><p>Ihr Fehler: <b>Der Schlüssel wiederholt sich.</b> Darum gab es in jeder Farbe wieder ein E, das herausragt.</p><p class="m">Jetzt schickst du eine Botschaft, und die Bande liest mit.</p>'],
];
function stats() { return `<p class="m">${G.moves} Zuordnung${G.moves === 1 ? '' : 'en'}${G.misses ? `, davon ${G.misses} daneben` : ', keine daneben!'}</p>`; }
function win() {
  G.done = true; G.full = true; G.sel = null; G.say = '<span class="ok"><b style="color:inherit">Geknackt!</b></span>'; render();
  later(() => { const [t, b] = WIN[G.n]!; card(t, b + stats(), 'Nächste Botschaft', () => load(G.n + 1)); }, RM ? 300 : 1300);
}
function miniChart(list: number[], max: number) { return `<span class="mini">${list.map(n => `<i style="height:${Math.round(n / max * 56)}px"></i>`).join('')}</span>`; }
function whyCard() {
  if (G.phase !== 'A') return;
  const prev = parse(LEVELS[2]!.plain).cells; encrypt(prev, 'sub', LEVELS[2]!);
  const a = counts(prev).slice(0, 10).map(x => x[1]), b = counts(G.cells).slice(0, 10).map(x => x[1]);
  const mx = Math.max(a[0]!, b[0]!);
  card('Was ist hier los?', `<div class="cmp"><figure>${miniChart(a, mx)}Botschaft 3</figure><figure>${miniChart(b, mx)}diese</figure></div><p>Hier ragt <b>kein Balken heraus</b>. Das E steckt mal hinter diesem, mal hinter jenem Zeichen: Die Bande wechselt den Schlüssel von Buchstabe zu Buchstabe.</p><p>Aber vielleicht wiederholt sich der Wechsel? Dann gehört jeder 2., 3. oder 4. Buchstabe zusammen.</p><p class="m">Färbe die Botschaft und finde heraus, wie viele Schlüssel sich abwechseln.</p>`, 'Färben', () => { G.phase = 'P'; G.map = {}; G.say = null; render(); });
}
function card(t: string, b: string, btn: string, fn: () => void) {
  $('#cT').textContent = t; $('#cB').innerHTML = b; $('#cBtn').textContent = btn;
  $('#cBtn').onclick = () => { $('#card').classList.add('hidden'); fn(); };
  $('#card').classList.remove('hidden');
}

// ---------- the last level: the gang attacks the player's message ----------
function chooseLock(id: string) {
  if (G.busy || G.done) return;
  G.lock = id; G.busy = true; G.spyKn = G.cells.map(() => ''); G.P = null; G.spy = null;
  const o = { shift: 5, seed: 23, shifts: [4, 17, 9] };
  encrypt(G.cells, id === 'shift' ? 'caesar' : id, o);
  // rv: the letters this step fills in roll into place (reveal()); pre is the line shown while they roll
  const steps: { s: string; ms: number; fx?: () => void; rv?: 'shift' | 'rand'; pre?: string }[] = [];
  const say = (s: string, ms: number, fx?: () => void, rv?: 'shift' | 'rand', pre?: string) => steps.push({ s, ms, fx, rv, pre });
  say('Die Bande fängt sie ab und zählt …', RM ? 900 : 1300, () => { G.spy = null; });
  const attempt = (p: number): { ok: boolean; flat?: boolean; d?: string[] } => { // p colours: in every colour the highest bar is E
    const sh: number[] = [];
    for (let s = 0; s < p; s++) { const c = counts(G.cells.filter(x => x.li % p === s)); if (c[1] && c[1][1] === c[0]![1]) return { ok: false, flat: true }; sh.push((ix(c[0]![0]) - 4 + 26) % 26); }
    const d = G.cells.map(x => ch(ix(x.c) - sh[x.li % p]!));
    return { ok: d.every((v, i) => v === G.cells[i]!.p), d };
  };
  if (id === 'sub') {
    const top = counts(G.cells)[0]![0];
    say(`<span>Höchster Balken: <span class="ci">${top}</span>. Das ist bestimmt E.</span>`, 1500, () => { G.cells.forEach((x, i) => { if (x.c === top) G.spyKn[i] = 'E'; }); });
    say('<span>Dann die nächsten Balken, dann die Wörter …</span>', 1500, () => { G.cells.forEach((x, i) => { if ('ENRTI'.includes(x.p)) G.spyKn[i] = x.p; }); });
    say('<span>Lesbar!</span>', 1200, () => { G.cells.forEach((x, i) => G.spyKn[i] = x.p); G.spy = 'cracked'; }, 'rand');
  } else {
    let won = false;
    for (let p = 1; p <= 5 && !won; p++) {
      const r = attempt(p);
      const lead = p === 1 ? 'Höchster Balken = E?' : `${p} Schlüssel im Wechsel? ${p} Farben, in jeder der höchste Balken = E?`;
      if (r.flat) { say(`<span>${lead} Kein Balken ragt heraus.</span>`, p > 1 ? 1000 : 1300, () => { G.P = p > 1 ? p : null; G.spyKn = G.cells.map(() => ''); }); continue; }
      if (r.ok) { say(`<span>${lead} <b>Lesbar!</b></span>`, 1400, () => { G.P = p > 1 ? p : null; G.spyKn = r.d!.slice(); G.spy = 'cracked'; }, 'shift', `<span>${lead}</span>`); won = true; }
      else say(`<span>${lead} Kein Deutsch.</span>`, p > 1 ? 1000 : 1300, () => { G.P = p > 1 ? p : null; G.spyKn = r.d!.slice(); G.spy = 'try'; });
    }
    if (!won) say('<span>Mehr Farben? Dann bleiben pro Farbe kaum Zeichen zum Zählen.</span>', RM ? 1100 : 1400, () => { G.P = null; G.spyKn = G.cells.map(() => ''); G.spy = 'safe'; });
  }
  let k = 0;
  const run = () => { const st = steps[k++]; if (!st) { finishLock(); return; } if (st.fx) st.fx();
    const wait = () => later(run, RM ? Math.min(st.ms, 900) : st.ms);
    if (st.rv) { if (st.pre) G.say = st.pre; reveal(st.rv, () => { G.say = st.s; render(); wait(); }); return; }
    G.say = st.s; render(); wait(); };
  run();
}
function finishLock() {
  G.busy = false;
  if (G.spy === 'cracked') {
    G.cracked.add(G.lock!);
    G.say = '<span class="bad">Geknackt! Die Bande weiß jetzt, wo die Beute liegt.</span>';
    render();
    later(() => { if (G.lock && !G.busy) { G.say = '<span>Nimm ein anderes Schloss.</span>'; render(); } }, 2600);
    return;
  }
  G.done = true; G.P = null;
  G.say = '<span class="ok">Die Bande gibt auf. Nichts zu zählen!</span>'; render();
  later(() => {
    stage.end({ title: 'Sicher!', body: `<p>Wenn sich der Schlüssel <b>nie</b> wiederholt, sind die Balken flach. Es gibt kein E zum Zählen, auch nicht in Farben.</p><p>So arbeitet moderne Verschlüsselung, zum Beispiel das Schloss im Browser: Sie mischt so gründlich, dass Zählen nie hilft.</p><p class="m">${G.cracked.size ? `Vorher geknackt: ${G.cracked.size} Schloss${G.cracked.size > 1 ? 'er' : ''}.` : 'Gleich beim ersten Versuch!'}</p>` });
  }, RM ? 600 : 1500);
}

// ---------- hints ----------
function nearWord() { // a word of 3+ letters that misses exactly one sign
  let best: { w: number; len: number } | null = null;
  G.words.forEach((wd, w) => { const open = new Set(wd.cells.filter(i => !shown(i)).map(i => G.cells[i]!.c));
    if (open.size === 1 && wd.cells.length >= 3 && wd.cells.every(i => !shown(i) || shown(i) === G.cells[i]!.p) && (!best || wd.cells.length > best.len)) best = { w, len: wd.cells.length }; });
  return best && (best as { w: number }).w;
}
function threeWord() { let b: number | null = null; G.words.forEach((wd, w) => { const sg = (wd.cells.length === 3 || wd.cells.length === 2) && suggestions(w); if (sg && sg.length && wd.cells.some(i => !shown(i)) && (b == null || sg.length < suggestions(b)!.length)) b = w; }); return b; }
function hint() {
  if (G.say != null) return G.say;
  const s = G.sel;
  if (L.kind === 'final') return G.lock ? '' : '<span>Schick deiner Bande diese Nachricht. Die andere Bande liest mit. <b>Wähle ein Schloss</b>, das sie nicht knackt.</span>';
  const n = s ? selCells().length : 0;
  if (L.kind === 'caesar') {
    const top = counts(G.cells)[0]![0];
    if (!s) return '<span>Abgefangen! Die Bande schreibt Deutsch. Tippe das Zeichen an, das <b>am häufigsten</b> vorkommt.</span>';
    if (s.c === top) return `<span><span class="ci">${s.c}</span> steht ${n}-mal da! Welcher deutsche Buchstabe ist <b>am häufigsten</b>? Unten bei den Tasten siehst du es.</span>`;
    return `<span><span class="ci">${s.c}</span> steht nur ${n}-mal da. Der höchste Balken ist <span class="ci">${top}</span>.</span>`;
  }
  if (G.phase === 'A') return s ? `<span>Was ist <span class="ci">${s.c}</span>? (${n}-mal)</span>` : '<span>Neue Botschaft der Bande. Knack sie wie gewohnt.</span>';
  if (G.phase === 'P') {
    if (G.P == null) return '<span>Wie viele Schlüssel wechseln sich ab? <b>Probier eine Zahl.</b></span>';
    if (s) return `<span>Was ist <span class="ci">${s.c}</span> in ${CN[s.col!]}? (${n}-mal)</span>`;
    return G.P === 3 ? '<span>Tippe in einer Farbe den höchsten Balken an.</span>' : '<span>Tippe einen Balken an, oder probier eine andere Zahl.</span>';
  }
  // substitution
  const k = Object.keys(G.map).length;
  if (s && G.focus != null && suggestions(G.focus)) { const sg = suggestions(G.focus)!;
    return sg.length ? `<span>Welches Wort ist <span class="pat">${wordStr(G.focus)}</span>? Tippe einen Vorschlag an, oder eine Taste für <span class="ci">${s.c}</span>.</span>`
      : `<span>Kein kurzes Wort passt zu <span class="pat">${wordStr(G.focus)}</span>. Ein blauer Buchstabe stimmt wohl nicht.</span>`; }
  if (s) {
    const cur = G.map[s.c];
    return `<span>Was ist <span class="ci">${s.c}</span>? (${n}-mal)${cur ? ` Jetzt: ${cur}. Tippe ${cur} zum Löschen.` : ''}</span>`;
  }
  if (k === 0 && G.n === 1) return '<span>Jetzt hat <b>jeder Buchstabe sein eigenes Zeichen</b>. Fang wieder mit dem höchsten Balken an.</span>';
  if (k === 1 && G.n === 1) return '<span>Und der <b>zweithöchste</b> Balken? Bei den Tasten siehst du, was im Deutschen danach kommt.</span>';
  if (k === 2 && G.n === 1 && nearWord() == null && (threeWord() == null || G.usedSugg)) return '<span>Ein Wort wird <span class="ok">grün</span>, wenn es stimmt. Weiter mit den hohen Balken.</span>';
  const bad = G.words.map((_, w) => w).filter(w => wordState(w) === 'bad');
  if (bad.length) return `<span><span class="pat bad">${wordStr(bad[0]!)}</span> passt nicht. Ein <b>blauer</b> Buchstabe darin stimmt nicht.</span>`;
  const tw = threeWord();
  if (tw != null && !G.usedSugg) return `<span>Kurze Wörter verraten viel: Nur wenige deutsche Wörter haben ${G.words[tw]!.cells.length} Buchstaben. Tippe <span class="pat">${wordStr(tw)}</span> an, ich zeige dir, welche passen.</span>`;
  const nw = nearWord();
  if (nw != null) return `<span>In <span class="pat">${wordStr(nw)}</span> fehlt nur ein Buchstabe.</span>`;
  if (k === 0) return '<span>Neue Botschaft, neue Zeichen. Du weißt, wie es geht: <b>hohe Balken zuerst</b>.</span>';
  return k < 4 ? '<span>Weiter mit den hohen Balken. Blau ist geraten, grün ist sicher.</span>' : '<span>Tippe ein Zeichen an.</span>';
}

// ---------- render ----------
function render() {
  $('#lvl').textContent = `Botschaft ${G.n + 1} von ${LEVELS.length}`;
  const showProg = L.kind === 'sub';
  $('#prog').style.visibility = showProg ? 'visible' : 'hidden';
  if (showProg) { const r = G.full ? 1 : readShare(); $('#prog .fill').style.width = Math.round(r * 100) + '%'; $('#prog .goal').style.left = GOAL * 100 + '%'; $('#pct').textContent = `${Math.round(r * 100)} % lesbar`; }
  const sgEl = $('#sugg'); sgEl.innerHTML = '';
  const sg = G.sel && G.focus != null ? suggestions(G.focus) : null;
  if (sg && sg.length) { sgEl.append('Passt:'); sg.slice(0, MAXCHIPS).forEach(W => { const b = document.createElement('button'); b.textContent = W; b.dataset.w = W; b.onclick = () => useWord(W); sgEl.appendChild(b); }); }
  $('#mine').innerHTML = L.kind === 'final' && G.lock ? `Deine Nachricht: <b>${L.plain}</b>` : '';
  // message
  const msg = $('#msg'); msg.innerHTML = '';
  const sc = new Set(selCells());
  const showCipher = L.kind !== 'final' || G.lock;
  let flipN = 0;
  const sureS = sureSigns();
  const rolling: { el: HTMLElement; cls: string[]; cells: { b: HTMLElement; c: string; to: string }[] }[] = [];
  const quiet = L.kind === 'sub' && !G.done && !G.sel && G.say == null && !G.words.some((_, w) => wordState(w) === 'bad');
  const near = quiet ? (!G.usedSugg && threeWord() != null ? threeWord() : nearWord()) : null;
  G.words.forEach((wd, w) => {
    const el = document.createElement('div'); el.className = 'w';
    if (w === near) el.classList.add('near');
    if (w === G.focus && G.sel) el.classList.add('foc');
    const cls: string[] = []; // the word's colour; while its letters roll it comes when the last one lands
    if (L.kind !== 'final') { const st = wordState(w); if (st) cls.push(st);
      if (st === 'ok' && !G.okW.has(w)) { G.okW.add(w); if (G.n > 0 && !G.full) cls.push('pop'); }
      if (st !== 'ok') G.okW.delete(w); }
    const rolls: { b: HTMLElement; c: string; to: string }[] = [];
    wd.cells.forEach(i => {
      const x = G.cells[i]!; const b = document.createElement('button'); b.className = 'cell'; b.dataset.i = String(i);
      if (colorMode()) b.classList.add('st' + (x.li % G.P!));
      if (sc.has(i)) b.classList.add('sel');
      const top = shown(i);
      if (top) b.classList.add('f');
      if (top && !G.full && (L.kind === 'sub') && !sureS.has(x.c)) b.classList.add('pen');
      if (L.kind === 'final' && G.lock && top) b.classList.add('spy');
      let face = top;
      if (top && top !== G.prev[i]) {
        if (fx) { rolls.push({ b, c: x.c, to: top }); face = G.prev[i]!; }
        else { b.classList.add('flip'); b.style.animationDelay = RM ? '0s' : Math.min(700, flipN++ * 12) + 'ms'; }
      }
      G.prev[i] = top;
      b.innerHTML = `<span class="p">${face}</span><span class="c">${showCipher ? x.c : ''}</span>`;
      b.onclick = () => select(x.c, colOf(x), x.w);
      el.appendChild(b);
    });
    if (wd.punct) { const p = document.createElement('span'); p.className = 'punct'; p.textContent = wd.punct; el.appendChild(p); }
    if (rolls.length) rolling.push({ el, cls, cells: rolls }); else if (cls.length) el.classList.add(...cls);
    msg.appendChild(el);
  });
  if (fx) { // the crack reveal: word by word, each letter rolls, then lands; about 2 s for a whole message
    const f = fx, perWord = Math.min(200, 1500 / Math.max(1, rolling.length));
    rolling.forEach((rw, k) => {
      let land = 0;
      rw.cells.forEach((r, j) => {
        const t0 = k * perWord + j * 35, frames = rollFrames(r.c, r.to, f.mode), p = r.b.querySelector('.p')!;
        frames.forEach((s, m) => later(() => { r.b.classList.add('roll'); p.textContent = s; }, t0 + m * FRAME));
        const t1 = t0 + frames.length * FRAME;
        later(() => { r.b.classList.remove('roll'); r.b.classList.add('land'); p.textContent = r.to; }, t1);
        land = Math.max(land, t1);
      });
      later(() => { if (rw.cls.length) rw.el.classList.add(...rw.cls); }, land);
      f.end = Math.max(f.end, land + 350);
    });
  }
  // colour count picker
  const per = $('#per'); const showPer = G.phase === 'P'; per.classList.toggle('hidden', !showPer);
  if (showPer) { per.innerHTML = '<span>Farben:</span>'; [2, 3, 4, 5].forEach(p => { const b = document.createElement('button'); b.textContent = String(p); b.dataset.p = String(p); if (G.P === p) b.classList.add('on'); if (G.P == null) b.classList.add('pulse'); b.onclick = () => setP(p); per.appendChild(b); }); }
  // charts
  const charts = $('#charts'); charts.innerHTML = '';
  $('#barsec').classList.toggle('hidden', L.kind === 'final' && !G.lock);
  const cm = colorMode();
  $('#barh').textContent = cm ? 'Geheimzeichen · wie oft, je Farbe' : 'Geheimbotschaft · so oft steht jedes Zeichen da';
  const groups: { col: number | null; list: number[] }[] = cm ? [...Array(G.P!).keys()].map(s => ({ col: s, list: G.cells.map((x, i) => i).filter(i => G.cells[i]!.li % G.P! === s) })) : [{ col: null, list: G.cells.map((x, i) => i) }];
  const maxN = cm ? (G.P! >= 4 ? 4 : 6) : 99;
  const globalMax = Math.max(...groups.map(g => counts(g.list.map(i => G.cells[i]!))[0]![1]));
  const okCells = new Set<number>(); G.words.forEach((wd, w) => { if (L.kind !== 'final' && wordState(w) === 'ok') wd.cells.forEach(i => okCells.add(i)); });
  const pulseC = !G.sel && !G.done && ((L.kind === 'caesar') || (L.kind === 'sub' && G.n === 1 && Object.keys(G.map).length < 2)) ? (L.kind === 'caesar' ? counts(G.cells)[0]![0] : topFree()) : null;
  groups.forEach(g => {
    const el = document.createElement('div'); el.className = 'chart' + (g.col != null ? ' col c' + g.col : '');
    const cs = counts(g.list.map(i => G.cells[i]!)).slice(0, maxN);
    if (g.col != null && L.kind !== 'final' && g.list.every(i => shown(i) === G.cells[i]!.p)) el.classList.add('done');
    cs.forEach(([c, n]) => {
      const b = document.createElement('button'); b.className = 'bar'; b.dataset.c = c; if (g.col != null) b.dataset.col = String(g.col);
      const mine = g.list.filter(i => G.cells[i]!.c === c);
      let lab = '', sure = false;
      if (L.kind === 'sub' || G.phase === 'A') { lab = G.full ? G.cells[mine[0]!]!.p : (G.map[c] || ''); sure = G.full || mine.some(i => okCells.has(i)); }
      if (sure) b.classList.add('sure');
      if (G.sel && G.sel.c === c && G.sel.col === g.col) b.classList.add('sel');
      if (pulseC === c) b.classList.add('pulse');
      b.innerHTML = `<span class="g${sure ? ' sure' : ''}">${lab}</span><i style="height:${Math.round(n / globalMax * 52)}px"></i><span class="n">${n}</span><span class="l">${c}</span>`;
      b.onclick = () => select(c, g.col);
      el.appendChild(b);
    });
    charts.appendChild(el);
  });
  // keys or locks
  const keys = $('#keys'); keys.innerHTML = '';
  if (L.kind === 'final') {
    $('#keyh').textContent = 'Schlösser';
    const g = document.createElement('div'); g.className = 'locks';
    LOCKS.forEach(l => { const b = document.createElement('button'); b.className = 'lock'; b.dataset.lock = l.id;
      if (G.cracked.has(l.id)) b.classList.add('cr');
      if (G.lock === l.id && G.busy) b.classList.add('on');
      b.disabled = G.busy || G.done;
      b.innerHTML = `<b>${l.name}</b><span>${G.cracked.has(l.id) ? 'geknackt' : l.sub}</span>`;
      b.onclick = () => chooseLock(l.id); g.appendChild(b); });
    keys.appendChild(g);
  } else {
    $('#keyh').textContent = 'Deutsch · so häufig ist jeder Buchstabe';
    const usesMap = L.kind === 'sub' || G.phase === 'A';
    const cur = G.sel && usesMap ? G.map[G.sel.c] : null;
    [DEK.slice(0, 9), DEK.slice(9, 18), DEK.slice(18)].forEach(r => {
      const row = document.createElement('div'); row.className = 'row';
      r.forEach(p => { const b = document.createElement('button'); b.className = 'key'; b.dataset.p = p;
        if (usesMap && signOf(p) && p !== cur) b.classList.add('used');
        if (cur === p) b.classList.add('cur');
        b.innerHTML = `<i style="height:${Math.max(2, Math.round(DE[p]! / 17.4 * 24))}px"></i><b>${p}</b>`;
        b.onclick = () => guess(p); row.appendChild(b); });
      keys.appendChild(row);
    });
  }
  $('#hint').innerHTML = hint();
}

const hook = { get G() { return G; }, get L() { return L; }, load, readShare, suggestions, allRight, shown, wordState, counts, LEVELS };
(window as unknown as Record<string, unknown>).__geheim = hook;
load(0);

return {
  dispose() {
    timers.forEach(clearTimeout); timers = [];
    const w = window as unknown as Record<string, unknown>;
    if (w.__geheim === hook) delete w.__geheim;
  },
};
}
