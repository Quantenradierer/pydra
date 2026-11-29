/**
 * Uptime: scripted players for tests and balance runs. They play through the same cards a person taps, one job at a
 * time (the admin's time counts), on the simulation without a screen.
 *
 * - `goodBot`: fixes what burns first, then builds out a setup an ops person would call sensible for the phase.
 * - `passiveBot`: only restarts what is down and writes newsletters, never builds anything.
 */
import { MARKETS, STAGES } from './catalog.ts';
import { whyServed } from './explain.ts';
import { type Card, findCard, firstHot, start, tabsOf } from './cards.ts';
import { G, type Server, availability, room, byName, capacity, cpSrvs, dbSrv, has, kind, newGame, nodes, replicaSrvs, route, servers, shopN, step, svcUp, usFast } from './sim.ts';

const tryCard = (sel: string, prefix: string, tab?: string): boolean => {
  const c = findCard(sel, prefix, tab);
  return c ? start(c) : false;
};
const free = () => !G.busy;
const nonHome = () => servers().filter((s) => s.loc !== 'home');
const readyS = (s: Server) => !s.readyAt;
let lastOrder = -99;
const tries: Record<string, number> = {};
const capHist: number[] = [];
/** A server ordered for the database: no other rule may use it. */
let forDb = '';
let finishOrder = false;
let lastDbMove = -999;
let forRep = '';
let finishRep = false;

function order(k: string, loc: string): boolean {
  if (G.t - lastOrder < 6) return false;
  const tabs = tabsOf('add');
  for (const n in tabs)
    for (const c of tabs[n]!)
      if (c.act?.id === 'order' && c.act.x === k && c.act.s === loc && !c.dis) {
        if (start(c)) {
          lastOrder = G.t;
                    return true;
        }
      }
  return false;
}
function nextMarketCost(): number {
  const c = (['dach', 'eu', 'us'] as const).find((m) => MARKETS[m].stage <= G.stage && !G.markets.includes(m));
  return c ? MARKETS[c].cost : 0;
}
/** Cancels the smallest server that only carries shops or pods (to make room for a bigger one). */
function dropSmall(): boolean {
  const c = nonHome()
    .filter((x) => readyS(x) && kind(x).cap < 800 && x.loc !== 'ash' && !['pg', 'pgrep', 'prom', 'loki', 'redis', 'memcached', 'cp', 'pgbouncer', 'pgpool', 'kuma', 'nginx', 'haproxy'].some((t) => has(x, t)))
    .sort((a, b) => kind(a).cap - kind(b).cap)[0];
  return !!c && G.money > 2250 && tryCard(c.name, 'Kündigen');
}
/** Server kind to rent for more power, by what the bank account allows. */
function bigKind(): string {
  if (G.stage >= 1 && G.money > 1875) return 'ax102';
  if (G.money > 525) return 'ax42';
  return 'cx42';
}
const euLocs = () => (G.stage >= 1 ? ['fsn', 'nbg', 'hel'] : ['fsn', 'hel']);

/** One decision of the good player. Returns a short note of what it did (for the run log), or ''. */
export function goodBot(): string {
  if (!free() || G.over) return '';
  const h = firstHot();
  if (h) {
    // a restart that did not help twice: look first
    if (h.card.label === 'Neustarten' && (tries[h.sel] ?? 0) >= 2) {
      tries[h.sel] = 0;
      if (tryCard(h.sel, 'Untersuchen')) return 'Untersuchen ' + h.sel;
    }
    if (h.card.label === 'Neustarten') tries[h.sel] = (tries[h.sel] ?? 0) + 1;
    return start(h.card) ? 'hot: ' + h.card.label + ' ' + h.sel : '';
  }
  // non-burning things in "Jetzt" worth doing
  for (const s of servers()) {
    const J = tabsOf(s.name).Jetzt ?? [];
    for (const c of J) if (c.act && !c.dis && /^(Shop neu starten|Logs löschen|Säubern|Node ersetzen)/.test(c.label ?? '')) if (start(c)) return c.label!;
  }
  // the bars of servers with node_exporter show "?": look at the Prometheus host
  const P = servers().find((x) => has(x, 'prom'));
  if (P && P.fail && !P.aware && servers().some((x) => has(x, 'nodeexp')) && tryCard(P.name, 'Untersuchen')) return 'Untersuchen ' + P.name;
  if (P && P.fail && !P.aware && tryCard(P.name, 'Neustarten')) return 'Neustarten ' + P.name;
  const net = tabsOf('net').Jetzt ?? [];
  for (const c of net) if (c.act && !c.dis && /^Zertifikat jetzt/.test(c.label ?? '')) if (start(c)) return c.label!;
  const R = route();
  const d = dbSrv();
  const c0 = capacity();
  capHist.push(c0);
  if (capHist.length > 30) capHist.shift();
  const cap = Math.max(...capHist);
  const reserve = G.cost * 60 * 2.25;
  const margin = G.cust * (G.stage >= 3 ? 1.5 : 1.35) + 40;
  const steps: (() => string | false | null | undefined)[] = [
    // --- basics on the Keller ---
    () => has(byName('keller'), 'shop') && !has(byName('keller'), 'sysd') && !has(byName('keller'), 'docker') && tryCard('keller', 'systemd') && 'systemd',
    () => !has(byName('keller'), 'logrotate') && !has(byName('keller'), 'promtail') && tryCard('keller', 'logrotate') && 'logrotate',
    () => !G.saas.ur && tryCard('saas', 'UptimeRobot Free') && 'UptimeRobot',
    () => !G.saas.cf && G.t > 15 && G.t - (G.last.cf ?? -999) > 26 && tryCard('saas', 'Cloudflare') && 'Cloudflare',
    () => !G.bak && !G.dbManaged && G.money > 30 && tryCard('saas', 'restic → Backblaze') && 'Backup B2',
    () => !G.ts && G.t > 45 && tryCard('saas', 'Tailscale') && 'Tailscale',
    () => {
      for (const x of servers()) if (readyS(x) && !x.fail && !['logrotate', 'promtail', 'vector', 'loki'].some((t) => has(x, t))) return tryCard(x.name, 'logrotate') && 'logrotate ' + x.name;
      return false;
    },
    // a second server for redundancy: a replica and a second shop
    () => nonHome().length === 1 && G.cust > 300 && G.money > 255 + reserve && order('ax42', G.stage >= 1 ? 'nbg' : 'fsn') && 'zweiter Server',
    // --- growth ---
    () => G.t - G.nlT > 67 && cap > G.cust * 1.2 && tryCard('net', 'Newsletter') && 'Newsletter',
    () => G.stage >= 1 && room() > 0.3 && G.money > G.cust * 1.125 + 375 + nextMarketCost() && cap > G.cust * 1.45 && tryCard('net', 'Marketing-Kampagne') && 'Kampagne',
    () => G.money > 187 + (75 + G.ads * 38) && cap > G.cust * 1.3 + 60 && G.ads < 12 && tryCard('net', 'Werbung') && 'Werbung',
    () => {
      for (const m of ['Österreich', 'EU', 'USA']) {
        if (m === 'USA' && !servers().some((s) => s.loc === 'ash' && shopN(s))) continue;
        const c = findCard('net', 'Expansion: ' + m);
        if (c && G.money > (c.cost ? +c.cost.replace(/\D/g, '') : 0) + 1125 && start(c)) return 'Expansion ' + m;
      }
      return false;
    },
    // --- off the Keller: a dedicated server for shop and database ---
    () => nonHome().length === 0 && G.money > 255 && order('ax42', 'fsn') && 'AX42 bestellt',
    () => {
      const s = nonHome().find((x) => readyS(x) && x.name !== forDb && x.name !== forRep && kind(x).cap >= 160 && x.loc !== 'ash' && !shopN(x) && !has(x, 'pg') && !has(x, 'node') && !has(x, 'prom') && !has(x, 'redis'));
      if (!s || G.orch) return false;
      if (!has(s, 'docker')) return tryCard(s.name, 'Docker') && 'Docker ' + s.name;
      return tryCard(s.name, 'Shop hier deployen') && 'Shop ' + s.name;
    },
    () => d?.loc === 'home' && nonHome().some((x) => readyS(x) && kind(x).cap >= 320) && tryCard(nonHome().find((x) => readyS(x) && kind(x).cap >= 320)!.name, 'Postgres hierher') && 'DB umziehen',
    () => R.shops.length > 1 && !G.saas.hlb && tryCard('saas', 'Hetzner Load Balancer') && 'Hetzner LB',
    () => R.shops.length > 1 && has(byName('keller'), 'shop') && nonHome().filter((x) => shopN(x)).length >= 2 && tryCard('keller', 'Shop hier entfernen') && 'Shop Keller weg',
    // --- monitoring and logs on their own small server ---
    () => servers().length >= 2 && !servers().some((s) => has(s, 'prom') || (s.loc === 'hel' && kind(s).cap === 80)) && G.money > 75 + reserve && order('cx22', 'hel') && 'Monitor-Server',
    () => {
      const m = servers().find((s) => s.loc === 'hel' && readyS(s) && kind(s).cap === 80);
      if (!m) return false;
      if (!has(m, 'prom')) return tryCard(m.name, 'Prometheus + Grafana') && 'Prometheus';
      if (!has(m, 'kuma')) return tryCard(m.name, 'Uptime Kuma') && 'Kuma';
      if (!has(m, 'loki')) return tryCard(m.name, 'Loki') && 'Loki';
      return false;
    },
    () => {
      if (!servers().some((s) => has(s, 'prom'))) return false;
      for (const s of servers()) if (readyS(s) && !has(s, 'prom') && !has(s, 'nodeexp')) return tryCard(s.name, 'node_exporter') && 'node_exporter ' + s.name;
      return false;
    },
    () => {
      if (!servers().some((s) => has(s, 'loki'))) return false;
      for (const s of servers()) if (readyS(s) && !has(s, 'loki') && !has(s, 'promtail')) return tryCard(s.name, 'Promtail') && 'Promtail ' + s.name;
      return false;
    },
    () => {
      for (const s of servers()) if (readyS(s) && !has(s, 'fail2ban') && !has(s, 'crowdsec') && !G.ts) return tryCard(s.name, 'fail2ban') && 'fail2ban ' + s.name;
      return false;
    },
    // --- database safety ---
    () => d && !G.dbManaged && !replicaSrvs().length && nonHome().length >= 2 && (() => {
      const t = nonHome().find((x) => x !== d && readyS(x) && kind(x).cap >= 160 && x.loc !== 'hel');
      return t ? tryCard(t.name, 'Streaming-Replica') && 'Replica ' + t.name : false;
    })(),
    // --- Startup phase ---
    () => G.stage >= 1 && G.deploy === 'manual' && R.shops.length >= 2 && tryCard('saas', 'GitHub Actions') && 'CI/CD',
    () => G.stage >= 1 && G.tls !== 'edge' && (G.saas.hlb || G.saas.cf) && tryCard('saas', 'Zertifikat am Rand') && 'TLS am Rand',
    () => G.stage >= 1 && !G.pooler && d && tryCard(d.name, 'PgBouncer') && 'PgBouncer',
    () => {
      if (G.stage < 1 || servers().some((s) => has(s, 'redis') || has(s, 'memcached'))) return false;
      const t = nonHome().find((x) => readyS(x) && x !== d && kind(x).cap >= 160);
      return t ? tryCard(t.name, 'Redis') && 'Redis ' + t.name : false;
    },
    // --- Scale-up phase ---
    () => G.stage >= 2 && !G.auto && tryCard('saas', 'Ansible') && 'Ansible',
    () => G.stage >= 2 && G.autoFail !== 'patroni' && replicaSrvs().length > 0 && tryCard('saas', 'Patroni') && 'Patroni',
    () => G.stage >= 2 && servers().some((s) => !has(s, 'unatt')) && !G.orch && tryCard('saas', 'unattended-upgrades auf allen') && 'auto-updates',
    // --- Plattform: Kubernetes ---
    () => {
      if (G.stage < 3 || G.orch) return false;
      const t = nonHome().filter((x) => readyS(x) && shopN(x) && svcUp(x)).sort((a, b) => kind(b).cap - kind(a).cap)[0];
      return t ? tryCard(t.name, 'k3s') && 'k3s auf ' + t.name : false;
    },
    () => {
      if (!G.orch) return false;
      for (const s of nonHome()) if (readyS(s) && svcUp(s) && s.name !== forDb && s.name !== forRep && !has(s, 'node') && !['pg', 'pgrep', 'redis', 'pgbouncer', 'prom'].some((t) => has(s, t)) && kind(s).cap >= 160 && s.loc !== 'ash') return tryCard(s.name, 'Als Node') && 'Node ' + s.name;
      return false;
    },
    () => G.orch && !G.orch.hpa && tryCard('saas', 'Autoscaler') && 'HPA',
    () => G.orch && !G.orch.spread && nodes().length >= 3 && tryCard('saas', 'Pods über Standorte') && 'Spread',
    () => G.orch && !G.orch.kured && tryCard('saas', 'kured') && 'kured',
    () => G.orch && G.deploy !== 'canary' && tryCard('saas', 'Canary') && 'Canary',
    () => {
      if (!G.orch || cpSrvs().length >= 3) return false;
      const t = nodes().find((s) => !has(s, 'cp') && svcUp(s) && s.loc !== cpSrvs()[0]?.loc) ?? nodes().find((s) => !has(s, 'cp') && svcUp(s));
      return t && nodes().length >= 3 ? tryCard(t.name, 'Control Plane auch hier') && 'CP ' + t.name : false;
    },
    () => {
      // the pooler went down with the old primary: it moves to the new one
      const p = servers().find((x) => has(x, 'pgbouncer'));
      return p && d && p !== d && !svcUp(p) && svcUp(d) && tryCard(d.name, 'PgBouncer') && 'PgBouncer folgt';
    },
    () => {
      // the database gets its server to itself once the cluster carries the shop
      if (!G.orch || nodes().reduce((a, s) => a + s.pods, 0) < 4 || !d || !has(d, 'shop')) return false;
      return tryCard(d.name, 'Shop hier entfernen') && 'Shop weg vom DB-Server';
    },
    () => {
      const r = replicaSrvs().find((x) => has(x, 'shop'));
      if (!G.orch || nodes().reduce((a, s) => a + s.pods, 0) < 4 || !r) return false;
      return tryCard(r.name, 'Shop hier entfernen') && 'Shop weg von der Replica';
    },
    () => {
      // once pods run, the shops by hand go
      if (!G.orch || nodes().reduce((a, s) => a + s.pods, 0) < 3) return false;
      const s = servers().find((x) => has(x, 'shop') && has(x, 'node'));
      return s ? tryCard(s.name, 'Shop hier entfernen') && 'Handshop weg ' + s.name : false;
    },
    // --- International: a shop in Ashburn ---
    () => G.stage >= 4 && servers().filter((s) => s.loc === 'ash').length < 2 && G.money > 1500 && order('ccx33', 'ash') && 'Ashburn',
    () => {
      const s = servers().find((x) => x.loc === 'ash' && readyS(x) && !shopN(x) && !has(x, 'pgrep'));
      if (!s) return false;
      if (!replicaSrvs().some((r) => r.loc === 'ash')) return tryCard(s.name, 'Weitere Replica') && 'Replica Ashburn';
      if (!has(s, 'docker')) return tryCard(s.name, 'Docker') && 'Docker Ashburn';
      return tryCard(s.name, 'Shop von Hand') && 'Shop Ashburn';
    },
    () => {
      const s = servers().find((x) => x.loc === 'ash' && readyS(x) && has(x, 'pgrep') && !shopN(x) && servers().filter((y) => y.loc === 'ash').length === 1);
      return s ? (has(s, 'docker') || tryCard(s.name, 'Docker')) && tryCard(s.name, 'Shop von Hand') && 'Shop Ashburn' : false;
    },
    () => G.stage >= 4 && servers().some((s) => s.loc === 'ash' && shopN(s)) && !G.saas.geo && tryCard('saas', 'Cloudflare Load Balancing') && 'Geo',
    () => G.stage >= 4 && replicaSrvs().some((r) => r.loc === 'ash') && !G.readsToReplicas && tryCard('saas', 'Lesen von der Replica') && 'Lesen regional',
    // --- the database gets a big server of its own ---
    () => {
      if (!d || G.dbManaged || G.stage < 2 || d.cpu < 70 || kind(d).cap >= 800) return false;
      const big = byName(forDb) ?? nonHome().find((x) => readyS(x) && svcUp(x) && kind(x).cap >= 800 && !shopN(x) && !has(x, 'node') && x !== d);
      if (big && big.readyAt) return false;
      if (big && G.t - lastDbMove > 450 && tryCard(big.name, 'Postgres hierher')) {
        lastDbMove = G.t;
        return 'DB auf ' + big.name;
      }
      if (big) return false;
      if (servers().some((x) => x.readyAt && x.kind === 'ax102')) return false;
      if (servers().length >= STAGES[G.stage]!.maxS) return dropSmall() && 'Platz für DB';
      if (G.money > 1125 && order('ax102', d.loc === 'home' ? 'fsn' : d.loc)) {
        finishOrder = true;
        return 'AX102 für DB';
      }
      return false;
    },
    () => {
      // a primary abroad: back to Europe (a manual failover to a European replica)
      if (!d || d.loc !== 'ash') return false;
      const r = replicaSrvs().find((x) => x.loc !== 'ash' && svcUp(x));
      return r ? (tryCard('net', 'Failover') && 'Failover nach Europa') || (tryCard(r.name, 'Postgres hierher') && 'DB zurück nach Europa') : false;
    },
    // --- replicas as big as the primary: a failover to a small one would overload it ---
    () => {
      if (!d || G.dbManaged || kind(d).cap < 800) return false;
      const small = replicaSrvs().find((x) => x.loc !== 'ash' && kind(x).cap < kind(d).cap);
      if (!small) return false;
      const big = byName(forRep) ?? nonHome().find((x) => readyS(x) && svcUp(x) && kind(x).cap >= 800 && !shopN(x) && !has(x, 'node') && !has(x, 'pg') && !has(x, 'pgrep') && x.name !== forDb);
      if (big && big.readyAt) return false;
      if (big) {
        forRep = big.name;
        if (!has(big, 'pgrep')) return tryCard(big.name, 'Weitere Replica') && 'große Replica ' + big.name;
        forRep = '';
        return tryCard(small.name, 'Replica hier entfernen') && 'kleine Replica weg';
      }
      if (servers().some((x) => x.readyAt) || G.money < 2250) return false;
      if (servers().length >= STAGES[G.stage]!.maxS) return dropSmall() && 'Platz für Replica';
      const loc = euLocs().find((l) => l !== d.loc) ?? 'nbg';
      if (order('ax102', loc)) {
        finishRep = true;
        return 'AX102 für Replica';
      }
      return false;
    },
    // --- reads spread over replicas once one big server is not enough ---
    () => {
      if (!d || G.dbManaged || G.stage < 3 || kind(d).cap < 800 || d.cpu < 60) return false;
      const eu = replicaSrvs().filter((x) => x.loc !== 'ash');
      if (eu.length < 2) {
        const t = nonHome().find((x) => readyS(x) && svcUp(x) && x !== d && !has(x, 'pgrep') && x.loc !== 'ash' && x.loc !== d.loc && kind(x).cap >= kind(d).cap && !has(x, 'cp') && !has(x, 'node'));
        return t ? tryCard(t.name, 'Weitere Replica') && 'Replica ' + t.name : false;
      }
      return G.pooler !== 'pgpool' && tryCard(d.name, 'Pgpool-II') && 'Pgpool-II';
    },
    // --- the US pool grows with the Americans ---
    () => {
      const us = servers().filter((x) => x.loc === 'ash');
      if (!us.length || us.length >= 6 || us.some((x) => x.readyAt) || G.money < 2250) return false;
      if (!us.some((x) => shopN(x) && (x.cpu > 75 || !!x.fail))) return false;
      if (servers().length >= STAGES[G.stage]!.maxS) return dropSmall() && 'Platz für USA';
      return order('ccx33', 'ash') && 'Ashburn +1';
    },
    // --- more power when it gets tight ---
    () => {
      if (cap >= margin || G.t - lastOrder < 15 || G.money < reserve) return false;
      if (servers().length >= STAGES[G.stage]!.maxS) return G.money > 15000 && !servers().some((s) => s.readyAt) && dropSmall() && 'kleinen Server ersetzen';
      if (servers().some((s) => s.readyAt)) return false;
      const who = byName(G.capWho);
      if (who && has(who, 'pg') && !shopN(who)) {
        // the database is the bottleneck: a bigger home for it
        if (!servers().some((s) => has(s, 'redis'))) return false;
        if (kind(who).cap < 800 && G.stage >= 1 && G.money > 1050) {
          const big = nonHome().find((x) => readyS(x) && kind(x).cap >= 800 && !shopN(x) && x !== who && !has(x, 'node'));
          if (big && G.t - lastDbMove > 450 && tryCard(big.name, 'Postgres hierher')) {
        lastDbMove = G.t;
        return 'DB auf ' + big.name;
      }
      if (big) return false;
          return order('ax102', who.loc === 'home' ? 'fsn' : who.loc) && 'AX102 für DB';
        }
        return false;
      }
      
      const locs = euLocs();
      const loc = locs[servers().length % locs.length]!;
      return order(bigKind(), loc) && 'mehr Leistung (' + loc + ')';
    },
    () => {
      // GKE-free cluster: more pods when the HPA is off
      if (!G.orch || G.orch.hpa) return false;
      return false;
    },
  ];
  for (const f of steps) {
    const r = f();
    if (r) return r;
  }
  return '';
}

/** The passive player: restarts what is visibly down, writes newsletters, builds nothing. */
export function passiveBot(): string {
  if (!free() || G.over) return '';
  for (const s of servers()) {
    const J = tabsOf(s.name).Jetzt ?? [];
    const c = J.find((x: Card) => x.act && !x.dis && x.label === 'Neustarten');
    if (c && start(c)) return 'Neustart ' + s.name;
  }
  if (G.t - G.nlT > 67 && tryCard('net', 'Newsletter')) return 'Newsletter';
  return '';
}

export interface ArcResult {
  t: number;
  over: boolean;
  ipo: boolean;
  cust: number;
  custMax: number;
  money: number;
  stage: number;
  /** Game seconds when each phase was reached. */
  stageAt: number[];
  incidents: number;
  servers: number;
  pods: number;
  orch: string;
  usFast: boolean;
  downS: number;
  notes: string[];
}
/** Plays a whole game with `bot` deciding every 0.5 s, up to `maxT` game seconds (or bankruptcy, or the IPO). */
export function runArc(bot: () => string, prod = 0, seed = 1, maxT = 3 * 3600, untilIpo = true, trace = false): ArcResult {
  newGame(prod, seed);
  lastOrder = -99;
  for (const k in tries) delete tries[k];
  capHist.length = 0;
  forDb = '';
  forRep = '';
  lastDbMove = -999;
  const stageAt = [0];
  const notes: string[] = [];
  const downWhy: Record<string, number> = {};
  let k = 0;
  while (G.t < maxT && !G.over && !(untilIpo && G.ipo)) {
    step(0.05);
    if (finishOrder && !G.busy) {
      finishOrder = false;
      forDb = servers()[servers().length - 1]!.name;
    }
    if (forDb && has(byName(forDb), 'pg')) forDb = '';
    if (finishRep && !G.busy) {
      finishRep = false;
      forRep = servers()[servers().length - 1]!.name;
    }
    if (++k % 10 === 0) {
      const n = bot();
      if (n && notes.length < 2000) notes.push(Math.round(G.t) + ' ' + n);
    }
    while (stageAt.length <= G.stage) stageAt.push(Math.round(G.t));
    if (trace && G.served < 0.75) {
      const why = (whyServed() || '?').replace(/[a-z]+-\d+/g, 'X').replace(/\d+/g, 'N').slice(0, 50) + (G.t > 3400 ? ' [late]' : '');
      downWhy[why] = (downWhy[why] ?? 0) + 0.05;
    }
    if (trace && k % 200 === 0 && G.served < (G.t > 4000 ? 0.95 : 0.5)) notes.push('! t=' + Math.round(G.t) + ' ' + whyServed() + ' busy=' + (G.busy?.label ?? '') + ' fails=' + servers().filter((s) => s.fail).map((s) => s.name + ':' + s.fail!.cause + (s.aware ? '' : '?')).join(','));
    if (trace && k % 1200 === 0) notes.push('# t=' + Math.round(G.t) + ' av=' + availability().toFixed(3) + ' db=' + (dbSrv()?.name ?? '') + ':' + Math.round(dbSrv()?.cpu ?? 0) + ' cust=' + Math.round(G.cust) + ' money=' + Math.round(G.money) + ' in=' + Math.round(G.income * 60) + ' out=' + Math.round(G.cost * 60) + ' cap=' + capacity() + ' served=' + G.served.toFixed(2) + ' srv=' + servers().map((s) => s.name + ':' + s.tools.join('+')).join(' '));
  }
  if (trace) notes.push(...Object.entries(downWhy).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([a, b]) => '$ ' + Math.round(b) + ' ' + a));
  return {
    t: Math.round(G.t), over: G.over, ipo: G.ipo, cust: Math.round(G.cust), custMax: Math.round(G.custMax), money: Math.round(G.money), stage: G.stage, stageAt,
    incidents: G.stats.incidents, servers: servers().length, pods: nodes().reduce((a, s) => a + s.pods, 0), orch: G.orch?.kind ?? '', usFast: usFast(),
    downS: Math.round(G.stats.downS), notes,
  };
}
