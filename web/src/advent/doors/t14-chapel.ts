/** T14 Die Kapelle bis zur Christmette: docs/advent-interactive.md, "Ausgeschrieben". */
import { chainGame, crewsGame, jostGame, rainGame, rowGame } from '../chapel-view.ts';
import type { Door } from '../door.ts';

export const T14: Door = {
  id: 'T14',
  title: 'Die Kapelle bis zur Christmette',
  story: [
    'Auf dem Hügel über Eschenbach soll eine Kapelle stehen, fertig zur Christmette in sechzehn Wochen. Baumeisterin Irmgard hat jede Arbeit auf ein Täfelchen geschrieben: wie viele Wochen sie dauert und was vorher fertig sein muss.',
    'Ihr Gehilfe Jost hat schon angefangen, nach dem Alphabet. „Bring Ordnung in meine Täfelchen“, sagt Irmgard, „und sag mir, ob wir es bis Weihnachten schaffen.“',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Jost’ Reihenfolge',
      prompt: ['Jost hat die Täfelchen nach dem Alphabet aufgehängt. Schau zu, was er baut.'],
      mount: jostGame,
    },
    {
      kind: 'play',
      title: 'Eine Reihe legen',
      prompt: ['Ein Trupp baut, was du antippst. Die Kapelle soll stehen, ohne dass etwas umfällt.'],
      help: [
        'Fang mit dem an, was nichts vorher braucht.',
        'Nach jedem Täfelchen leuchten die auf, die jetzt frei geworden sind.',
        'Der Hofgelehrte legt das nächste Täfelchen selbst hin.',
      ],
      mount: rowGame,
    },
    {
      kind: 'play',
      title: 'Drei Bautrupps',
      prompt: ['Drei Trupps bauen gleichzeitig. Wer frei ist, nimmt das erste Täfelchen deiner Reihe, das gehen kann.'],
      help: [
        'Schau, wann ein Trupp auf der Bank sitzt. Was hätte da schon drankommen können?',
        'Der Dachstuhl kommt zu spät dran, und das Dach wartet auf ihn. Hol ihn nach vorn.',
        'Der Hofgelehrte hängt den Dachstuhl nach vorn.',
      ],
      mount: crewsGame,
    },
    {
      kind: 'play',
      title: 'Was hält alles auf?',
      prompt: ['Tipp ein Täfelchen an: Es dauert dann eine Woche länger. Wird die Kapelle zu spät, kommt es auf Irmgards rote Kette.'],
      help: [
        'Probier den Turm und das Dach. Was passiert mit dem Fertigtag?',
        'Fang beim Altar an. Worauf wartet er? Und worauf wartet das?',
        'Der Hofgelehrte streicht die Kette an.',
      ],
      mount: chainGame,
    },
    {
      kind: 'play',
      title: 'Neue Lage',
      prompt: ['Der Fürst bezahlt zwei Dinge. Welche bringen die Kapelle wieder vor die Christmette?'],
      help: [
        'Nur was auf der roten Kette liegt, bringt die Christmette näher.',
        'Turm und Glocke hatten Luft, und ein vierter Trupp saß schon vorhin auf der Bank. Was liegt auf der Kette?',
        'Der Hofgelehrte wählt den Dachstuhl aus Lindau und den zweiten Dachdecker-Trupp.',
      ],
      mount: rainGame,
    },
  ],
  today: {
    question: 'Du installierst ein Spiel, und es meldet: „Zuerst werden drei andere Programme installiert.“ Warum?',
    answers: [
      {
        text: 'Das Spiel braucht Teile, die vorher da sein müssen, so wie das Gewölbe die Mauern; der Rechner legt die richtige Reihenfolge fest.',
        correct: true,
      },
      {
        text: 'Der Hersteller will Werbung zeigen.',
        reply: 'Dann müsste das Spiel ja auch ohne sie laufen. Denk an Irmgards Täfelchen: Was steht unter jedem, außer wie lange es dauert?',
      },
      {
        text: 'Es ist ein Fehler.',
        reply: 'Kein Fehler, eher wie beim Dach: Ohne Dachstuhl rutschen die Ziegel ins Gras. Was das Spiel braucht, muss zuerst da sein.',
      },
      {
        text: 'Das Spiel ist zu groß für einen Download.',
        reply: 'Die Größe ist nicht der Grund. Denk an Jost: Er hat den Altar aufgestellt, bevor der Boden lag.',
      },
    ],
  },
  resolution: [
    'Das Ordnen der Täfelchen heißt *topologisches Sortieren*. Die rote Kette heißt *kritischer Pfad*; jede große Baustelle, jede Softwarefirma und jedes Installationsprogramm rechnet so.',
    'Mehr Leute helfen nur bei dem, was auf dem kritischen Pfad liegt.',
  ],
};
