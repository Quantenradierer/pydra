/**
 * "Was steckt dahinter?" for T14: after a step is solved, a folded card below the game names what the player just did
 * (topological sorting, several workers on one row, the critical path, speeding up only what lies on it), shows it as
 * a few lines of Python and gives an everyday example from a computer. It stays folded until tapped.
 */
import { h } from '../dom.ts';

export type Lesson = 'order' | 'crews' | 'chain' | 'speedup';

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
  order: () => [
    p(b('Topologisches Sortieren'), ' heißt, eine Reihe zu finden, in der jede Arbeit erst drankommt, wenn steht, was sie braucht. Es gibt meist viele richtige Reihen. Das Alphabet ist keine davon: Jost’ Reihe kennt nur die Namen.'),
    p('In Python gibt es das fertig:'),
    code(
      'from graphlib import TopologicalSorter',
      'braucht = {"Dach": {"Dachstuhl"},',
      '           "Dachstuhl": {"Mauern"},',
      '           "Mauern": {"Fundament"}}',
      'print(list(TopologicalSorter(braucht).static_order()))',
      '  # Fundament, Mauern, Dachstuhl, Dach',
    ),
    p(b('Im Rechner: '), 'Installierst du ein Programm, holt der Rechner zuerst die Pakete, die es braucht, und deren Pakete davor. Eine Tabellenkalkulation rechnet =A1+B1 erst, wenn A1 und B1 stehen.'),
  ],
  crews: () => [
    p(b('Mehrere Arbeiter, eine Reihe: '), 'Wer frei ist, nimmt die erste Arbeit der Reihe, die schon gehen kann. Die Reihe entscheidet, was zuerst drankommt. Was eine lange Kette hinter sich hat, gehört nach vorn.'),
    code(
      'for trupp in freie_trupps():',
      '    for arbeit in reihe:',
      '        if arbeit in offen and alles_fertig(braucht[arbeit]):',
      '            trupp.beginne(arbeit)',
      '            offen.remove(arbeit)',
      '            break',
      '    # nichts gefunden: der Trupp wartet auf der Bank',
    ),
    p(b('Im Rechner: '), 'Ein Build-System wie „make -j3“ übersetzt ein Programm mit drei Prozessorkernen gleichzeitig, ein Paketmanager lädt mehrere Pakete zugleich. Ein vierter Kern hilft nur, wenn Arbeit auf ihn wartet.'),
  ],
  chain: () => [
    p(b('Kritischer Pfad'), ' heißt die längste Kette von Arbeiten, die aufeinander warten. Sie bestimmt, wann alles fertig ist. Alles daneben hat Luft.'),
    p('Wann eine Arbeit frühestens fertig ist: das Späteste von dem, was sie braucht, plus ihre eigenen Wochen.'),
    code(
      'def fertig(arbeit):',
      '    vorher = [fertig(v) for v in braucht[arbeit]]',
      '    return max(vorher, default=0) + wochen[arbeit]',
      '',
      'fertig("Altar")  # 15',
    ),
    p(b('Im Rechner: '), 'Dauert ein Build zehn Minuten, sucht man die längste Kette von Schritten, die aufeinander warten. Projektpläne färben den kritischen Pfad rot, so wie Irmgard.'),
  ],
  speedup: () => [
    p(b('Den Flaschenhals beschleunigen: '), 'Schneller machen lohnt nur auf dem kritischen Pfad. Wer daneben spart, wartet danach eben länger.'),
    code(
      'wochen["Gewölbe"] = 5    # Regen',
      'fertig("Altar")          # 17',
      'wochen["Turm"] = 3       # hat Luft',
      'fertig("Altar")          # immer noch 17',
      'wochen["Dachstuhl"] = 1  # auf der Kette',
      'wochen["Dach"] = 1',
      'fertig("Altar")          # 15',
    ),
    p(b('Im Rechner: '), 'Wer ein Programm schneller machen will, misst zuerst, worauf es wartet (ein „Profiler“ zeigt das). Einen Teil schneller zu machen, auf den keiner wartet, bringt nichts.'),
  ],
};

/** The folded card for a lesson; hidden until `show()`. */
export function explainCard(lesson: Lesson) {
  const el = h('details', { class: 't14-explain advent-resolution', 'data-testid': `t14-explain-${lesson}`, hidden: true }, h('summary', {}, 'Was steckt dahinter?'), h('div', { class: 't14-explain-body' }, ...BODY[lesson]()));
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
