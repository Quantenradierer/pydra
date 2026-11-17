/**
 * "Was steckt dahinter?" for Der Geldwechsler: after a chapter is solved, folded cards below the game name what the
 * player just did (patience sorting and merge sort, the double-ended queue, quicksort and its divider, Timsort) with a
 * few lines of Python. They never interrupt play; they stay folded until tapped.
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
      title: 'Was steckt dahinter? Stapel und Mischen',
      body: () => [
        p(
          'Du hast erst ',
          b('sortierte Läufe'),
          ' gelegt (jeder Stapel ist in sich sortiert, so macht es das „Patience Sorting“) und sie dann ',
          b('zusammengemischt'),
          ': Das ist ',
          b('Mergesort'),
          '. Zwei sortierte Stapel zu mischen ist billig: Es braucht höchstens a + b − 1 Wägungen, der Rest folgt gratis.',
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
        p(
          'Ähnlich große Stapel zu mischen ist billiger als einen großen Stapel immer wieder mit einer einzelnen Münze: Das hast du an der Zahl deiner Wägungen gesehen.',
        ),
      ],
    },
  ],
  2: [
    {
      title: 'Was steckt dahinter? Beide Enden',
      body: () => [
        p(
          'Ein Stapel, an dem man oben und unten anlegen darf, heißt in Python ',
          c('deque'),
          ' („double-ended queue“). Mit weniger, längeren Stapeln wird das Mischen billiger.',
        ),
        code(
          'from collections import deque',
          'stapel = deque([9, 12])',
          'stapel.appendleft(5)  # oben drauf',
          'stapel.append(20)  # unten drunter',
          'print(list(stapel))  # [5, 9, 12, 20]',
        ),
        p('Ein ', c('deque'), ' ist an beiden Enden schnell. Bei einer normalen Liste ist das vordere Ende langsam, weil alles nachrücken muss.'),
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
          '. Jede Münze wird einmal mit ihm gewogen: leichter nach links, schwerer nach rechts. Dann sortiert man jede Seite für sich weiter. Das ist ',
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
          'Ein Teiler aus der Mitte halbiert die Arbeit. Ist er zufällig die leichteste oder schwerste Münze, teilt er nichts, und bei 8 Münzen können es bis zu 28 Wägungen werden (etwa n²/2). Darum wird der Teiler zufällig gezogen.',
        ),
      ],
    },
    {
      title: 'Und in Python? sorted()',
      body: () => [
        code('muenzen = [9, 12, 11, 17, 20, 24, 27, 31]', 'print(sorted(muenzen))  # [9, 11, 12, 17, …]'),
        p(
          c('sorted()'),
          ' benutzt ',
          b('Timsort'),
          ': Es sucht fertig sortierte Läufe in den Daten und mischt sie zusammen, wie in Kapitel 1. Beim fast sortierten Stapel (Level 3) gibt es nur wenige lange Läufe, darum ist es dort besonders schnell. Vergleiche, wie viele Wägungen du dort in Kapitel 1 und in Kapitel 3 gebraucht hast.',
        ),
      ],
    },
  ],
  4: [
    {
      title: 'Was steckt dahinter? Quickselect',
      body: () => [
        p(
          'Du hast nur den Stapel geordnet, in dem der gesuchte Platz liegt, die anderen blieben liegen. Das ist ',
          b('Quickselect'),
          ': Quicksort, das nach dem Teilen nur eine Seite weiterverfolgt.',
        ),
        code(
          'def finde(muenzen, platz):  # platz: 0 = leichteste',
          '    teiler = random.choice(muenzen)',
          '    links = [m for m in muenzen if m < teiler]',
          '    rechts = [m for m in muenzen if m > teiler]',
          '    if platz < len(links):',
          '        return finde(links, platz)',
          '    if platz == len(links):',
          '        return teiler',
          '    return finde(rechts, platz - len(links) - 1)',
        ),
        p(
          'Im Schnitt braucht das nur etwa 2 bis 3 Wägungen pro Münze, Sortieren dagegen etwa n · log n. So findet man den Median (die Mitte), den ',
          c('statistics.median'),
          ' berechnet, ohne alles zu sortieren.',
        ),
      ],
    },
  ],
};

/** The cards of a chapter, as folded `<details>`. */
export function explainCards(chapter: Chapter): HTMLElement[] {
  return CARDS[chapter].map((card, i) =>
    h(
      'details',
      { class: 'sc-explain advent-resolution', 'data-testid': 'scale-explain' },
      h('summary', {}, card.title),
      h('div', { class: 'sc-explain-body' }, ...card.body()),
    ),
  );
}
