/** N12 Der Löwe der Herzogin: docs/advent-interactive.md, "Ausgeschrieben". */
import type { Door } from '../door.ts';
import { finenessGame, paintGame, sendGame } from '../banner-view.ts';

export const N12: Door = {
  id: 'N12',
  title: 'Der Löwe der Herzogin',
  story: [
    'Herzogin Kunigunde lässt Wandteppiche mit ihrem Wappen weben, einem roten Löwen auf Gold, einen für jede ihrer drei Burgen. Die besten Weber sitzen in Flandern, in Brügge, Arras und Tournai, zwei Wochen Ritt entfernt.',
    'Im letzten Jahr schickte sie ein Bild ihres Hofmalers nach Brügge. Der Brügger Weber malte es für Arras ab, der Weber in Arras für Tournai. Jetzt hängen in ihren Burgen ein Löwe, etwas wie eine Katze und etwas, das niemand benennen kann.',
    'Diesmal sollen es drei Banner für die Burgkapellen werden, und sie müssen genau gleich aussehen.',
    'Du bist der Hofgelehrte. Ein Weber webt Faden für Faden, Reihe für Reihe, und er sagt dir: „Ich muss nur wissen, welche Farbe an jede Stelle kommt.“',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Wie verschicken?',
      prompt: ['Wähle unter den Webstühlen, wie der Löwe nach Flandern reist.'],
      mount: sendGame,
    },
    {
      kind: 'play',
      title: 'Den Brief schreiben',
      prompt: ['Mal das Wappen Kästchen für Kästchen auf das Raster. Der Brief darunter schreibt sich mit.'],
      help: [
        'Der Weber braucht nur eine Farbe für jedes Kästchen. Alles Gold ist schon da, du brauchst nur Rot und Schwarz.',
        'Fang mit dem Kopf oben links an; Schwarz für das Auge und die Krallen.',
        'Ich lasse den Lehrling den Rest nach dem Bild ausmalen.',
      ],
      mount: paintGame,
    },
    {
      kind: 'play',
      title: 'Wie fein?',
      prompt: ['Wähle, wie viele Kästchen eine Reihe hat. Die Banner hängen in den Burgkapellen.'],
      help: [
        'Wo hängt das Banner, und von wo schaut man es an?',
        'Zähl die Seiten. Wird das Gitter doppelt so fein, gibt es doppelt so viele Reihen und doppelt so viele Kästchen in jeder Reihe: viermal so viel Brief.',
        'Tritt mit der Herzogin an die Kapellentür.',
      ],
      mount: finenessGame,
    },
  ],
  today: {
    question: 'Dein Handy macht Fotos mit „12 Megapixel“. Was heißt das?',
    answers: [
      { text: 'Jedes Foto ist ein Gitter aus 12 Millionen Kästchen, und für jedes ist als Zahl gespeichert, welche Farbe es hat.', correct: true },
      { text: 'Das Handy hat 12 Kameras.', reply: 'So viele Augen hat kein Handy. Denk an das Raster der Herzogin: Wie viele Kästchen hatte es?' },
      { text: 'Das Foto ist 12 Zentimeter breit.', reply: 'Wie groß ein Bild ist, hängt davon ab, wo man es zeigt. Gezählt wird etwas anderes, wie bei den Kästchen im Brief.' },
      { text: 'Das Handy kann 12 Fotos pro Sekunde machen.', reply: 'Es geht nicht um Tempo, sondern um ein einziges Foto. Denk an 12 × 12, 24 × 24, 48 × 48.' },
    ],
  },
  resolution: [
    'Die Kästchen heißen *Bildpunkte* oder *Pixel*, die Feinheit des Gitters *Auflösung*, die Farbtafel *Palette*. Ein Bild aus Zahlen lässt sich beliebig oft abschreiben, ohne dass es schlechter wird; darum sieht die tausendste Kopie eines Fotos aus wie das Original. Und wie fein ein Bild sein muss, hängt davon ab, von wie weit man es anschaut.',
    'Übrigens: 1804 baute Joseph-Marie Jacquard einen Webstuhl, der solche Muster von gelochten Karten las. Diese Lochkarten waren später die ersten Programme für Rechenmaschinen.',
  ],
};
