/** Door 3 "Geheimbotschaft knacken" (GB): the game is the port of prototypes/geheimbotschaft (game.ts), full screen. */
import type { Door } from '../door.ts';
import { fullscreenGame } from '../stage.ts';
import { startGame } from './game.ts';

export const geheimbotschaftDoor: Door = {
  id: 'GB',
  title: 'Geheimbotschaft knacken',
  story: [
    'Zwei Banden suchen denselben Schatz. Du gehörst zu der einen. Die andere schickt sich Zettel, und auf den Zetteln steht nur Kauderwelsch: lauter Zeichen, kein einziges Wort.',
    'Heute Nacht habt ihr einen Boten abgefangen. Wer die Zettel lesen kann, weiß, wo die Truhe liegt. Einen Schlüssel habt ihr nicht. Aber ihr wisst, dass die Bande Deutsch schreibt.',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Die Zettel der Bande',
      mount: (ctx) => fullscreenGame(ctx, 'advent-geheimbotschaft', (stage) => startGame(stage)),
    },
  ],
  resolution: [
    'Botschaft 1 war eine *Caesar-Verschlüsselung*: Jeder Buchstabe rückt im Alphabet um gleich viele Stellen weiter. Julius Caesar soll so seine Briefe geschützt haben. Botschaft 2 und 3 waren eine *Ersetzung*: Jeder Buchstabe bekommt ein eigenes Zeichen.',
    'Geknackt hast du beide mit der *Häufigkeitsanalyse*: Du zählst, wie oft jedes Zeichen vorkommt. Im Deutschen ist E der häufigste Buchstabe, also steckt hinter dem höchsten Balken fast immer ein E. Der arabische Gelehrte al-Kindi hat das schon vor über 1100 Jahren aufgeschrieben.',
    'Botschaft 4 hatte mehrere Schlüssel im Wechsel. So eine Verschlüsselung heißt nach Blaise de Vigenère, sie galt 300 Jahre lang als sicher. Doch weil sich der Schlüssel wiederholt, kann man die Botschaft in Gruppen teilen und in jeder wieder zählen.',
    'Wiederholt sich der Schlüssel nie, heißt das *One-Time-Pad*, auf Deutsch Einmalschlüssel. Dann gibt es nichts zu zählen. Das Schloss im Browser arbeitet anders, mit *HTTPS*, aber mit demselben Ziel: Die Zeichen sind so gründlich gemischt, dass Zählen nichts verrät.',
  ],
};
