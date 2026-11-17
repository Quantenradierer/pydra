/**
 * "Was steckt dahinter?" for Der Geldwechsler (version 2): after a level is solved, folded cards below the game name
 * what the player just did (comparing and transitivity, merge sort, quicksort and its divider, why sorted() sees no
 * weights either, Timsort) with a few lines of Python. They never interrupt play; they stay folded until tapped.
 */
import { h } from '../dom.ts';
import type { Chapter } from './scale.ts';

const p = (...kids: (string | Node)[]) => h('p', {}, ...kids);
const b = (text: string) => h('strong', {}, text);
const c = (text: string) => h('code', {}, text);
const code = (...lines: string[]) =>
  h(
    'pre',
    { class: 'sc-py' },
    ...lines.map((l) => {
      const [src, note] = l.split('  #');
      return h('span', { class: 'sc-py-line' }, src!, note === undefined ? null : h('span', { class: 'sc-py-note' }, `  #${note}`));
    }),
  );

const CARDS: Record<Chapter, readonly { title: string; body: () => Node[] }[]> = {
  1: [
    {
      title: 'Was steckt dahinter? Vergleichen',
      body: () => [
        p(
          'Jede Wägung ist ein ',
          b('Vergleich'),
          ': Du erfährst nur, welche von zwei Münzen leichter ist, nie das Gewicht. Die Tafel ist das Gedächtnis des Rechners. Er schließt daraus noch mehr: Aus ',
          c('a < b'),
          ' und ',
          c('b < c'),
          ' folgt ',
          c('a < c'),
          ', ohne zu wiegen. Das heißt ',
          b('Transitivität'),
          '.',
        ),
        code('a, b, c = 17, 9, 23', 'print(b < a)  # True', 'print(a < c)  # True', 'print(b < c)  # folgt schon daraus'),
      ],
    },
  ],
  2: [
    {
      title: 'Was steckt dahinter? Mergesort',
      body: () => [
        p(
          'Du hast zwei fertige Reihen ',
          b('gemischt'),
          ': Es genügt, die vordersten Münzen zu wiegen, die leichtere kommt ins Regal. Bei zusammen n Münzen sind das höchstens n − 1 Wägungen. Zuerst kleine Reihen sortieren und sie dann mischen heißt ',
          b('Mergesort'),
          '.',
        ),
        code(
          'def mischen(a, b):',
          '    ergebnis = []',
          '    while a and b:',
          '        if a[0] < b[0]:  # eine Wägung',
          '            ergebnis.append(a.pop(0))',
          '        else:',
          '            ergebnis.append(b.pop(0))',
          '    return ergebnis + a + b  # der Rest ist gratis',
        ),
        p('Lag eine ganze Reihe vor der anderen (Stufe 3), war eine einzige Wägung genug.'),
      ],
    },
  ],
  3: [
    {
      title: 'Was steckt dahinter? Der Teiler',
      body: () => [
        p(
          'Der Teiler heißt ',
          b('Pivot'),
          '. Jede Münze wird einmal mit ihm gewogen: leichter nach links, schwerer nach rechts. Beide Seiten müssen nie miteinander verglichen werden. Dann teilst du jede Seite für sich weiter. Das ist ',
          b('Quicksort'),
          '.',
        ),
        code(
          'def quicksort(muenzen):',
          '    if len(muenzen) <= 1:',
          '        return muenzen',
          '    teiler = random.choice(muenzen)',
          '    links = [m for m in muenzen if m < teiler]',
          '    rechts = [m for m in muenzen if m > teiler]',
          '    return quicksort(links) + [teiler] + quicksort(rechts)',
        ),
        p(
          'Ein Teiler aus der Mitte halbiert die Arbeit. Ist er die leichteste oder schwerste Münze, teilt er nichts. Darum wird der Teiler in Python zufällig gezogen.',
        ),
      ],
    },
  ],
  4: [
    {
      title: 'Und in Python? sorted()',
      body: () => [
        p(
          c('sorted()'),
          ' sieht auch keine Gewichte, nur das Ergebnis von ',
          c('<'),
          '. Es muss genau tun, was du getan hast: vergleichen und sich merken.',
        ),
        code('muenzen = [9, 12, 11, 17, 20, 24, 27, 31]', 'print(sorted(muenzen))  # [9, 11, 12, 17, …]'),
        p(
          'Dahinter steckt ',
          b('Timsort'),
          ': Es sucht Läufe, die schon sortiert sind (wie die Lehrlinge in Kapitel 2), und mischt sie. Bei fast sortierten Daten, wie in Stufe 3, ist das besonders billig.',
        ),
      ],
    },
  ],
};

/** The cards of a chapter, as folded `<details>`. */
export function explainCards(chapter: Chapter): HTMLElement[] {
  return CARDS[chapter].map((card) =>
    h(
      'details',
      { class: 'sc-explain advent-resolution', 'data-testid': 'scale-explain' },
      h('summary', {}, card.title),
      h('div', { class: 'sc-explain-body' }, ...card.body()),
    ),
  );
}
