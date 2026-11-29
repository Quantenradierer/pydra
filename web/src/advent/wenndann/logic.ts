/**
 * Doors WD1–WD4 "Wenn – dann": the rules of prototypes/wenndann/index.html, ported near line by line and kept free of
 * the DOM so vitest can run a level; see docs/advent-wenndann.md. The bots walk on their own, every step each bot
 * reads the player's program from the top and does the first rule whose condition fits ("first match wins").
 *
 * Port changes: the prototype's global state `S` is made by `createSim(hooks)`; `say()` and the end of a run go out
 * through the hooks (the view shows them). The action code `bruecke` stays as in the prototype; its label is
 * „reinfallen“ (the bot drops into the pit and switches off, the others drive over it).
 */

export type Cond = 'wand' | 'hoch' | 'loch' | 'breit' | 'stufe' | 'tor';
export type Act = 'umdrehen' | 'springen' | 'weit' | 'bruecke' | 'klettern' | 'weiter' | 'warten';
export interface Rule {
  c: Cond | null;
  a: Act | null;
}
export type Sense = Record<Cond, boolean>;

export const C: Record<Cond, { l: string; d: string }> = {
  wand: { l: 'Wand', d: 'Vor dem Bot ist etwas Festes.' },
  hoch: { l: 'hohe Wand', d: 'Die Wand vor ihm ist mindestens zwei Kästchen hoch.' },
  loch: { l: 'Loch', d: 'Vor dem Bot ist kein Boden.' },
  breit: { l: 'breites Loch', d: 'Zwei Kästchen oder mehr ohne Boden – zu breit zum Springen.' },
  stufe: { l: 'Stufe runter', d: 'Vor dem Bot geht es ein Kästchen runter. Unten ist fester Boden.' },
  tor: { l: 'Tor zu', d: 'Vor dem Bot ist ein Tor, und es ist gerade zu.' },
};
export const A: Record<Act, { l: string; d: string }> = {
  umdrehen: { l: 'umdrehen', d: 'Er dreht sich um und läuft in die andere Richtung.' },
  springen: { l: 'springen', d: 'Er springt über ein Kästchen hinweg.' },
  weit: { l: 'weit springen', d: 'Er nimmt Anlauf und springt über zwei Kästchen hinweg.' },
  bruecke: { l: 'reinfallen', d: 'Er lässt sich ins Loch vor ihm fallen und schaltet sich dort ab. Er selbst kommt nicht an – die anderen fahren über ihn drüber.' },
  klettern: { l: 'klettern', d: 'Er klettert die Wand hoch, bis er oben drüber kann.' },
  weiter: { l: 'weiterfahren', d: 'Er fährt einfach geradeaus weiter.' },
  warten: { l: 'warten', d: 'Er bleibt einen Schritt lang stehen. Dann prüft er wieder alle Regeln.' },
};

export interface Level {
  t: string;
  n: number;
  need: number;
  gap?: number;
  slots: number;
  dir: 1 | -1;
  dirs?: (1 | -1)[];
  gate?: { shut: number; open: number } | 'knopf';
  conds: Cond[];
  acts: Act[];
  intro: string[];
  lesson: string;
  g: string[];
}

export const LV: Level[] = [
  { t: 'Eine Regel', n: 6, need: 5, slots: 1, dir: 1, conds: ['wand'], acts: ['umdrehen', 'springen'],
    intro: ['Deine Bots laufen von selbst los. Sie tun genau, was in ihrem Programm steht – nicht mehr.', 'Ein Programm ist hier eine Liste von Regeln: „Wenn … dann …“. Bring die Bots zur grünen Ladestation.'],
    lesson: 'Der Bot hat nicht „gewusst“, dass er umkehren soll. Er hat nur deine Regel befolgt.',
    g: ['############', '#..........#', '#..........#', '#..........#', '#..........#', '#E...S.....#', '############', '############'] },
  { t: 'Das Loch', n: 8, need: 6, slots: 2, dir: 1, conds: ['wand', 'loch'], acts: ['umdrehen', 'springen'],
    intro: ['Dein Programm von eben ist noch da. Hier wartet etwas Neues.', 'Jetzt hast du Platz für zwei Regeln. Jeder Bot prüft bei jedem Schritt alle Regeln.'],
    lesson: 'Ein Programm, viele Bots: jeder hat bei jedem Schritt dieselben Regeln geprüft.',
    g: ['############', '#..........#', '#..........#', '#..........#', '#..........#', '#S........E#', '#####.##.###', '#####^##^###'] },
  { t: 'Der Lückenfüller', n: 10, need: 6, slots: 2, dir: 1, conds: ['wand', 'loch'], acts: ['umdrehen', 'springen', 'bruecke'],
    intro: ['Neu: „reinfallen“. Ein Bot lässt sich ins Loch fallen und schaltet sich ab. Er selbst kommt nicht an – die anderen fahren über ihn drüber.'],
    lesson: 'Dieselbe Regel für alle: Die ersten Bots sind reingefallen, weil für sie die Regel passte. Danach war das Loch voll – für die nächsten passte sie nicht mehr.',
    g: ['############', '#..........#', '#..........#', '#..........#', '#..........#', '#S........E#', '#####..#####', '#####^^#####'] },
  { t: 'Die Treppe', n: 8, need: 6, slots: 2, dir: 1, conds: ['wand', 'loch'], acts: ['umdrehen', 'springen', 'bruecke', 'klettern'],
    intro: ['Neu: „klettern“. Der Bot steigt eine Wand hoch, bis er oben drüber kann.'],
    lesson: 'Ein altes Programm in einer neuen Welt tut weiter genau dasselbe. Ob es passt, merkst du erst beim Laufen.',
    g: ['############', '#..........#', '#.........E#', '#........###', '#......#####', '#S...#######', '############', '############'] },
  { t: 'Wer zuerst passt', n: 8, need: 6, slots: 3, dir: -1, conds: ['wand', 'hoch', 'loch'], acts: ['umdrehen', 'springen', 'bruecke', 'klettern'],
    intro: ['Neu: „hohe Wand“ – eine Wand, die mindestens zwei Kästchen hoch ist.', 'Jetzt hast du Platz für drei Regeln. Mit ↑ schiebst du eine Regel nach oben.'],
    lesson: 'Die Reihenfolge zählt: Ein Bot liest von oben nach unten und nimmt die erste Regel, die passt. Eine hohe Wand ist auch eine Wand.',
    g: ['############', '#..........#', '#.........E#', '#........###', '#......#####', '#....S######', '##.#########', '##^#########'] },
  { t: 'Genau hinschauen', n: 10, need: 7, slots: 3, dir: 1, conds: ['wand', 'hoch', 'loch', 'breit'], acts: ['umdrehen', 'springen', 'bruecke', 'klettern'],
    intro: ['Neu: „breites Loch“ – zwei Kästchen oder mehr ohne Boden.', 'Hier musst du 7 von 10 Bots retten. Jeder Bot im Loch fehlt dir am Ende.'],
    lesson: 'Nach zwei Bots im Loch war es nur noch schmal – da passte auf einmal die Spring-Regel. Je genauer die Bedingung, desto weniger Bots gehen verloren.',
    g: ['############', '#..........#', '#..........#', '#..........#', '#.........E#', '#S........##', '###.#...####', '###^#^^^####'] },
  { t: 'Das Tor', n: 10, need: 7, slots: 4, dir: 1, gate: { shut: 14, open: 4 }, conds: ['wand', 'hoch', 'loch', 'breit', 'tor'], acts: ['umdrehen', 'springen', 'bruecke', 'klettern', 'warten'],
    intro: ['Neu: ein Tor. Es geht von selbst auf und wieder zu. Die Lampe darüber zeigt: grün ist offen, rot ist zu.', 'Neu: „Tor zu“ und „warten“. Ein Bot, der wartet, bleibt stehen und schaut gleich nochmal.', 'Jetzt hast du Platz für vier Regeln.'],
    lesson: 'Ein geschlossenes Tor ist auch eine Wand. Darum musste die Tor-Regel über der Wand-Regel stehen – sonst wären die Bots wieder geklettert.',
    g: ['############', '#......T...#', '#......T...#', '#......T...#', '#......T..E#', '#S.....T..##', '###.########', '###^########'] },
  { t: 'Der Knopf', n: 8, need: 6, slots: 4, dir: 1, gate: 'knopf', conds: ['wand', 'hoch', 'loch', 'breit', 'tor'], acts: ['umdrehen', 'springen', 'bruecke', 'klettern', 'warten'],
    intro: ['Dieses Tor geht nicht von selbst auf. Es ist nur offen, solange etwas auf dem roten Knopf liegt.'],
    lesson: 'Warten hilft nur, wenn sich von selbst etwas ändert. Hier musste erst ein Bot etwas tun – dann ging es für alle weiter.',
    g: ['############', '#......T...#', '#......T...#', '#......T...#', '#......T...#', '#S.....T..E#', '####.#######', '####K#######'] },
  { t: 'Zwei Klappen', n: 10, need: 8, gap: 6, slots: 4, dir: 1, dirs: [1, -1], gate: 'knopf', conds: ['wand', 'hoch', 'loch', 'breit', 'tor'], acts: ['umdrehen', 'springen', 'bruecke', 'klettern', 'warten'],
    intro: ['Jetzt kommen Bots aus zwei Klappen – von links und von rechts. Alle haben dasselbe Programm.', 'Der Knopf liegt rechts, das Tor ist links.'],
    lesson: '„Vor dem Bot“ heißt immer: da, wohin er gerade schaut. Darum passt eine Regel für Bots aus beiden Richtungen.',
    g: ['############', '#.....T....#', '#.....T....#', '#.....T....#', '#.....T....#', '#S....TE..S#', '##.#.###..##', '##^#^###^K##'] },
  { t: 'Die Stufe', n: 10, need: 7, gap: 7, slots: 5, dir: 1, conds: ['wand', 'hoch', 'loch', 'breit', 'tor', 'stufe'], acts: ['umdrehen', 'springen', 'bruecke', 'klettern', 'warten', 'weiter'],
    intro: ['Neu: „Stufe runter“ – vor dem Bot geht es ein Kästchen nach unten. Und neu: „weiterfahren“ – er fährt einfach geradeaus weiter.', 'Jetzt hast du Platz für fünf Regeln.'],
    lesson: 'Für den Bot war die Stufe auch ein breites Loch: Vor ihm war kein Boden. Eine Ausnahme muss über der allgemeinen Regel stehen – sonst kommt sie nie dran.',
    g: ['############', '#..........#', '#..........#', '#..........#', '#..........#', '#S##......E#', '#######..###', '#######^^###'] },
  { t: 'Der Weg zurück', n: 8, need: 5, gap: 6, slots: 5, dir: 1, gate: 'knopf', conds: ['wand', 'hoch', 'loch', 'breit', 'tor', 'stufe'], acts: ['umdrehen', 'springen', 'bruecke', 'klettern', 'warten', 'weiter'],
    intro: ['Hier liegt der Knopf hinter der Klappe. Die Bots fahren aber nach rechts los, zum Tor.'],
    lesson: 'Ein Programm muss nicht geradeaus zum Ziel führen. Die Regel am Tor hat einen Bot erst zurückgeschickt – zum Knopf.',
    g: ['############', '#......T...#', '#......T...#', '#......T...#', '#......T..E#', '#...S..T.###', '##.#########', '##K#########'] },
  { t: 'Der Weitsprung', n: 10, need: 8, slots: 5, dir: 1, conds: ['wand', 'hoch', 'loch', 'breit', 'tor', 'stufe'], acts: ['umdrehen', 'springen', 'weit', 'bruecke', 'klettern', 'warten', 'weiter'],
    intro: ['Neu: „weit springen“. Der Bot springt über zwei Kästchen hinweg.', 'Hier musst du 8 von 10 Bots retten.'],
    lesson: 'Jeder Bot im Loch fehlt dir am Ende. Mit dem weiten Sprung musste keiner mehr reinfallen – ein besseres Werkzeug, eine Regel geändert.',
    g: ['############', '#..........#', '#..........#', '#..........#', '#..........#', '#S........E#', '##..#..#..##', '##^^#^^#^^##'] },
  { t: 'Zwei Knöpfe', n: 10, need: 6, gap: 7, slots: 5, dir: 1, gate: 'knopf', conds: ['wand', 'hoch', 'loch', 'breit', 'tor', 'stufe'], acts: ['umdrehen', 'springen', 'weit', 'bruecke', 'klettern', 'warten', 'weiter'],
    intro: ['Dieses Tor hat zwei Knöpfe. Es geht erst auf, wenn auf beiden etwas liegt.', 'Einer liegt vor der Klappe, einer dahinter.'],
    lesson: 'Das Tor wollte beides: Knopf eins und Knopf zwei. Über einen Knopf drüberspringen hilft keinem – da musste wieder einer rein.',
    g: ['############', '#.......T..#', '#.......T..#', '#.......T..#', '#.......T..#', '#...S...T.E#', '#...#..#####', '#^^K#K^#####'] },
  { t: 'Aufräumen', n: 10, need: 6, slots: 5, dir: 1, conds: ['wand', 'hoch', 'loch', 'breit', 'tor', 'stufe'], acts: ['umdrehen', 'springen', 'weit', 'bruecke', 'klettern', 'warten', 'weiter'],
    intro: ['Die Ladestation ist links. Die Bots fahren aber nach rechts los.', 'Du hast weiter nur fünf Plätze. Nicht jede alte Regel wird hier gebraucht – mit ✕ löschst du eine.'],
    lesson: 'Hier gab es kein Tor und keine Stufe. Regeln, die nie drankommen, nehmen nur Platz weg. Ein gutes Programm hat nur, was es braucht.',
    g: ['############', '#..........#', '#..........#', '#..........#', '#E.........#', '##...S.....#', '###..#..####', '###^^#^^####'] },
];

const R = (c: Cond, a: Act): Rule => ({ c, a });
/** A winning program for each level (from prototypes/wenndann/bot.mjs). */
export const SOLUTIONS: Rule[][] = [
  [R('wand', 'umdrehen')], [R('wand', 'umdrehen'), R('loch', 'springen')], [R('wand', 'umdrehen'), R('loch', 'bruecke')],
  [R('wand', 'klettern'), R('loch', 'bruecke')], [R('hoch', 'umdrehen'), R('wand', 'klettern'), R('loch', 'springen')],
  [R('breit', 'bruecke'), R('wand', 'klettern'), R('loch', 'springen')],
  [R('tor', 'warten'), R('breit', 'bruecke'), R('wand', 'klettern'), R('loch', 'springen')],
  [R('tor', 'warten'), R('breit', 'bruecke'), R('wand', 'klettern'), R('loch', 'bruecke')],
  [R('tor', 'warten'), R('breit', 'bruecke'), R('wand', 'klettern'), R('loch', 'springen')],
  [R('stufe', 'weiter'), R('tor', 'warten'), R('breit', 'bruecke'), R('wand', 'klettern'), R('loch', 'springen')],
  [R('stufe', 'weiter'), R('tor', 'umdrehen'), R('breit', 'bruecke'), R('wand', 'klettern'), R('loch', 'bruecke')],
  [R('stufe', 'weiter'), R('tor', 'umdrehen'), R('breit', 'weit'), R('wand', 'klettern'), R('loch', 'bruecke')],
  [R('stufe', 'weiter'), R('tor', 'umdrehen'), R('breit', 'bruecke'), R('wand', 'klettern'), R('loch', 'springen')],
  [R('hoch', 'umdrehen'), R('tor', 'umdrehen'), R('breit', 'bruecke'), R('wand', 'klettern'), R('loch', 'springen')],
];

/**
 * The four doors: which levels (indices into LV, `to` exclusive) and the program the part starts with. Part 1 starts
 * as the prototype does; a later part starts with the program a player carries in from the part before (the winning
 * program of its last level), which the first level of the part then breaks, as in the prototype.
 */
export interface Part {
  no: 1 | 2 | 3 | 4;
  from: number;
  to: number;
  start: Rule[];
  /** Shown before the first level's own intro: the part stands alone (the player may not know the doors before). */
  recap: string[];
  end: string[];
}
export const PARTS: Part[] = [
  { no: 1, from: 0, to: 3, start: [{ c: 'wand', a: null }], recap: [],
    end: ['Du hast ein Programm geschrieben: Regeln, die ein Computer Wort für Wort befolgt – für alle Bots gleich.', 'Wenn etwas schiefging, lag es nie am Bot. Es stand so im Programm.'] },
  { no: 2, from: 3, to: 6, start: SOLUTIONS[2]!, recap: [
    'Kurz zur Erinnerung: Deine Bots fahren von selbst. Bei jedem Schritt prüft jeder Bot die Regeln deines Programms: „Wenn … dann …“.',
    'Unten steht schon ein Programm – so, wie es am Ende von Teil 1 aussah. Du kannst jede Regel antippen und ändern.'],
    end: ['Du weißt jetzt: Ein Bot liest von oben nach unten und nimmt die erste Regel, die passt. Die Reihenfolge ist Teil des Programms.', 'Und je genauer eine Bedingung ist, desto weniger Bots gehen verloren.'] },
  { no: 3, from: 6, to: 10, start: SOLUTIONS[5]!, recap: [
    'Kurz zur Erinnerung: Deine Bots fahren von selbst. Bei jedem Schritt liest jeder Bot dein Programm von oben nach unten und nimmt die erste Regel, die passt.',
    'Unten steht schon ein Programm – so, wie es am Ende von Teil 2 aussah. Du kannst jede Regel antippen und ändern.'],
    end: ['Die Welt hat sich bewegt: Tore gingen auf und zu, Bots haben Knöpfe gedrückt. Dein Programm hat bei jedem Schritt neu nachgeschaut.', 'Und eine Ausnahme gehört über die allgemeine Regel – sonst kommt sie nie dran.'] },
  { no: 4, from: 10, to: 14, start: SOLUTIONS[9]!, recap: [
    'Kurz zur Erinnerung: Deine Bots fahren von selbst. Bei jedem Schritt liest jeder Bot dein Programm von oben nach unten und nimmt die erste Regel, die passt. Ein Tor mit Knopf ist nur offen, solange etwas auf dem Knopf liegt.',
    'Unten steht schon ein Programm – so, wie es am Ende von Teil 3 aussah. Du kannst jede Regel antippen und ändern.'],
    end: ['Du hast Programme umgebaut: Regeln getauscht, bessere Werkzeuge genommen und weggeräumt, was nie drankam.', 'Wenn etwas schiefging, lag es nie am Bot. Es stand so im Programm.'] },
];

export const W = 12, H = 8, BAT = 80, START = 3, GAP = 4;

export interface Bot {
  id: number; x: number; y: number; px: number; py: number; dir: number; pdir: number;
  st: 'walk' | 'jump' | 'climb' | 'dead' | 'plank' | 'home';
  fall: number; age: number; turns: number; rule: number | null; born: number;
  ruleAt?: number; rtxt?: string; act?: Act | null; stuck?: boolean; slip?: boolean; jumpedRecently?: boolean;
  path?: [number, number][] | null; jmp?: { x0: number; y0: number; d: number; t0: number; len: number };
  waits?: number; tx?: number; ty?: number; offAt?: number; deadAt?: number; homeAt?: number;
  /** View only: the fan-out offset and whether the bot is in a queue. */
  ox?: number; fk?: number;
}

export interface SimState {
  phase: 'intro' | 'play' | 'result' | 'end';
  lvl: number;
  prog: Rule[];
  g: string[][] | null;
  bots: Bot[];
  tick: number; spawned: number; saved: number; lost: number; planks: number;
  flags: Record<string, number>;
  msg: string; msgKind: string;
  result: 'win' | 'fail' | null;
  tries: number;
  log: string[];
  fired: number; firedAt: number; endAt: number;
  lastBad: string; gateOpen: boolean; gateEver: boolean;
}

export interface SimHooks {
  /** A new line for the message row (kind '', 'ok' or 'bad'). */
  say?(text: string, kind: string): void;
  /** The run is over: S.result says how. */
  finish?(): void;
}

export const rtext = (r: Rule) => `„Wenn ${C[r.c!].l} → ${A[r.a!].l}“`;
const sideOf = (b: Bot) => b.dir as 1 | -1;

/** The prototype's world and its rules on one state object. */
export function createSim(hooks: SimHooks = {}) {
  const S: SimState = {
    phase: 'intro', lvl: 0, prog: [{ c: 'wand', a: null }], g: null, bots: [], tick: 0, spawned: 0, saved: 0, lost: 0, planks: 0,
    flags: {}, msg: '', msgKind: '', result: null, tries: 0, log: [], fired: -1, firedAt: -9, endAt: 0, lastBad: '', gateOpen: false, gateEver: false,
  };
  const L = () => LV[S.lvl]!;

  // ---------- world ----------
  const tile = (x: number, y: number): string => (x < 0 || x >= W ? '#' : y < 0 ? '#' : y >= H ? '.' : S.g![y]![x]!);
  const solid = (x: number, y: number) => { const t = tile(x, y); return t === '#' || t === '=' || t === '^' || t === 'K' || (t === 'T' && !S.gateOpen); };
  const safe = (x: number, y: number) => { const t = tile(x, y); return t === '#' || t === '=' || t === 'K'; };
  const torAt = (x: number, y: number) => tile(x, y) === 'T' && !S.gateOpen;
  const lochAt = (x: number, y: number) => !solid(x, y) && !safe(x, y + 1);
  function sense(b: Bot): Sense {
    const ax = b.x + b.dir, w = solid(ax, b.y), l = lochAt(ax, b.y);
    return { wand: w, hoch: w && solid(ax, b.y - 1), loch: l, breit: l && lochAt(ax + b.dir, b.y), tor: torAt(ax, b.y),
      stufe: l && !solid(ax, b.y + 1) && safe(ax, b.y + 2) && tile(ax, b.y + 2) !== 'K' }; // a button pit is a pit, not a step
  }
  function say(t: string, k = '') { S.msg = t; S.msgKind = k; S.log.push(t); hooks.say?.(t, k); }
  function once(key: string, t: string, k?: string) { if (!S.flags[key]) { S.flags[key] = 1; say(t, k); } }

  /** Puts the level's world in place without bots (the prototype's intro() minus the overlay). */
  function resetLevel() {
    S.phase = 'intro'; S.tries = 0;
    const lv = L();
    while (S.prog.length > lv.slots) S.prog.pop();
    S.g = lv.g.map((r) => r.split('')); S.bots = []; S.tick = 0; S.spawned = 0; S.saved = 0; S.lost = 0; S.planks = 0; S.gateOpen = false;
  }
  function startRun() {
    S.g = L().g.map((r) => r.split(''));
    S.bots = []; S.tick = 0; S.spawned = 0; S.saved = 0; S.lost = 0; S.planks = 0; S.flags = {}; S.lastBad = ''; S.gateOpen = false; S.gateEver = false; S.result = null; S.endAt = 0; S.fired = -1;
    S.tries++; S.phase = 'play';
    say(S.tries > 1 ? 'Neuer Lauf mit deinem Programm.' : 'Die Bots kommen. Schau, was sie tun.');
  }
  // hatches 'S' in reading order; a level with several hatches gives each its start direction in lv.dirs
  function hatches() { const h: { x: number; y: number; dir: number }[] = []; L().g.forEach((r, y) => [...r].forEach((t, x) => { if (t === 'S') h.push({ x, y, dir: (L().dirs || [])[h.length] || L().dir }); })); return h; }
  // Gate ('T', a column of cells): lv.gate={shut,open} runs on a timer (shut first),
  // lv.gate='knopf' is open only while something is on every button ('K'). It never closes on a bot inside.
  const active = (b: Bot) => b.st === 'walk' || b.st === 'jump' || b.st === 'climb';
  const onKnopf = (b: Bot) => (b.st === 'plank' ? tile(b.tx!, b.ty! + 1) === 'K' : active(b) && tile(b.x, b.y + 1) === 'K');
  const pressed = (x: number, y: number) => S.bots.some((b) => onKnopf(b) && (b.st === 'plank' ? b.tx === x && b.ty! + 1 === y : b.x === x && b.y + 1 === y));
  const knoepfe = () => { const k: [number, number][] = []; S.g!.forEach((r, y) => r.forEach((t, x) => { if (t === 'K') k.push([x, y]); })); return k; };
  function gateStep() {
    const g = L().gate; if (!g) return;
    const knopf = g === 'knopf', ks = knopf ? knoepfe() : [], np = ks.filter(([x, y]) => pressed(x, y)).length;
    const want = knopf ? np === ks.length : S.tick % (g.open + g.shut) >= g.shut;
    if (knopf && ks.length > 1 && np > 0 && !want) once('khalb', `Ein Knopf ist gedrückt, das Tor bleibt zu. Es geht erst auf, wenn auf allen ${ks.length} Knöpfen etwas liegt.`);
    if (want && !S.gateOpen) { S.gateOpen = true; S.gateEver = true; if (knopf) once('kauf', ks.length > 1 ? 'Auf allen Knöpfen liegt etwas: Das Tor geht auf.' : 'Etwas liegt auf dem Knopf: Das Tor geht auf.', 'ok'); }
    else if (!want && S.gateOpen && !S.bots.some((b) => active(b) && tile(b.x, b.y) === 'T')) { S.gateOpen = false; if (knopf) once('kzu', 'Auf dem Knopf liegt nichts mehr: Das Tor geht wieder zu.'); }
  }
  function kill(b: Bot, why: 'strom' | 'sprung' | 'tief' | 'decke' | 'akku') {
    b.st = 'dead'; S.lost++; b.deadAt = S.tick;
    const r = b.rule != null ? ` Grund: Regel ${b.rule + 1} ${b.rtxt}.` : '';
    const t = { strom: `Bot ${b.id} ist ins Loch gefallen.` + (b.rule == null ? ' Keine Regel passte, also lief er einfach weiter.' : r),
      sprung: `Bot ${b.id} ist gesprungen – das Loch war zu breit.` + r,
      tief: `Bot ${b.id} ist zu tief gefallen und kaputt.` + r,
      decke: `Bot ${b.id} ist von der Decke abgestürzt.` + r,
      akku: `Bot ${b.id}: Akku leer` + ((b.waits || 0) * 2 > BAT ? ' – er hat nur gewartet.' + (L().gate && !S.gateEver ? ' Das Tor ging nie auf.' : '') : b.turns >= 4 ? ' – er lief nur hin und her.' : ', er kam nie an.') + r }[why];
    S.lastBad = t; say(t, 'bad');
  }
  function stepBot(b: Bot) {
    b.px = b.x; b.py = b.y; b.pdir = b.dir; b.stuck = false;
    if (b.st === 'jump') {
      const [nx, ny] = b.path!.shift()!;
      if (solid(nx, ny)) { b.st = 'walk'; b.path = null; once('hop', `Bot ${b.id} springt, kommt aber nicht über die Wand – er landet wieder davor.`); }
      else { b.x = nx; b.y = ny; if (!b.path!.length) b.st = 'walk'; }
      arrive(b); return;
    }
    if (b.st === 'climb') {
      if (solid(b.x + b.dir, b.y)) {
        if (!solid(b.x, b.y - 1)) b.y--; else { b.st = 'walk'; b.slip = true; }
      } else { b.x += b.dir; b.st = 'walk'; }
      arrive(b); return;
    }
    // gravity
    if (!solid(b.x, b.y + 1)) { b.y++; b.fall++; if (b.y >= H) kill(b, 'tief'); return; }
    if (b.fall > 0) {
      const f = b.fall; b.fall = 0;
      if (tile(b.x, b.y + 1) === '^') { kill(b, (b.act === 'springen' || b.act === 'weit') && b.jumpedRecently ? 'sprung' : 'strom'); return; }
      if (f >= 4) { kill(b, b.slip ? 'decke' : 'tief'); return; }
      b.slip = false;
    }
    b.jumpedRecently = false;
    if (arrive(b)) return;
    b.age++;
    if (b.age > BAT) { kill(b, 'akku'); return; }
    const s = sense(b), P = S.prog;
    const k = firstMatch(P, s);
    if (k >= 0) {
      const r = P[k]!; b.rule = k; b.ruleAt = S.tick; b.rtxt = rtext(r); b.act = r.a; S.fired = k; S.firedAt = S.tick;
      for (let j = k + 1; j < P.length; j++) { const q = P[j]!; if (q.c && q.a && s[q.c] && q.a !== r.a) { once('shadow' + k + '_' + j, `Bot ${b.id} nimmt Regel ${k + 1}. Regel ${j + 1} passt auch – kommt aber nicht dran, weil Regel ${k + 1} weiter oben steht.`); break; } }
      act(b, r.a!, s);
    } else {
      b.rule = null; b.act = null;
      if (s.wand) { b.stuck = true; once('stuck', `Bot ${b.id} steht vor der Wand. Keine Regel sagt ihm, was er tun soll.` + stuckHint()); }
      else b.x += b.dir;
    }
    arrive(b);
  }
  function stuckHint() {
    const i = S.prog.findIndex((r) => !r.c || !r.a);
    if (i >= 0) return ` Tippe in Regel ${i + 1} auf „wählen …“.`;
    return S.prog.length < L().slots ? ' Tippe unten auf „+ Regel hinzufügen“.' : '';
  }
  function act(b: Bot, a: Act, s: Sense) {
    if (a === 'umdrehen') {
      b.dir = -b.dir; b.turns++;
      if (b.turns === 4) once('loop', `Bot ${b.id} läuft hin und her – immer wieder. Das nennt man Endlosschleife: Das Programm hört nie auf.`, 'bad');
    } else if (a === 'springen' || a === 'weit') {
      if (solid(b.x, b.y - 1)) { b.stuck = true; return; }
      const len = a === 'weit' ? 3 : 2;
      b.path = [[b.x, b.y - 1]]; for (let i = 1; i <= len; i++) b.path.push([b.x + i * b.dir, b.y - 1]);
      for (let i = 1; i < len; i++) if (tile(b.x + i * b.dir, b.y + 2) === 'K' && !solid(b.x + i * b.dir, b.y + 1)) once('ueberK', `Bot ${b.id} springt über den Knopf drüber. So drückt ihn keiner.`, 'bad');
      b.st = 'jump'; b.jumpedRecently = true; b.jmp = { x0: b.x, y0: b.y, d: sideOf(b), t0: S.tick, len }; const [nx, ny] = b.path.shift()!; b.x = nx; b.y = ny;
    } else if (a === 'klettern') {
      if (s.wand) { b.st = 'climb'; if (!solid(b.x, b.y - 1)) b.y--; else { b.st = 'walk'; b.stuck = true; } }
      else b.x += b.dir;
    } else if (a === 'weiter') {
      if (s.wand) b.stuck = true; else b.x += b.dir;
    } else if (a === 'warten') {
      b.waits = (b.waits || 0) + 1;
      if (b.waits === 12 && L().gate === 'knopf' && !S.gateOpen) once('lange', `Bot ${b.id} wartet und wartet. Dieses Tor geht nicht von selbst auf.`);
    } else if (a === 'bruecke') {
      const tx = b.x + b.dir, ty = b.y + 1;
      if (!solid(tx, b.y) && !solid(tx, ty) && ty < H) {
        S.g![ty]![tx] = '='; b.st = 'plank'; b.px = b.x; b.py = b.y; b.tx = tx; b.ty = ty; b.offAt = S.tick; S.planks++;
        const why = b.rule != null ? ` Grund: Regel ${b.rule + 1} ${b.rtxt}.` : '';
        if (s.stufe) { S.lastBad = `Bot ${b.id} hat sich auf der Stufe abgeschaltet: Für ihn war sie ein breites Loch – vor ihm war kein Boden.` + why; once('stufeLoch', `Bot ${b.id} lässt sich fallen: Für ihn ist die Stufe ein breites Loch – vor ihm ist kein Boden.`, 'bad'); } else
        if (!s.breit && L().conds.includes('breit') && tile(tx, ty + 1) !== 'K') { S.lastBad = `Bot ${b.id} hat sich in ein schmales Loch fallen lassen. Darüber hätte er springen können.` + why; once('schmal', S.lastBad, 'bad'); } else
          say(S.planks === 1 ? `Bot ${b.id} ist ins Loch gefallen und hat sich abgeschaltet. Die anderen fahren über ihn drüber.` : `Bot ${b.id} liegt jetzt auch im Loch. Schon ${S.planks} Bots abgeschaltet.`);
      } else { b.stuck = s.wand; if (!s.wand) b.x += b.dir; }
    }
  }
  function arrive(b: Bot) {
    if (b.st !== 'dead' && b.st !== 'plank' && b.st !== 'home' && tile(b.x, b.y) === 'E') {
      b.st = 'home'; S.saved++; b.homeAt = S.tick;
      if (S.saved === 1) say(`Bot ${b.id} ist an der Ladestation!`, 'ok');
      return true;
    }
    return false;
  }
  function tick() {
    S.tick++;
    gateStep();
    if (S.spawned < L().n && S.tick >= START && (S.tick - START) % (L().gap || GAP) === 0) {
      const hs = hatches(), p = hs[S.spawned % hs.length]!; S.spawned++;
      S.bots.push({ id: S.spawned, x: p.x, y: p.y, px: p.x, py: p.y, dir: p.dir, pdir: p.dir, st: 'walk', fall: 0, age: 0, turns: 0, rule: null, born: S.tick });
    }
    for (const b of S.bots) if (active(b)) stepBot(b);
    if (S.spawned === L().n && !S.bots.some(active)) {
      if (!S.endAt) S.endAt = S.tick + 3;
      else if (S.tick >= S.endAt) finish();
    }
  }
  function finish() {
    S.result = S.saved >= L().need ? 'win' : 'fail'; S.phase = 'result';
    hooks.finish?.();
  }

  return { S, L, tile, solid, safe, sense, hatches, pressed, active, resetLevel, startRun, tick };
}
export type Sim = ReturnType<typeof createSim>;

/** The index of the rule a bot takes: the first complete rule whose condition fits; -1 if none fits. */
export function firstMatch(prog: readonly Rule[], s: Sense): number {
  for (let i = 0; i < prog.length; i++) { const r = prog[i]!; if (r.c && r.a && s[r.c]) return i; }
  return -1;
}

/** Runs level `lvl` with `prog` to its end, no drawing (the prototype's __proto.sim). */
export function runLevel(lvl: number, prog: readonly Rule[], switchTo?: { prog: readonly Rule[]; at: number }) {
  const sim = createSim();
  const { S } = sim;
  S.lvl = lvl; S.prog = prog.map((r) => ({ ...r }));
  sim.resetLevel(); sim.startRun();
  let k = 0;
  while (S.phase === 'play' && k++ < 2000) {
    if (switchTo && S.tick === switchTo.at) S.prog = switchTo.prog.map((r) => ({ ...r }));
    sim.tick();
  }
  return { res: S.result, saved: S.saved, n: sim.L().n, need: sim.L().need, lost: S.lost, planks: S.planks, msg: S.lastBad || S.msg, log: S.log.slice(-8) };
}
