/** C2 Zwei Schreiber, ein Kassenbuch: docs/advent-interactive.md, "Ausgeschrieben" (Spielfassung). */
import type { Door } from '../door.ts';
import { councilGame, replayGame, ruleGame } from '../ledger-view.ts';

export const C2: Door = {
  id: 'C2',
  title: 'Zwei Schreiber, ein Kassenbuch',
  story: [
    'In der Schatzkammer der Stadt Lindau steht ein Kassenbuch. Darin steht: 100 Taler. Schreiber Arnold soll 30 Taler Zoll einbuchen, Schreiber Berthold 20 Taler für neue Fackeln abbuchen.',
    'Beide gehen gleichzeitig zum Buch, lesen „100“ und schreiben es auf ihre Wachstafel. Jeder rechnet in seiner Kammer. Arnold kommt zurück und trägt 130 ein. Kurz danach kommt Berthold und trägt 80 ein.',
    'Am Monatsende fehlen 30 Taler, und der Kämmerer verdächtigt Arnold.',
    'Du bist der Hofgelehrte. Finde heraus, was passiert ist, und sorge dafür, dass es nicht wieder geschieht.',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Nachspielen',
      prompt: [
        'Jeder Schreiber hat drei Kärtchen: Stand ablesen, Rechnen, Eintragen. Du bist der Zufall: Tippe bei einem auf „Weiter“, dann macht er seinen nächsten Schritt. Unten wächst die Zeitleiste.',
      ],
      help: [
        'Was steht auf Bertholds Tafel, wenn er abliest, bevor Arnold einträgt?',
        'Lass beide ablesen, bevor einer einträgt.',
        'Ich mache dir den ersten Schritt vor und zeige dann auf den, der als Nächstes dran ist.',
      ],
      mount: replayGame,
    },
    {
      kind: 'choice',
      title: 'Wer war es?',
      prompt: ['Der Kämmerer schaut dich streng an: „Nun, Hofgelehrter? Wer hat die 30 Taler gestohlen?“'],
      choices: [
        {
          text: 'Niemand. Berthold hat mit dem alten Stand gerechnet und Arnolds Eintrag überschrieben.',
          next: true,
          scene: [
            'Der Kämmerer blättert lange im Buch. Dann lässt er Arnold gehen.',
            '„Keiner hat gestohlen, und trotzdem fehlt Geld“, brummt er. „Dann brauchen wir eine Regel, damit das nicht wieder geschieht.“',
          ],
        },
        {
          text: 'Arnold.',
          next: false,
          scene: ['Arnold hat die 30 Taler richtig eingetragen: Eine Weile stand 130 im Buch. Dann hat Berthold 80 darübergeschrieben.'],
        },
        {
          text: 'Berthold.',
          next: false,
          scene: ['Berthold hat nichts eingesteckt: 100 weniger 20 sind 80, genau wie auf seiner Tafel. Nur galt die 100 da schon nicht mehr.'],
        },
        {
          text: 'Der Zoll kam nie an.',
          next: false,
          scene: ['Der Zoll kam an: Arnold hat ihn gezählt und eingetragen, und eine Weile stand 130 im Buch. Dann schrieb Berthold 80 darüber.'],
        },
      ],
    },
    {
      kind: 'play',
      title: 'Eine Regel finden',
      prompt: ['Der Kämmerer schlägt drei Regeln vor. Wähle eine, und dann versuch selbst, das Buch wieder falsch zu bekommen. Gelingt es dir, darfst du neu wählen.'],
      help: [
        'Schau auf die Zeit zwischen Ablesen und Eintragen. Kann der andere da noch dazwischen?',
        'Lass beide ablesen, bevor einer einträgt. Gibt es ein Nachsehen: Lass beide nachsehen, bevor einer einträgt.',
        'Ich zeige dir, wer als Nächstes dran ist.',
      ],
      mount: ruleGame,
    },
    {
      kind: 'play',
      title: 'Neue Lage',
      prompt: [
        'Zwei Ratsherren kommen dazu, Gotthard und Lambert. Sie wollen nur nachsehen, wie viel in der Kasse ist. Mit der neuen Regel nimmt aber jeder von ihnen das Buch mit.',
      ],
      help: [
        'Schau, wer gerade das Buch hat, und wer hineinsieht, während sich der Stand ändert.',
        'Ein Ratsherr, der hineinsieht, während Berthold zwischen Ablesen und Eintragen ist, liest einen Stand, der gleich nicht mehr stimmt.',
        'Ich zeige dir, wer als Nächstes dran ist.',
      ],
      mount: councilGame,
    },
  ],
  today: {
    question: 'Zwei Leute buchen im Internet im selben Augenblick den letzten Platz im Zug. Was muss das Buchungsprogramm tun?',
    answers: [
      {
        text: 'Den Platz beim Ansehen und Buchen kurz für einen sperren, so wie das Buch in der Kammer. Der andere wartet und sieht dann „ausgebucht“.',
        correct: true,
      },
      {
        text: 'Nichts, Computer sind schnell genug.',
        reply: 'Schneller rechnen hat beim Kassenbuch auch nicht geholfen: Es reicht, dass beide nachsehen, bevor einer bucht. Dann bekommen beide eine Bestätigung.',
      },
      {
        text: 'Beiden den Platz geben, der Schaffner klärt das.',
        reply: 'Dann steht im Zug einer ohne Platz da, wie Arnold vor dem Kämmerer. Das Programm soll den Streit verhindern, nicht dem Schaffner überlassen.',
      },
      {
        text: 'Den Platz an den schnelleren Rechner geben.',
        reply: 'Wer schneller ist, hängt vom Zufall ab, wie bei Arnold und Berthold. Und beide sehen erst einmal „frei“.',
      },
    ],
  },
  resolution: [
    'Das heißt *Wettlaufsituation* (englisch *race condition*): Das Ergebnis hängt davon ab, wer zufällig wann dran ist.',
    'Das Buch mitnehmen heißt *Sperre* (englisch *lock*), in Python `with sperre:`. Leser gemeinsam, Schreiber allein heißt *Lese-Schreib-Sperre*.',
    'Das Nachsehen vor dem Eintragen ist ein bekannter Fehler: Zwischen Prüfen und Handeln passt immer noch jemand hinein.',
  ],
};
