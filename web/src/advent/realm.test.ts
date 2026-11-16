import { describe, expect, it } from 'vitest';
import { drawnLength, KINGDOM, neighbours, passes, pointAlong, roadBetween, routeLength, routeOf, routeUntil, SEATS, shortestRoute, type Realm } from './realm.ts';

/** T6's section between castle and monastery, as in the doc (hours), to show that a door can bring its own realm. */
const T6: Realm = {
  places: ['Burg', 'Dorf', 'Mühle', 'Heide', 'Furt', 'Sumpf', 'Eichenhof', 'Wegkreuz', 'Galgenberg', 'Kloster'].map((name, i) => ({
    id: name,
    name,
    kind: 'village',
    x: i * 40,
    y: (i % 3) * 50,
  })),
  roads: (
    [
      ['Burg', 'Dorf', 1],
      ['Burg', 'Mühle', 3],
      ['Burg', 'Heide', 4],
      ['Dorf', 'Furt', 3],
      ['Dorf', 'Sumpf', 2],
      ['Mühle', 'Furt', 2],
      ['Mühle', 'Eichenhof', 2],
      ['Heide', 'Eichenhof', 3],
      ['Heide', 'Galgenberg', 6],
      ['Furt', 'Wegkreuz', 3],
      ['Sumpf', 'Kloster', 10],
      ['Eichenhof', 'Wegkreuz', 4],
      ['Eichenhof', 'Galgenberg', 3],
      ['Wegkreuz', 'Kloster', 3],
      ['Galgenberg', 'Kloster', 4],
    ] as const
  ).map(([a, b, length]) => ({ a, b, length })),
};

describe('Karte des Reiches', () => {
  it('has the Königsburg, twelve seats, the Furt and the Brücke on the Graue Fluss, the forests and St. Gallus', () => {
    expect(SEATS).toHaveLength(12);
    const kinds = KINGDOM.places.map((p) => p.kind);
    expect(kinds.filter((k) => k === 'castle')).toHaveLength(1);
    for (const k of ['ford', 'bridge', 'forest', 'monastery'] as const) expect(kinds).toContain(k);
    expect(new Set(KINGDOM.places.map((p) => p.id)).size).toBe(KINGDOM.places.length);
    // Every road joins two known places, and every place is reachable from the castle.
    for (const r of KINGDOM.roads) for (const id of [r.a, r.b]) expect(KINGDOM.places.some((p) => p.id === id)).toBe(true);
    for (const p of KINGDOM.places) expect(shortestRoute(KINGDOM, 'burg', p.id)).toBeDefined();
  });

  it('the river runs through the Furt and the Brücke', () => {
    for (const id of ['furt', 'bruecke']) {
      const p = KINGDOM.places.find((x) => x.id === id)!;
      expect(KINGDOM.river!.some(([x, y]) => x === p.x && y === p.y)).toBe(true);
    }
  });

  it('finds the quickest route, and another one when a road is closed', () => {
    expect(routeOf(KINGDOM, 'bertram', 'burg')).toEqual(['bertram', 'furt', 'burg']);
    expect(routeOf(KINGDOM, 'ruthard', 'burg')).toEqual(['ruthard', 'bertram', 'furt', 'burg']);
    expect(routeOf(KINGDOM, 'konrad', 'burg')).toEqual(['konrad', 'bruecke', 'burg']);
    expect(shortestRoute(KINGDOM, 'bertram', 'burg', [['furt', 'bertram']])!.route).toEqual(['bertram', 'ruthard', 'konrad', 'bruecke', 'burg']);
    expect(shortestRoute(KINGDOM, 'ried', 'burg', [['ried', 'dunkelwald']])).toBeUndefined();
    expect(neighbours(KINGDOM, 'furt').map((n) => n.id).sort()).toEqual(['albrecht', 'bertram', 'burg']);
  });

  it('T6 can bring its own section: Lutz’s 13 hours, the quickest 10, and 12 with Wegkreuz – Kloster flooded', () => {
    expect(routeLength(T6, ['Burg', 'Dorf', 'Sumpf', 'Kloster'])).toBe(13);
    expect(shortestRoute(T6, 'Burg', 'Kloster')).toEqual({ route: ['Burg', 'Dorf', 'Furt', 'Wegkreuz', 'Kloster'], length: 10 });
    expect(shortestRoute(T6, 'Burg', 'Kloster', [['Kloster', 'Wegkreuz']])).toEqual({ route: ['Burg', 'Mühle', 'Eichenhof', 'Galgenberg', 'Kloster'], length: 12 });
  });

  it('cuts a route at a place and says whether it passes it', () => {
    const r = routeOf(KINGDOM, 'adelheid', 'burg');
    expect(passes(r, 'dunkelwald')).toBe(true);
    expect(routeUntil(r, 'dunkelwald')).toEqual(['adelheid', 'dunkelwald']);
    expect(routeUntil(r, 'furt')).toEqual(r);
    expect(roadBetween(KINGDOM, 'burg', 'furt')).toEqual(roadBetween(KINGDOM, 'furt', 'burg'));
  });

  it('places a messenger along the drawn route', () => {
    const route = ['bertram', 'furt', 'burg'];
    const len = drawnLength(KINGDOM, route);
    expect(pointAlong(KINGDOM, route, 0)).toEqual({ x: 352, y: 74 });
    expect(pointAlong(KINGDOM, route, len + 10)).toEqual({ x: 196, y: 150 });
    const furt = Math.hypot(352 - 286, 112 - 74);
    const at = pointAlong(KINGDOM, route, furt);
    expect(at.x).toBeCloseTo(286);
    expect(at.y).toBeCloseTo(112);
  });
});
