import { describe, expect, it } from 'vitest';
import { CONTENT } from '../content/lessons.ts';
import { AppStorage, GAME_DATA_KEYS, MemoryKeyValue } from '../storage.ts';
import { AdventCalendar, DAY_TO_DOOR, DAYS, daysUntilStart, isDayOpen, openDays, parseDate, parseProgress, seasonYear, todayFrom, type CalendarDate } from './calendar.ts';
import { DOORS } from './doors/index.ts';

const d = (text: string) => parseDate(text)!;

function setup(today: string) {
  const storage = new AppStorage(new MemoryKeyValue(), CONTENT);
  let now = d(today);
  const cal = new AdventCalendar(storage, () => now);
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

  it('keeps map days and timeline days apart, and S5 after S3', () => {
    const day = (id: string) => DAY_TO_DOOR.indexOf(id) + 1;
    const apart = (ids: string[]) => {
      const days = ids.map(day).sort((a, b) => a - b);
      for (let i = 1; i < days.length; i++) expect(days[i]! - days[i - 1]!).toBeGreaterThan(1);
    };
    apart(['S3', 'S5', 'T6']);
    apart(['C1', 'C2']);
    expect(day('S5')).toBeGreaterThan(day('S3'));
  });

  it('shows locked, open, building and finished doors', () => {
    const { cal, set } = setup('2026-11-20');
    expect(cal.days().every((e) => e.status === 'locked')).toBe(true);
    set('2026-12-02');
    const t4 = DAY_TO_DOOR.indexOf('T4') + 1;
    expect(cal.day(t4)?.status).toBe('open');
    expect(cal.day(t4)?.door?.title).toBe('Das Gold des Drachen');
    const unbuilt = cal.days().find((e) => e.day <= 2 && !e.door);
    if (unbuilt) expect(unbuilt.status).toBe('building');
    expect(cal.day(3)?.status).toBe('locked');
    cal.finish('T4');
    cal.finish('T4');
    expect(cal.progress()).toEqual({ finished: ['T4'] });
    expect(cal.day(t4)?.status).toBe('finished');
  });

  it('keeps finished doors under "advent", which a progress reset clears', () => {
    expect(GAME_DATA_KEYS).toContain('advent');
    const { cal, storage } = setup('2026-12-24');
    cal.finish('T4');
    expect(storage.gameData('advent')).toEqual({ finished: ['T4'] });
    storage.resetProgress();
    expect(cal.progress()).toEqual({ finished: [] });
  });

  it('drops unknown or broken stored data', () => {
    expect(parseProgress({ finished: ['T4', 'X9', 3, 'T4'] })).toEqual({ finished: ['T4'] });
    expect(parseProgress('nonsense')).toEqual({ finished: [] });
  });
});

describe('the doors', () => {
  it('each has a story, steps, a today-question with exactly one right answer of four, and an Auflösung', () => {
    for (const door of Object.values(DOORS)) {
      expect(door.story.length).toBeGreaterThan(0);
      expect(door.steps.length).toBeGreaterThan(0);
      expect(door.today.answers).toHaveLength(4);
      expect(door.today.answers.filter((a) => a.correct)).toHaveLength(1);
      for (const a of door.today.answers) if (!a.correct) expect(a.reply, a.text).toBeTruthy();
      expect(door.resolution.length).toBeGreaterThan(0);
      for (const step of door.steps) {
        if (step.kind === 'choice') expect(step.choices.some((c) => c.next), step.title).toBe(true);
        if (step.help) expect(step.help).toHaveLength(3);
      }
    }
  });

  it('T4: the estimate step offers 20, 1000, 2000 and 10.000 tries, and every estimate leads on to the game', () => {
    const step = DOORS.T4!.steps[2]!;
    expect(step.kind).toBe('choice');
    if (step.kind === 'choice') {
      expect(step.choices.map((c) => c.text)).toEqual(['20', '1000', '2000', '10.000']);
      expect(step.choices.every((c) => c.next)).toBe(true);
    }
  });
});
