/** S13 Das Postbuch: docs/advent-interactive.md, "Ausgeschrieben". */
import type { Door } from '../door.ts';
import { arrestGame, headGame, kingGame, newDesk, sealGame } from '../postbook-view.ts';

/** Where the player put the portraits and which threads he coloured, from one step to the next. */
const desk = newDesk();

export const S13: Door = {
  id: 'S13',
  title: 'Das Postbuch',
  story: [
    'Aus dem Zeughaus von König Balduin verschwinden Schwerter. Jemand am Hof plant einen Aufstand, und die Verschwörer schreiben sich Briefe.',
    'Jeder Brief ist versiegelt. Aber das Botenamt schreibt jeden Brief ins Postbuch: Tag, Absender, Empfänger. Was drinsteht, weiß niemand.',
    'Du bist der Hofgelehrte. Hilf dem Kanzler, den Kopf der Verschwörung zu finden, ohne einen Brief zu öffnen.',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Der erste Einfall',
      prompt: ['Jeder Faden ist ein Brief. Die Zahl zeigt, wie viele Briefe jemand bekommen hat.'],
      mount: (ctx) => sealGame(ctx, desk),
    },
    {
      kind: 'play',
      title: 'Den Kopf finden',
      prompt: ['Lass die Tage einzeln kommen und schau, wer wann schreibt.'],
      help: [
        'Zähl nicht, wie viele Briefe jemand schreibt. Achte darauf, *wann*.',
        'Schau, wer an Tag 3 schreibt und was am Tag danach passiert.',
        'Ich färbe dir die Kette ein.',
      ],
      mount: (ctx) => headGame(ctx, desk),
    },
    {
      kind: 'play',
      title: 'Wer gehört dazu?',
      prompt: ['Tippe ein Bildnis an: Es kommt auf die Liste oder wieder herunter.'],
      mount: (ctx) => arrestGame(ctx, desk),
    },
    {
      kind: 'play',
      title: 'Neue Lage',
      prompt: ['Hartwig ist noch frei. Als Kämmerer prüft er die Botengebühren und liest dabei das Postbuch.'],
      mount: kingGame,
    },
  ],
  today: {
    question: 'Du schreibst mit einer Freundin über eine App, die alle Nachrichten verschlüsselt. Was kann der Betreiber trotzdem sehen?',
    answers: [
      { text: 'Wer wem wann schreibt und wie oft, nur nicht, was drinsteht.', correct: true },
      {
        text: 'Gar nichts.',
        reply: 'Der Postschreiber hat auch keinen Brief geöffnet und wusste trotzdem, wer wem wann schreibt. Die App muss deine Nachricht ja zu deiner Freundin bringen.',
      },
      {
        text: 'Alles, auch den Text.',
        reply: 'Den Text nicht: Der ist verschlossen wie ein Brief mit Siegel. Aber auf dem Umschlag steht, an wen er geht.',
      },
      {
        text: 'Nur, wie spät es gerade ist.',
        reply: 'Etwas mehr ist es schon. Denk an das Postbuch: Tag, Absender, Empfänger.',
      },
    ],
  },
  resolution: [
    'Das Postbuch heißt heute *Verbindungsdaten* oder *Metadaten*: wer, wann, mit wem, nicht aber was. Daraus zu lesen heißt *Verkehrsanalyse*.',
    'Über das Aufbewahren solcher Daten wird in Deutschland seit Jahren gestritten (*Vorratsdatenspeicherung*). Der Trick des Kanzlers, immer gleich viel zu schicken, heißt *Scheinverkehr*.',
  ],
};
