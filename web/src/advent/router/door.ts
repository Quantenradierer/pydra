/** Door RS "Router-Schalter": the house router game (prototypes/router), played full screen; see docs/advent-router.md. */
import type { Door } from '../door.ts';
import { fullscreenGame } from '../stage.ts';
import { startGame } from './game.ts';

export const routerDoor: Door = {
  id: 'RS',
  title: 'Router-Schalter',
  story: [
    'In einem Haus wohnen Oma, Lena und der Fernseher. Nebenan im Büro sitzen Papa und Kim mit ihrem Drucker. Alle Geräte hängen an einem Kästchen im Flur: dem Router.',
    'Jede Nachricht, jedes Video und jeder Druckauftrag geht durch diesen Router. Heute Abend bist du der Router.',
    'Und heute ist viel los: Oma wird am Samstag 80, und die Familie plant heimlich eine Überraschung. Oma darf davon nichts mitbekommen.',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Am Schalter',
      mount: (ctx) => fullscreenGame(ctx, 'advent-router', (stage) => startGame(stage)),
    },
  ],
  resolution: [
    'Du warst ein *Router*. Ein Router liest bei jedem Datenpaket die Adresse und schickt es weiter: an ein Gerät im Haus oder hinaus ins Internet. Das Wort kommt vom englischen *route*, „Weg“: Der Router sucht den Weg.',
    'Die Adresse heißt *IP-Adresse*, zum Beispiel `192.168.1.5`. IP steht für *Internet Protocol*, die Regeln, nach denen Pakete im Netz reisen. Vorne steht das Netz, hinten das Gerät. Genau so hast du gelesen: erst das Netz, dann das Haus, dann die letzte Zahl.',
    'Adressen mit `192.168` gehören zu einem *privaten Netz*. Die gibt es in vielen Häusern gleichzeitig, und sie gelten nur dort. Alles andere ist draußen im Internet. Darum kann `192.0.78.24` nicht bei euch zu Hause sein.',
    'Das Internet funktioniert seit den 1970er-Jahren so: Nachrichten werden in kleine Pakete zerlegt, und viele Router reichen sie weiter, bis sie ankommen. Dein WLAN-Kästchen zu Hause macht das jeden Tag millionenfach.',
  ],
};
