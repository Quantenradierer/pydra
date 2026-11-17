/** T14 Die Kapelle bis zur Christmette: docs/advent-interactive.md, "Ausgeschrieben". */
import { chainGame, crewsGame, jostGame, rainGame, rowGame } from '../chapel-view.ts';
import type { Door } from '../door.ts';

export const T14: Door = {
  id: 'T14',
  title: 'Die Kapelle bis zur Christmette',
  story: [
    'Auf dem Hügel über Eschenbach soll eine Kapelle stehen, rechtzeitig zur Christmette, und die ist in sechzehn Wochen. Baumeisterin Irmgard hat jede Arbeit auf ein Holztäfelchen geschrieben: was zu tun ist, wie viele Wochen es dauert und was vorher fertig sein muss. Ein Dach braucht einen Dachstuhl, ein Dachstuhl braucht Mauern.',
    'Irmgard musste eine Woche in den Steinbruch. Ihr Gehilfe Jost hat derweil die Täfelchen nach dem Alphabet an die Wand gehängt und von vorn angefangen. Als Irmgard zurückkommt, steht ein Altar auf der nackten Wiese im Regen, und daneben liegen Dachziegel, die nirgends hinkönnen.',
    'Du bist der Hofgelehrte. „Bring Ordnung in meine Täfelchen“, sagt Irmgard, „und sag mir, ob wir es bis Weihnachten schaffen.“',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Jost’ Reihenfolge',
      prompt: ['Oben das Kerbholz, eine Kerbe für jede Woche. Unten Jost’ Täfelchen in seiner Reihenfolge.'],
      mount: jostGame,
    },
    {
      kind: 'play',
      title: 'Eine Reihe legen',
      prompt: ['Ein Trupp baut, Täfelchen für Täfelchen. Du bestimmst die Reihenfolge.'],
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
      prompt: ['Deine Reihe hängt an der Wand. Wer frei ist, nimmt das erste Täfelchen, das schon gehen kann.'],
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
      prompt: ['Streich mit roter Kreide alle Arbeiten an, bei denen jede Woche Verspätung die ganze Kapelle verspätet.'],
      help: [
        'Verlängere den Turm um eine Woche. Was passiert mit dem Fertigtag? Und beim Dach?',
        'Fang beim Altar an. Worauf wartet er? Und worauf wartet das?',
        'Der Hofgelehrte färbt die Kette.',
      ],
      mount: chainGame,
    },
    {
      kind: 'play',
      title: 'Neue Lage',
      prompt: ['Wähle zwei Dinge, für die der Fürst bezahlt. Dann wird gebaut.'],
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
