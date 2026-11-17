import { describe, expect, it } from 'vitest';
import { CONTENT } from '../content/lessons.ts';
import { AppStorage, GAME_DATA_KEYS, MemoryKeyValue } from '../storage.ts';
import { AdventCalendar, DAY_TO_DOOR, DAYS, daysUntilStart, isDayOpen, openDays, parseDate, parseProgress, seasonYear, todayFrom, type CalendarDate } from './calendar.ts';
import type { Door } from './door.ts';
import { DOORS } from './doors/index.ts';

const d = (text: string) => parseDate(text)!;

/** A stand-in door, so the statuses can be checked while no real door is built. */
const TEST_DOOR: Door = {
  id: 'S13',
  title: 'Probetür',
  story: ['Es war einmal.'],
  steps: [{ kind: 'choice', title: 'Wahl', prompt: ['Welche?'], choices: [{ text: 'Diese', scene: ['Gut.'], next: true }] }],
  today: { question: 'Wo?', answers: [{ text: 'Hier', correct: true }, { text: 'Da', reply: 'Nein.' }, { text: 'Dort', reply: 'Nein.' }, { text: 'Nirgends', reply: 'Nein.' }] },
  resolution: ['So.'],
};

function setup(today: string) {
  const storage = new AppStorage(new MemoryKeyValue(), CONTENT);
  let now = d(today);
  const cal = new AdventCalendar(storage, () => now, { S13: TEST_DOOR });
  return { storage, cal, set: (t: string) => (now = d(t)) };
}

describe('which days are open', () => {
  it('in November none; on December d the days 1 to d; from Christmas until next November all', () => {
    expect(openDays(d('2026-11-16'))).toBe(0);
    expect(openDays(d('2026-11-30'))).toBe(0);
    expect(openDays(d('2026-12-01'))).toBe(1);
    expect(isDayOpen(5, d('2026-12-04'))).toBe(false);
    expect(isDayOpen(5, d('2026-12-05'))).toBe(true);
    expect(openDays(d('2026-12-24'))).toBe(24);
    expect(openDays(d('2026-12-31'))).toBe(24);
    expect(openDays(d('2027-01-06'))).toBe(24);
    expect(openDays(d('2027-10-31'))).toBe(24);
    expect(openDays(d('2027-11-01'))).toBe(0);
  });

  it('counts the days until December 1 in November', () => {
    expect(daysUntilStart(d('2026-11-16'))).toBe(15);
    expect(daysUntilStart(d('2026-11-30'))).toBe(1);
    expect(daysUntilStart(d('2026-12-01'))).toBe(0);
    expect(seasonYear(d('2027-03-01'))).toBe(2026);
  });
});

describe('the date override', () => {
  const clock = () => new Date(2026, 10, 16, 9, 30);
  it('reads ?heute=YYYY-MM-DD, then the env value, else the clock', () => {
    expect(todayFrom('?heute=2026-12-05', undefined, clock)()).toEqual<CalendarDate>({ year: 2026, month: 12, day: 5 });
    expect(todayFrom('', '2026-12-24', clock)()).toEqual({ year: 2026, month: 12, day: 24 });
    expect(todayFrom('?heute=2026-12-02', '2026-12-24', clock)()).toEqual({ year: 2026, month: 12, day: 2 });
    expect(todayFrom('', undefined, clock)()).toEqual({ year: 2026, month: 11, day: 16 });
  });
  it('ignores what is not a real date', () => {
    expect(parseDate('2026-12-32')).toBeUndefined();
    expect(parseDate('2026-02-30')).toBeUndefined();
    expect(parseDate('morgen')).toBeUndefined();
    expect(todayFrom('?heute=bald', undefined, () => new Date(2026, 11, 3))()).toEqual({ year: 2026, month: 12, day: 3 });
  });
});

describe('the calendar', () => {
  it('has 24 different doors, each one of the planned codes', () => {
    expect(DAYS).toBe(24);
    expect(new Set(DAY_TO_DOOR).size).toBe(24);
    for (const id of Object.keys(DOORS)) expect(DAY_TO_DOOR).toContain(id);
  });

  it('shows locked, open, building and finished doors', () => {
    const { cal, set } = setup('2026-11-20');
    expect(cal.days().every((e) => e.status === 'locked')).toBe(true);
    set('2026-12-02');
    const probe = DAY_TO_DOOR.indexOf('S13') + 1;
    expect(cal.day(probe)?.status).toBe('open');
    expect(cal.day(probe)?.door?.title).toBe('Probetür');
    const unbuilt = cal.days().find((e) => e.day <= 2 && !e.door);
    if (unbuilt) expect(unbuilt.status).toBe('building');
    expect(cal.day(3)?.status).toBe('locked');
    cal.finish('S13');
    cal.finish('S13');
    expect(cal.progress()).toEqual({ finished: ['S13'] });
    expect(cal.day(probe)?.status).toBe('finished');
  });

  it('keeps finished doors under "advent", which a progress reset clears', () => {
    expect(GAME_DATA_KEYS).toContain('advent');
    const { cal, storage } = setup('2026-12-24');
    cal.finish('S13');
    expect(storage.gameData('advent')).toEqual({ finished: ['S13'] });
    storage.resetProgress();
    expect(cal.progress()).toEqual({ finished: [] });
  });

  it('drops unknown or broken stored data', () => {
    expect(parseProgress({ finished: ['S13', 'X9', 3, 'S13'] })).toEqual({ finished: ['S13'] });
    expect(parseProgress('nonsense')).toEqual({ finished: [] });
  });
});

describe('the doors', () => {
  it('only the built doors play; every other open day says "wird noch gebaut"', () => {
    expect(Object.keys(DOORS)).toEqual(['G1']);
    const storage = new AppStorage(new MemoryKeyValue(), CONTENT);
    const cal = new AdventCalendar(storage, () => d('2026-12-24'));
    expect(cal.day(1)?.status).toBe('open');
    expect(cal.day(1)?.door?.title).toBe('Der Geldwechsler');
    expect(cal.days().filter((e) => e.day > 1).every((e) => e.status === 'building')).toBe(true);
  });
});
