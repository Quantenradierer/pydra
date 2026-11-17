/** N6 Die Kurzschrift des Mönchs: docs/advent-interactive.md, "Ausgeschrieben, zweite Runde". */
import type { Door } from '../door.ts';
import { dragonGame, notkerGame, tableGame } from '../shorthand-view.ts';

export const N6: Door = {
  id: 'N6',
  title: 'Die Kurzschrift des Mönchs',
  story: [
    'Im Kloster Lorsch schreibt Bruder Notker die Chronik des Reiches ab, wie damals üblich ohne Abstand zwischen den Wörtern. Pergament ist teuer: Ein dickes Buch kostet so viel wie ein Bauernhof.',
    'Darum will Notker häufige Wörter mit Strichen abkürzen. Du bist der Hofgelehrte und hilfst ihm. Aber der Abt muss die Abschrift noch lesen können.',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Notkers Tafel',
      prompt: ['Jeder Buchstabe und jeder Strich kostet ein Zeichen Pergament. Schau, ob der Abt Notkers Abkürzungen lesen kann.'],
      mount: notkerGame,
    },
    {
      kind: 'play',
      title: 'Eine eigene Tafel',
      prompt: ['Tippe ein Wort an und gib ihm Striche. Ohne Striche bleibt es ausgeschrieben.'],
      help: [
        'Der Abt stockt, wenn ein Zeichen der Anfang eines anderen ist.',
        'Welches Wort kommt am häufigsten vor? Das sollte das kürzeste Zeichen bekommen.',
        'Ich klappe die Tafel als Baum auf: Von oben geht es bei „/“ nach links und bei „-“ nach rechts. Ein Wort darf nur an einem Ende eines Zweiges hängen, nie mitten am Ast.',
      ],
      mount: tableGame,
    },
    {
      kind: 'play',
      title: 'Die Drachenchronik',
      prompt: [
        'Jetzt eine Chronik über Drachen. Hier kommen andere Wörter oft vor.',
      ],
      help: [
        'Was am häufigsten vorkommt, ist hier ein anderes Wort als in der Chronik des Reiches.',
        '„Drache“ steht zehnmal da und hat sechs Buchstaben. Gib ihm das kürzeste Zeichen.',
        'Ich hänge „Drache“ an den ersten Zweig links. Die anderen Wörter rücken nach rechts.',
      ],
      mount: dragonGame,
    },
  ],
  today: {
    question: 'Du packst einen Ordner voller Texte in eine ZIP-Datei, und sie ist viel kleiner als der Ordner. Wie geht das?',
    answers: [
      {
        text: 'Was oft vorkommt, bekommt ein kurzes Zeichen, und kein Zeichen ist der Anfang eines anderen; ganz vorn steht, wie man es wieder liest.',
        correct: true,
      },
      { text: 'Die Buchstaben werden kleiner geschrieben.', reply: 'Auf dem Pergament wurde auch nichts kleiner geschrieben. Denk an Notkers Striche: Was hat er ersetzt?' },
      { text: 'Seltene Wörter werden gelöscht.', reply: 'Dann schaut der Abt streng: Eine Chronik lässt nichts weg, und eine ZIP-Datei auch nicht. Beim Auspacken ist alles wieder da.' },
      { text: 'Der Rechner rät beim Öffnen, was drinstand.', reply: 'Raten musste der Abt bei Notkers erster Tafel, und das ging schief. Mit der richtigen Tafel muss niemand raten.' },
    ],
  },
  resolution: [
    'Das heißt *Datenkompression*. Die beste Tafel findet ein Verfahren von David Huffman (1952); es baut einen Baum wie Notkers Tafel (links „/“, rechts „-“), von den seltensten Wörtern her. „Kein Zeichen ist der Anfang eines anderen“ heißt *präfixfrei*.',
    'Auch das Morsealphabet folgt der Idee: Das häufige E ist ein einziger Punkt. Es braucht dafür allerdings Pausen zwischen den Buchstaben, weil es nicht präfixfrei ist.',
    'Und die Weber der Herzogin? Ihr Brief „1 1 1 1 1 2 2“ ließe sich anders kürzen: „5-mal 1, 2-mal 2“. Das heißt *Lauflängenkodierung* und lohnt sich, wo dasselbe oft hintereinander steht; viele Bildformate machen beides.',
  ],
};
