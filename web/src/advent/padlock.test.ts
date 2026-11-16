import { describe, expect, it } from 'vitest';
import { BURGLARY, firstMishap, giftPlan, giftRoute, GIFTS, newBasket, readSoFar, robberOn, routeToCastle, simulate, STRATEGIES, tryBasket, type Month } from './padlock.ts';
import { SEATS } from './realm.ts';

/** The board after each month: how many reports the enemy has read so far. */
const board = (months: Month[]) => months.map((_, i) => readSoFar(months.slice(0, i + 1)).length);

describe('S3: six months of reports', () => {
  it('three robbers: the Dunkelwald and the Tannenwald on three seats’ way each, the Furt on Bertram’s and Ruthard’s', () => {
    const on = (r: string) => SEATS.filter((s) => robberOn(routeToCastle(s)) === r).sort();
    expect(on('dunkelwald')).toEqual(['adelheid', 'friedrich', 'ried']);
    expect(on('tannenwald')).toEqual(['kunigunde', 'ottokar', 'walburga']);
    expect(on('furt')).toEqual(['bertram', 'ruthard']);
    // Every month twelve chests set out.
    for (const s of STRATEGIES) for (const m of simulate(s)) expect(m.phases.at(-1)!.trips.filter((t) => t.cargo === 'chest')).toHaveLength(12);
  });

  it('one lock for all: three good months, then the key from Ried opens every chest he catches, whoever sent it', () => {
    const months = simulate('shared');
    expect(board(months)).toEqual([0, 0, 0, 1, 4, 7]);
    const thief = months[BURGLARY]!.phases[0]!.trips[0]!;
    expect(thief).toMatchObject({ walker: 'thief', cargo: 'key', route: ['ried', 'dunkelwald'] });
    expect(months[BURGLARY]!.sacks.dunkelwald.some((l) => l.kind === 'key')).toBe(true);
    // Robbed chests stay shut before the burglary.
    for (const m of months.slice(0, BURGLARY)) for (const r of Object.values(m.sacks).flat()) expect(r.read).toBeUndefined();
    expect(new Set(readSoFar(months).map((r) => r.seat))).toEqual(new Set(['ried', 'adelheid', 'friedrich']));
    expect(firstMishap('shared')).toMatchObject({ month: BURGLARY, phase: 0, trip: 0 });
  });

  it('own locks: the spy at the Furt copies Bertram’s key on its way out and reads every chest of Bertram he stops', () => {
    const months = simulate('own');
    const out = months[0]!.phases[0]!.trips;
    expect(out.every((t) => t.cargo === 'key')).toBe(true);
    expect(out.find((t) => t.seat === 'bertram')!.stop).toEqual({ at: 'furt', outcome: 'copied' });
    expect(months[0]!.sacks.furt).toEqual([{ kind: 'wax', of: 'bertram', month: 0 }]);
    const read = readSoFar(months);
    expect(read.filter((r) => r.by === 'furt').map((r) => r.seat)).toEqual(['bertram', 'bertram', 'bertram']);
    // The key stolen in Ried only opens Ried's chest now.
    expect(read.filter((r) => r.by === 'dunkelwald').map((r) => r.seat)).toEqual(['ried']);
    expect(board(months)).toEqual([0, 0, 1, 1, 2, 4]);
    expect(firstMishap('own')).toMatchObject({ month: 0, phase: 0 });
  });

  it('armed men: most robbers are driven off, but two chests are opened all the same', () => {
    const months = simulate('escort');
    expect(readSoFar(months)).toHaveLength(2);
    const trips = months.flatMap((m) => m.phases.flatMap((p) => p.trips));
    expect(trips.filter((t) => t.stop?.outcome === 'driven-off').length).toBeGreaterThan(5);
    expect(firstMishap('escort')!.month).toBeGreaterThan(BURGLARY);
  });

  it('snap locks: a basket of open locks is taken and replaced, the thieves of Ried find no key, and nothing is read', () => {
    const months = simulate('snap');
    expect(board(months)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(months[0]!.phases[0]!.trips.every((t) => t.cargo === 'basket')).toBe(true);
    expect(months[0]!.sacks.dunkelwald[0]).toEqual({ kind: 'basket', of: 'adelheid', month: 0 });
    expect(months[0]!.phases[1]!.trips).toMatchObject([{ seat: 'adelheid', cargo: 'basket' }]);
    expect(Object.values(months.at(-1)!.sacks).flat().some((l) => l.kind === 'key' || l.kind === 'wax')).toBe(false);
    expect(Object.values(months.at(-1)!.sacks).flat().filter((l) => l.kind === 'chest').length).toBeGreaterThan(0);
    expect(firstMishap('snap')).toBeUndefined();
  });

  it('only the snap locks keep the board at 0', () => {
    for (const s of STRATEGIES) expect(readSoFar(simulate(s)).length === 0).toBe(s === 'snap');
  });
});

describe('S3: the robber’s basket', () => {
  it('holding a lock to the chest and pressing one shut open nothing; then he throws the basket away', () => {
    let b = newBasket(6);
    b = tryBasket(b, 'hold');
    expect(b).toMatchObject({ chestOpen: false, open: 6, thrown: false });
    b = tryBasket(b, 'search');
    expect(b.thrown).toBe(false);
    b = tryBasket(b, 'press');
    expect(b).toMatchObject({ chestOpen: false, open: 5, shut: 1, thrown: true });
    expect(tryBasket(b, 'press')).toBe(b);
  });
});

describe('S3: Albrecht’s gift for Bertram', () => {
  it('the way goes over the Furt', () => {
    expect(giftRoute()).toEqual(['albrecht', 'furt', 'bertram']);
  });

  it('only a lock of Bertram keeps it secret: first his basket to Albrecht, then the chest to him', () => {
    const plans = Object.fromEntries(GIFTS.map((g) => [g, giftPlan(g)]));
    expect(GIFTS.filter((g) => plans[g]!.secret)).toEqual(['bertram']);
    expect(plans.bertram!.phases.map((p) => p.trips[0]!.cargo)).toEqual(['basket', 'chest']);
    expect(plans.bertram!.phases[0]!.trips[0]!.route).toEqual(['bertram', 'furt', 'albrecht']);
    expect(plans.bertram!.openedBy).toBe('bertram');
    expect(plans.king!.openedBy).toBe('king');
    expect(plans.king!.phases.at(-1)!.trips[0]!.route.at(-1)).toBe('burg');
    expect(plans.albrecht!.openedBy).toBeUndefined();
    expect(plans.key!.copied).toBe(true);
    expect(plans.key!.phases[0]!.trips[0]).toMatchObject({ cargo: 'key', stop: { at: 'furt', outcome: 'copied' } });
  });
});
