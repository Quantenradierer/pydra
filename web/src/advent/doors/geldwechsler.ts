/**
 * Door G1, "Der Geldwechsler" (day 1): a sorting game with hidden weights (version 2). The moneychanger sorts coins
 * whose weights he cannot see, using only the scale; the game remembers what follows from his weighings. Rules in scale.ts, picture in
 * scale-view.ts, cards in scale-explain.ts.
 */
import type { Door } from '../door.ts';
import { scaleGame } from '../scale-view.ts';

export const geldwechsler: Door = {
  id: 'G1',
  title: 'Der Geldwechsler',
  story: [
    'Der Geldwechsler hat einen Beutel Münzen bekommen. Sie sehen alle gleich aus, aber jede wiegt anders. Er soll sie ordnen: die leichteste links, die schwerste rechts.',
    'Das Gewicht kennt er nicht. Nur die Waage verrät, welche von zwei Münzen leichter ist. Und er merkt sich jede Wägung: Wer weiß, dass A leichter als B und B leichter als C ist, muss A und C nicht mehr wiegen.',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Die Waage',
      prompt: ['Wiege die Münzen und lege sie ins Regal, bis alle Zeichen grün sind.'],
      mount: (ctx) => scaleGame(1, ctx),
    },
    {
      kind: 'play',
      title: 'Zwei Lehrlinge',
      prompt: ['Zwei Reihen sind schon geordnet. Mische sie ins Regal.'],
      mount: (ctx) => scaleGame(2, ctx),
    },
    {
      kind: 'play',
      title: 'Der Teiler',
      prompt: ['Teile mit einer Münze: Leichtere kommen nach links, schwerere nach rechts.'],
      mount: (ctx) => scaleGame(3, ctx),
    },
    {
      kind: 'play',
      title: 'Der große Beutel',
      prompt: ['Ordne den ganzen Beutel mit so wenigen Wägungen wie möglich.'],
      mount: (ctx) => scaleGame(4, ctx),
    },
  ],
  today: {
    question: 'Wo sortiert heute jemand fast genauso?',
    answers: [
      {
        text: 'Pythons `sorted()` sucht fertige Läufe und mischt sie zusammen.',
        correct: true,
      },
      {
        text: 'Ein Router wiegt jedes Datenpaket auf einer kleinen Waage.',
        reply: 'Nein, ein Router wiegt nichts. Denk an die Reihen, die du gemischt hast.',
      },
      {
        text: 'Beim Speichern werden Dateien beschnitten, damit sie leichter sind.',
        reply: 'Nein, beim Speichern wird nichts abgeschnitten. Denk daran, wie du die Münzen geordnet hast.',
      },
      {
        text: 'Der Taschenrechner sortiert Ziffern nach ihrem Gewicht.',
        reply: 'Ziffern haben kein Gewicht. Was hast du gezählt, während du sortiert hast?',
      },
    ],
  },
  resolution: [
    'Das Wiegen heißt in der Informatik ein *Vergleich*. Gute Sortierverfahren kommen mit wenigen Vergleichen aus: *Mergesort* mischt sortierte Reihen, *Quicksort* teilt an einem Teiler. Und der Rechner merkt sich jeden Vergleich: Aus a < b und b < c folgt a < c, ohne zu wiegen.',
    'Pythons `sorted()` und `list.sort()` nutzen *Timsort*: Es sucht Läufe, die schon sortiert sind, und mischt sie wie die Lehrlinge in Kapitel 2. Auch `sorted()` sieht keine Gewichte, nur das Ergebnis von `<`.',
  ],
};
