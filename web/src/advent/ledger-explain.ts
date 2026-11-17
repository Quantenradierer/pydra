/**
 * "Was steckt dahinter?" for C2: after a step is solved, a folded card below the game names what the player just saw
 * or did (the race condition and the lost update, the lock, the readers-writer lock), shows it as a few lines of
 * Python and gives an everyday example from a computer. Same pattern as dragon-explain.ts; the numbers are checked in
 * ledger.test.ts.
 */
import { h } from '../dom.ts';

export type Lesson = 'race' | 'lock' | 'rw';

const p = (...kids: (string | Node)[]) => h('p', {}, ...kids);
const b = (text: string) => h('strong', {}, text);
const c = (text: string) => h('code', {}, text);
const code = (...lines: string[]) =>
  h(
    'pre',
    { class: 't14-py' },
    ...lines.map((l) => {
      const [src, note] = l.split('  #');
      return h('span', { class: 't14-py-line' }, src!, note === undefined ? null : h('span', { class: 't14-py-note' }, `  #${note}`));
    }),
  );

/** The autumn as the program the Zeitleiste shows: both read, both reckon, both write (Arnold first). */
export const RACE_ORDER = [0, 1, 0, 1, 0, 1] as const;

const BODY: Record<Lesson, () => Node[]> = {
  race: () => [
    p(
      b('Wettlaufsituation'),
      ' (englisch ',
      b('race condition'),
      ') heißt: Das Ergebnis hängt davon ab, wer zufällig wann dran ist. Von den 20 Reihenfolgen ergeben nur 2 das Richtige. Der Herbst als Programm:',
    ),
    code(
      'buch = 100',
      'tafel_a = buch  # Arnold liest 100',
      'tafel_b = buch  # Berthold liest 100',
      'tafel_a = tafel_a + 30',
      'tafel_b = tafel_b - 20',
      'buch = tafel_a  # 130',
      'buch = tafel_b  # 80, die 30 sind weg',
      'print(buch)  # 80',
    ),
    p(
      'Im Rechner laufen solche Schritte gleichzeitig in ',
      b('Threads'),
      '. Wer wann dran ist, entscheidet der Rechner, so wie du als Zufall. Selbst ',
      c('buch += 30'),
      ' sind drei Schritte: lesen, rechnen, schreiben.',
    ),
    p(
      b('Im Rechner: '),
      'Zwei bearbeiten dieselbe Einkaufsliste in zwei Fenstern. Wer zuletzt speichert, schreibt über den anderen. Das heißt ',
      b('verlorenes Update'),
      '. Darum fragen gute Programme: „Die Datei wurde inzwischen geändert. Trotzdem speichern?“',
    ),
  ],
  lock: () => [
    p(
      'Das Buch mitnehmen heißt ',
      b('Sperre'),
      ' (englisch ',
      b('lock'),
      '). Vom Ablesen bis zum Eintragen kommt keiner dazwischen. Wer sie nicht bekommt, wartet.',
    ),
    code(
      'from threading import Lock',
      'sperre = Lock()',
      '',
      'def buchen(betrag):',
      '    global buch',
      '    with sperre:  # Buch mitnehmen',
      '        tafel = buch',
      '        tafel = tafel + betrag',
      '        buch = tafel',
      '    # hier ist das Buch zurück',
    ),
    p(
      'Die beiden anderen Regeln halten nicht. Schneller rechnen macht die Lücke nur kleiner. Und zwischen Nachsehen und Eintragen passt immer noch einer hinein: ',
      b('erst prüfen, dann handeln'),
      ' ist ein bekannter Fehler.',
    ),
    p(
      b('Im Rechner: '),
      'Geldautomat und Online-Banking buchen im selben Augenblick vom selben Konto. Die Datenbank der Bank sperrt das Konto für die Buchung, wie das Buch in der Kammer.',
    ),
  ],
  rw: () => [
    p(
      b('Lese-Schreib-Sperre'),
      ': Leser dürfen zusammen hinein, ein Schreiber nur allein. Keiner liest einen Stand, der gerade geändert wird, und keiner wartet ohne Grund.',
    ),
    code(
      '# Ratsherren: viele zugleich',
      'rw.acquire_read()',
      'print(buch)',
      'rw.release_read()',
      '',
      '# Berthold: ganz allein',
      'rw.acquire_write()',
      'buch = buch - 20',
      'rw.release_write()',
    ),
    p('Python bringt so eine Sperre nicht fertig mit; ', c('rw'), ' steht hier für eine aus einem Zusatzpaket.'),
    p(
      b('Im Rechner: '),
      'Tausende lesen zugleich denselben Wikipedia-Artikel. Speichert jemand eine Änderung, wartet die Datenbank kurz, bis keiner mitten im Lesen ist. So sieht keiner eine halbe Änderung.',
    ),
  ],
};

/** The folded card for a lesson; hidden until `show()`. */
export function explainCard(lesson: Lesson) {
  const el = h(
    'details',
    { class: 't14-explain advent-resolution', 'data-testid': `ledger-explain-${lesson}`, hidden: true },
    h('summary', {}, 'Was steckt dahinter?'),
    h('div', { class: 't14-explain-body' }, ...BODY[lesson]()),
  );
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
