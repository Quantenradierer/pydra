/** Doors CPU1 and CPU2 "Du bist die CPU": the CPU game (prototypes/cpu), part 1 and part 2, played full screen; see docs/advent-cpu.md. */
import type { Door } from '../door.ts';
import { fullscreenGame } from '../stage.ts';
import { startGame } from './game.ts';

export const cpu1Door: Door = {
  id: 'CPU1',
  title: 'Du bist die CPU',
  story: [
    'Tief drinnen in einem Computer sitzt ein kleiner Chip, kaum größer als ein Fingernagel. Er hat keine Augen und keine Ideen. Er kann nur eines: einen Befehl lesen und ihn ausführen. Dann den nächsten.',
    'Heute sitzt du an seiner Stelle. Vor dir liegt ein Programm, Zeile für Zeile. Du rechnest nicht im Kopf drauflos, du tust genau das, was dasteht. Nicht mehr und nicht weniger.',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Im Rechenkern',
      mount: (ctx) => fullscreenGame(ctx, 'advent-cpu', (stage) => startGame(stage, 1)),
    },
  ],
  resolution: [
    'Du warst die *CPU*, die *Central Processing Unit*, auf Deutsch „zentrale Recheneinheit“. Sie ist das Herz jedes Computers, Handys und jeder Spielkonsole. Sie kann nur sehr einfache Dinge, die aber unglaublich schnell: mehrere Milliarden Schritte in jeder Sekunde.',
    'Die Fächer `rax`, `rbx`, `rcx` und `rdx` heißen *Register*. Das sind winzige Speicherplätze direkt in der CPU, in die genau eine Zahl passt. Eine Zeile wie `add rax, rbx` ist ein *Befehl*: eine einzige kleine Aufgabe. Welche Zeile gerade dran ist, merkt sich die CPU im *Befehlszeiger* `rip`. Nach jedem Befehl rückt er eine Zeile weiter.',
    'Die Sprache, in der diese Zeilen geschrieben sind, heißt *Assembler*. Für die CPU selbst wird jede Zeile noch in Zahlen übersetzt, in *Maschinencode*. Nur diese Zahlen versteht der Chip wirklich. Assembler ist die Schreibweise für Menschen.',
    'Deine Befehle gehören zu *x86*, der Befehlssprache der Prozessoren von Intel und AMD. Sie geht auf einen Intel-Chip von 1978 zurück, den 8086. Fast jeder Laptop und PC spricht sie bis heute. Auch ein Python-Programm wird am Ende in solche kleinen Schritte zerlegt.',
  ],
};

export const cpu2Door: Door = {
  id: 'CPU2',
  title: 'Du bist die CPU, Teil 2',
  story: [
    'Wieder bist du der kleine Chip im Computer, der ein Programm Zeile für Zeile ausführt. Vielleicht kennst du das schon aus einem früheren Türchen. Wenn nicht: macht nichts, das Spiel erinnert dich an alles.',
    'Bisher ging es immer nur geradeaus, von oben nach unten. Heute wird es spannender. Das Programm kann sich Dinge merken, Zahlen vergleichen und an eine andere Stelle springen. Manche Zeilen führst du sogar mehrmals aus.',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Im Rechenkern',
      mount: (ctx) => fullscreenGame(ctx, 'advent-cpu', (stage) => startGame(stage, 2)),
    },
  ],
  resolution: [
    'Der *Speicher* ist das Gedächtnis eines Programms: sehr viele Zellen, jede mit einer Nummer, ihrer *Adresse*. `[8]` heißt „die Zelle mit der Adresse 8“. Register sind schnell, aber es gibt nur wenige. Im Speicher ist Platz für Milliarden Zahlen. Ein Handy hat heute oft 8 Gigabyte, das sind rund eine Milliarde solcher Zellen.',
    '`cmp` vergleicht zwei Zahlen und stellt dabei *Flags* ein, kleine Schalter mit 0 oder 1. Danach entscheidet ein *bedingter Sprung* wie `je` oder `jl`: springen oder nicht. Genau so funktioniert jedes „wenn … dann“ und jede Schleife in jedem Programm. Wenn du in Python `if` oder `while` schreibst, wird daraus am Ende ein `cmp` und ein Sprung.',
    'Der *Stapel* ist ein Stück Speicher, auf den man oben etwas drauflegt (`push`) und oben wieder herunternimmt (`pop`). `call` springt in ein *Unterprogramm* und legt dabei auf den Stapel, wohin es danach zurückgeht. `ret` holt sich diese Stelle wieder. So funktioniert jeder Funktionsaufruf: Ruft eine Funktion eine andere auf, wächst der Stapel, und jede findet ihren Rückweg.',
    'Mit diesen wenigen Bausteinen, Speicher, Vergleichen, Sprüngen und Stapel, lässt sich jedes Programm bauen. Ein Spiel, ein Browser und Pydra selbst bestehen am Ende aus Milliarden solcher kleinen Schritte.',
  ],
};
