/**
 * "Was steckt dahinter?" for T4: after a step is solved, a folded card below the game names what the player just saw
 * or did (Hans' linear search, binary search against the worst case, how slowly the number of tries grows), shows it
 * as a few lines of Python and gives an everyday example from a computer. Same pattern as chapel-explain.ts; the
 * numbers are checked in dragon.test.ts.
 */
import { h } from '../dom.ts';

export type Lesson = 'linear' | 'binary' | 'log';

const p = (...kids: (string | Node)[]) => h('p', {}, ...kids);
const b = (text: string) => h('strong', {}, text);
const code = (...lines: string[]) =>
  h(
    'pre',
    { class: 't14-py' },
    ...lines.map((l) => {
      const [src, note] = l.split('  #');
      return h('span', { class: 't14-py-line' }, src!, note === undefined ? null : h('span', { class: 't14-py-note' }, `  #${note}`));
    }),
  );

const BODY: Record<Lesson, () => Node[]> = {
  linear: () => [
    p(b('Lineare Suche'), ' heißt: eins nach dem anderen anschauen, bis es passt. Das klappt immer, aber bei 1000 Zahlen braucht man im schlimmsten Fall 1000 Versuche.'),
    code(
      'geheim = 427',
      'versuche = 0',
      'for zahl in range(1, 1001):  # 1, 2, 3 …',
      '    versuche += 1',
      '    if zahl == geheim:',
      '        break  # gefunden',
      'print(versuche)  # 427',
    ),
    p(b('Im Rechner: '), 'So sucht Python mit „"Drache" in liste“, und so sucht „Strg+F“ ein Wort in einem Text: von vorn, Stück für Stück. Anders geht es nicht, solange nichts sortiert ist.'),
  ],
  binary: () => [
    p(b('Binäre Suche'), ' heißt: in der Mitte fragen und die Hälfte wegstreichen, in der es nicht sein kann. Das geht, weil die Zahlen geordnet sind. Gegen dieselbe 427 wie bei Hans braucht sie 9 Versuche statt 427.'),
    code(
      'geheim = 427',
      'lo, hi = 1, 1000',
      'versuche = 0',
      'while True:',
      '    mitte = (lo + hi) // 2  # die Mitte',
      '    versuche += 1',
      '    if mitte == geheim:',
      '        break  # „Richtig.“',
      '    if mitte < geheim:',
      '        lo = mitte + 1  # „Mehr.“',
      '    else:',
      '        hi = mitte - 1  # „Weniger.“',
      'print(versuche)  # 9',
    ),
    p('Glutzahn hat geschummelt: Er hatte keine Zahl und sagte immer, was mehr übrig ließ. Schlechter kann es nicht laufen, darum heißt das der ', b('schlimmste Fall'), '. Wer halbiert, gewinnt selbst dann in 10 Versuchen. Das meinen Informatiker mit „höchstens“.'),
    p(b('Im Rechner: '), 'Die Kontakte im Handy sind nach Namen sortiert. Suchst du einen, schaut der Rechner in die Mitte, wie du in den Goldhaufen, und streicht die falsche Hälfte weg.'),
  ],
  log: () => [
    p('Wie oft man halbieren muss, bis nur eins übrig ist, heißt ', b('Logarithmus'), ' (zur Basis 2). Er wächst ganz langsam: Tausendmal so viel Gold kostet nur zehn Versuche mehr.'),
    code(
      'def versuche(n):',
      '    zahl = 0',
      '    while n > 1:',
      '        n = n // 2  # Mitte raten',
      '        zahl += 1',
      '    return zahl + 1  # letzte nennen',
      '',
      'print(versuche(1000))     # 10',
      'print(versuche(1000000))  # 20',
      'print(versuche(8000000000))  # 33',
    ),
    p(b('Im Rechner: '), 'Alle acht Milliarden Menschen, nach Namen sortiert: 33 Blicke genügen. Darum halten Datenbanken und Suchmaschinen ihre Einträge in einem sortierten Verzeichnis, dem „Index“.'),
  ],
};

/** The folded card for a lesson; hidden until `show()`. */
export function explainCard(lesson: Lesson) {
  const el = h('details', { class: 't14-explain advent-resolution', 'data-testid': `t4-explain-${lesson}`, hidden: true }, h('summary', {}, 'Was steckt dahinter?'), h('div', { class: 't14-explain-body' }, ...BODY[lesson]()));
  el.addEventListener('toggle', () => {
    if (el.open) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  return {
    el,
    show() {
      el.hidden = false;
    },
    hide() {
      el.hidden = true;
    },
  };
}
