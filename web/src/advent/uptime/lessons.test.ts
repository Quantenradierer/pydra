import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { UNLOCKS } from './catalog.ts';
import { start, tabsOf } from './cards.ts';
import { LESSON, clockRuns, lessonGo, lessonTick, lessonView } from './lessons.ts';
import { G, LESSONS, type Server, addTool, breakNow, byName, fail, finishJob, loadGame, newGame, orderServer, step } from './sim.ts';

const run = (secs: number) => {
  for (let i = 0; i < secs * 20; i++) step(0.05);
};
function calm() {
  newGame(0, 7);
  G.nextTrick = 1e9;
  G.unl = UNLOCKS.length;
  for (const s of G.servers) s.diskRate = 0;
  return G;
}
function rent(kind: Parameters<typeof orderServer>[0], loc: Parameters<typeof orderServer>[1]): Server {
  const s = orderServer(kind, loc, true);
  s.readyAt = 0;
  return s;
}
/** Plays the running lesson as the player would: reads, taps the card it points at until the fix is done, reads. */
function playLesson(): string[] {
  const seen: string[] = [];
  lessonTick();
  for (let i = 0; i < 30 && G.les; i++) {
    const v = lessonView()!;
    seen.push(v.n + ':' + (v.go ?? v.tap?.label ?? ''));
    expect(v.text).not.toMatch(/undefined|NaN/);
    if (v.go) {
      expect(clockRuns()).toBe(false); // reading: the time stands
      lessonGo();
    } else {
      const c = (tabsOf(v.tap!.sel).Jetzt ?? []).find((a) => a.label === v.tap!.label)!;
      expect(c).toBeTruthy();
      expect(start(c)).toBe(true);
      expect(clockRuns()).toBe(true); // the fix runs: so does the time
      finishJob();
      lessonTick();
    }
  }
  expect(G.les).toBeNull();
  return seen;
}

beforeEach(() => {
  LESSONS.on = true;
});
afterEach(() => {
  LESSONS.on = false;
});

describe('first-time lessons', () => {
  /** How each trouble is set off in a calm game, and whether its lesson guides a fix. */
  const cases: [string, () => void, boolean][] = [
    ['disk', () => { byName('keller')!.logs = 200; run(0.1); }, true],
    ['leak', () => { byName('keller')!.leak = 90; run(0.1); }, true],
    ['overload', () => fail(byName('keller')!, 'overload', false), true],
    ['update', () => fail(byName('keller')!, 'update', false), true],
    ['ssh', () => breakNow('ssh', 'keller'), true],
    ['miner', () => { const k = byName('keller')!; k.comp = true; k.minerAt = 0; run(0.1); }, true],
    ['cve', () => { breakNow('cve'); run(1.5); }, true],
    ['flood', () => breakNow('flood', 'keller'), false],
    ['spike', () => breakNow('spike'), false],
    ['deaddisk', () => breakNow('dead', 'keller'), true],
    ['host', () => { rent('cx22', 'fsn'); breakNow('dead', G.servers[1]!.name); }, false],
    ['home', () => breakNow('dc', undefined, 'home'), false],
    ['dc', () => { rent('cx22', 'fsn'); breakNow('dc', undefined, 'fsn'); }, false],
    ['cfdown', () => { G.saas.cf = true; breakNow('cfdown'); }, true],
    ['tsdown', () => { G.ts = true; breakNow('tsdown'); }, false],
    ['maint', () => { G.dbManaged = true; breakNow('maint'); }, false],
    ['migr', () => breakNow('migr'), true],
    ['ddos', () => breakNow('ddos'), false],
    ['cert', () => { G.stage = 1; G.tls = 'bought'; G.certAt = G.t + 0.01; run(0.1); }, true],
    ['failover', () => {
      const r = rent('cx22', 'fsn');
      addTool(r, 'pgrep');
      G.seen.push('overload');
      const k = byName('keller')!;
      fail(k, 'overload', false);
      k.aware = true;
      run(0.1);
    }, true],
  ];
  for (const [k, set, fixes] of cases) {
    it(k + ': the first time a lesson, then never again', () => {
      calm();
      set();
      expect(G.les?.k).toBe(k);
      const steps = playLesson();
      expect(steps.length).toBe(fixes ? 3 : 2);
      expect(steps[0]).toBe('1:Weiter');
      expect(steps.at(-1)).toMatch(/:Verstanden$/);
      expect(G.seen).toContain(k);
      // the same trouble again: no lesson
      G.les = null;
      for (const s of G.servers) s.fail = null;
      G.hacker = null;
      G.spike = G.ddos = G.dc = null;
      set();
      expect((G as { les: { k: string } | null }).les?.k === k).toBe(false);
    });
  }

  it('a bad release: the lesson tells it, rolling back is the fix', () => {
    calm();
    G.stage = 1;
    for (let i = 0; i < 400 && !G.les; i++) {
      G.nextRel = 0;
      G.rel = null;
      run(0.05);
    }
    expect(G.les?.k).toBe('rel');
    expect(playLesson()[1]).toMatch(/zurückrollen/);
    expect(G.rel).toBeNull();
  });

  it('every lesson reads without gaps', () => {
    calm();
    const s = byName('keller')!;
    for (const k in LESSON) {
      const D = LESSON[k]!;
      const L = { k, n: 0, s: s.name, loc: s.loc, x: 'OpenSSH' };
      for (const t of [D.what(L, s), D.prevent(L, s), D.fix?.t(L, s) ?? '']) expect(t).not.toMatch(/undefined|NaN|\?\?/);
    }
  });

  it('while a lesson runs nothing else breaks, nobody goes bankrupt, and the time stands until the player reads on', () => {
    calm();
    G.nextTrick = 0;
    breakNow('spike');
    lessonTick();
    expect(G.les?.k).toBe('spike');
    expect(clockRuns()).toBe(false);
    const k = byName('keller')!;
    k.leakRate = 3;
    k.diskRate = 5;
    G.money = -500;
    const inc = G.stats.incidents;
    run(60); // (as if the clock ran: e.g. a long job)
    expect(G.over).toBe(false);
    expect(G.stats.incidents).toBe(inc);
    expect(k.fail).toBeNull();
    expect(G.hacker).toBeNull();
    expect(G.les?.k).toBe('spike');
    lessonGo();
    lessonGo();
    expect(G.les).toBeNull();
    expect(G.nextTrick).toBeGreaterThanOrEqual(G.t + 21); // a breather after it
  });

  it('two lessons from one trouble come one after the other; one already done is dropped', () => {
    calm();
    const r = rent('cx22', 'fsn');
    addTool(r, 'pgrep');
    breakNow('dead', 'keller'); // the database's disk dies: the dead-disk lesson, its fix starts with the failover
    run(0.1);
    expect(G.les?.k).toBe('deaddisk');
    const steps = playLesson();
    expect(steps.some((x) => x.includes('Failover'))).toBe(true);
    expect(G.seen).toEqual(expect.arrayContaining(['deaddisk', 'failover']));
    lessonTick();
    expect(G.les).toBeNull();
  });

  it('seen lessons and a running one are saved; an old save without them has seen nothing', () => {
    calm();
    breakNow('spike');
    lessonTick();
    G.seen.push('disk');
    const raw = JSON.parse(JSON.stringify(G));
    expect(loadGame(raw)!.seen).toEqual(['disk']);
    expect(G.les?.k).toBe('spike');
    const old = JSON.parse(JSON.stringify(G));
    delete old.seen;
    delete old.les;
    delete old.lesQ;
    const g = loadGame(old)!;
    expect(g.seen).toEqual([]);
    expect(g.les).toBeNull();
    expect(g.lesQ).toEqual([]);
  });

  it('bots and tests play without lessons unless turned on', () => {
    LESSONS.on = false;
    calm();
    breakNow('spike');
    expect(G.les).toBeNull();
  });
});
