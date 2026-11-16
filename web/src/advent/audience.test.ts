import { describe, expect, it } from 'vitest';
import { audience, BIG_GLASS, BOW, byId, clockText, DAY, GERBRAND_MINUTES, gerbrandYear, hallAt, outcome, PETITIONERS, SLICES, thursdays, type Rule } from './audience.ts';

const slice = (minutes: number): Rule => ({ kind: 'slice', minutes });
const at = (t: number | undefined) => (t === undefined ? '–' : clockText(t));

describe('the petitioners', () => {
  it('are the doc’s twenty, Gerbrand first with more than a whole day', () => {
    expect(PETITIONERS).toHaveLength(20);
    expect(PETITIONERS.map((p) => p.minutes).slice(1)).toEqual([10, 2, 8, 5, 40, 6, 12, 90, 7, 15, 3, 60, 4, 20, 9, 120, 5, 8, 25]);
    expect(PETITIONERS[0]!.id).toBe('gerbrand');
    expect(GERBRAND_MINUTES).toBeGreaterThan(DAY);
    expect(BOW).toBe(2);
  });
});

describe('the doc’s table (Schritt 3)', () => {
  // Sanduhr | fertig | Junge fertig um | Witwe fertig um | Zeit fürs Verbeugen
  const TABLE: [number, number, string, string, number][] = [
    [1, 13, '9:09', '15:27', 400],
    [5, 17, '8:18', '10:28', 178],
    [15, 18, '8:33', '8:29', 86],
    [30, 18, '8:48', '8:44', 60],
    [120, 18, '10:18', '10:14', 40],
  ];
  it.each(TABLE)('hourglass %i minutes: %i done, boy %s, widow %s, %i minutes bowing', (minutes, done, junge, witwe, bowing) => {
    const o = outcome(audience(slice(minutes)));
    expect(o.done).toBe(done);
    expect(at(o.junge)).toBe(junge);
    expect(at(o.witwe)).toBe(witwe);
    expect(o.bowing).toBe(bowing);
  });

  it('no hourglass: Gerbrand talks all day, 0 of 20, everybody goes home', () => {
    const day = audience({ kind: 'line' });
    expect(outcome(day).done).toBe(0);
    expect(day.turns).toHaveLength(1);
    expect(day.turns[0]!.who).toBe('gerbrand');
    expect(day.turns[0]!.end).toBe(DAY);
    expect(day.home).toHaveLength(20);
  });

  it('on the slider the goal is reached exactly from 15 to 40 minutes', () => {
    const met = SLICES.filter((m) => outcome(audience(slice(m))).met);
    expect(met).toEqual([15, 20, 25, 30, 35, 40]);
    expect(SLICES[0]).toBe(1);
    expect(SLICES.at(-1)).toBe(120);
  });

  it('with every single minute it would also work at 13 and 41 (why the slider goes in steps of five)', () => {
    const met = Array.from({ length: 120 }, (_, i) => i + 1).filter((m) => outcome(audience(slice(m))).met);
    expect(met).toEqual([13, ...Array.from({ length: 27 }, (_, i) => 15 + i)]);
  });

  it('who is left at the bell: Gerbrand and the Kaufmann for every glass that works', () => {
    for (const m of [15, 20, 25, 30, 35, 40]) expect(audience(slice(m)).home.sort()).toEqual(['gerbrand', 'kaufmann']);
  });
});

describe('the other rules (Schritt 2)', () => {
  it('the most important first: Graf Eberhard, then Gerbrand, and nobody else', () => {
    const day = audience({ kind: 'rank' });
    expect(day.start.slice(0, 2)).toEqual(['graf', 'gerbrand']);
    expect(Object.keys(day.finished)).toEqual(['graf']);
    expect(at(day.finished.graf)).toBe('8:42');
  });

  it('the shortest first: everybody says "nur ganz kurz", the order stays, 0 of 20', () => {
    const day = audience({ kind: 'shortest' });
    expect(day.start).toEqual(PETITIONERS.map((p) => p.id));
    expect(outcome(day).done).toBe(0);
  });

  it('one sentence each: half go home, the ones with hard matters; done by 9', () => {
    const day = audience({ kind: 'sentence' });
    expect(Object.keys(day.finished)).toHaveLength(10);
    expect(day.home).toHaveLength(10);
    for (const id of day.home) expect(byId(id).minutes).toBeGreaterThanOrEqual(10);
    for (const id of Object.keys(day.finished)) expect(byId(id).minutes).toBeLessThan(10);
    expect(day.home).toContain('witwe');
    expect(day.home).toContain('graf');
    expect(at(day.end)).toBe('9:00');
  });

  it('the big hourglass from the treasury: 18 done, but the widow waits until 10:14', () => {
    const day = audience(slice(BIG_GLASS));
    expect(day.turns[0]).toMatchObject({ who: 'gerbrand', end: BIG_GLASS + BOW, done: false });
    expect(day.turns.at(-1)!.end).toBeLessThanOrEqual(DAY);
    expect(outcome(day)).toMatchObject({ done: 18, met: false });
  });
});

describe('the hall minute by minute', () => {
  it('Gerbrand bows, speaks while the sand runs, goes to the back; the widow is next', () => {
    const day = audience(slice(15));
    expect(hallAt(day, 0).speaker).toMatchObject({ who: 'gerbrand', phase: 'forward', rest: GERBRAND_MINUTES, sand: 0 });
    expect(hallAt(day, 8.5).speaker).toMatchObject({ who: 'gerbrand', phase: 'speak', rest: GERBRAND_MINUTES - 7.5, sand: 0.5 });
    expect(hallAt(day, 16.5).speaker).toMatchObject({ phase: 'back', sand: 1 });
    const later = hallAt(day, 17);
    expect(later.speaker?.who).toBe('witwe');
    expect(later.line.at(-1)).toBe('gerbrand');
    expect(later.rest.gerbrand).toBe(GERBRAND_MINUTES - 15);
    const w = hallAt(day, 29);
    expect(w.right.map((r) => r.who)).toEqual(['witwe']);
  });

  it('at the bell the line goes out through the left door', () => {
    const day = audience({ kind: 'line' });
    const end = hallAt(day, DAY);
    expect(end.over).toBe(true);
    expect(end.left).toHaveLength(20);
    expect(end.line).toEqual([]);
    expect(hallAt(day, 300).line).toHaveLength(19);
  });

  it('nobody steps forward who cannot bow before the bell', () => {
    for (const m of SLICES) for (const t of audience(slice(m)).turns) expect(t.end).toBeLessThanOrEqual(DAY);
  });
});

describe('Neue Lage: Gerbrand goes on every Thursday', () => {
  it('a big piece each week, done after a few weeks, and the others still get through', () => {
    const weeks = thursdays(15);
    expect(weeks.at(-1)!.rest).toBe(0);
    expect(weeks.reduce((s, w) => s + w.spoke, 0)).toBe(GERBRAND_MINUTES);
    for (const w of weeks.slice(0, -1)) expect(w.spoke).toBeGreaterThanOrEqual(60);
    expect(weeks.length).toBeLessThanOrEqual(8);
    expect(gerbrandYear(0)).toBe(1);
    expect(gerbrandYear(GERBRAND_MINUTES)).toBe(10);
  });
});
