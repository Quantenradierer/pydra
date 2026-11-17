/**
 * Door G1, "Der Geldwechsler" (day 1): a sorting game. The moneychanger sorts a stack of coins by weight, but only
 * with the moves a computer has; the game counts the weighings and expects nothing. Rules in scale.ts, picture in
 * scale-view.ts, cards in scale-explain.ts.
 */
import type { Door } from '../door.ts';
import { scaleGame } from '../scale-view.ts';

export const geldwechsler: Door = {
  id: 'G1',
  title: 'Der Geldwechsler',
  story: [
    'Der Geldwechsler hat einen Beutel Münzen bekommen. Manche sind beschnitten, also leichter. Er soll sie nach Gewicht ordnen: die leichteste oben, die schwerste unten.',
    'Aber heute arbeitet er wie ein Rechner: Er darf immer nur zwei Münzen wiegen. Du siehst jedes Gewicht und zählst die Wägungen mit.',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Oben drauf',
      prompt: ['Sortiere den Stapel: die leichteste Münze nach oben.'],
      mount: (ctx) => scaleGame(1, ctx),
    },
    {
      kind: 'play',
      title: 'Oben oder unten',
      prompt: ['Sortiere wieder. Jetzt darf eine Münze auch unter einen Stapel.'],
      mount: (ctx) => scaleGame(2, ctx),
    },
    {
      kind: 'play',
      title: 'Der Teiler',
      prompt: ['Sortiere mit einem Teiler: leichtere Münzen nach links, schwerere nach rechts.'],
      mount: (ctx) => scaleGame(3, ctx),
    },
    {
      kind: 'play',
      title: 'Nur die Mitte',
      prompt: ['Finde die Münze auf dem gesuchten Platz. Du musst nicht alles sortieren.'],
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
        reply: 'Nein, ein Router wiegt nichts. Denk an die Stapel, die du gemischt hast.',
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
    'Das Wiegen heißt in der Informatik ein *Vergleich*. Gute Sortierverfahren kommen mit wenigen Vergleichen aus: *Mergesort* mischt sortierte Stapel, *Quicksort* teilt an einem Teiler. Wer nur eine bestimmte Münze sucht, die Mitte etwa, muss nicht alles sortieren: Das ist *Quickselect*.',
    'Pythons `sorted()` und `list.sort()` nutzen *Timsort*: Es sucht Läufe, die schon sortiert sind, und mischt sie wie in Kapitel 1. Darum ist ein fast sortierter Stapel dort so billig.',
  ],
};
