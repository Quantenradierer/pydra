/** The built doors by their code; which day shows which door is in calendar.ts (DAY_TO_DOOR). */
import type { Door } from '../door.ts';
import { geldwechsler } from './geldwechsler.ts';

export const DOORS: Readonly<Record<string, Door>> = { G1: geldwechsler };
