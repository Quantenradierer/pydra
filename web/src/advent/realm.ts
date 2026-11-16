/**
 * Die Karte des Reiches (pure, no DOM): places, roads and the river, shared by the map doors S3 (Schnappschloss), S5
 * (Räuber an der Furt) and T6 (Weg zum Kloster). The drawing is in realm-view.ts.
 *
 * A realm is data: places with a kind and a position on the drawing (0..400 × 0..300), roads between two places with
 * a length (days or hours, whatever the door counts), and the river as a line. A door may use the whole kingdom
 * (`KINGDOM`, S3 and S5) or bring a realm of its own (T6: ten places between castle and monastery, with its hours).
 * Routes are lists of place ids; `shortestRoute` finds the quickest (roads can be closed, for a flood or a broken
 * bridge), `pointAlong` gives where a messenger is on a route, for the drawing.
 */

export type PlaceKind = 'castle' | 'seat' | 'village' | 'monastery' | 'ford' | 'bridge' | 'forest' | 'crossroads';

export interface Place {
  id: string;
  /** What the map says under it. */
  name: string;
  kind: PlaceKind;
  x: number;
  y: number;
  /** Who lives there (a seat's lord), for the stories. */
  lord?: string;
}

export interface Road {
  a: string;
  b: string;
  /** How long the road takes (days in the kingdom, hours in T6). */
  length: number;
}

export interface Realm {
  places: readonly Place[];
  roads: readonly Road[];
  /** The river as a line through these points (drawn under everything else), if there is one. */
  river?: readonly (readonly [number, number])[];
}

export const placeOf = (realm: Realm, id: string): Place => {
  const p = realm.places.find((x) => x.id === id);
  if (!p) throw new Error(`no place ${id}`);
  return p;
};

/** A road given as its two ends, in either order. */
export type RoadKey = readonly [string, string];

const same = (r: Road, a: string, b: string) => (r.a === a && r.b === b) || (r.a === b && r.b === a);

export const roadBetween = (realm: Realm, a: string, b: string): Road | undefined => realm.roads.find((r) => same(r, a, b));

/** The places one road away, with the road's length; closed roads are left out. */
export function neighbours(realm: Realm, id: string, closed: readonly RoadKey[] = []): { id: string; length: number }[] {
  return realm.roads
    .filter((r) => (r.a === id || r.b === id) && !closed.some(([a, b]) => same(r, a, b)))
    .map((r) => ({ id: r.a === id ? r.b : r.a, length: r.length }));
}

/** How long a route takes; throws if two neighbouring places on it have no road. */
export function routeLength(realm: Realm, route: readonly string[]): number {
  let n = 0;
  for (let i = 1; i < route.length; i++) {
    const r = roadBetween(realm, route[i - 1]!, route[i]!);
    if (!r) throw new Error(`no road ${route[i - 1]} – ${route[i]}`);
    n += r.length;
  }
  return n;
}

/**
 * The quickest route from `from` to `to` (Dijkstra), undefined if there is none. Ties go to the route found first in
 * the order of `realm.roads`, so the answer is always the same.
 */
export function shortestRoute(realm: Realm, from: string, to: string, closed: readonly RoadKey[] = []): { route: string[]; length: number } | undefined {
  const dist = new Map<string, number>([[from, 0]]);
  const prev = new Map<string, string>();
  const done = new Set<string>();
  for (;;) {
    let here: string | undefined;
    for (const [id, d] of dist) if (!done.has(id) && (here === undefined || d < dist.get(here)!)) here = id;
    if (here === undefined) return undefined;
    if (here === to) break;
    done.add(here);
    for (const n of neighbours(realm, here, closed)) {
      const d = dist.get(here)! + n.length;
      if (!dist.has(n.id) || d < dist.get(n.id)!) {
        dist.set(n.id, d);
        prev.set(n.id, here);
      }
    }
  }
  const route = [to];
  while (route[0] !== from) route.unshift(prev.get(route[0]!)!);
  return { route, length: dist.get(to)! };
}

/** The route `from` → `to` the messengers take (the quickest); throws if there is none. */
export function routeOf(realm: Realm, from: string, to: string): string[] {
  const r = shortestRoute(realm, from, to);
  if (!r) throw new Error(`no route ${from} → ${to}`);
  return r.route;
}

/** Does the route pass this place (start and end included)? */
export const passes = (route: readonly string[], place: string): boolean => route.includes(place);

/** The route up to and including `place` (the whole route if it does not pass it). */
export const routeUntil = (route: readonly string[], place: string): string[] => {
  const i = route.indexOf(place);
  return i < 0 ? [...route] : route.slice(0, i + 1);
};

const dist = (p: Place, q: Place) => Math.hypot(q.x - p.x, q.y - p.y);

/** How long a route is on the drawing (not in days): the sum of the straight lines between its places. */
export function drawnLength(realm: Realm, route: readonly string[]): number {
  let n = 0;
  for (let i = 1; i < route.length; i++) n += dist(placeOf(realm, route[i - 1]!), placeOf(realm, route[i]!));
  return n;
}

/** Where a messenger is on the drawing after `s` units of drawn length along the route (clamped to its ends). */
export function pointAlong(realm: Realm, route: readonly string[], s: number): { x: number; y: number } {
  let rest = Math.max(0, s);
  for (let i = 1; i < route.length; i++) {
    const p = placeOf(realm, route[i - 1]!);
    const q = placeOf(realm, route[i]!);
    const d = dist(p, q);
    if (rest <= d) {
      const t = d === 0 ? 0 : rest / d;
      return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
    }
    rest -= d;
  }
  const last = placeOf(realm, route[route.length - 1]!);
  return { x: last.x, y: last.y };
}

// ------------------------------------------------------------------ the kingdom of King Balduin (S3, S5)

/**
 * King Balduin's kingdom: the Königsburg in the middle and twelve seats around it. West of the castle lies the
 * Dunkelwald (Kloster St. Gallus is beyond it), south the Tannenwald; in the east the Graue Fluss, crossed at the Furt
 * (on the way to Bertram) and the Brücke (on the way to Konrad). Roads in days.
 */
export const KINGDOM: Realm = {
  places: [
    { id: 'burg', name: 'Königsburg', kind: 'castle', x: 196, y: 150, lord: 'König Balduin' },
    { id: 'dunkelwald', name: 'Dunkelwald', kind: 'forest', x: 108, y: 150 },
    { id: 'tannenwald', name: 'Tannenwald', kind: 'forest', x: 196, y: 228 },
    { id: 'furt', name: 'Furt', kind: 'ford', x: 286, y: 112 },
    { id: 'bruecke', name: 'Brücke', kind: 'bridge', x: 282, y: 206 },
    { id: 'kloster', name: 'St. Gallus', kind: 'monastery', x: 28, y: 236 },
    { id: 'ried', name: 'Ried', kind: 'seat', x: 34, y: 96, lord: 'Graf von Ried' },
    { id: 'adelheid', name: 'Adelheid', kind: 'seat', x: 30, y: 168, lord: 'Fürstin Adelheid' },
    { id: 'friedrich', name: 'Friedrich', kind: 'seat', x: 104, y: 232, lord: 'Fürst Friedrich' },
    { id: 'leopold', name: 'Leopold', kind: 'seat', x: 64, y: 30, lord: 'Fürst Leopold' },
    { id: 'mathilde', name: 'Mathilde', kind: 'seat', x: 146, y: 56, lord: 'Fürstin Mathilde' },
    { id: 'albrecht', name: 'Albrecht', kind: 'seat', x: 236, y: 44, lord: 'Fürst Albrecht' },
    { id: 'bertram', name: 'Bertram', kind: 'seat', x: 352, y: 74, lord: 'Fürst Bertram' },
    { id: 'ruthard', name: 'Ruthard', kind: 'seat', x: 366, y: 150, lord: 'Graf Ruthard' },
    { id: 'konrad', name: 'Konrad', kind: 'seat', x: 350, y: 232, lord: 'Graf Konrad' },
    { id: 'kunigunde', name: 'Kunigunde', kind: 'seat', x: 150, y: 280, lord: 'Herzogin Kunigunde' },
    { id: 'ottokar', name: 'Ottokar', kind: 'seat', x: 250, y: 278, lord: 'Herzog Ottokar' },
    { id: 'walburga', name: 'Walburga', kind: 'seat', x: 62, y: 286, lord: 'Fürstin Walburga' },
  ],
  roads: [
    { a: 'burg', b: 'dunkelwald', length: 2 },
    { a: 'dunkelwald', b: 'ried', length: 1 },
    { a: 'dunkelwald', b: 'adelheid', length: 1 },
    { a: 'dunkelwald', b: 'friedrich', length: 2 },
    { a: 'dunkelwald', b: 'kloster', length: 2 },
    { a: 'burg', b: 'mathilde', length: 2 },
    { a: 'mathilde', b: 'leopold', length: 2 },
    { a: 'burg', b: 'albrecht', length: 2 },
    { a: 'albrecht', b: 'furt', length: 2 },
    { a: 'burg', b: 'furt', length: 2 },
    { a: 'furt', b: 'bertram', length: 1 },
    { a: 'bertram', b: 'ruthard', length: 1 },
    { a: 'ruthard', b: 'konrad', length: 2 },
    { a: 'burg', b: 'bruecke', length: 2 },
    { a: 'bruecke', b: 'konrad', length: 1 },
    { a: 'burg', b: 'tannenwald', length: 2 },
    { a: 'tannenwald', b: 'kunigunde', length: 1 },
    { a: 'tannenwald', b: 'ottokar', length: 1 },
    { a: 'kunigunde', b: 'walburga', length: 2 },
  ],
  river: [
    [300, 0],
    [292, 50],
    [286, 112],
    [290, 160],
    [282, 206],
    [272, 250],
    [284, 300],
  ],
};

/** The twelve seats of the kingdom, in the order of `KINGDOM.places`. */
export const SEATS: readonly string[] = KINGDOM.places.filter((p) => p.kind === 'seat').map((p) => p.id);
