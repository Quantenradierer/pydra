/** Doors WD1–WD4 "Wenn – dann": the bot game (prototypes/wenndann) in four parts, played full screen; see docs/advent-wenndann.md. */
import type { Door, PlayContext, Step } from '../door.ts';
import { fullscreenGame } from '../stage.ts';
import { startGame } from './game.ts';

const play = (part: 1 | 2 | 3 | 4): Step[] => [
  {
    kind: 'play',
    title: 'In der Werkstatt',
    mount: (ctx: PlayContext) => fullscreenGame(ctx, 'advent-wenndann', (stage) => startGame(stage, part)),
  },
];

export const wd1Door: Door = {
  id: 'WD1',
  title: 'Wenn – dann',
  story: [
    'In einer kleinen Werkstatt rollen Bots aus einer Klappe. Sie fahren los, ganz von selbst. Sie wollen zur grünen Ladestation, denn ihr Akku hält nicht ewig.',
    'Aber die Bots denken nicht nach. Sie haben nur ein Programm, und das schreibst du: kurze Regeln wie „Wenn vor dir eine Wand ist, dann dreh um“. Jeder Bot tut genau, was dort steht.',
  ],
  steps: play(1),
  resolution: [
    'Du hast ein *Programm* geschrieben: eine Liste von Anweisungen, die ein Computer genau so befolgt, wie sie dasteht. Er rät nicht, was du meinst. Darum lag es nie am Bot, wenn etwas schiefging.',
    'Jede Regel hatte zwei Teile: eine *Bedingung* („Wenn vor dem Bot eine Wand ist“) und eine *Anweisung* („dann dreh um“). In Python schreibt man das mit `if`: `if wand_vor_mir:` und darunter, eingerückt, `umdrehen()`. Das ist eines der wichtigsten Werkzeuge beim Programmieren.',
    'Ein Programm, viele Bots: Alle hatten dieselben Regeln, und jeder hat sie bei jedem Schritt neu geprüft. Darum sind die ersten Bots ins Loch gefallen und haben sich abgeschaltet, die nächsten nicht mehr: Das Loch war voll, die Bedingung passte nicht mehr. Dasselbe Programm kann Verschiedenes tun, je nachdem, wie die Welt gerade aussieht.',
  ],
};

export const wd2Door: Door = {
  id: 'WD2',
  title: 'Wenn – dann, Teil 2',
  story: [
    'Wieder rollen Bots durch die Werkstatt, und wieder folgen sie nur deinem Programm. Vielleicht kennst du sie schon aus einem früheren Türchen. Wenn nicht: macht nichts, das Spiel erinnert dich an alles.',
    'Heute wird es kniffliger. Es gibt Treppen, hohe Wände und breite Löcher. Und manchmal passen zwei Regeln gleichzeitig. Welche nimmt der Bot dann?',
  ],
  steps: play(2),
  resolution: [
    'Ein Bot liest die Regeln von oben nach unten und nimmt die *erste*, die passt. Die Reihenfolge ist also Teil des Programms. Eine hohe Wand ist auch eine Wand: Steht „Wand → klettern“ oben, kommt „hohe Wand → umdrehen“ nie dran.',
    'In Python sieht das genauso aus: `if hohe_wand:` … `elif wand:` … `elif loch:` … Python prüft die Fälle von oben nach unten und führt nur den ersten aus, der stimmt. `elif` heißt „sonst, wenn“.',
    'Darum gehört die *genauere* Bedingung nach oben. „Breites Loch“ ist genauer als „Loch“. Je genauer eine Bedingung passt, desto weniger Bots fallen ins Loch, wo sie gar nicht müssten.',
    'Und ein altes Programm in einer neuen Welt tut weiter genau dasselbe wie vorher. Ob es passt, siehst du erst, wenn es läuft. Darum probieren Programmierer ihre Programme immer wieder aus. Das nennt man *Testen*.',
  ],
};

export const wd3Door: Door = {
  id: 'WD3',
  title: 'Wenn – dann, Teil 3',
  story: [
    'In der Werkstatt ist etwas Neues eingebaut: Tore, die auf- und zugehen. Und Knöpfe im Boden. Deine Bots folgen weiter nur deinem Programm, Regel für Regel.',
    'Vielleicht kennst du die Bots schon aus früheren Türchen. Wenn nicht: macht nichts, das Spiel erinnert dich an alles.',
  ],
  steps: play(3),
  resolution: [
    'Diesmal hat sich die Welt bewegt: Ein Tor ging von selbst auf und zu. Deine Bots haben bei jedem Schritt neu nachgeschaut. „Tor zu → warten“ heißt eigentlich: „Solange das Tor zu ist, warte.“ In Python schreibt man so etwas mit `while`: `while tor_zu:` … `warten()`. Das ist eine *Schleife*.',
    'Beim Knopf ging das Tor nicht von selbst auf. Ein Bot musste ins Loch fallen und sich auf den Knopf legen. Dann ging es für alle weiter. Was einer tut, verändert die Welt für die anderen.',
    '„Vor dem Bot“ heißt immer: da, wohin er gerade schaut. Darum passte dieselbe Regel für Bots von links und von rechts. Gute Regeln beschreiben, was der Bot selbst sieht, nicht, wo er auf der Karte steht.',
    'Und die Stufe war für den Bot auch ein breites Loch. Eine *Ausnahme* muss über der allgemeinen Regel stehen, sonst kommt sie nie dran. Das gilt in jedem Programm: erst der Sonderfall, dann der Normalfall.',
  ],
};

export const wd4Door: Door = {
  id: 'WD4',
  title: 'Wenn – dann, Teil 4',
  story: [
    'Zum letzten Mal rollen die Bots durch die Werkstatt. Diesmal liegen die Knöpfe an seltsamen Stellen, die Löcher sind tückisch, und die Ladestation steht auf der falschen Seite.',
    'Vielleicht kennst du die Bots schon aus früheren Türchen. Wenn nicht: macht nichts, das Spiel erinnert dich an alles.',
  ],
  steps: play(4),
  resolution: [
    'Ein Programm muss nicht geradeaus zum Ziel führen. Am Tor hat eine Regel einen Bot erst zurückgeschickt, zum Knopf. Danach kamen die anderen durch. Oft löst ein Programm eine Aufgabe auf einem Umweg.',
    'Das Tor mit zwei Knöpfen wollte beides: Knopf eins *und* Knopf zwei. In Python heißt das `and`: `if knopf_1 and knopf_2:` … Nur wenn beide Bedingungen stimmen, geht es weiter. Für „eins von beiden reicht“ gibt es `or`.',
    'Mit „weit springen“ musste keiner mehr ins Loch fallen. Ein besseres Werkzeug, eine einzige Regel geändert, und das ganze Programm wurde besser. So arbeiten Programmierer: Sie ändern wenig und schauen, was passiert.',
    'Zum Schluss hast du aufgeräumt. Regeln, die nie drankommen, nehmen nur Platz weg und machen ein Programm schwer zu lesen. Programmierer nennen das *toten Code* und löschen ihn. Ein gutes Programm hat nur, was es braucht.',
  ],
};
