/** S13 Das Postbuch: docs/advent-interactive.md, "Ausgeschrieben". */
import type { Door } from '../door.ts';
import { arrestGame, headGame, kingGame, newDesk, sealGame } from '../postbook-view.ts';

/** Where the player put the portraits and which threads he coloured, from one step to the next. */
const desk = newDesk();

export const S13: Door = {
  id: 'S13',
  title: 'Das Postbuch',
  story: [
    'Seit dem Winter verschwinden Schwerter aus dem Zeughaus von König Balduin, und in der Stadt flüstert man von einem Aufstand. Der Kanzler ist sicher: Jemand am Hof plant etwas, und die Verschwörer schreiben sich Briefe.',
    'Doch jeder Brief ist mit dem Siegelring des Absenders verschlossen. Bricht der Kanzler ein Siegel, kann er es nicht wieder schließen; der Empfänger sieht es sofort, und alle sind gewarnt.',
    'Eines aber hat der Kanzler: das Postbuch. Jeder Brief im Reich geht über das Botenamt des Königs, und wer einen Brief schickt, zahlt dafür. Darum schreibt der Postschreiber jeden Brief ins Buch: Tag, Absender, Empfänger. Was im Brief steht, weiß er nicht.',
    'Du bist der Hofgelehrte. „Finde den Kopf der Verschwörung“, sagt der Kanzler. „Aber nimm nicht den Falschen fest. Sonst sind die anderen gewarnt.“',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Der erste Einfall',
      prompt: ['Auf der Pinnwand des Kanzlers hängen zehn Bildnisse. Jeder Brief wird ein Faden. Der Kanzler: „Albrecht bekommt die meisten Briefe. Brechen wir eines seiner Siegel.“'],
      mount: (ctx) => sealGame(ctx, desk),
    },
    {
      kind: 'play',
      title: 'Den Kopf finden',
      prompt: ['Lass die acht Tage kommen und blättere im Postbuch; ein Eintrag, den du antippst, färbt seinen Faden rot. Dann zeig auf den Kopf.'],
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
      prompt: ['Der Kanzler: „Wen nehmen wir außer Hartwig noch fest?“'],
      mount: (ctx) => arrestGame(ctx, desk),
    },
    {
      kind: 'play',
      title: 'Neue Lage',
      prompt: [
        'Hartwig prüft als Kämmerer die Gebühren des Botenamts: Er liest das Postbuch selbst. Der König ist seit gestern in Lindau, und der Kanzler muss ihm schreiben, an welchem Tag die Festnahme ist.',
        'Wie schreibt er, ohne Hartwig zu warnen? Danach liest du das Postbuch mit Hartwigs Augen.',
      ],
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
