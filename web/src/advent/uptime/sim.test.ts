import { describe, expect, it } from 'vitest';
import { findCard, start, tabsOf } from './cards.ts';
import { businessHTML, valuesHTML } from './explain.ts';
import { goodBot, passiveBot, runArc } from './bot.ts';
import { WHAT } from './glossary.ts';
import { UNLOCKS } from './catalog.ts';
import {
  G, type Game, type Server, breakNow, byName, capacity, conns, cpUp, dbF, has, loadGame, market, newGame, nodes, orderServer, route, runNow, step, usFast,
} from './sim.ts';

/** A fresh game where nothing breaks by itself (the scheduler is pushed far away), everything of the soft start open. */
function calm(prod = 0) {
  newGame(prod, 7);
  G.nextTrick = 1e9;
  G.unl = UNLOCKS.length;
  return G;
}
const run = (secs: number) => {
  for (let i = 0; i < secs * 20; i++) step(0.05);
};
/** A rented server, delivered at once. */
function rent(kind: Parameters<typeof orderServer>[0], loc: Parameters<typeof orderServer>[1]): Server {
  const s = orderServer(kind, loc, true);
  s.readyAt = 0;
  return s;
}

describe('the start (as in the prototype)', () => {
  it('one Keller with shop and database, 100 customers, 45 €, room for about 350', () => {
    calm();
    expect(G.cust).toBe(100);
    expect(G.money).toBe(45);
    expect(G.servers.map((s) => s.name + ':' + s.tools.join('+'))).toEqual(['keller:shop+pg']);
    expect(capacity()).toBe(350);
    run(1);
    expect(G.served).toBe(1);
    expect(Math.round(G.income * 60)).toBe(60);
  });

  it('the admin does one thing at a time: a second job is refused until the first is done', () => {
    calm();
    expect(start(findCard('keller', 'logrotate')!)).toBe(true);
    expect(start(findCard('keller', 'systemd')!)).toBe(false);
    run(7);
    expect(has(byName('keller'), 'logrotate')).toBe(true);
    expect(start(findCard('keller', 'systemd')!)).toBe(true);
  });
});

describe('things break and get fixed', () => {
  it('a full disk takes the services down; a restart does not help, deleting the logs does', () => {
    calm();
    const k = byName('keller')!;
    k.logs = 95;
    run(1);
    expect(k.fail?.cause).toBe('disk');
    expect(G.served).toBe(0);
    runNow({ id: 'restart', s: 'keller' });
    expect(k.fail).not.toBeNull();
    // the failed restart names the cause, so "Jetzt" now offers to delete the logs instead of another restart
    k.aware = true;
    expect(tabsOf('keller').Jetzt!.find((c) => c.hot)?.label).toBe('Logs löschen');
    runNow({ id: 'logsFix', s: 'keller' });
    run(1);
    expect(k.fail).toBeNull();
    expect(G.served).toBe(1);
  });

  it('a security advisory always arrives; a break-in shows later, and only a rebuild removes it', () => {
    calm();
    const k = byName('keller')!;
    G.pk.push({ from: 'cloud', t0: G.t, dur: 0, msg: 'Sicherheitswarnung', cls: 'w', eff: { k: 'cve', n: 'OpenSSH', id: 'CVE-2026-1' } });
    run(0.1);
    expect(k.cve?.n).toBe('OpenSSH');
    k.comp = true;
    k.minerAt = G.t + 50;
    run(10);
    expect(k.miner).toBe(false); // not yet: the miner starts much later
    run(45);
    expect(k.miner).toBe(true);
    runNow({ id: 'patch', s: 'keller' });
    expect(k.miner).toBe(true); // patching closes the hole, the intruder stays
    runNow({ id: 'rebuild', s: 'keller' });
    expect(k.miner).toBe(false);
  });

  it('a dead database disk without backup or replica loses customers for good; with a replica a failover saves them', () => {
    calm();
    const before = G.cust;
    breakNow('dead', 'keller');
    expect(byName('keller')!.fail?.cause).toBe('deaddisk');
    expect(G.cust).toBeLessThan(before * 0.7);
    calm();
    const r = rent('cx42', 'fsn');
    runNow({ id: 'replica', s: r.name });
    breakNow('dead', 'keller');
    expect(G.cust).toBe(100);
    runNow({ id: 'failover', s: r.name });
    expect(has(r, 'pg')).toBe(true);
  });
});

describe('placement matters', () => {
  it('two shops behind a load balancer share the customers and raise the room', () => {
    calm();
    const s = rent('cx42', 'fsn');
    const before = capacity();
    runNow({ id: 'shopDeploy', s: s.name });
    runNow({ id: 'hlb' });
    run(1);
    expect(route().targets.map((x) => x.name).sort()).toEqual(['fsn-1', 'keller']);
    expect(capacity()).toBeGreaterThan(before);
  });

  it('a shop far from its database pays the way: Helsinki costs more CPU per request than Falkenstein', () => {
    calm();
    const f = rent('cx42', 'fsn'), h = rent('cx42', 'hel'), d = rent('ax42', 'fsn');
    runNow({ id: 'moveDb', s: d.name });
    for (const s of [f, h]) runNow({ id: 'shopDeploy', s: s.name });
    runNow({ id: 'shopRemove', s: 'keller' });
    runNow({ id: 'hlb' });
    runNow({ id: 'netdata', s: h.name });
    run(1);
    expect(h.cpu).toBeGreaterThan(f.cpu * 1.1);
    expect(valuesHTML(h)).toContain('DB-Weg');
  });

  it('every displayed CPU number is the sum of its rows', () => {
    calm();
    runNow({ id: 'prom', s: 'keller' });
    run(2);
    const k = byName('keller')!;
    const sum = k.br.cpu.reduce((a, x) => a + x[1], 0);
    expect(Math.abs(sum - k.cpu)).toBeLessThan(0.01);
    expect(valuesHTML(k)).toContain('Rechnung');
    expect(businessHTML()).toContain('Engpass');
  });
});

describe('the database at scale', () => {
  it('more than 100 connections without a pooler: requests fail; PgBouncer bundles them', () => {
    calm();
    G.stage = 2;
    runNow({ id: 'hlb' });
    for (let i = 0; i < 6; i++) runNow({ id: 'shopDeploy', s: rent('ax42', 'fsn').name });
    run(1);
    expect(conns().toPg).toBeGreaterThan(100);
    expect(G.served).toBeLessThan(0.9);
    runNow({ id: 'pooler', s: 'keller', x: 'pgbouncer' });
    run(1);
    expect(conns().toPg).toBe(50);
  });

  it('a cache halves what reaches Postgres, a fresh one adds load for a while', () => {
    calm();
    const base = dbF();
    const s = rent('cx42', 'fsn');
    runNow({ id: 'cache', s: s.name, x: 'redis' });
    expect(dbF()).toBeGreaterThan(base); // still cold
    run(7);
    expect(dbF() / base).toBeCloseTo(0.5, 2);
  });

  it('Patroni promotes a replica in the same region by itself, never one abroad', () => {
    calm();
    G.stage = 4;
    const d = rent('ax42', 'fsn'), us = rent('ccx33', 'ash');
    runNow({ id: 'moveDb', s: d.name });
    runNow({ id: 'replica', s: us.name, n: 1 });
    runNow({ id: 'patroni', x: 'on' });
    d.fail = { cause: 'overload', whole: false, at: G.t, auto: 0 };
    run(8);
    expect(has(us, 'pg')).toBe(false);
    const eu = rent('ax42', 'nbg');
    runNow({ id: 'replica', s: eu.name, n: 1 });
    runNow({ id: 'patroni', x: 'on' });
    run(8);
    expect(has(eu, 'pg')).toBe(true);
  });
});

describe('Kubernetes', () => {
  function cluster() {
    calm();
    G.stage = 3;
    const a = rent('ax42', 'fsn'), b = rent('ax42', 'nbg'), c = rent('ax42', 'hel');
    runNow({ id: 'orch', x: 'k3s', s: a.name });
    runNow({ id: 'join', s: b.name });
    runNow({ id: 'join', s: c.name });
    runNow({ id: 'replicas', n: 6 });
    runNow({ id: 'hlb' });
    run(5);
    return { a, b, c };
  }

  it('the scheduler places the wanted pods where their requests fit', () => {
    const { a, b, c } = cluster();
    expect(nodes().reduce((n, s) => n + s.pods, 0)).toBe(6);
    expect([a, b, c].every((s) => s.pods > 0)).toBe(true);
  });

  it('a dead node: its pods start elsewhere after the eviction delay, without the admin', () => {
    const { b } = cluster();
    const n = b.pods;
    b.fail = { cause: 'host', whole: true, at: G.t, auto: G.t + 60 };
    run(3);
    expect(b.pods).toBe(n); // not yet
    run(8);
    expect(b.pods).toBe(0);
    expect(nodes().reduce((x, s) => x + s.pods, 0)).toBe(6);
  });

  it('with the only control plane gone nothing is rescheduled', () => {
    const { a, b } = cluster();
    a.fail = { cause: 'host', whole: true, at: G.t, auto: G.t + 60 };
    b.fail = { cause: 'host', whole: true, at: G.t, auto: G.t + 60 };
    run(12);
    expect(cpUp()).toBe(false);
    expect(b.pods).toBeGreaterThan(0); // stays dead where it was
  });

  it('two control planes are worse than one: etcd needs both', () => {
    const { a, b } = cluster();
    runNow({ id: 'cpAdd', s: b.name });
    expect(cpUp()).toBe(true);
    b.fail = { cause: 'host', whole: true, at: G.t, auto: G.t + 60 };
    expect(cpUp()).toBe(false);
    expect(has(a, 'cp')).toBe(true);
  });
});

describe('releases, certificates, regions', () => {
  it('a broken release: by hand it hits every shop; with the CI pipeline only the first one', () => {
    calm();
    G.stage = 1;
    runNow({ id: 'hlb' });
    for (let i = 0; i < 3; i++) runNow({ id: 'shopDeploy', s: rent('ax42', 'fsn').name });
    G.rel = { v: '2.1', bad: true, broken: 1, known: false, at: G.t, auto: 0 };
    run(1);
    expect(G.served).toBe(0);
    runNow({ id: 'rollback' });
    G.rel = { v: '2.2', bad: true, broken: 1 / 4, known: true, at: G.t, auto: 0 };
    run(1);
    expect(G.served).toBeCloseTo(0.75, 2);
  });

  it('certbot behind a load balancer fails to renew; the DNS challenge does not care', () => {
    calm();
    G.stage = 1;
    runNow({ id: 'hlb' });
    runNow({ id: 'shopDeploy', s: rent('ax42', 'fsn').name });
    G.certAt = G.t + 1;
    run(2);
    expect(G.certDown).toBe(true);
    expect(G.served).toBe(0);
    runNow({ id: 'tls', x: 'dns01' });
    expect(G.certDown).toBe(false);
    G.certAt = G.t + 1;
    run(2);
    expect(G.certDown).toBe(false);
  });

  it('Americans buy when the shop is fast for them: a shop in Ashburn with geo-routing', () => {
    calm();
    G.stage = 4;
    G.markets.push('us');
    expect(market().us).toBe(3000);
    const us = rent('ccx33', 'ash');
    runNow({ id: 'shopDeploy', s: us.name });
    runNow({ id: 'hlb' });
    runNow({ id: 'replica', s: us.name, n: 1 });
    runNow({ id: 'reads', x: 'on' });
    runNow({ id: 'cdn', x: 'cf' });
    runNow({ id: 'geo', x: 'cflb' });
    run(1);
    expect(usFast()).toBe(true);
    expect(market().us).toBe(40000);
  });
});

describe('phases, saving, the panel', () => {
  it('400 customers open the Startup phase: the team costs money, new tabs appear', () => {
    calm();
    expect(tabsOf('saas').Betrieb).toBeUndefined();
    G.cust = 401;
    run(1);
    expect(G.stage).toBe(1);
    expect(G.costItems.some(([a]) => a.startsWith('Team'))).toBe(true);
    expect(tabsOf('saas').Betrieb).toBeDefined();
  });

  it('a saved game resumes where it was (alerts on the way are delivered)', () => {
    calm();
    runNow({ id: 'logrotate', s: 'keller' });
    run(30);
    G.pk.push({ from: 'cloud', t0: G.t, dur: 1, msg: 'Test', cls: '', eff: { k: 'none' } });
    const raw = JSON.parse(JSON.stringify(G));
    const t = G.t;
    newGame(1, 9);
    expect(loadGame(raw)).not.toBeNull();
    expect(G.t).toBe(t);
    expect(G.pk).toHaveLength(0);
    expect(G.log[0]).toBe('Test');
    expect(has(byName('keller'), 'logrotate')).toBe(true);
    expect(loadGame({ v: 2 })).toBeNull();
  });

  it('every job alternative states what it is good and bad for', () => {
    calm();
    G.stage = 4;
    rent('ax42', 'fsn');
    const tabs = { ...tabsOf('saas'), ...tabsOf('fsn-1') };
    let n = 0;
    for (const k in tabs)
      for (const c of tabs[k]!)
        if (c.act && !c.info && c.plus !== undefined) {
          n++;
          expect(c.plus.length + (c.minus?.length ?? 0)).toBeGreaterThan(0);
        }
    expect(n).toBeGreaterThan(40);
  });
});

describe('the soft start', () => {
  it('a new game shows only the shop, the database and logrotate; the rest opens step by step, nothing while a server is down', () => {
    newGame(0, 3);
    const k = Object.keys(tabsOf('keller'));
    expect(k).not.toContain('Überwachen');
    expect(k).not.toContain('Verkehr');
    expect(k).not.toContain('Schutz');
    expect(k).not.toContain('Backup');
    // nothing the player cannot act on yet: no values without anything that measures, no server facts before renting
    expect(k).not.toContain('Werte');
    expect(k).not.toContain('Server');
    expect(Object.keys(tabsOf('add'))).toEqual([]);
    expect(findCard('keller', 'Loki')).toBeNull();
    expect(findCard('keller', 'Docker')).toBeNull();
    expect(findCard('keller', 'logrotate')).not.toBeNull();
    // nothing breaks in this test, only the clock runs
    G.nextTrick = 1e9;
    run(111);
    expect(G.unl).toBe(0);
    run(2);
    expect(G.unl).toBe(1);
    expect(G.fresh).toEqual(['Überwachen', 'Werte']);
    expect(Object.keys(tabsOf('keller'))).toContain('Überwachen');
    expect(Object.keys(tabsOf('keller'))).toContain('Werte');
    // renting opens with 200 customers before its time, but not while the Keller is down
    G.cust = 220;
    G.servers[0]!.fail = { cause: 'oom', whole: true, auto: 0 } as Server['fail'];
    run(45);
    expect(G.unl).toBe(1);
    G.servers[0]!.fail = null;
    G.cust = 220; // some left while the shop was gone
    run(1);
    expect(G.unl).toBe(2);
    expect(Object.keys(tabsOf('add')).length).toBeGreaterThan(0);
    expect(Object.keys(tabsOf('keller'))).toContain('Server');
    // the Startup phase opens the rest at once
    G.cust = G.custMax = 401;
    run(1);
    expect(G.unl).toBe(UNLOCKS.length);
  });

  it('a new game just starts: quiet for the first minute, no attackers, CVEs, dead disks or power cuts before their step', () => {
    newGame(0, 5);
    run(59);
    expect(G.stats.incidents).toBe(0);
    expect(G.servers.some((s) => s.fail)).toBe(false);
    run(229);
    expect(G.last.cve ?? -1).toBe(-1);
    expect(G.last.dead ?? -1).toBe(-1);
    expect(G.hacker).toBeNull();
  });

  it('a save from the middle of the old opening tutorial loads as a normal game, without its staged trouble', () => {
    newGame(0, 5);
    const raw = JSON.parse(JSON.stringify(G)) as Record<string, unknown> & Game;
    raw.tut = 4;
    raw.hacker = { s: 'keller', k: 0.3, dur: 14, ip: '185.1.2.3' };
    raw.servers[0]!.diskRate = 6;
    const g = loadGame(raw)!;
    expect('tut' in g).toBe(false);
    expect(g.hacker).toBeNull();
    expect(g.servers[0]!.diskRate).toBeLessThanOrEqual(0.08);
  });

  it('a save from before the soft start loads with everything open', () => {
    calm();
    const raw = JSON.parse(JSON.stringify(G)) as Record<string, unknown>;
    for (const k of ['tut', 'unl', 'unlT', 'fresh']) delete raw[k];
    const g = loadGame(raw)!;
    expect(g.unl).toBe(UNLOCKS.length);
    expect(Object.keys(tabsOf('keller'))).toContain('Schutz');
  });
});

describe('whole games (scripted players)', () => {
  it('a good player gets to Kubernetes and beyond; a passive one goes bankrupt', () => {
    const good = runArc(goodBot, 0, 1, 3375);
    expect(good.over).toBe(false);
    expect(good.stage).toBeGreaterThanOrEqual(4);
    expect(good.orch).not.toBe('');
    const bad = runArc(passiveBot, 0, 1, 2700);
    expect(bad.over).toBe(true);
    expect(bad.stage).toBe(0);
  }, 120_000);
});

describe('explanations for newcomers', () => {
  it('every "Was ist das?" on a group header has its text, in every tab of every selection', () => {
    const r = runArc(goodBot, 0, 2, 2250, false);
    expect(r.stage).toBeGreaterThanOrEqual(3);
    const keys = new Set<string>();
    for (const sel of ['net', 'saas', 'add', ...G.servers.map((s) => s.name)])
      for (const cards of Object.values(tabsOf(sel))) for (const c of cards) if (c.what) keys.add(c.what);
    expect(keys.size).toBeGreaterThan(20);
    for (const k of keys) expect(WHAT[k]?.p.length, k).toBeGreaterThan(0);
  });
});

describe('complaints', () => {
  it('a server that dies unnoticed after customers already complained brings a new complaint (no dead end)', () => {
    calm();
    const k = byName('keller')!;
    // customers already complained about a slow/dead shop while no server was down (e.g. Hacker News)
    G.complained = true;
    G.outT = 10;
    k.fail = { cause: 'oom', whole: false, at: G.t, auto: 0 };
    k.aware = false;
    run(30);
    expect(k.aware || !k.fail).toBe(true);
  });
});
