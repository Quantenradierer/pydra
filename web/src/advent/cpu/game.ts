/**
 * Doors CPU1/CPU2 "Du bist die CPU": a near line-by-line port of prototypes/cpu/index.html (its script) into
 * TypeScript; see docs/advent-cpu.md. `part` 1 is the intro and levels 1–6, `part` 2 the "Teil 2" intro and levels
 * 7–15 (shown as "Teil 2 · Level 1/9" …). Port changes: the DOM lives in the stage's host (ids carry the prefix cpu-),
 * the host scrolls instead of the page, timers are tracked so dispose() can stop them, the stage's exit button sits
 * in the top bar (or the screen's top right corner), and the last level's "Geschafft!" card and the "Was steckt
 * dahinter?" card are not shown in the game: together they go to stage.end(), onto the door's final page.
 */
import type { Stage, StageGame } from '../stage.ts';

type Vals = Record<string, number | string>;
interface Help {
  name: string;
  text: string;
  ex: [string, Vals, Vals][];
}
interface Level {
  t: string;
  neu: string[];
  intro: string;
  code: string[];
  end?: string;
  final?: boolean | 2;
  mem?: number[];
  flags?: boolean;
  stack?: boolean;
}
interface Ins {
  lab: string | null;
  cm: string;
  op?: string;
  a?: string;
  b?: string;
}
interface Step {
  k: 'val' | 'flags' | 'jump' | 'halt';
  key?: string;
  val?: number;
  wk?: string;
  say?: string;
  ZF?: number;
  SF?: number;
  to?: number;
  ct?: string; // coach: why this element changes (first time an instruction is met)
  cv?: string; // coach: how the new value comes about
}
interface State {
  phase: string;
  lvl: number;
  ip: number;
  regs: Record<string, number>;
  sel: string | null;
  buf: string;
  known: string[];
  shownHelp: Record<string, boolean>;
  coached: string[];
  fb: string;
  si: number;
  st: Step[];
  tgt: number | null;
  fp: { ZF: number; SF: number } | null;
  exec: number;
  keys: string[];
  prog: Ins[];
  errs: number;
  moved: boolean;
  halted: boolean;
  last: string;
  t0: number;
  modal: string | null;
  cur(): Ins | null;
  step(): Step | null;
  expected(): unknown;
}

const REGS = ['rax', 'rbx', 'rcx', 'rdx'];
const HELP: Record<string, Help> = {
  mov: {
    name: 'mov = „move“, verschieben (genauer: hineinlegen oder abschreiben)',
    text: '<code>mov ziel, quelle</code> legt einen Wert in das Ziel-Register. Die Quelle ist eine Zahl oder ein anderes Register. Ist sie ein Register, wird nur abgeschrieben: die Quelle behält ihren Wert. Was vorher im Ziel stand, ist danach weg.',
    ex: [['mov rax, 5', { rax: 0 }, { rax: 5 }], ['mov rax, rbx', { rax: 0, rbx: 4 }, { rax: 4, rbx: 4 }]],
  },
  add: {
    name: 'add = „addieren“, zusammenzählen',
    text: '<code>add ziel, quelle</code> zählt die Quelle zum Ziel dazu. Das Ergebnis landet im Ziel. Die Quelle (Zahl oder Register) bleibt, wie sie ist.',
    ex: [['add rax, rbx', { rax: 3, rbx: 4 }, { rax: 7, rbx: 4 }], ['add rax, 3', { rax: 7 }, { rax: 10 }]],
  },
  sub: {
    name: 'sub = „subtrahieren“, abziehen',
    text: '<code>sub ziel, quelle</code> zieht die Quelle vom Ziel ab. Das Ergebnis landet im Ziel, die Quelle bleibt, wie sie ist.',
    ex: [['sub rax, rbx', { rax: 10, rbx: 3 }, { rax: 7, rbx: 3 }], ['sub rax, 2', { rax: 7 }, { rax: 5 }]],
  },
  inc: {
    name: 'inc = „increment“, um eins erhöhen',
    text: '<code>inc ziel</code> zählt ein Register um genau 1 hoch. Es gibt keine Quelle: es geht immer um 1.',
    ex: [['inc rax', { rax: 8 }, { rax: 9 }]],
  },
  dec: {
    name: 'dec = „decrement“, um eins verringern',
    text: '<code>dec ziel</code> zählt ein Register um genau 1 herunter. Es gibt keine Quelle: es geht immer um 1.',
    ex: [['dec rax', { rax: 8 }, { rax: 7 }]],
  },
  '[ ]': {
    name: '[ ] = eckige Klammern: die Speicherzelle mit dieser Adresse',
    text: '<code>[16]</code> heißt nicht „die Zahl 16“, sondern „die Speicherzelle mit der Adresse 16“. <code>mov [16], rax</code> schreibt den Wert von rax in diese Zelle, was vorher drin war, ist weg. <code>mov rbx, [16]</code> liest die Zelle und schreibt den Wert nach rbx; die Zelle behält ihn.',
    ex: [['mov [16], rax', { rax: 7, m16: 0 }, { rax: 7, m16: 7 }], ['mov rbx, [16]', { rbx: 0, m16: 7 }, { rbx: 7, m16: 7 }]],
  },
  cmp: {
    name: 'cmp = „compare“, vergleichen',
    text: '<code>cmp a, b</code> rechnet a − b, behält das Ergebnis aber nicht. Es stellt nur zwei <b>Flags</b> ein: <b>ZF</b> (Zero-Flag, „Null-Fähnchen“) wird 1, wenn das Ergebnis 0 ist, also a und b gleich sind. <b>SF</b> (Sign-Flag, „Vorzeichen-Fähnchen“) wird 1, wenn das Ergebnis negativ ist, also a kleiner als b. Sonst werden sie 0. In einer echten CPU stellen auch add, sub, inc und dec die Flags ein; hier im Spiel stellst du sie nur bei cmp ein.',
    ex: [['cmp rax, 5', { rax: 5, ZF: 0, SF: 0 }, { rax: 5, ZF: 1, SF: 0 }], ['cmp rax, 7', { rax: 5, ZF: 1, SF: 0 }, { rax: 5, ZF: 0, SF: 1 }]],
  },
  jmp: {
    name: 'jmp = „jump“, springen',
    text: 'Normalerweise geht rip eine Zeile weiter. <code>jmp ende</code> setzt rip stattdessen auf die Zeile mit dem Namen <code>ende:</code>. So einen Namen mit Doppelpunkt nennt man <b>Label</b> (Etikett): er wird nicht ausgeführt, er markiert nur die Stelle. jmp springt immer.',
    ex: [['jmp ende', { rip: 'Zeile 2' }, { rip: 'Zeile 7 (ende:)' }]],
  },
  je: {
    name: 'je = „jump if equal“, springe, wenn gleich',
    text: '<code>je fertig</code> springt nur, wenn ZF = 1 ist, also wenn beim letzten cmp beide Zahlen gleich waren. Sonst springt es nicht, und rip geht einfach zur nächsten Zeile.',
    ex: [['je fertig', { ZF: 1, rip: 'Zeile 4' }, { ZF: 1, rip: 'Zeile 8 (fertig:)' }], ['je fertig', { ZF: 0, rip: 'Zeile 4' }, { ZF: 0, rip: 'Zeile 5' }]],
  },
  jne: {
    name: 'jne = „jump if not equal“, springe, wenn nicht gleich',
    text: 'Das Gegenteil von je: <code>jne oben</code> springt nur, wenn ZF = 0 ist, also wenn beim letzten cmp die Zahlen verschieden waren. Sonst geht rip zur nächsten Zeile.',
    ex: [['jne oben', { ZF: 0, rip: 'Zeile 6' }, { ZF: 0, rip: 'Zeile 3 (oben:)' }], ['jne oben', { ZF: 1, rip: 'Zeile 6' }, { ZF: 1, rip: 'Zeile 7' }]],
  },
  jl: {
    name: 'jl = „jump if less“, springe, wenn kleiner',
    text: '<code>jl ziel</code> springt, wenn beim letzten <code>cmp a, b</code> a kleiner war als b. Dann war a − b negativ, also SF = 1. (Ganz genau schaut die CPU noch auf ein drittes Flag, das bei unseren kleinen Zahlen immer 0 bleibt.)',
    ex: [['jl fertig', { SF: 1, rip: 'Zeile 7' }, { SF: 1, rip: 'Zeile 9 (fertig:)' }], ['jl fertig', { SF: 0, rip: 'Zeile 7' }, { SF: 0, rip: 'Zeile 8' }]],
  },
  jg: {
    name: 'jg = „jump if greater“, springe, wenn größer',
    text: '<code>jg ziel</code> springt, wenn beim letzten <code>cmp a, b</code> a größer war als b. Dann war a − b weder 0 noch negativ, also ZF = 0 und SF = 0. (Auch hier gibt es noch ein drittes Flag, das bei unseren Zahlen 0 bleibt.)',
    ex: [['jg weiter', { ZF: 0, SF: 0, rip: 'Zeile 4' }, { ZF: 0, SF: 0, rip: 'Zeile 6 (weiter:)' }], ['jg weiter', { ZF: 0, SF: 1, rip: 'Zeile 4' }, { ZF: 0, SF: 1, rip: 'Zeile 5' }]],
  },
  push: {
    name: 'push = „schieben“, oben drauflegen',
    text: '<code>push rax</code> legt den Wert von rax oben auf den <b>Stapel</b>. Das Register <code>rsp</code> (stack pointer, „Stapelzeiger“) hält die Adresse der obersten Zelle. push macht zuerst rsp um 8 kleiner (der Stapel wächst zu den kleineren Adressen hin) und schreibt dann den Wert in die Zelle, auf die rsp jetzt zeigt.',
    ex: [['push rax', { rax: 3, rsp: 64, m56: '–' }, { rax: 3, rsp: 56, m56: 3 }]],
  },
  pop: {
    name: 'pop = das Oberste herunternehmen',
    text: '<code>pop rbx</code> holt den obersten Wert vom Stapel, also aus der Zelle, auf die rsp zeigt, und legt ihn in rbx. Dann macht es rsp um 8 größer. Der Wert bleibt in der Zelle stehen, gehört aber nicht mehr zum Stapel.',
    ex: [['pop rbx', { rbx: 0, rsp: 56, m56: 3 }, { rbx: 3, rsp: 64, m56: 3 }]],
  },
  call: {
    name: 'call = „aufrufen“',
    text: '<code>call doppelt</code> springt in ein <b>Unterprogramm</b>. Damit es danach weitergeht, wo es hergekommen ist, legt call zuerst die Nummer der nächsten Zeile auf den Stapel (wie push: rsp um 8 kleiner, dann hineinschreiben) und springt dann zum Label. (Eine echte CPU merkt sich dort die Adresse der nächsten Zeile im Speicher; hier nehmen wir die Zeilennummer.)',
    ex: [['call doppelt', { rsp: 64, m56: '–', rip: 'Zeile 2' }, { rsp: 56, m56: 3, rip: 'Zeile 5 (doppelt:)' }]],
  },
  ret: {
    name: 'ret = „return“, zurückkehren',
    text: '<code>ret</code> beendet ein Unterprogramm. Es springt zu der Zeile, deren Nummer oben auf dem Stapel liegt, und macht dann rsp um 8 größer (wie pop).',
    ex: [['ret', { rsp: 56, m56: 3, rip: 'Zeile 6' }, { rsp: 64, m56: 3, rip: 'Zeile 3' }]],
  },
  hlt: {
    name: 'hlt = „halt“, anhalten',
    text: '<code>hlt</code> hält die CPU an: Danach führt sie keine Zeile mehr aus. Ohne hlt liefe sie einfach in die nächste Zeile weiter, auch wenn dort schon ein Unterprogramm steht. (Auf deinem Handy darf nur das Betriebssystem, das Grundprogramm des Geräts, hlt benutzen; normale Programme beenden sich anders.)',
    ex: [['hlt', { rip: 'Zeile 4' }, { rip: 'bleibt stehen, die CPU ruht' }]],
  },
};
const lab = (k: string) => (k[0] === 'm' && /^m\d+$/.test(k) ? `[${k.slice(1)}]` : k);
const LEVELS: Level[] = [
  { t: 'Zahlen ablegen', neu: ['mov'], intro: 'Die markierte Zeile ist die, die du gerade ausführst. Den Zeiger auf diese Zeile nennt man <code>rip</code> (instruction pointer, „Befehlszeiger“). Er rückt von selbst weiter, wenn du eine Zeile richtig ausgeführt hast.',
    code: ['mov rax, 5', 'mov rbx, 2', 'mov rcx, 9', 'mov rax, 7'],
    end: 'Die 5 in rax ist weg: <code>mov rax, 7</code> hat sie überschrieben.' },
  { t: 'Abschreiben', neu: ['mov'], intro: '<code>mov</code> kann auch aus einem anderen Register abschreiben. Dann steht rechts kein Wert, sondern ein Registername.',
    code: ['mov rax, 4', 'mov rbx, rax', 'mov rcx, 6', 'mov rdx, rcx', 'mov rax, rcx'],
    end: 'Beim Abschreiben bleibt die Quelle stehen: rcx hat seine 6 behalten.' },
  { t: 'Zusammenzählen', neu: ['add'], intro: 'Jetzt rechnet die CPU. Das Ergebnis landet immer im ersten Register.',
    code: ['mov rax, 3', 'mov rbx, 4', 'add rax, rbx', 'add rax, 3', 'add rbx, rax'],
    end: 'Eine CPU kann nicht „3 + 4“ auf einmal hinschreiben. Sie legt die Zahlen erst in Register und rechnet dann mit ihnen.' },
  { t: 'Abziehen', neu: ['sub'], intro: 'Wie <code>add</code>, nur andersherum.',
    code: ['mov rax, 12', 'mov rbx, 5', 'sub rax, rbx', 'mov rcx, 2', 'sub rax, rcx', 'sub rbx, 1'],
    end: 'Die Reihenfolge zählt: <code>sub rax, rbx</code> rechnet rax minus rbx, nicht umgekehrt.' },
  { t: 'Hoch- und runterzählen', neu: ['inc', 'dec'], intro: 'Zwei Abkürzungen für „plus 1“ und „minus 1“. Programme zählen ständig, deshalb gibt es dafür eigene Befehle.',
    code: ['mov rcx, 0', 'inc rcx', 'inc rcx', 'inc rcx', 'dec rcx', 'mov rax, 9', 'dec rax', 'add rax, rcx'],
    end: '<code>inc rcx</code> macht dasselbe wie <code>add rcx, 1</code>, ist aber kürzer.' },
  { t: 'Der Einkauf', neu: [], intro: 'Ein echtes kleines Programm: Kino mit zwei Karten und Popcorn. Hinter dem <code>;</code> steht eine Notiz für Menschen, die CPU überliest sie.',
    code: ['mov rcx, 0 ; Anzahl Sachen', 'mov rax, 8 ; 1. Kinokarte', 'inc rcx', 'add rax, 8 ; 2. Kinokarte', 'inc rcx', 'mov rdx, 5 ; Popcorn', 'add rax, rdx', 'inc rcx', 'mov rbx, 30 ; du zahlst', 'sub rbx, rax ; Wechselgeld'],
    final: true },
  // ---- Teil 2 ----
  { t: 'Der Speicher', neu: ['[ ]'], mem: [8, 16, 24, 32], intro: 'Vier Register sind schnell voll. Darum gibt es den <b>Speicher</b>: sehr viele Zellen, in die je eine Zahl passt, etwas weiter weg von der CPU. Jede Zelle hat eine Nummer, ihre <b>Adresse</b>. Die Adressen gehen in Achterschritten, weil eine Zelle 8 Byte (8 kleinste Speicherplätze) breit ist, genauso breit wie ein Register.',
    code: ['mov rax, 7', 'mov [8], rax', 'mov rax, 3', 'mov [16], rax', 'mov rbx, [8]', 'add rax, rbx', 'mov [24], rax'],
    end: 'rax wurde zweimal überschrieben, aber die 7 lag sicher in Zelle 8. Der Speicher ist das Gedächtnis eines Programms.' },
  { t: 'Vergleichen', neu: ['cmp'], flags: true, intro: 'Eine CPU kann zwei Zahlen vergleichen. Das Ergebnis landet nicht in einem Register, sondern in <b>Flags</b> („Fähnchen“): Fächer, in die nur 0 oder 1 passt, wie ein Schalter aus oder an. Bei <code>cmp</code> tippst du ein Flag an, um es umzuschalten, und dann OK.',
    code: ['mov rax, 5', 'cmp rax, 5', 'cmp rax, 7', 'cmp rax, 2', 'mov rbx, 4', 'cmp rbx, rax'],
    end: 'cmp hat kein Register verändert. Die Flags merken sich nur, wie der letzte Vergleich ausging. Gleich brauchst du sie zum Springen.' },
  { t: 'Springen', neu: ['jmp'], flags: true, intro: 'Bisher ging rip immer eine Zeile weiter. Ein <b>Sprung</b> setzt rip auf eine andere Zeile. Welche, sagt ein <b>Label</b>: ein Name mit Doppelpunkt vor einer Zeile. Bei einem Sprung bist du es, der rip versetzt: Tippe die Zeile an, auf die rip als Nächstes zeigt.',
    code: ['mov rax, 1', 'jmp weiter', 'add rax, 100', 'weiter: add rax, 2', 'jmp ende', 'mov rax, 0', 'ende: inc rax'],
    end: 'Zwei Zeilen hat die CPU nie ausgeführt. Darum ist rax jetzt 4 und nicht 104 oder 1.' },
  { t: 'Die Schleife', neu: ['je'], flags: true, intro: 'Springt ein Programm zurück nach oben, läuft dieselbe Stelle noch einmal. Das nennt man eine <b>Schleife</b>. Damit sie nicht ewig läuft, braucht sie einen Ausgang: <code>je</code> springt nur, wenn der letzte Vergleich „gleich“ ergab.',
    code: ['mov rax, 0', 'mov rcx, 2', 'oben: cmp rcx, 0', 'je fertig', 'add rax, 5', 'dec rcx', 'jmp oben', 'fertig:'],
    end: 'Die Zeile <code>add rax, 5</code> steht einmal da und lief zweimal: 2 mal 5 = 10. So rechnet eine CPU „mal“ mit lauter „plus“. rcx zählte dabei die Runden herunter.' },
  { t: 'Kürzer mit jne', neu: ['jne'], flags: true, intro: '<code>jne</code> ist das Gegenteil von je: es springt, wenn der Vergleich <i>nicht</i> gleich war. Steht der Vergleich unten in der Schleife, reicht ein einziger Sprung.',
    code: ['mov rax, 0', 'mov rcx, 3', 'oben: add rax, 4', 'dec rcx', 'cmp rcx, 0', 'jne oben'],
    end: '6 Zeilen Programm, aber 14 Zeilen Arbeit: Schleifen machen kurze Programme lang. In rax steht 3 mal 4 = 12.' },
  { t: 'Größer oder kleiner', neu: ['jl', 'jg'], flags: true, intro: '<code>jl</code> und <code>jg</code> springen, je nachdem, welche Zahl beim letzten cmp größer war. Dieses Programm behält die größere von zwei Zahlen, aber höchstens 10.',
    code: ['mov rax, 4', 'mov rbx, 9', 'cmp rax, rbx', 'jg weiter', 'mov rax, rbx', 'weiter: cmp rax, 10', 'jl fertig', 'mov rax, 10', 'fertig:'],
    end: 'rax = 9: die größere der beiden Zahlen. Wäre sie über 10 gewesen, hätte <code>mov rax, 10</code> sie auf 10 gesetzt. Solche Wenn-dann-Stellen stecken in jedem Programm.' },
  { t: 'Der Stapel', neu: ['push', 'pop'], stack: true, intro: 'Der <b>Stapel</b> ist ein Stück Speicher, das wie ein Tellerstapel benutzt wird: Was zuletzt draufkommt, kommt zuerst wieder runter. Das Register <code>rsp</code> zeigt auf die oberste Zelle. Jeder dieser Befehle hat zwei Handgriffe: rsp versetzen und eine Zahl bewegen.',
    code: ['mov rax, 3', 'mov rbx, 8', 'push rax', 'push rbx', 'pop rax', 'pop rbx'],
    end: 'rax und rbx haben getauscht: Die 8 kam zuletzt auf den Stapel und als Erste wieder herunter.' },
  { t: 'Das Unterprogramm', neu: ['call', 'ret', 'hlt'], stack: true, intro: 'Ein <b>Unterprogramm</b> ist ein Stück Programm mit eigenem Label, das man von mehreren Stellen aus benutzen kann. <code>call</code> springt hinein und merkt sich auf dem Stapel, wohin es danach zurückgeht; <code>ret</code> springt dorthin zurück. <code>hlt</code> hält die CPU an.',
    code: ['mov rax, 3', 'call doppelt', 'call doppelt', 'hlt', 'doppelt: add rax, rax', 'ret'],
    end: 'Das Unterprogramm steht einmal da und lief zweimal: 3 → 6 → 12. Jedes Mal hat der Stapel sich die Rückkehr-Zeile gemerkt. Ohne <code>hlt</code> in Zeile 4 wäre die CPU danach ins Unterprogramm hineingelaufen.' },
  { t: 'Das Sparschwein', neu: [], mem: [8], flags: true, intro: 'Ein echtes kleines Programm: Du bekommst jede Woche 5 € und sparst für ein Spiel, das 12 € kostet. Zelle 8 im Speicher ist dein Sparschwein.',
    code: ['mov rax, 0 ; gespart', 'mov rcx, 0 ; Wochen', 'woche: add rax, 5 ; +5 €', 'inc rcx', 'cmp rax, 12 ; Preis', 'jl woche', 'sub rax, 12 ; kaufen', 'mov [8], rax ; Rest', 'hlt'],
    final: 2 },
];
const P2 = 6; // first level of part 2
const parse = (l: string): Ins => {
  const [c, cm] = l.split(';');
  let s = c!.trim(), lb: string | null = null;
  const lm = s.match(/^(\w+):\s*/);
  if (lm) { lb = lm[1]!; s = s.slice(lm[0].length); }
  const o: Ins = { lab: lb, cm: (cm || '').trim() };
  if (!s) return o;
  const m = s.match(/^(\w+)(?:\s+([\w[\]]+)(?:,\s*([\w[\]]+))?)?$/)!;
  return Object.assign(o, { op: m[1], a: m[2], b: m[3] });
};
const isReg = (x: string | undefined) => REGS.includes(x!) || x === 'rsp';
const memKey = (x: string | undefined) => { const m = /^\[(\d+)\]$/.exec(x || ''); return m ? 'm' + m[1] : null; };
const txt = (i: Ins) => `${i.op}${i.a !== undefined ? ' ' + i.a : ''}${i.b !== undefined ? ', ' + i.b : ''}`;
const neg = (n: number) => (n < 0 ? '−' + -n : String(n));
const lname = (k: string) => (/^m\d+$/.test(k) ? `die Speicherzelle ${k.slice(1)}` : k === 'ZF' || k === 'SF' ? `das Flag ${k}` : k);
const P1OPS = ['mov', 'add', 'sub', 'inc', 'dec'];
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
// what the coach marks once: each instruction, mov split by its kind of source/target
const kindOf = (i: Ins) => (i.op === 'mov' ? (memKey(i.a) ? 'mov-w' : memKey(i.b) ? 'mov-r' : isReg(i.b) ? 'mov-rr' : 'mov-n') : i.op!);
function lvTag(n: number, sep: string) {
  const p2 = n >= P2;
  return `${p2 ? 'Teil 2 · ' : ''}Level ${p2 ? n - P2 + 1 : n + 1}${sep}${p2 ? LEVELS.length - P2 : P2}`;
}
function helpHTML(op: string) {
  const h = HELP[op]!;
  const row = (o: Vals) => Object.keys(o).map((k) => `${lab(k)} = ${o[k]}`).join(' · ');
  return `<div class="t">${op}</div><div class="nm">${h.name}</div><p>${h.text}</p>` + h.ex.map(([c, b, a]) =>
    `<div class="ex"><div class="c">${c}</div><div class="ba"><span>vorher</span><span>${row(b)}</span><span>nachher</span><span>${Object.keys(a).map((k) => (a[k] !== b[k] ? `<span class="ch">${lab(k)} = ${a[k]}</span>` : `${lab(k)} = ${a[k]}`)).join(' · ')}</span></div></div>`).join('');
}

interface Hooks {
  __proto?: State;
}

export function startGame(stage: Stage, part: 1 | 2): StageGame {
  const host = stage.host;
  const app = document.createElement('div');
  app.className = 'cpu-app';
  const modal = document.createElement('div');
  modal.id = 'cpu-modal';
  modal.innerHTML = '<div class="box help" id="cpu-mbox"></div>';
  host.append(app, modal);
  const hooks = window as unknown as Hooks;
  const $ = (s: string) => host.querySelector<HTMLElement>(s);
  const reduce = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  // Port: the host scrolls (the prototype's page did).
  const scrollTop = () => host.scrollTo(0, 0);

  // Port: every timer goes through here so that dispose() can stop it.
  const timers = new Set<number>();
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
  };

  const S: State = {
    phase: 'intro', lvl: 0, ip: 0, regs: {}, sel: null, buf: '', known: [], shownHelp: {}, coached: [], fb: '', si: 0, st: [], tgt: null, fp: null, exec: 0, keys: [],
    prog: [], errs: 0, moved: false, halted: false, last: '', t0: 0, modal: null,
    cur: () => { const p = S.prog && S.prog[S.ip]; return p && p.op ? p : null; },
    step: () => S.st[S.si] || null,
    expected: () => { const i = S.cur(), s = S.step(); return i && s && { dst: s.key, val: s.val, k: s.k, to: s.to, ZF: s.ZF, SF: s.SF }; },
  };
  hooks.__proto = S;
  const val = (x: string | undefined) => (isReg(x) ? S.regs[x!]! : memKey(x) ? S.regs[memKey(x)!]! : +x!);

  // every effect of one line, in the order the player performs them
  function steps(ins: Ins): Step[] {
    const r = S.regs, o = ins.op!, L = `<b>${txt(ins)}</b>`, prog = S.prog, ip = S.ip, rsp = r.rsp!;
    const row = (n: string | undefined) => prog.findIndex((p) => p.lab === n);
    if (P1OPS.includes(o)) {
      const k = memKey(ins.a) || ins.a!, v = expect(ins);
      let say: string | undefined;
      if (memKey(ins.a)) say = `${L} schreibt den Wert von ${ins.b} (${r[ins.b!]}) in die Speicherzelle mit der Adresse ${ins.a!.slice(1, -1)}. Richtig ist <b>${v}</b>.`;
      else if (memKey(ins.b)) say = `${L} holt den Wert aus der Speicherzelle ${ins.b!.slice(1, -1)} ins Register ${ins.a}. Dort steht <b>${v}</b>; die Zelle behält ihn.`;
      return [{ k: 'val', key: k, val: v, say }];
    }
    if (o === 'cmp') {
      const A = val(ins.a), B = val(ins.b), d = A - B, ZF = d === 0 ? 1 : 0, SF = d < 0 ? 1 : 0;
      return [{ k: 'flags', ZF, SF, say: `${L} rechnet ${ins.a} − ${ins.b} = ${A} − ${B} = ${neg(d)}. ${d === 0 ? 'Das ist 0, also <b>ZF = 1</b>.' : 'Das ist nicht 0, also <b>ZF = 0</b>.'} ${d < 0 ? 'Es ist negativ (kleiner als 0), also <b>SF = 1</b>.' : 'Es ist nicht negativ, also <b>SF = 0</b>.'}` }];
    }
    const J: Record<string, [() => boolean, string, string]> = {
      jmp: [() => true, '', ''], je: [() => r.ZF === 1, 'ZF = 1', 'beide Zahlen waren gleich'], jne: [() => r.ZF === 0, 'ZF = 0', 'die Zahlen waren verschieden'],
      jl: [() => r.SF === 1, 'SF = 1', 'die erste Zahl war kleiner'], jg: [() => r.ZF === 0 && r.SF === 0, 'ZF = 0 und SF = 0', 'die erste Zahl war größer'],
    };
    if (J[o]) {
      const [c, cond, mean] = J[o], tk = c(), to = tk ? row(ins.a) : ip + 1, st = o === 'je' || o === 'jne' ? `ZF = ${r.ZF}` : `ZF = ${r.ZF} und SF = ${r.SF}`;
      const say = o === 'jmp' ? `${L} springt immer: rip zeigt danach auf die Zeile mit <b>${ins.a}:</b>, das ist Zeile ${to + 1}.`
        : tk ? `${L} springt, wenn ${cond} ist (${mean}). Hier ist ${st}: Also springt rip zur Zeile mit <b>${ins.a}:</b>, das ist Zeile ${to + 1}.`
          : `${L} springt nur, wenn ${cond} ist (${mean}). Hier ist ${st}: kein Sprung. rip geht einfach zur nächsten Zeile${to < prog.length ? `, das ist Zeile ${to + 1}` : ': Dort ist das Programm zu Ende'}.`;
      return [{ k: 'jump', to, say }];
    }
    if (o === 'push') {
      const n = rsp - 8;
      return [
        { k: 'val', key: 'rsp', val: n, wk: 'push macht zuerst rsp um 8 kleiner', say: `${L} macht zuerst rsp um 8 kleiner: ${rsp} − 8 = <b>${n}</b>. Dann zeigt rsp auf den neuen obersten Platz.`,
          ct: `${L} legt ${ins.a} oben auf den Stapel. Dafür macht es zuerst rsp um 8 kleiner: Tippe <b>rsp</b> an.`, cv: `${rsp} − 8 = ${n}.` },
        { k: 'val', key: 'm' + n, val: r[ins.a!], wk: `jetzt kommt der Wert in die Zelle, auf die rsp zeigt (${n})`, say: `Dann schreibt ${L} den Wert von ${ins.a} (<b>${r[ins.a!]}</b>) in die Zelle ${n}, auf die rsp jetzt zeigt.`,
          ct: `Jetzt kommt der Wert von ${ins.a} in die Zelle, auf die rsp jetzt zeigt: Tippe <b>[${n}]</b> an.`, cv: `${ins.a} hält ${r[ins.a!]}.` }];
    }
    if (o === 'pop') {
      const v = r['m' + rsp];
      return [
        { k: 'val', key: ins.a, val: v, wk: `pop holt zuerst den obersten Wert nach ${ins.a}`, say: `${L} holt zuerst den obersten Wert vom Stapel: Zelle ${rsp}, auf die rsp zeigt, hält <b>${v}</b>. Der kommt nach ${ins.a}.`,
          ct: `${L} holt den obersten Wert vom Stapel nach ${ins.a}: Tippe <b>${ins.a}</b> an.`, cv: `rsp zeigt auf Zelle ${rsp}, dort steht ${v}.` },
        { k: 'val', key: 'rsp', val: rsp + 8, wk: 'danach macht pop rsp um 8 größer', say: `Dann macht ${L} rsp um 8 größer: ${rsp} + 8 = <b>${rsp + 8}</b>. Die Zahl bleibt in der Zelle stehen, gehört aber nicht mehr zum Stapel.`,
          ct: `Danach macht ${L} rsp um 8 größer: Tippe <b>rsp</b> an.`, cv: `${rsp} + 8 = ${rsp + 8}.` }];
    }
    if (o === 'call') {
      const n = rsp - 8, back = ip + 2, to = row(ins.a);
      return [
        { k: 'val', key: 'rsp', val: n, wk: 'call macht zuerst rsp um 8 kleiner, wie push', say: `${L} macht zuerst rsp um 8 kleiner: ${rsp} − 8 = <b>${n}</b>.`,
          ct: `${L} merkt sich zuerst auf dem Stapel, wohin es danach zurückgeht. Dafür wird rsp um 8 kleiner: Tippe <b>rsp</b> an.`, cv: `${rsp} − 8 = ${n}.` },
        { k: 'val', key: 'm' + n, val: back, wk: `jetzt merkt sich call in Zelle ${n}, wohin es danach zurückgeht`, say: `Dann legt ${L} die Nummer der nächsten Zeile in Zelle ${n}: Nach dem Unterprogramm geht es mit Zeile <b>${back}</b> weiter.`,
          ct: `Jetzt merkt sich ${L} in Zelle ${n}, mit welcher Zeile es danach weitergeht: Tippe <b>[${n}]</b> an.`, cv: `Die Zeile nach dem call ist Zeile ${back}.` },
        { k: 'jump', to, say: `Zum Schluss springt ${L}: rip zeigt auf die Zeile mit <b>${ins.a}:</b>, das ist Zeile ${to + 1}.` }];
    }
    if (o === 'ret') {
      const n = r['m' + rsp]!;
      return [
        { k: 'jump', to: n - 1, say: `${L} springt zu der Zeile, deren Nummer oben auf dem Stapel liegt: In Zelle ${rsp} (dorthin zeigt rsp) steht <b>${n}</b>, also Zeile ${n}.` },
        { k: 'val', key: 'rsp', val: rsp + 8, wk: 'danach macht ret rsp um 8 größer, wie pop', say: `Dann macht ${L} rsp um 8 größer: ${rsp} + 8 = <b>${rsp + 8}</b>.`,
          ct: `Danach macht ${L} rsp um 8 größer, wie pop: Tippe <b>rsp</b> an.`, cv: `${rsp} + 8 = ${rsp + 8}.` }];
    }
    if (o === 'hlt') return [{ k: 'halt', say: `${L} ändert nichts mehr: Die CPU hält an. Tippe <b>OK</b>.` }];
    return [];
  }
  function expect(ins: Ins): number {
    const r = S.regs, a = r[memKey(ins.a) || ins.a!]!, b = ins.b === undefined ? 0 : val(ins.b);
    return ({ mov: b, add: a + b, sub: a - b, inc: a + 1, dec: a - 1 } as Record<string, number>)[ins.op!]!;
  }
  function why(ins: Ins, wrongReg?: string): string {
    const r = S.regs, L = `<b>${ins.op} ${ins.a}${ins.b !== undefined ? ', ' + ins.b : ''}</b>`, v = expect(ins), src = ins.b !== undefined && isReg(ins.b) ? `${ins.b} (${r[ins.b]})` : ins.b;
    if (wrongReg) return `${L} ändert nur <b>${ins.a}</b>${ins.b !== undefined ? ' (das Ziel steht immer zuerst)' : ''}. ${wrongReg} bleibt, wie es ist.`;
    switch (ins.op) {
      case 'mov': return isReg(ins.b) ? `${L} schreibt den Wert von ${src} nach ${ins.a} ab. Richtig ist <b>${v}</b>.` : `${L} legt die Zahl ${ins.b} in ${ins.a}. Richtig ist <b>${v}</b>.`;
      case 'add': return `${L} rechnet ${ins.a} + ${ins.b}: ${r[ins.a!]} + ${isReg(ins.b) ? r[ins.b!] : ins.b} = <b>${v}</b>, und legt das in ${ins.a}.`;
      case 'sub': return `${L} rechnet ${ins.a} − ${ins.b}: ${r[ins.a!]} − ${isReg(ins.b) ? r[ins.b!] : ins.b} = <b>${v}</b>, und legt das in ${ins.a}.`;
      case 'inc': return `${L} zählt ${ins.a} um 1 hoch: ${r[ins.a!]} + 1 = <b>${v}</b>.`;
      case 'dec': return `${L} zählt ${ins.a} um 1 herunter: ${r[ins.a!]} − 1 = <b>${v}</b>.`;
    }
    return '';
  }
  function openHelp(op: string, btn = 'Schließen') {
    $('#cpu-mbox')!.innerHTML = helpHTML(op) + `<button class="big" id="cpu-mclose">${btn}</button>`;
    modal.classList.add('on'); S.modal = op;
    $('#cpu-mclose')!.onclick = closeHelp;
  }
  function closeHelp() { modal.classList.remove('on'); S.modal = null; }
  modal.onclick = (e) => { if ((e.target as HTMLElement).id === 'cpu-modal') closeHelp(); };

  // Port: the stage's exit button sits in the top bar; screens without one get it in their top right corner.
  const placeExit = () => ($('#cpu-top') ?? app).appendChild(stage.exitButton);
  // Port: the "Was steckt dahinter?" text of each part; it goes on the door's final page with the last level's result.
  const BEHIND: Record<number, string> = {
    1: `<p>Das waren echte Befehle: <code>mov</code>, <code>add</code>, <code>sub</code>, <code>inc</code> und <code>dec</code> gibt es genau so in den Prozessoren von Intel und AMD (man nennt diese Sprache <b>x86-64-Assembler</b>). Auch <code>rax</code> bis <code>rdx</code> sind echte Register.</p>
  <p>Eine echte CPU macht dasselbe wie du, nur ohne Nachdenken: mehrere Milliarden solcher Zeilen pro Sekunde.</p>
  <p>Jedes Programm, auch ein Spiel oder ein Browser, wird am Ende in solche kleinen Schritte übersetzt.</p>`,
    2: `<p>Auch das waren echte x86-64-Befehle: <code>cmp</code>, <code>jmp</code>, <code>je</code>, <code>jne</code>, <code>jl</code>, <code>jg</code>, <code>push</code>, <code>pop</code>, <code>call</code>, <code>ret</code> und <code>hlt</code>, dazu der Speicher in eckigen Klammern und die Register <code>rsp</code> und <code>rip</code>.</p>
  <p>Mehr braucht eine CPU nicht: Mit Speicher, Vergleichen, Sprüngen und dem Stapel lassen sich Wenn-dann, Schleifen und Unterprogramme bauen, und daraus besteht jedes Programm.</p>
  <p>Auch ein Python-Programm läuft am Ende als lauter solche Zeilen in der CPU, mehrere Milliarden pro Sekunde.</p>`,
  };

  function render() {
    renderPhase();
    placeExit();
  }
  function renderPhase() {
    const A = app;
    if (S.phase === 'intro') {
      A.innerHTML = `<div class="screen"><h1>Du bist die CPU</h1>
  <p>Die <b>CPU</b> ist der Rechenkern in jedem Computer und Handy. Sie liest ein Programm Zeile für Zeile und tut genau, was dort steht.</p>
  <p>Zum Rechnen hat sie <b>Register</b>: kleine Fächer mit Namen, in die genau eine Zahl passt. Diese vier hast du gleich vor dir:</p>
  <div class="demo">${REGS.map((k) => `<div class="reg"><div class="n">${k}</div><div class="v">0</div></div>`).join('')}</div>
  <p>Heute bist du die CPU. Die ersten Handgriffe zeigt dir das Spiel.</p>
  <button class="big" id="cpu-go">Los</button></div>`;
      $('#cpu-go')!.onclick = () => startLevel(0); return;
    }
    if (S.phase === 'intro2') {
      A.innerHTML = `<div class="screen"><p class="muted">Teil 2</p><h1>Du bist wieder die CPU</h1>
  <p>Kurz zur Erinnerung: <b>Register</b> sind kleine Fächer mit Namen, in die genau eine Zahl passt. <code>rip ▶</code> zeigt auf die Zeile, die du gerade ausführst: Du tippst an, was sich ändert, gibst die neue Zahl ein und tippst OK.</p>
  <div class="demo">${REGS.map((k) => `<div class="reg"><div class="n">${k}</div><div class="v">0</div></div>`).join('')}</div>
  <p>Jetzt bekommt die CPU ein Gedächtnis, kann vergleichen, springen und Zeilen mehrmals ausführen.</p>
  <button class="big" id="cpu-go">Los</button></div>`;
      $('#cpu-go')!.onclick = () => startLevel(P2); return;
    }
    if (S.phase === 'lvl') {
      const L = LEVELS[S.lvl]!;
      A.innerHTML = `<div class="screen"><p class="muted">${lvTag(S.lvl, ' von ')}</p><h1>${L.t}</h1><p>${L.intro}</p>
  ${L.neu.map((op) => `<div class="help" style="margin-bottom:10px">${helpHTML(op)}</div>`).join('')}
  <button class="big" id="cpu-go">Programm starten</button></div>`;
      $('#cpu-go')!.onclick = play; return;
    }
    if (S.phase === 'done') {
      const L = LEVELS[S.lvl]!, r = S.regs;
      const body = L.final === 2 ? `<p>Du bekommst jede Woche 5 € und sparst für ein Spiel für 12 €. Das Programm hat gerechnet, und du warst die CPU:</p>
   <div class="help"><p><code>rcx = ${r.rcx}</code>: Nach ${r.rcx} Wochen hast du genug Geld.</p><p style="margin:0"><code>[8] = ${r.m8}</code>: So viele Euro bleiben nach dem Kauf im Sparschwein.</p></div>
   <p style="margin-top:10px">Die Schleife lief ${r.rcx} Mal, dann hat <code>jl</code> nicht mehr gesprungen.</p>` : L.final ? `<p>Das Programm hat gerechnet, und du warst die CPU:</p>
   <div class="help"><p><code>rax = ${r.rax}</code>: alles zusammen kostet ${r.rax} €.</p><p><code>rcx = ${r.rcx}</code>: du hast ${r.rcx} Sachen gekauft.</p><p style="margin:0"><code>rbx = ${r.rbx}</code>: so viel Wechselgeld bekommst du zurück.</p></div>` : `<p>${L.end}</p>`;
      const errs = S.errs ? `${S.errs} Mal korrigiert.` : 'Ohne einen Fehler.';
      // Port: the last level's card and "Was steckt dahinter?" are one: the door's final page.
      if (L.final) { stage.end({ title: 'Geschafft!', body: `${body}${speed()}<p class="m">${errs}</p><h3>Was steckt dahinter?</h3>${BEHIND[L.final === 2 ? 2 : 1]}` }); return; }
      A.innerHTML = `<div class="screen"><h1>Geschafft!</h1>${body}${speed()}<p class="muted">${errs}</p><button class="big" id="cpu-go">Nächstes Level</button></div>`;
      $('#cpu-go')!.onclick = () => startLevel(S.lvl + 1); return;
    }
    // play
    const L = LEVELS[S.lvl]!, prog = S.prog, p2 = S.lvl >= P2;
    const box = (k: string, cls = '', sub = '') => `<button class="reg ${cls}" id="cpu-r-${k}" data-r="${k}"><div class="n">${lab(k)}</div><div class="v"></div>${sub ? `<div class="sub">${sub}</div>` : ''}</button>`;
    const arg = (x: string) => (memKey(x) ? `<button class="op" data-op="[ ]">${x}</button>` : x);
    const regs = `<div id="cpu-regs">${REGS.map((k) => box(k)).join('')}</div>`;
    const mach = L.mem || L.flags ? `<div class="mach">${(L.mem || []).map((a) => box('m' + a, 'mem')).join('')}${L.flags ? box('ZF', 'flag', 'Ergebnis 0?') + box('SF', 'flag', 'negativ?') : ''}${!L.mem && L.flags ? '<div class="note">Flags: wie der letzte Vergleich ausging</div>' : ''}</div>` : '';
    const stk = L.stack ? `<div id="cpu-rs">${regs}<div id="cpu-stk"><div class="cap">Stapel</div>${box('rsp', 'rsp')}${[40, 48, 56].map((a) => `<button class="reg stk" id="cpu-r-m${a}" data-r="m${a}"><span class="n">[${a}]</span><span class="v"></span><span class="ptr">◀ rsp</span></button>`).join('')}<div class="floor" id="cpu-flr"><span>Boden [64]</span><span class="ptr">◀ rsp</span></div></div></div>` : '';
    host.classList.toggle('p2', p2);
    host.classList.toggle('l6', S.lvl === 5); // Port: see advent-cpu.css (level 6 overflow fix)
    A.innerHTML = `<div id="cpu-top"><b>${L.t}</b><small>${lvTag(S.lvl, '/')}</small></div>
  <div id="cpu-prog">${prog.map((p, i) => `<div class="ln ${!p2 && i < S.ip ? 'done' : i === S.ip ? (S.moved ? 'cur moved' : 'cur') : ''}" id="cpu-ln-${i}" data-i="${i}"><span class="rip"></span>${p2 ? `<span class="no">${i + 1}</span>` : ''}${p.lab ? `<span class="lab">${p.lab}:</span>` : ''}${p.op ? `<button class="op" data-op="${p.op}">${p.op}</button><span class="arg">${p.a !== undefined ? arg(p.a) : ''}${p.b !== undefined ? ', ' + arg(p.b) : ''}</span>` : ''}${p.cm ? `<span class="cm">; ${p.cm}</span>` : ''}</div>`).join('')}${p2 && /^j/.test(prog[prog.length - 1]!.op || '') ? `<div class="ln end" id="cpu-ln-${prog.length}" data-i="${prog.length}"><span class="rip"></span><span class="no"></span><span class="muted">Ende des Programms</span></div>` : ''}</div>
  <div id="cpu-hint"></div>
  ${L.stack ? stk : regs + mach}
  <div id="cpu-fb"></div>
  <div id="cpu-pad">${[1, 2, 3, '⌫', 4, 5, 6, 0, 7, 8, 9, 'ok'].map((x) => (x === 'ok' ? '<button id="cpu-ok">OK</button>' : `<button data-k="${x}" id="cpu-k${x === '⌫' ? 'del' : x}">${x}</button>`)).join('')}</div>
  <div id="cpu-known"${S.known.length > 8 ? ' class="small"' : ''}>Befehle (antippen für Hilfe): ${S.known.map((op) => `<button class="op" data-op="${op}">${op}</button>`).join('')}</div>`;
    A.querySelectorAll<HTMLElement>('.op').forEach((b) => (b.onclick = (e) => {
      e.stopPropagation(); const ln = b.closest<HTMLElement>('.ln');
      if (ln && !ln.classList.contains('cur') && S.step()?.k === 'jump') { tapLine(+ln.dataset.i!); return; } // picking a jump target
      openHelp(b.dataset.op!);
    }));
    A.querySelectorAll<HTMLElement>('.ln').forEach((e) => (e.onclick = () => tapLine(+e.dataset.i!)));
    A.querySelectorAll<HTMLElement>('.reg').forEach((b) => (b.onclick = () => tapReg(b.dataset.r!)));
    A.querySelectorAll<HTMLElement>('#cpu-pad [data-k]').forEach((b) => (b.onclick = () => key(b.dataset.k!)));
    $('#cpu-ok')!.onclick = commit;
    upd();
    if (S.ip >= 3) $('.ln.cur')?.scrollIntoView({ block: 'nearest' });
  }
  function upd() {
    const ins = S.cur(), st = S.step(), fl = !!st && st.k === 'flags';
    S.keys.forEach((k) => {
      const e = $('#cpu-r-' + k); if (!e) return; e.classList.toggle('sel', S.sel === k); const v = e.querySelector('.v')!, cv = S.regs[k] === undefined ? '–' : S.regs[k];
      if (S.sel === k) v.innerHTML = `<span class="was">${cv} →</span><span class="nw">${S.buf}</span>`;
      else if (fl && (k === 'ZF' || k === 'SF') && S.fp![k] !== S.regs[k]) { v.innerHTML = `<span class="was">${cv} →</span><span>${S.fp![k]}</span>`; e.classList.add('sel'); }
      else v.textContent = String(cv);
    });
    if (LEVELS[S.lvl]!.stack) { [40, 48, 56].forEach((a) => $('#cpu-r-m' + a)!.classList.toggle('top', S.regs.rsp === a)); $('#cpu-flr')!.classList.toggle('top', S.regs.rsp === 64); }
    const c = ins && coach(ins), H = $('#cpu-hint')!; host.querySelectorAll('.pulse').forEach((e) => e.classList.remove('pulse'));
    H.classList.toggle('coach', !!c);
    const ext = S.lvl >= P2, n = S.st.length, of = n > 1 ? ` <span class="muted">(Schritt ${S.si + 1} von ${n})</span>` : '';
    const ask = !st ? '' : st.k === 'flags' ? 'Tippe die Flags an, die sich ändern, dann OK.'
      : st.k === 'jump' ? `Wohin zeigt rip jetzt? Tippe die Zeile an.${of}` : st.k === 'halt' ? 'Die CPU hält an: Tippe OK.'
        : (ext ? (S.si ? 'Was ändert sich als Nächstes?' : 'Was ändert sich? Tippe es an.') : 'Welches Register ändert sich?') + of;
    H.innerHTML = !ins ? '' : c ? c.h : S.sel ? `Neuer Wert für ${lab(S.sel)}? Dann OK.${of}` : (S.last ? `<span class="okl">${S.last}</span> ` : '') + ask;
    const fb = $('#cpu-fb')!; fb.innerHTML = S.fb; fb.classList.toggle('on', !!S.fb); app.classList.toggle('err', !!S.fb);
    $('#cpu-prog')!.classList.toggle('pick', !!st && st.k === 'jump');
    host.querySelectorAll('.ln.tgt').forEach((e) => e.classList.remove('tgt')); if (S.tgt !== null) $('#cpu-ln-' + S.tgt)?.classList.add('tgt');
    $('#cpu-pad')!.querySelectorAll('button').forEach((b) => (b.disabled = !S.sel));
    ($('#cpu-ok') as HTMLButtonElement).disabled = fl || (st && st.k === 'halt') ? false : !S.sel || S.buf === '';
    if (c && !S.fb) $(c.t)?.classList.add('pulse');
  }
  // the first time an instruction comes up, the coach marks each handgrip in turn (what to tap, which digits, OK)
  function coach(ins: Ins): { h: string; t: string } | null {
    const st = S.step(); if (!st || S.coached.includes(kindOf(ins))) return null;
    const n = S.st.length, of = n > 1 ? ` <span class="muted">(Schritt ${S.si + 1} von ${n})</span>` : '';
    if (st.k === 'halt') return { h: st.say!, t: '#cpu-ok' };
    if (st.k === 'jump') return { h: `${st.say} Tippe diese Zeile an.${of}`, t: '#cpu-ln-' + st.to };
    if (st.k === 'flags') {
      const f = (['ZF', 'SF'] as const).find((k) => S.fp![k] !== st[k]);
      return { h: st.say + (f ? ` Tippe <b>${f}</b> an, damit es ${st[f]} wird.` : ' Jetzt <b>OK</b>.'), t: f ? '#cpu-r-' + f : '#cpu-ok' };
    }
    const r = S.regs, a = ins.a!, b = ins.b!, L = `<code>${txt(ins)}</code>`, v = String(st.val), first = S.lvl === 0 && S.ip === 0;
    const A = r[a], B = isReg(b) ? r[b] : b, ad = (memKey(a) || memKey(b) || '').slice(1);
    const [ct, cv] = st.ct ? [st.ct, st.cv] : ({
      'mov-n': [`${first ? '<span class="rp">rip ▶</span> zeigt auf die Zeile, die du gerade ausführst. ' : ''}${L} heißt: lege die Zahl ${b} in das Register ${a}. Tippe auf <b>${a}</b>.`, `${a} hält gerade ${A}.`],
      'mov-rr': [`${L} schreibt den Wert von ${b} nach ${a} ab. Das Ziel steht immer zuerst, also ändert sich ${a}: Tippe <b>${a}</b> an.`, `${b} hält ${B}, also bekommt ${a} auch ${v}.`],
      'mov-w': [`${L} schreibt in die Speicherzelle mit der Adresse ${ad}: Tippe <b>[${ad}]</b> an.`, `Der Wert kommt aus ${b}, und ${b} hält ${B}.`],
      'mov-r': [`${L} holt den Wert aus der Speicherzelle ${ad} ins Register ${a}: Tippe <b>${a}</b> an.`, `In Zelle ${ad} steht ${v}. Die Zelle behält ihn.`],
      add: [`${L} rechnet ${a} + ${b} und legt das Ergebnis in ${a}: Tippe <b>${a}</b> an.`, `${a} + ${b} = ${A} + ${B} = ${v}.`],
      sub: [`${L} rechnet ${a} − ${b} und legt das Ergebnis in ${a}: Tippe <b>${a}</b> an.`, `${a} − ${b} = ${A} − ${B} = ${v}.`],
      inc: [`${L} zählt ${a} um 1 hoch: Tippe <b>${a}</b> an.`, `${A} + 1 = ${v}.`],
      dec: [`${L} zählt ${a} um 1 herunter: Tippe <b>${a}</b> an.`, `${A} − 1 = ${v}.`],
    } as Record<string, [string, string]>)[kindOf(ins)] ?? ['', ''];
    if (!S.sel) return { h: (S.last ? `<span class="okl">${S.last}</span> ` : '') + ct + of, t: '#cpu-r-' + st.key };
    if (S.buf === '') return { h: `${cv} Tippe die neue Zahl ein: <b>${v}</b>.${of}`, t: '#cpu-k' + v[0] };
    if (!v.startsWith(S.buf)) return { h: `${first ? 'In der Zeile steht' : 'Richtig ist'} ${v}. Lösche mit ⌫ und tippe ${v}.`, t: '#cpu-kdel' };
    if (S.buf !== v) return { h: `Weiter: Tippe <b>${v[S.buf.length]}</b>.`, t: '#cpu-k' + v[S.buf.length] };
    return { h: S.si + 1 < n ? `Jetzt <b>OK</b>, dann kommt der nächste Schritt.${of}` : 'Jetzt <b>OK</b>: damit ist die Zeile ausgeführt.', t: '#cpu-ok' };
  }
  function play() { S.phase = 'play'; S.t0 = Date.now(); S.last = ''; render(); }
  function speed() {
    const n = S.exec, s = Math.max(1, Math.round((Date.now() - S.t0) / 1000));
    return `<p>Du hast ${n} Zeilen in ${s} Sekunden ausgeführt. Eine echte CPU schafft in ${s} Sekunden rund ${(s * 3).toLocaleString('de-DE')} Milliarden Zeilen.</p>`;
  }
  function fly(from: DOMRect | undefined, k: string, v: number) {
    if (!from || reduce()) return; const to = $('#cpu-r-' + k)?.getBoundingClientRect(); if (!to) return;
    const f = document.createElement('div'); f.className = 'fly'; f.textContent = String(v); host.appendChild(f);
    const x0 = from.right - 24, y0 = from.top, x1 = to.left + to.width / 2 - 8, y1 = to.top + to.height / 2 - 6; f.style.left = x0 + 'px'; f.style.top = y0 + 'px';
    f.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${x1 - x0}px,${y1 - y0}px) scale(.8)`, opacity: 0.2 }], { duration: 380, easing: 'ease-in' }).onfinish = () => f.remove();
  }
  function beginLine() { const ins = S.cur(); S.st = ins ? steps(ins) : []; S.si = 0; S.tgt = null; S.fp = null; const s = S.step(); if (s && s.k === 'flags') S.fp = { ZF: S.regs.ZF!, SF: S.regs.SF! }; }
  function startLevel(n: number) {
    const L = LEVELS[n]!; S.lvl = n; S.ip = 0; S.sel = null; S.buf = ''; S.fb = ''; S.errs = 0; S.exec = 0; S.moved = false; S.halted = false; S.regs = {};
    S.keys = [...REGS]; REGS.forEach((k) => (S.regs[k] = 0));
    (L.mem || []).forEach((a) => { S.regs['m' + a] = 0; S.keys.push('m' + a); });
    if (L.flags) { S.regs.ZF = 0; S.regs.SF = 0; S.keys.push('ZF', 'SF'); }
    if (L.stack) { S.regs.rsp = 64; S.keys.push('rsp'); [40, 48, 56].forEach((a) => S.keys.push('m' + a)); }
    S.prog = L.code.map(parse); beginLine();
    if (n >= P2) P1OPS.forEach((op) => { if (!S.known.includes(op)) S.known.push(op); });
    L.neu.forEach((op) => { if (!S.known.includes(op)) S.known.push(op); }); scrollTop();
    if (n === 0) { play(); return; } // level 1: learn by doing, the first line is guided
    S.phase = 'lvl'; render();
  }
  function mark(k: string, cls: string) { const e = $('#cpu-r-' + k); if (!e) return; e.classList.remove('flash', 'wrong'); e.classList.add(cls); later(() => e.classList.remove(cls), 600); }
  function wrongKey(ins: Ins, st: Step, k: string): string {
    const L = `<b>${txt(ins)}</b>`;
    if (st.k === 'flags') return `${L} ändert kein Register und keine Speicherzelle, nur die Flags ZF und SF. Schalte die Flags um, die sich ändern, dann OK.`;
    if (st.k === 'jump') return `${L} ändert ${lname(k)} nicht. Jetzt geht es nur darum, wohin rip als Nächstes zeigt: Tippe die Zeile an.`;
    if (st.k === 'halt') return st.say!;
    if (k === 'ZF' || k === 'SF') return `${L} ändert die Flags nicht: Du stellst sie in diesem Spiel nur bei <b>cmp</b> ein.`;
    if (st.wk) return `${L}: ${st.wk}. Es ändert sich also <b>${lab(st.key!)}</b>, nicht ${lab(k)}.`;
    if (st.say) return `${L} ändert nur <b>${lname(st.key!)}</b>. ${cap(lname(k))} bleibt, wie es ist.`;
    return why(ins, k);
  }
  function tapReg(k: string) {
    const ins = S.cur(), st = S.step(); if (!ins || !st || S.phase !== 'play') return;
    if (st.k === 'flags' && (k === 'ZF' || k === 'SF')) { S.fp![k] ^= 1; S.fb = ''; upd(); return; }
    if (st.k !== 'val' || k !== st.key) { S.sel = null; S.buf = ''; S.fb = wrongKey(ins, st, k); S.errs++; upd(); mark(k, 'wrong'); return; }
    S.sel = k; S.buf = ''; S.fb = ''; upd();
  }
  function tapLine(i: number) {
    const st = S.step(); if (!st || st.k !== 'jump' || S.phase !== 'play') return;
    if (i !== st.to) { S.fb = st.say!; S.errs++; upd(); const e = $('#cpu-ln-' + i); e?.classList.add('jbad'); later(() => e?.classList.remove('jbad'), 600); return; }
    S.tgt = i; S.fb = ''; S.last = i < S.prog.length ? `✓ rip zeigt jetzt auf Zeile ${i + 1}.` : '✓ Das Programm ist zu Ende.'; advance();
  }
  // one effect done: next effect of this line, or move rip on
  function advance(from?: DOMRect, k?: string, v?: number) {
    S.si++;
    if (S.si < S.st.length) { upd(); if (k) { mark(k, 'flash'); fly(from, k, v!); } return; }
    const done = S.cur(); if (done && !S.coached.includes(kindOf(done))) S.coached.push(kindOf(done)); // the coach marks each instruction once
    S.exec++; const P = S.prog; let nx = S.tgt !== null ? S.tgt : S.ip + 1; while (nx < P.length && !P[nx]!.op) nx++;
    S.ip = nx; S.moved = true; S.sel = null;
    if (S.halted || nx >= P.length) {
      S.ip = P.length; S.st = []; S.si = 0; S.tgt = null; render(); if (k) { mark(k, 'flash'); fly(from, k, v!); } S.phase = 'finishing';
      later(() => { S.phase = 'done'; render(); scrollTop(); }, reduce() ? 150 : 700); return;
    }
    beginLine(); render(); if (k) { mark(k, 'flash'); fly(from, k, v!); }
  }
  function key(k: string) { if (!S.sel) return; if (k === '⌫') S.buf = S.buf.slice(0, -1); else if (S.buf.length < 3) S.buf = (S.buf === '0' ? '' : S.buf) + k; upd(); }
  function commit() {
    const ins = S.cur(), st = S.step(); if (!ins || !st || S.phase !== 'play') return;
    if (st.k === 'halt') { S.halted = true; S.fb = ''; S.last = '✓ Die CPU steht.'; advance(); return; }
    if (st.k === 'flags') {
      if (S.fp!.ZF !== st.ZF || S.fp!.SF !== st.SF) { S.fb = st.say!; S.errs++; S.fp = { ZF: S.regs.ZF!, SF: S.regs.SF! }; upd(); mark('ZF', 'wrong'); mark('SF', 'wrong'); return; }
      S.regs.ZF = st.ZF!; S.regs.SF = st.SF!; S.fb = ''; S.last = `✓ ZF = ${st.ZF}, SF = ${st.SF}.`; advance(); mark('ZF', 'flash'); mark('SF', 'flash'); return;
    }
    if (st.k !== 'val' || !S.sel || S.buf === '') return; const v = +S.buf, e = st.val;
    if (v !== e) { S.fb = st.say || why(ins); S.errs++; S.buf = ''; upd(); mark(S.sel, 'wrong'); return; }
    const old = S.regs[st.key!], from = $('.ln.cur .arg')?.getBoundingClientRect();
    S.regs[st.key!] = v; const k = S.sel; S.sel = null; S.buf = ''; S.fb = '';
    S.last = (/^m\d+$/.test(k) ? `✓ In Zelle ${k.slice(1)} steht jetzt ${v}.` : `✓ ${k} ist jetzt ${v}.`) + (S.lvl < 2 && ins.op === 'mov' && old !== 0 ? ` Die ${old} ist weg: ein Register hält nur eine Zahl.` : '') + (S.lvl === 0 && S.ip === 0 ? ' rip ist eine Zeile weitergerückt.' : '');
    advance(from, k, v);
  }
  // Teil 2 can be played alone (days later), so it coaches every instruction the first time it comes up, part 1's too
  if (part === 2) S.phase = 'intro2';
  render();

  return {
    dispose() {
      for (const id of timers) clearTimeout(id);
      timers.clear();
      if (hooks.__proto === S) delete hooks.__proto;
      host.classList.remove('p2', 'l6');
      app.remove();
      modal.remove();
    },
  };
}
