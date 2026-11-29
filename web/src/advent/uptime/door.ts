/** Advent door UP "Uptime": an ops game from one server in the basement up to Kubernetes, two continents and the stock exchange. */
import type { Door } from '../door.ts';
import { fullscreenGame } from '../stage.ts';
import { startUptime } from './view.ts';

export const uptimeDoor: Door = {
  id: 'UP',
  title: 'Uptime',
  story: [
    'Ein alter PC im Keller, ein kleiner Onlineshop, eine Datenbank. So haben die Großen auch angefangen.',
    'Du bist die Admin. Du kannst immer nur eine Sache auf einmal tun, und irgendwas geht immer kaputt: Festplatten, Speicher, Zertifikate, ganze Rechenzentren.',
    'Wächst der Shop, brauchst du mehr Server, dann Werkzeuge für viele Server, irgendwann Kubernetes und Rechenzentren auf zwei Kontinenten. Wie weit kommst du, bevor das Geld ausgeht?',
  ],
  steps: [
    {
      kind: 'play',
      title: 'Halt den Shop am Laufen',
      mount: (ctx) => fullscreenGame(ctx, 'advent-uptime', (stage) => startUptime(stage)),
    },
  ],
  resolution: [
    '*Uptime* heißt die Zeit, in der ein Dienst läuft. Firmen versprechen sie in Prozent: 99,9 % erlauben knapp neun Stunden Ausfall im Jahr, 99,99 % nur noch 53 Minuten.',
    'Mehr Uptime kommt fast immer aus *Redundanz*: zwei Shops hinter einem *Load Balancer*, eine *Replica* der Datenbank, ein *Backup* außer Haus, Server an zwei Orten. Fällt eins aus, übernimmt das andere.',
    'Damit du es überhaupt merkst, brauchst du *Monitoring*: Werkzeuge wie Prometheus, Uptime Kuma oder Datadog melden Ausfälle, bevor die Kunden anrufen. Und *Logs* sagen dir, warum.',
    'Bei vielen Servern hilft *Orchestrierung*. Kubernetes, 2014 von Google veröffentlicht, entscheidet selbst, wo Programme laufen, und startet sie woanders neu, wenn ein Server stirbt. Die Arbeit verschwindet dabei nicht: sie wird nur eine andere.',
  ],
};
