/** The built doors by their code; which day shows which door is in calendar.ts (DAY_TO_DOOR). */
import type { Door } from '../door.ts';
import { C2 } from './c2-ledger.ts';
import { C7 } from './c7-audience.ts';
import { N12 } from './n12-banner.ts';
import { N6 } from './n6-shorthand.ts';
import { S13 } from './s13-postbook.ts';
import { S3 } from './s3-padlock.ts';
import { T14 } from './t14-chapel.ts';
import { T4 } from './t4-dragon.ts';

export const DOORS: Readonly<Record<string, Door>> = { T4, S13, C2, N12, S3, T14, N6, C7 };
