/** S3 Das Schnappschloss: docs/advent-interactive.md, "Ausgeschrieben, zweite Runde". */
import type { Door, Help } from '../door.ts';
import { basketGame, giftGame, travelGame } from '../padlock-view.ts';

const HELP: Help = [
  'Achte darauf, was ein Räuber erbeuten kann, und was er damit anfangen kann.',
  'Ein Schlüssel auf Reisen ist immer in Gefahr. Gibt es ein Schloss, für das gar kein Schlüssel reisen muss?',
  'Komm mit zum Schmied. Er zeigt dir etwas.',
];

export const S3: Door = {
  id: 'S3',
  title: 'Das Schnappschloss',
  story: [
    'König Balduin will von seinen zwölf Fürsten jeden Monat geheime Berichte: über Ernten, Grenzen und Verschwörungen. Die Berichte reisen in verschlossenen Truhen, getragen von Boten. Doch auf den Straßen lauern Räuber und Spione, und immer wieder wird ein Bote überfallen.',
    'Du bist der Hofgelehrte. „Sorge dafür“, sagt der König, „dass niemand außer mir die Berichte lesen kann. Auch dann nicht, wenn ein Bote überfallen wird.“',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Wie reisen die Berichte?',
      prompt: [
        'Auf der Karte: die Königsburg in der Mitte, zwölf Fürstensitze und drei Räuber, im Dunkelwald, im Tannenwald und an der Furt. Unter der Karte siehst du, was sie erbeutet haben.',
        'Wähle, wie die Berichte reisen sollen.',
      ],
      help: HELP,
      mount: travelGame,
    },
    {
      kind: 'play',
      title: 'Was erbeutet der Räuber?',
      prompt: [
        'Im Dunkelwald sitzt der Räuber mit seiner Beute: ein Korb offener Schnappschlösser und eine verschlossene Truhe. Du darfst ihm helfen. Probier alles aus.',
      ],
      mount: basketGame,
    },
    {
      kind: 'play',
      title: 'Neue Lage',
      prompt: [
        'Fürst Albrecht will Fürst Bertram eine Truhe schicken, die nicht einmal der König lesen soll: Es geht um ein Geschenk zum Jubiläum des Königs. Der Weg führt über die Furt.',
        'Welches Schloss kommt an die Truhe?',
      ],
      help: HELP,
      mount: giftGame,
    },
  ],
  today: {
    question: 'Im Browser steht vor der Adresse deiner Bank ein kleines Schloss. Was bedeutet es?',
    answers: [
      {
        text: 'Die Webseite der Bank hat deinem Gerät ihr „offenes Schloss“ geschickt. Damit verschließt dein Gerät deine Daten, und nur die Bank kann sie öffnen.',
        correct: true,
      },
      {
        text: 'Die Seite ist gerade gesperrt.',
        reply: 'Gesperrt ist da nichts, die Seite geht ja auf. Das Schloss sagt etwas über den Weg: Wer unterwegs mitliest, sieht nur verschlossene Truhen.',
      },
      {
        text: 'Dein Gerät ist abgeschlossen.',
        reply: 'Dein Gerät ist so offen wie vorher. Das Schloss gilt für die Reise deiner Daten, so wie bei den Berichten an den König.',
      },
      {
        text: 'Die Bank hat heute geschlossen.',
        reply: 'Dann ginge die Seite gar nicht erst auf. Denk an den Korb: Die Bank hat dir etwas Offenes geschickt.',
      },
    ],
  },
  resolution: [
    'Das heißt *Verschlüsselung mit öffentlichem Schlüssel*. Das offene Schnappschloss ist der *öffentliche Schlüssel*, den jeder haben darf. Der Schlüssel des Königs ist der *private Schlüssel*, der nie verschickt wird.',
    'Erfunden wurde das in den 1970er-Jahren. Vorher musste man für jedes Geheimnis erst einen Schlüssel auf die Reise schicken.',
  ],
};
