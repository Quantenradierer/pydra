/** Advent door NB "Netzbau": the game is the port of prototypes/netzbau (game.ts), played full screen. */
import type { Door } from '../door.ts';
import { fullscreenGame } from '../stage.ts';
import { startNetzbau } from './game.ts';

export const netzbauDoor: Door = {
  id: 'NB',
  title: 'Netzbau',
  story: [
    'Das Dorf bekommt Internet! Am Ortsrand steht ein neues Rechenzentrum, randvoll mit Daten. Nur: Noch hängt kein einziges Haus daran.',
    'Du baust das Netz. Du hast ein paar Kabelrollen, und jedes Kabel reicht nur ein Stück weit. Bald wollen immer mehr Häuser ins Netz.',
    'Und irgendwo im Dorf gräbt ein Bagger. Er weiß nicht, wo deine Kabel liegen.',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Das Dorf ans Netz',
      mount: (ctx) => fullscreenGame(ctx, 'advent-netzbau', (stage) => startNetzbau(stage)),
    },
  ],
  resolution: [
    'Was du gebaut hast, ist ein *Netzwerk*: Punkte, die durch Leitungen verbunden sind. Die Punkte (Häuser, Rechenzentrum, Verteiler) heißen *Knoten*, die Leitungen *Kanten*.',
    'Ein Haus, das Daten an das nächste Haus weitergibt, arbeitet wie ein *Router*. Den Weg zu finden, den die Daten nehmen, nennt man *Routing*. Im Internet gibt es keine eigene Leitung von dir zu einer Webseite: Deine Daten springen über viele Router, oft über mehr als zehn.',
    'Ein zweiter Weg heißt *Redundanz*: Es ist mehr da, als man gerade braucht. Ein Netz mit nur einem Weg zu jedem Haus ist ein *Baum*. Kappt der Bagger eine Kante, ist alles dahinter offline. Ein Netz mit Schleifen heißt *Masche* (englisch *mesh*); da finden die Daten einen Umweg.',
    'Genau so wurde das Internet gedacht. 1964 schlug Paul Baran vor, Netze als Masche zu bauen, damit sie weiterlaufen, wenn Leitungen ausfallen. Daraus wuchs 1969 das ARPANET, der Vorfahr des Internets. Und echte Bagger reißen bis heute immer wieder Kabel auf.',
  ],
};
