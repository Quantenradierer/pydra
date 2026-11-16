/**
 * S3 "Das Schnappschloss" (pure, no DOM): six months of reports on the Karte des Reiches (realm.ts), for each way the
 * player can choose to send them, plus the robber's basket (Schritt 2) and Albrecht's gift for Bertram (Neue Lage).
 *
 * Every month the twelve seats each send a chest to the Königsburg. Three robbers sit on the roads: in the Dunkelwald
 * and the Tannenwald (they keep what they catch) and at the Furt (a spy: he looks into everything, copies keys in wax
 * and lets the messenger go on, so nobody notices). Who is stopped when is the same for every choice (`AMBUSHES`), and
 * so is the burglary at Burg Ried in the fourth month; only what the robbers can do with their loot differs:
 *
 * - shared: one lock for all, every lord a key. The thieves of Ried bring the key to the Dunkelwald; from then on he
 *   opens every chest he catches, whoever sent it, and he stops every messenger now (it pays): 1, then 4, then 7 read.
 * - own:    every lord his own lock, the king a second key. The keys travel out first; the spy at the Furt copies
 *   Bertram's and then reads every chest of Bertram he stops (and the key stolen in Ried opens Ried's chest): 4 read.
 * - escort: one lock for all, but armed men walk with each messenger. They drive most robbers off, but twice the robber
 *   in the Dunkelwald wins, and he has the key from Ried: 2 read. And they cost more than Ried harvests.
 * - snap:   snap locks. The king sends every lord a basket of open locks; the Dunkelwald takes Adelheid's basket and the
 *   king sends a new one; the thieves of Ried find only open locks. Nobody can open a chest but the king: 0 read.
 */
import { KINGDOM, routeOf, routeUntil, SEATS } from './realm.ts';

export type Strategy = 'shared' | 'own' | 'escort' | 'snap';
export const STRATEGIES: readonly Strategy[] = ['shared', 'own', 'escort', 'snap'];

export const MONTHS = ['März', 'April', 'Mai', 'Juni', 'Juli', 'August'] as const;
/** The month (0-based) the thieves break into Burg Ried. */
export const BURGLARY = 3;

export type Robber = 'dunkelwald' | 'tannenwald' | 'furt';
export const ROBBERS: readonly Robber[] = ['dunkelwald', 'tannenwald', 'furt'];
/** What the story calls him. */
export const ROBBER_NAME: Record<Robber, string> = {
  dunkelwald: 'Der Räuber im Dunkelwald',
  tannenwald: 'Der Räuber im Tannenwald',
  furt: 'Der Räuber an der Furt',
};
/** Where it happened, for the chronicle. */
const AT: Record<Robber, string> = { dunkelwald: 'Im Dunkelwald', tannenwald: 'Im Tannenwald', furt: 'An der Furt' };
/** The spy at the Furt lets every messenger go on; the others keep what they catch. */
export const keeps = (r: Robber) => r !== 'furt';

/** What a walker carries; a chest shows open (red) while a robber reads it. */
export type Cargo = 'chest' | 'key' | 'basket';

/** What a robber has in his sack. */
export interface Loot {
  kind: 'chest' | 'key' | 'wax' | 'basket';
  /** Whose (seat id). */
  of: string;
  month: number;
  /** A chest he could open. */
  read?: boolean;
}

/** A messenger (or a thief) on the map. */
export interface Trip {
  /** The seat the trip is about. */
  seat: string;
  route: string[];
  cargo: Cargo;
  /** Who walks: a messenger, a messenger with armed men, or the thieves of Ried. */
  walker: 'messenger' | 'escort' | 'thief';
  /** Where he is stopped, and what happens there. */
  stop?: { at: Robber; outcome: 'kept' | 'read' | 'looked' | 'copied' | 'driven-off' };
}

export interface Phase {
  trips: Trip[];
}

export interface Month {
  index: number;
  name: string;
  phases: Phase[];
  /** What happened, one line each (the chronicle under the map). */
  chronicle: string[];
  /** Reports the enemy read this month. */
  read: { seat: string; month: number; by: Robber }[];
  /** Every robber's sack at the end of the month. */
  sacks: Record<Robber, Loot[]>;
}

/** Who stops whose chest in which month, whatever the player chose. */
export const AMBUSHES: readonly (readonly [Robber, string][])[] = [
  [
    ['dunkelwald', 'adelheid'],
    ['furt', 'ruthard'],
  ],
  [['tannenwald', 'ottokar']],
  [
    ['dunkelwald', 'ried'],
    ['furt', 'bertram'],
  ],
  [
    ['dunkelwald', 'friedrich'],
    ['tannenwald', 'kunigunde'],
  ],
  [
    ['dunkelwald', 'adelheid'],
    ['furt', 'bertram'],
  ],
  [
    ['dunkelwald', 'ried'],
    ['tannenwald', 'walburga'],
    ['furt', 'bertram'],
  ],
];

/** With armed men, the robber only wins these fights (month, seat). */
const LOST_FIGHTS: readonly (readonly [number, string])[] = [
  [4, 'adelheid'],
  [5, 'ried'],
];

/** The one key-messenger the spy at the Furt copies (own locks). */
const COPIED_KEY = 'bertram';
/** The basket the Dunkelwald takes in the first month (snap locks). */
const STOLEN_BASKET = 'adelheid';

export const lordOf = (seat: string) => KINGDOM.places.find((p) => p.id === seat)!.lord ?? seat;
/** "Bertram", "Ried": the name on the map. */
export const nameOf = (seat: string) => KINGDOM.places.find((p) => p.id === seat)!.name;

/** The way a seat's messenger rides to the castle, and the robber on it, if any. */
export const routeToCastle = (seat: string) => routeOf(KINGDOM, seat, 'burg');
export const routeFromCastle = (seat: string) => routeOf(KINGDOM, 'burg', seat);
export const robberOn = (route: readonly string[]): Robber | undefined => ROBBERS.find((r) => route.includes(r));

/** Who may stop this chest in this month (the Dunkelwald, once he holds the shared key, stops everyone on his road). */
function ambushes(strategy: Strategy, month: number, hasSharedKey: boolean): [Robber, string][] {
  const base = AMBUSHES[month]!.map(([r, s]) => [r, s] as [Robber, string]);
  if (strategy !== 'shared' || !hasSharedKey || month <= BURGLARY) return base;
  const bold = SEATS.filter((s) => robberOn(routeToCastle(s)) === 'dunkelwald').map((s) => ['dunkelwald', s] as [Robber, string]);
  return [...bold, ...base.filter(([r]) => r !== 'dunkelwald')];
}

/** Six months of reports with this way of sending them. */
export function simulate(strategy: Strategy): Month[] {
  const sacks: Record<Robber, Loot[]> = { dunkelwald: [], tannenwald: [], furt: [] };
  /** Keys (or wax copies) each robber holds: 'all' for the shared key, else the seats whose lock it opens. */
  const keys: Record<Robber, Set<string>> = { dunkelwald: new Set(), tannenwald: new Set(), furt: new Set() };
  const months: Month[] = [];
  const shared = strategy === 'shared' || strategy === 'escort';

  for (let m = 0; m < MONTHS.length; m++) {
    const phases: Phase[] = [];
    const chronicle: string[] = [];
    const read: Month['read'] = [];
    const name = MONTHS[m]!;

    // The keys or baskets travel out first.
    if (m === 0 && (strategy === 'own' || strategy === 'snap')) {
      const cargo: Cargo = strategy === 'own' ? 'key' : 'basket';
      const trips = SEATS.map((seat): Trip => {
        const route = routeFromCastle(seat);
        if (strategy === 'own' && seat === COPIED_KEY) {
          sacks.furt.push({ kind: 'wax', of: seat, month: m });
          keys.furt.add(seat);
          return { seat, route, cargo, walker: 'messenger', stop: { at: 'furt', outcome: 'copied' } };
        }
        if (strategy === 'snap' && seat === STOLEN_BASKET) {
          sacks.dunkelwald.push({ kind: 'basket', of: seat, month: m });
          return { seat, route: routeUntil(route, 'dunkelwald'), cargo, walker: 'messenger', stop: { at: 'dunkelwald', outcome: 'kept' } };
        }
        return { seat, route, cargo, walker: 'messenger' };
      });
      phases.push({ trips });
      if (strategy === 'own') {
        chronicle.push('Zwölf Boten bringen den Fürsten ihre Schlüssel. Alle kommen an.');
        chronicle.push('An der Furt hält ein Räuber den Boten zu Bertram an, drückt den Schlüssel in Wachs und lässt ihn weiterziehen. Niemand merkt etwas.');
      } else {
        chronicle.push('Zwölf Boten bringen den Fürsten je einen Korb offener Schnappschlösser.');
        chronicle.push('Im Dunkelwald erbeutet der Räuber Adelheids Korb. Er probiert herum und kann damit nur Dinge verschließen.');
        phases.push({ trips: [{ seat: STOLEN_BASKET, route: routeFromCastle(STOLEN_BASKET), cargo: 'basket', walker: 'messenger' }] });
        chronicle.push('Der König schickt Adelheid einen neuen Korb.');
      }
    }

    // The burglary at Burg Ried: the thieves bring what they found to the Dunkelwald.
    if (m === BURGLARY) {
      const thief = (cargo: Cargo): Trip => ({ seat: 'ried', route: ['ried', 'dunkelwald'], cargo, walker: 'thief' });
      if (strategy === 'snap') {
        phases.push({ trips: [thief('basket')] });
        chronicle.push('Diebe brechen in die Burg Ried ein. Sie finden nur offene Schlösser. Einen Schlüssel gibt es in Ried nicht.');
      } else {
        phases.push({ trips: [thief('key')] });
        sacks.dunkelwald.push({ kind: 'key', of: 'ried', month: m });
        keys.dunkelwald.add(shared ? 'all' : 'ried');
        chronicle.push(
          shared
            ? 'Diebe brechen in die Burg Ried ein, und der Schlüssel des Grafen ist weg. Er taucht im Säckchen des Räubers im Dunkelwald auf. Es ist derselbe Schlüssel, den alle Fürsten haben.'
            : 'Diebe brechen in die Burg Ried ein, und der Schlüssel des Grafen ist weg. Er taucht im Säckchen des Räubers im Dunkelwald auf. Er passt nur an die Truhen aus Ried.',
        );
      }
    }

    // The chests ride to the castle.
    const stopped = new Map(ambushes(strategy, m, keys.dunkelwald.has('all')).map(([r, s]) => [s, r]));
    const trips = SEATS.map((seat): Trip => {
      const route = routeToCastle(seat);
      const walker = strategy === 'escort' ? 'escort' : 'messenger';
      const robber = stopped.get(seat);
      if (!robber) return { seat, route, cargo: 'chest', walker };
      const opens = keys[robber].has('all') || keys[robber].has(seat);
      if (strategy === 'escort' && !LOST_FIGHTS.some(([lm, ls]) => lm === m && ls === seat)) {
        chronicle.push(`${AT[robber]}: Überfall auf den Boten von ${nameOf(seat)}. Die Begleiter jagen den Räuber davon.`);
        return { seat, route, cargo: 'chest', walker, stop: { at: robber, outcome: 'driven-off' } };
      }
      if (opens) read.push({ seat, month: m, by: robber });
      const fought = strategy === 'escort' ? ' Diesmal verlieren die Begleiter.' : '';
      if (!keeps(robber)) {
        chronicle.push(
          opens
            ? `${AT[robber]}: Der Räuber hält den Boten von ${nameOf(seat)} an, öffnet die Truhe mit dem nachgemachten Schlüssel, liest, schließt wieder zu und lässt ihn ziehen.`
            : `${AT[robber]}: Der Räuber hält den Boten von ${nameOf(seat)} an, bekommt die Truhe nicht auf und lässt ihn ziehen.`,
        );
        return { seat, route, cargo: 'chest', walker, stop: { at: robber, outcome: opens ? 'read' : 'looked' } };
      }
      sacks[robber].push({ kind: 'chest', of: seat, month: m, ...(opens ? { read: true } : {}) });
      chronicle.push(
        opens
          ? `${AT[robber]}: Überfall auf den Boten von ${nameOf(seat)}.${fought} Der Räuber öffnet die Truhe mit dem Schlüssel aus Ried und liest.`
          : `${AT[robber]}: Überfall auf den Boten von ${nameOf(seat)}. Die Truhe bleibt zu.`,
      );
      return { seat, route: routeUntil(route, robber), cargo: 'chest', walker, stop: { at: robber, outcome: opens ? 'read' : 'kept' } };
    });
    phases.push({ trips });
    if (chronicle.length === 0) chronicle.push('Alle zwölf Truhen kommen an.');

    months.push({
      index: m,
      name,
      phases,
      chronicle,
      read,
      sacks: { dunkelwald: [...sacks.dunkelwald], tannenwald: [...sacks.tannenwald], furt: [...sacks.furt] },
    });
  }
  return months;
}

/** All reports the enemy read in these months. */
export const readSoFar = (months: readonly Month[]) => months.flatMap((m) => m.read);

/** Where it first went wrong: the month, phase and trip to show slowly, and what the scholar says there. */
export interface Mishap {
  month: number;
  phase: number;
  trip: number;
  text: string;
}

export function firstMishap(strategy: Strategy, months: readonly Month[] = simulate(strategy)): Mishap | undefined {
  for (const m of months) {
    for (const [p, phase] of m.phases.entries()) {
      for (const [t, trip] of phase.trips.entries()) {
        const bad = strategy === 'shared' ? trip.walker === 'thief' : trip.stop?.outcome === 'copied' || trip.stop?.outcome === 'read';
        if (!bad) continue;
        return { month: m.index, phase: p, trip: t, text: MISHAP_TEXT[strategy] };
      }
    }
  }
  return undefined;
}

const MISHAP_TEXT: Record<Strategy, string> = {
  shared:
    'Hier ging es schief: Die Diebe tragen den Schlüssel aus Ried in den Dunkelwald. Weil alle Truhen dasselbe Schloss haben, passt dieser eine Schlüssel an jede Truhe im Reich.',
  own: 'Hier ging es schief: Bertrams Schlüssel musste über die Furt. Der Räuber hat ihn nur kurz in Wachs gedrückt. Ein Schlüssel auf Reisen ist nie sicher, und keiner merkt, dass er kopiert wurde.',
  escort:
    'Hier ging es schief: Diesmal verlieren die Begleiter. Und seit Juni hat der Räuber den Schlüssel aus Ried, der an jede Truhe passt. Mehr Wachen machen den Schlüssel nicht sicherer.',
  snap: '',
};

/** What the board says at the end, and the scene after the six months. */
export const VERDICT: Record<Strategy, readonly string[]> = {
  shared: [
    'Drei Monate ging alles gut. Dann reichte ein einziger gestohlener Schlüssel, und der Räuber im Dunkelwald konnte jede Truhe öffnen, die er abfing, egal von welchem Fürsten.',
    'König Balduin wird blass. „Und jeder meiner zwölf Fürsten hat so einen Schlüssel?“',
  ],
  own: [
    'Ein gestohlener Schlüssel schadet jetzt nur noch einem Fürsten. Aber die Schlüssel mussten erst zu den Fürsten reisen, und an der Furt wurde Bertrams Schlüssel kopiert. Seitdem liest der Räuber jeden Bericht von Bertram, den er anhält.',
    '„Und keiner hat es gemerkt“, sagt Bertram leise.',
  ],
  escort: [
    'Die Begleiter haben viele Räuber verjagt, aber nicht alle. Zweimal hat der Räuber im Dunkelwald gewonnen, und mit dem Schlüssel aus Ried bekam er beide Truhen auf.',
    'Der Kämmerer rechnet nach: Die Begleiter kosten mehr, als Ried im ganzen Jahr erntet.',
  ],
  snap: [
    'Sechs Monate, und kein Bericht wurde gelesen. Die Räuber haben Truhen erbeutet und einen Korb voller Schlösser, aber nichts davon können sie öffnen.',
    'Der einzige Schlüssel liegt in der Königsburg, und er hat sie nie verlassen. König Balduin nickt zufrieden.',
  ],
};

// ------------------------------------------------------------------ Schritt 2: the robber's basket

/** The robber in the Dunkelwald with a basket of open snap locks and one locked chest. */
export interface Basket {
  open: number;
  /** Locks he has pressed shut (and cannot open again). */
  shut: number;
  chestOpen: boolean;
  tried: ReadonlySet<BasketAction>;
  /** He has given up and thrown the basket into the river. */
  thrown: boolean;
}

export type BasketAction = 'hold' | 'press' | 'search';
export const newBasket = (open = 6): Basket => ({ open, shut: 0, chestOpen: false, tried: new Set(), thrown: false });

/** He gives up once he has held a lock to the chest and pressed one shut. */
export const GIVES_UP_AFTER: readonly BasketAction[] = ['hold', 'press'];

export function tryBasket(b: Basket, action: BasketAction): Basket {
  if (b.thrown) return b;
  const tried = new Set(b.tried).add(action);
  const press = action === 'press' && b.open > 0;
  const next: Basket = { ...b, tried, open: b.open - (press ? 1 : 0), shut: b.shut + (press ? 1 : 0) };
  return { ...next, thrown: GIVES_UP_AFTER.every((a) => tried.has(a)) };
}

// ------------------------------------------------------------------ Schritt 3: Albrecht's gift for Bertram

export type Gift = 'king' | 'albrecht' | 'bertram' | 'key';
export const GIFTS: readonly Gift[] = ['king', 'albrecht', 'bertram', 'key'];

export interface GiftPlan {
  /** The trips one after the other. */
  phases: Phase[];
  /** Who opens the chest in the end (undefined: nobody, it stands shut at Bertram's). */
  openedBy?: 'bertram' | 'king';
  /** A copy of a key was made on the way. */
  copied: boolean;
  /** Only Bertram reads the letter. */
  secret: boolean;
}

/** The way between Albrecht and Bertram (over the Furt). */
export const giftRoute = () => routeOf(KINGDOM, 'albrecht', 'bertram');

export function giftPlan(g: Gift): GiftPlan {
  const there = giftRoute();
  const back = [...there].reverse();
  const look = { at: 'furt' as Robber, outcome: 'looked' as const };
  switch (g) {
    case 'king':
      return {
        phases: [
          { trips: [{ seat: 'albrecht', route: there, cargo: 'chest', walker: 'messenger', stop: look }] },
          { trips: [{ seat: 'bertram', route: routeToCastle('bertram'), cargo: 'chest', walker: 'messenger', stop: look }] },
        ],
        openedBy: 'king',
        copied: false,
        secret: false,
      };
    case 'albrecht':
      return { phases: [{ trips: [{ seat: 'albrecht', route: there, cargo: 'chest', walker: 'messenger', stop: look }] }], copied: false, secret: false };
    case 'bertram':
      return {
        phases: [
          { trips: [{ seat: 'bertram', route: back, cargo: 'basket', walker: 'messenger', stop: look }] },
          { trips: [{ seat: 'albrecht', route: there, cargo: 'chest', walker: 'messenger', stop: look }] },
        ],
        openedBy: 'bertram',
        copied: false,
        secret: true,
      };
    case 'key':
      return {
        phases: [{ trips: [{ seat: 'bertram', route: back, cargo: 'key', walker: 'messenger', stop: { at: 'furt', outcome: 'copied' } }] }],
        copied: true,
        secret: false,
      };
  }
}
