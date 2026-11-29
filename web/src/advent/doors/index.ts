/** The built doors by their code; which day shows which door is in calendar.ts (DAY_TO_DOOR). */
import type { Door } from '../door.ts';
import { anzDoor, fassDoor, handDoor, losDoor, maskDoor, postDoor, turmDoor } from '../geschichten/doors.ts';
import { cpu1Door, cpu2Door } from '../cpu/doors.ts';
import { geheimbotschaftDoor } from '../geheimbotschaft/door.ts';
import { netzbauDoor } from '../netzbau/door.ts';
import { routerDoor } from '../router/door.ts';
import { uptimeDoor } from '../uptime/door.ts';
import { wd1Door, wd2Door, wd3Door, wd4Door } from '../wenndann/doors.ts';

export const DOORS: Readonly<Record<string, Door>> = Object.fromEntries(
  [netzbauDoor, postDoor, geheimbotschaftDoor, routerDoor, fassDoor, turmDoor, losDoor, anzDoor, maskDoor, handDoor, uptimeDoor, cpu1Door, cpu2Door, wd1Door, wd2Door, wd3Door, wd4Door].map((d) => [d.id, d]),
);
