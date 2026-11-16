/** T4 Das Gold des Drachen: docs/advent-interactive.md, "Ausgeschrieben, zweite Runde". */
import type { Door, Help } from '../door.ts';
import { guessGame, hansDream } from '../dragon-view.ts';

const HELP: Help = [
  'Tippe auf den Haufen und schau auf die zwei Zahlen darüber: So viel bleibt übrig, je nachdem was der Drache sagt. Rechne mit der größeren.',
  'Rate so, dass beide Antworten gleich viel übrig lassen.',
  'Ich zeige auf die Mitte des Haufens, der noch golden ist. Rate diese Zahl, und nach jeder Antwort wieder die Mitte.',
];

/** The estimate step's choices, in the order shown; its index in `steps` is read back by the million game. */
const ESTIMATES = ['20', '1000', '2000', '10.000'];
const ESTIMATE_STEP = 2;

export const T4: Door = {
  id: 'T4',
  title: 'Das Gold des Drachen',
  story: [
    'Im Glutberg haust der alte Drache Glutzahn. Er hat den Knecht Hans gefangen und spricht: „Ich habe zwischen 1 und 1000 Goldstücke. Rate die Zahl, dann darfst du gehen. Nach jedem Versuch sage ich dir nur ‚mehr‘ oder ‚weniger‘. Aber bei Sonnenuntergang habe ich Hunger.“',
    'Hans rät: 1? „Mehr.“ 2? „Mehr.“ 3? „Mehr.“ Die Sonne steht schon tief.',
    'Du bist der Hofgelehrte und darfst Hans einen Rat zurufen. Besser noch: Du rätst selbst.',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Hans’ Art',
      prompt: ['Hans rät weiter, immer eine Zahl mehr. Jeder Versuch kostet ein Stück Sonne.'],
      mount: hansDream,
    },
    {
      kind: 'play',
      title: 'Selbst raten',
      prompt: ['Tippe auf den Goldhaufen oder gib eine Zahl ein. Die Sonne reicht für zehn Versuche.'],
      help: HELP,
      mount: (ctx) =>
        guessGame(ctx, {
          max: 1000,
          tries: 10,
          intro: '„Zwischen 1 und 1000“, brummt Glutzahn und klopft mit dem Schwanz auf den Boden.',
          won: () => [
            'Dann grinst er: „Soll ich dir etwas verraten? Ich hatte mir gar keine Zahl gemerkt. Ich habe immer das gesagt, was mehr Gold übrig ließ. Aber wer jedes Mal halbiert, dem bleibt am Ende nur eine einzige Zahl.“',
            '„Geh, Hans.“ Hans rennt den Berg hinunter, so schnell er kann.',
          ],
          lost: () => 'Glutzahn grinst: „Soll ich dir etwas verraten? Ich hatte mir gar keine Zahl gemerkt. Ich habe immer das gesagt, was mehr Gold übrig ließ. Ein Glückstreffer war da nie drin.“',
        }),
    },
    {
      kind: 'choice',
      title: 'Neue Lage',
      prompt: [
        'Am nächsten Morgen liegt Glutzahn vor dem Burgtor. „In meiner großen Schatzkammer können es auch bis zu eine Million Goldstücke sein“, grinst er. „Rate, Hofgelehrter, sonst hole ich mir Hans zurück. Dafür gebe ich dir doppelt so viel Sonne.“',
        'Wie viele Versuche brauchst du jetzt höchstens?',
      ],
      choices: [
        { text: '20', next: true, scene: ['„Zwanzig?“ Glutzahn zieht eine Augenbraue hoch. „Das werden wir sehen.“'] },
        { text: '1000', next: true, scene: ['„Tausend?“ Glutzahn lacht, dass das Burgtor wackelt. „So lange scheint keine Sonne. Fang an, dann siehst du es.“'] },
        { text: '2000', next: true, scene: ['„Zweitausend?“ Glutzahn lacht, dass das Burgtor wackelt. „So lange scheint keine Sonne. Fang an, dann siehst du es.“'] },
        { text: '10.000', next: true, scene: ['„Zehntausend?“ Glutzahn lacht, dass das Burgtor wackelt. „So lange scheint keine Sonne. Fang an, dann siehst du es.“'] },
      ],
    },
    {
      kind: 'play',
      title: 'Bis zu einer Million',
      prompt: ['Der Haufen ist tausendmal so groß. Die Sonne reicht für zwanzig Versuche.'],
      help: HELP,
      mount: (ctx) =>
        guessGame(ctx, {
          max: 1_000_000,
          tries: 20,
          intro: '„Zwischen 1 und einer Million“, brummt Glutzahn. „Und merken werde ich mir wieder nichts.“',
          won: (hd) => {
            const pick = ctx.chosen(ESTIMATE_STEP);
            const said = pick === undefined ? undefined : ESTIMATES[pick];
            return [
              `Gebraucht hast du ${hd.guesses.length} Versuche${said ? `, getippt hattest du ${said}` : ''}. Tausendmal so viel Gold, und nur zehn Versuche mehr.`,
              'Glutzahn schnaubt eine kleine Rauchwolke und trollt sich zurück in den Glutberg. Hans ist frei.',
            ];
          },
          lost: () => 'Glutzahn grinst: „Ich habe wieder das gesagt, was mehr Gold übrig ließ.“',
        }),
    },
  ],
  today: {
    question: 'Du suchst im dicken Wörterbuch das Wort „Drache“. Wie gehst du am schnellsten vor?',
    answers: [
      {
        text: 'In der Mitte aufschlagen, schauen, ob „Drache“ davor oder dahinter kommt, und in der richtigen Hälfte genauso weitermachen. Computer suchen in sortierten Listen genauso.',
        correct: true,
      },
      { text: 'Von vorn Seite für Seite blättern.', reply: 'So hat Hans geraten: 1, 2, 3 … Bei einem dicken Wörterbuch geht darüber der ganze Tag hin.' },
      { text: 'Zufällig aufschlagen, bis man es findet.', reply: 'Das wäre ein Glückstreffer. Beim Drachen gab es keinen, und im Wörterbuch kommt er genauso selten.' },
      { text: 'Von hinten anfangen.', reply: 'Das ist Hans’ Art, nur rückwärts. Und „Drache“ steht weit vorn.' },
    ],
  },
  resolution: [
    'Das heißt *binäre Suche*: Jede Frage halbiert, was noch möglich ist. Zehnmal halbieren macht aus 1000 eine einzige Zahl, zwanzigmal aus einer Million.',
    'Der gerissene Drache, der sich erst hinterher festlegt, ist der „schlimmste Fall“, mit dem Informatiker rechnen, wenn sie sagen „höchstens“.',
  ],
};
