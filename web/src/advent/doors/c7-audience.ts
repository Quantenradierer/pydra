/** C7 Die Sanduhr der Audienz: docs/advent-interactive.md, "Ausgeschrieben, zweite Runde". */
import { firstDay, glassGame, nextWeek, rulesGame, type Court } from '../audience-view.ts';
import { BIG_GLASS } from '../audience.ts';
import type { Door } from '../door.ts';

/** The hourglass the player settles on in Schritt 3, for the scribe's sheet in the Neue Lage. */
const court: Court = { glass: BIG_GLASS };

export const C7: Door = {
  id: 'C7',
  title: 'Die Sanduhr der Audienz',
  story: [
    'Jeden Donnerstag hält Königin Mechthild Audienz, von acht Uhr morgens bis zur Abendglocke um sechs. Wer ein Anliegen hat, stellt sich in die Reihe vor dem Thronsaal.',
    'Heute steht ganz vorn der Wollhändler Gerbrand. Er erklärt die Wollpreise der letzten zehn Jahre, Jahr für Jahr, Sorte für Sorte. Hinter ihm warten eine Witwe, deren Dach eingestürzt ist, ein Junge, der nur sagen will, dass die Brücke morsch ist, und siebzehn andere.',
    'Als die Abendglocke läutet, redet Gerbrand immer noch. Alle anderen gehen heim; nächsten Donnerstag stehen sie wieder an.',
    'Du bist der Hofgelehrte. „Ordne meine Audienz“, bittet die Königin.',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Wie bisher',
      prompt: [
        'Der Thronsaal: oben zieht die Sonne von acht bis sechs über den Himmel. Unten steht die Reihe, vorn rechts Gerbrand. Über jedem zeigt ein Balken, wie lange sein Anliegen dauert. Du siehst die Balken, die Königin nicht.',
        'Jedes Vortreten, Verbeugen und Abtreten kostet 2 Minuten.',
      ],
      mount: firstDay,
    },
    {
      kind: 'play',
      title: 'Eine Regel',
      prompt: ['Die Königin hört sich Vorschläge an. Welche Regel soll im Thronsaal gelten? Der Tag läuft dann im Zeitraffer.'],
      mount: rulesGame,
    },
    {
      kind: 'play',
      title: 'Die Sanduhr einstellen',
      prompt: [
        'Zwei Stunden sind zu lang. Der Glasbläser kann dir jede Sanduhr blasen, von einer Minute bis zu zwei Stunden. Stell sie ein und lass den Tag laufen, so oft du willst. Der Hofschreiber schreibt jeden Tag an seine Tafel.',
      ],
      help: [
        'Schau auf die Tafel: Wo geht die Zeit hin?',
        'Die meisten Anliegen dauern unter einer Viertelstunde.',
        'Der Hofgelehrte stellt den Regler auf 15.',
      ],
      mount: (ctx) => glassGame(ctx, court),
    },
    {
      kind: 'play',
      title: 'Neue Lage',
      prompt: [
        'Abends beschwert sich Gerbrand: „Ich war als Erster da und bin immer noch nicht fertig!“ Der Kaufmann auch.',
        'Die Königin fragt dich: „Was soll mit Gerbrand geschehen?“',
      ],
      mount: (ctx) => nextWeek(ctx, court),
    },
  ],
  today: {
    question:
      'Auf deinem Rechner läuft Musik, der Browser lädt eine Seite, und eine Mail kommt an, alles zugleich, obwohl der Rechner eigentlich nur eins auf einmal kann. Wie geht das?',
    answers: [
      {
        text: 'Er wechselt viele hundertmal in der Sekunde zwischen den Programmen; jedes bekommt eine kurze Zeit, wie mit der Sanduhr.',
        correct: true,
      },
      {
        text: 'Jedes Programm hat seinen eigenen Rechner.',
        reply: 'Dann bräuchte jedes Programm seinen eigenen Rechner, so wie jeder Bittsteller seine eigene Königin. Die Königin war aber nur eine.',
      },
      {
        text: 'Nur das Programm im Vordergrund läuft wirklich.',
        reply: 'Dann würde die Musik verstummen, sobald du im Browser liest. Sie läuft aber weiter, wie die Reihe im Thronsaal: Jeder kommt dran, nur nicht alle gleichzeitig.',
      },
      {
        text: 'Die Musik wurde vorher fertig abgespielt.',
        reply: 'Dann wäre sie ja vorbei. Denk an Gerbrand: Erst einer ganz, dann der Nächste, so hat die Audienz nicht geklappt.',
      },
    ],
  },
  resolution: [
    'Das heißt *Zeitscheiben-Verfahren* (englisch *round robin*). Die Sanduhr ist die *Zeitscheibe*, das Verbeugen heißt *Kontextwechsel*.',
    'Der Rechner muss sich bei jedem Wechsel merken, wo ein Programm stehen geblieben ist, wie der Hofschreiber bei Gerbrand.',
  ],
};
