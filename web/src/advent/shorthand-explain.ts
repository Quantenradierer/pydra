/**
 * "Was steckt dahinter?" for N6: after a step is solved, a folded card below the game names what the player just did
 * (a code and decoding, a prefix-free code read stroke by stroke, Huffman's short signs for frequent words), shows it
 * as a few lines of Python and gives an everyday example from a computer. Same pattern as chapel-explain.ts; the
 * numbers are checked in shorthand.test.ts.
 */
import { h } from '../dom.ts';

export type Lesson = 'code' | 'prefix' | 'huffman';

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
  code: () => [
    p(b('Kodieren'), ' heißt, etwas nach einer Tafel in Zeichen zu übersetzen; der Leser ', b('dekodiert'), ' es zurück. Notkers Tafel ist ', b('mehrdeutig'), ': Dieselben Striche passen zu mehreren Texten.'),
    code(
      'tafel = {"und": "/", "der": "//",',
      '         "König": "///"}',
      'a = tafel["König"]',
      'b = tafel["und"] + tafel["der"]',
      'print(a == b)  # True: beide "///"',
    ),
    p(b('Im Rechner: '), 'Das Morsealphabet hat dasselbe Problem: E ist „·“, I ist „··“. Darum muss der Funker nach jedem Buchstaben eine Pause machen. Ein Rechner, der Bits liest, hat keine Pausen.'),
  ],
  prefix: () => [
    p(b('Präfixfrei'), ' heißt ein Code, in dem kein Zeichen der Anfang eines anderen ist. Dann liest man Strich für Strich, und sobald ein ganzes Zeichen dasteht, ist das Wort sicher.'),
    code(
      'tafel = {"/": "und", "-/": "der",',
      '         "--/": "König", "---/": "Burg",',
      '         "----": "Ritter"}',
      'zeichen, text = "", []',
      'for strich in "/--/-/":',
      '    zeichen += strich',
      '    if zeichen in tafel:  # fertig',
      '        text.append(tafel[zeichen])',
      '        zeichen = ""',
      'print(text)  # und, König, der',
    ),
    p(b('Im Rechner: '), 'Telefonnummern sind präfixfrei: Weil es die 112 gibt, beginnt keine andere Nummer mit 112, und das Telefon weiß ohne Taste „fertig“, wann es wählen kann. Eine ZIP-Datei liest der Rechner genauso Bit für Bit, ohne Lücken.'),
  ],
  huffman: () => [
    p(b('Huffman-Code'), ' (David Huffman, 1952): Häufiges bekommt kurze Zeichen, Seltenes lange. Er baut den Baum von den zwei seltensten Wörtern her und findet so die kürzeste präfixfreie Tafel, in der jedes Wort ein Zeichen hat. Ein seltenes Wort ausgeschrieben zu lassen, kann noch kürzer sein; das darf man auch.'),
    code(
      'import heapq',
      'oft = {"Drache": 10, "und": 8, "der": 6,',
      '       "Feuer": 3, "König": 1}',
      'haufen = [(n, [w]) for w, n in oft.items()]',
      'heapq.heapify(haufen)',
      'zeichen = dict.fromkeys(oft, "")',
      'while len(haufen) > 1:',
      '    # die zwei seltensten Gruppen',
      '    n1, links = heapq.heappop(haufen)',
      '    n2, rechts = heapq.heappop(haufen)',
      '    for w in links:',
      '        zeichen[w] = "/" + zeichen[w]',
      '    for w in rechts:',
      '        zeichen[w] = "-" + zeichen[w]',
      '    heapq.heappush(haufen,',
      '                   (n1 + n2, links + rechts))',
      'print(sum(n * len(zeichen[w])',
      '          for w, n in oft.items()))  # 60',
    ),
    p(b('Im Rechner: '), 'ZIP-Dateien und PNG-Bilder werden so kleiner. Jede Datei bekommt ihre eigene Tafel, weil in jeder etwas anderes häufig ist, und die Tafel steht vorn in der Datei, wie bei Notker vorn im Buch.'),
  ],
};

/** The folded card for a lesson; hidden until `show()`. */
export function explainCard(lesson: Lesson) {
  const el = h('details', { class: 't14-explain advent-resolution', 'data-testid': `n6-explain-${lesson}`, hidden: true }, h('summary', {}, 'Was steckt dahinter?'), h('div', { class: 't14-explain-body' }, ...BODY[lesson]()));
  el.addEventListener('toggle', () => {
    if (el.open) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  return {
    el,
    show() {
      el.hidden = false;
    },
  };
}
