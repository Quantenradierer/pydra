import { afterEach, describe, expect, it } from 'vitest';
import { UNLOCKS } from './catalog.ts';
import { findCard, startOrQueue, tabsOf } from './cards.ts';
import { clockRuns, lessonGo, lessonTick, lessonView } from './lessons.ts';
import { G, LESSONS, QMAX, breakNow, byName, has, loadGame, newGame, orderServer, queueFront, runNow, step, unqueue } from './sim.ts';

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
const card = (sel: string, prefix: string) => findCard(sel, prefix)!;
/** The Keller's disk is full and the admin knows it: „Jetzt“ offers „Logs löschen“. */
function fullDisk() {
  const k = byName('keller')!;
  k.logs = 200;
  run(0.1);
  k.aware = true;
  k.causeKnown = true;
}
const names = () => G.q.map((j) => j.jl);

afterEach(() => {
  LESSONS.on = false;
});

describe('the job queue', () => {
  it('jobs tapped while the admin is busy wait and then run one after another', () => {
    calm();
    expect(startOrQueue(card('keller', 'logrotate'), 'keller')).toBe('run');
    expect(startOrQueue(card('keller', 'systemd'), 'keller')).toBe(1);
    expect(G.busy?.label).toMatch(/logrotate/);
    // the same job cannot wait twice
    expect(startOrQueue(card('keller', 'systemd'), 'keller')).toBe('');
    run(30);
    expect(has(byName('keller'), 'logrotate')).toBe(true);
    expect(has(byName('keller'), 'sysd')).toBe(true);
    expect(G.q).toEqual([]);
  });

  it('a „Jetzt“ job goes before the normal ones; ↑ moves a job to the front, ✕ takes it out; the queue has a limit', () => {
    calm();
    G.money = 5000;
    startOrQueue(card('keller', 'logrotate'), 'keller');
    startOrQueue(card('keller', 'systemd'), 'keller');
    startOrQueue(card('net', 'Werbung'), 'net');
    fullDisk();
    const hot = (tabsOf('keller').Jetzt ?? []).find((a) => a.hot && a.act)!;
    expect(hot).toBeTruthy();
    expect(startOrQueue(hot, 'keller')).toBe(1);
    expect(names()[0]).toBe(hot.jl ?? hot.label);
    queueFront(2);
    expect(names()[0]).toBe('Werbung');
    unqueue(0);
    expect(names()).not.toContain('Werbung');
    while (G.q.length < QMAX) G.q.push({ ...G.q[G.q.length - 1]!, label: 'x' + G.q.length });
    expect(startOrQueue(card('net', 'Werbung'), 'net')).toBe('');
  });

  it('a job is paid when it starts; one that has become too dear is dropped with a message', () => {
    calm();
    G.money = 500;
    startOrQueue(card('keller', 'logrotate'), 'keller');
    expect(startOrQueue(card('net', 'Werbung'), 'net')).toBe(1);
    const m = G.money;
    run(0.1);
    expect(G.money).toBeGreaterThan(m - 5); // nothing paid while it waits
    G.money = 10;
    run(30);
    expect(G.ads).toBe(0);
    expect(G.log.some((l) => /„Werbung“ fällt weg: zu wenig Geld/.test(l))).toBe(true);
  });

  it('a job whose target is gone or whose trouble is fixed is dropped, not run', () => {
    calm();
    const s = orderServer('cx22', 'fsn', true);
    s.readyAt = 0;
    startOrQueue(card('keller', 'logrotate'), 'keller');
    startOrQueue(card(s.name, 'fail2ban'), s.name);
    fullDisk();
    const hot = (tabsOf('keller').Jetzt ?? []).find((a) => a.hot && a.act)!;
    startOrQueue(hot, 'keller');
    // fixed by other means, the server cancelled
    runNow(hot.act!);
    G.servers = G.servers.filter((x) => x !== s);
    run(30);
    expect(G.log.some((l) => /fällt weg: nicht mehr nötig/.test(l))).toBe(true);
    expect(G.log.some((l) => /fällt weg: den Server .* gibt es nicht mehr/.test(l))).toBe(true);
    expect(G.busy).toBeNull();
  });

  it('the queue is saved; an old save loads with an empty queue', () => {
    calm();
    startOrQueue(card('keller', 'logrotate'), 'keller');
    startOrQueue(card('keller', 'systemd'), 'keller');
    const raw = JSON.parse(JSON.stringify(G));
    expect(loadGame(raw)!.q.map((j) => j.act.id)).toEqual([raw.q[0].act.id]);
    run(30);
    expect(has(byName('keller'), 'sysd')).toBe(true);
    const old = JSON.parse(JSON.stringify(G));
    delete old.q;
    expect(loadGame(old)!.q).toEqual([]);
  });

  it('a lesson’s fix goes first and does not get stuck behind the queue; the rest waits for the lesson', () => {
    calm();
    LESSONS.on = true;
    G.money = 5000;
    startOrQueue(card('keller', 'logrotate'), 'keller');
    startOrQueue(card('keller', 'systemd'), 'keller');
    startOrQueue(card('net', 'Werbung'), 'net');
    breakNow('ssh', 'keller');
    lessonTick();
    expect(G.les?.k).toBe('ssh');
    lessonGo();
    const v = lessonView()!;
    expect(v.tap).toBeTruthy();
    const fix = (tabsOf(v.tap!.sel).Jetzt ?? []).find((a) => a.label === v.tap!.label)!;
    expect(startOrQueue(fix, v.tap!.sel, true)).toBe(1);
    for (let i = 0; i < 400 && G.les?.n === 1; i++) {
      if (clockRuns()) step(0.05);
      lessonTick();
    }
    // the fix ran right after the job already running; the other jobs still wait
    expect(G.hacker).toBeNull();
    expect(G.les?.n).toBe(2);
    expect(names()).toEqual(['systemd', 'Werbung'].map((p) => G.q.find((j) => j.jl.startsWith(p))?.jl ?? p));
    expect(G.q.length).toBe(2);
    lessonGo();
    run(40);
    expect(G.q).toEqual([]);
    expect(G.ads).toBe(1);
  });
});
