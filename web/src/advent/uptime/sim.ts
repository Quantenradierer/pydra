/**
 * Uptime: the simulation. Plain data (`Game`, JSON-serialisable, so a game can be saved and resumed) and the rules
 * that move it on (`step`), break it (the hidden incident scheduler) and change it (actions, run as the admin's
 * one-at-a-time jobs). No DOM here; view.ts draws it and cards.ts offers the jobs.
 *
 * The rules are the prototype's (prototypes/uptime/index.html, pass 3); the long arc adds phases, markets, cache,
 * connection pooling, releases, TLS, automation, orchestration (pods on nodes) and a second region.
 *
 * The module holds the current game in `G` (one game at a time, as in the prototype); `newGame` and `loadGame` set it.
 */
import {
  AV_BUCKET, AV_N, BK, CAUSE, COMPLAIN, CONN_POD, CONN_SHOP, DAY, DB_GROW, EUR_REQ, FEES, FIX, IPO_AVAIL, IPO_CUST, KINDS, LEAVE, LOCS,
  MARKETS, ORCH, PG_CPU, PG_MAX_CONN, POD_CPU, POD_RAM, PRODS, REQ_CPU, STAGES, T, TEAM_EUR, ORDER, UNLOCKS, pathFactor, pathMs,
  type BakTool, type Feat, type Cause, type KindId, type Loc, type MarketId, type Orch,
} from './catalog.ts';

// ---------- state ----------
export interface Fail {
  cause: Cause;
  whole: boolean;
  at: number;
  /** Comes back by itself at this time (0: no). */
  auto: number;
}
export interface Cve {
  id: string;
  n: string;
  patched: boolean;
  /** When unattended-upgrades (or the provider) would patch it. */
  auto: number;
}
export type Rows = [string, number][];
export interface Server {
  name: string;
  kind: KindId;
  loc: Loc;
  tools: string[];
  fail: Fail | null;
  aware: boolean;
  causeKnown: boolean;
  logs: number;
  lokiData: number;
  disk: number;
  diskRate: number;
  leak: number;
  leakRate: number;
  overT: number;
  blip: number;
  cve: Cve | null;
  comp: boolean;
  minerAt: number;
  miner: boolean;
  minerKnown: boolean;
  peek: number;
  warn: Record<string, boolean>;
  cpu: number;
  ram: number;
  readyAt: number;
  dsince: number;
  flood: number;
  rebuild: boolean;
  suspect: boolean;
  dataLost: boolean;
  /** Shop pods on this node (orchestrated). */
  pods: number;
  br: { cpu: Rows; ram: Rows; disk: Rows };
}
/** Where an alert packet starts on the map: the internet cloud, a SaaS chip, or a tool on a server. */
export type From = 'cloud' | string | { s: string; t: string };
/** What an alert does when it reaches you. */
export type Eff =
  | { k: 'none' }
  | { k: 'aware'; s: string; known: boolean }
  | { k: 'outside' }
  | { k: 'slow'; ss: string[] }
  | { k: 'cve'; n: string; id: string }
  | { k: 'rel' }
  | { k: 'cert' };
export interface Packet {
  from: From;
  t0: number;
  dur: number;
  msg: string;
  cls: string;
  eff: Eff;
  done?: boolean;
}
/** One of the admin's jobs. `id` names the rule in ACTS; the rest are its arguments. */
export interface Act {
  id: string;
  s?: string;
  x?: string;
  n?: number;
}
export interface Busy {
  label: string;
  left: number;
  total: number;
  act: Act;
}
/** A job waiting in the admin's queue: the card it came from (selection and label) and its act, checked again when its turn comes. */
export interface QJob {
  sel: string;
  label: string;
  jl: string;
  act: Act;
  /** From „Jetzt“: goes before the normal jobs. */
  hot?: boolean;
  /** The running lesson's fix: goes first and may start while the lesson waits. */
  les?: boolean;
}
/** At most this many jobs wait behind the running one. */
export const QMAX = 4;
export interface Msg {
  m: string;
  cls: string;
}
export interface OrchState {
  kind: Orch;
  /** Desired shop pods (without the autoscaler). */
  replicas: number;
  hpa: boolean;
  /** topologySpreadConstraints over places. */
  spread: boolean;
  kured: boolean;
  pending: number;
  /** Last time the scheduler acted. */
  tick: number;
  hpaT: number;
  hpaWant: number;
  /** Nodes the GKE autoscaler ordered and has not seen yet. */
  scaling: number;
}
export interface Release {
  v: string;
  bad: boolean;
  /** Share of shop instances that answer with errors. */
  broken: number;
  known: boolean;
  at: number;
  /** Canary: rolls back by itself at this time. */
  auto: number;
}
export interface Game {
  v: 1;
  seed: number;
  prod: number;
  t: number;
  money: number;
  cust: number;
  /** Customers from the USA (part of cust). */
  us: number;
  custMax: number;
  arrivals: { left: number; rate: number; us: number }[];
  lostShown: number;
  lostT: number;
  lostSince: number;
  nlT: number;
  ads: number;
  campT: number;
  msgQ: Msg[];
  log: string[];
  /** Bumps on every message and job: the view redraws the panel. */
  rev: number;
  servers: Server[];
  nameN: Record<string, number>;
  saas: { cf: boolean; bunny: boolean; hlb: boolean; ur: number; geo: '' | 'cflb' | 'r53' };
  ts: boolean;
  dbManaged: boolean;
  dbMove: boolean;
  bak: { tool: BakTool; target: string } | null;
  dns: string | null;
  dnsP: { s: string; at: number } | null;
  dc: { loc: Loc; until: number } | null;
  busy: Busy | null;
  /** Jobs that wait for the admin, in order. */
  q: QJob[];
  outT: number;
  slowT: number;
  complained: boolean;
  /** a complaint already went out for a server that failed unnoticed */
  cBlind?: boolean;
  spike: { m: number; until: number; n: number; ok: number } | null;
  ddos: { until: number } | null;
  hacker: { s: string; k: number; dur: number; ip: string } | null;
  nextTrick: number;
  last: Record<string, number>;
  restarts: number;
  pk: Packet[];
  fx: { s: string; tool: string; txt: string; t0: number }[];
  income: number;
  cost: number;
  over: boolean;
  negT: number;
  stats: { incidents: number; downS: number; releases: number; badReleases: number };
  cfDown: number;
  tsDown: number;
  maint: number;
  corrupt: { at: number } | null;
  urT: number;
  urSent: boolean;
  served: number;
  cf: { grow: number; leave: number; arrive: number };
  costItems: [string, number][];
  capWho: string | null;
  // --- the long arc ---
  stage: number;
  markets: MarketId[];
  team: number;
  cacheCold: number;
  pooler: '' | 'pgbouncer' | 'pgpool' | 'maxconn';
  autoFail: '' | 'patroni';
  readsToReplicas: boolean;
  deploy: 'manual' | 'ci' | 'canary' | 'freeze';
  nextRel: number;
  relN: number;
  rel: Release | null;
  tls: 'certbot' | 'dns01' | 'edge' | 'bought';
  certAt: number;
  certWarned: boolean;
  certDown: boolean;
  auto: '' | 'ansible' | 'puppet';
  ratelimit: boolean;
  orch: OrchState | null;
  ipo: boolean;
  av: number[];
  avCur: [number, number];
  geoFail: number;
  // --- the soft start ---
  /** How many steps of UNLOCKS are open. */
  unl: number;
  /** When the last one opened. */
  unlT: number;
  /** Tabs marked "neu" until the player opens them. */
  fresh: string[];
  // --- first-time lessons (lessons.ts) ---
  /** The running lesson, null if none. While it runs nothing new breaks and nobody goes bankrupt. */
  les: Les | null;
  /** Lessons waiting for the running one (the same trouble can bring two, e.g. a dead disk and the DB failover). */
  lesQ: Les[];
  /** Lessons already shown in this game. */
  seen: string[];
}
/** A first-time lesson (lessons.ts): which trouble, which step, where. */
export interface Les {
  k: string;
  /** Step: 0 what happened, 1 the fix (guided), 2 what prevents it. */
  n: number;
  s?: string;
  loc?: Loc;
  /** Extra (the CVE's software). */
  x?: string;
  /** Begun (its start effects ran). */
  b?: boolean;
  /** Has a fix to guide (decided when it begins). */
  f?: boolean;
}
/** Lessons only in the game the player sees (view.ts turns them on); bots and tests play without them unless they turn them on. */
export const LESSONS = { on: false };
/** The first time a trouble happens: its lesson starts (or waits for the running one). */
export function lesson(k: string, s?: Server | null, loc?: Loc, x?: string) {
  if (!LESSONS.on || G.seen.includes(k) || G.les?.k === k || G.lesQ.some((l) => l.k === k)) return;
  const L: Les = { k, n: 0, s: s?.name, loc, x };
  if (G.les) G.lesQ.push(L);
  else G.les = L;
  G.rev++;
}
export function markSeen(k: string) {
  if (!G.seen.includes(k)) G.seen.push(k);
}

export let G: Game = undefined as unknown as Game;

// ---------- random numbers: seeded and saved with the game ----------
export function rand(): number {
  let t = (G.seed = (G.seed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rnd = (a: number, b: number) => a + rand() * (b - a);
const pickOne = <X>(l: readonly X[]): X => l[Math.floor(rand() * l.length)]!;
export const r0 = (x: number) => Math.round(x);
/** German decimal comma. */
export const de = (x: number | string) => String(x).replace('.', ',');
/** German thousands: 12 345. */
export const num = (x: number) => {
  const s = String(Math.round(x));
  return s.length > 4 ? s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : s;
};
export const pct = (x: number) => r0(x) + ' %';

export function newServer(kind: KindId, loc: Loc, name: string): Server {
  return {
    name, kind, loc, tools: [], fail: null, aware: false, causeKnown: false, logs: kind === 'keller' ? 30 : 2, lokiData: 0, disk: 0,
    diskRate: kind === 'keller' ? 0.08 : 0.053, leak: 0, leakRate: 0, overT: 0, blip: 0, cve: null, comp: false, minerAt: 0, miner: false,
    minerKnown: false, peek: 0, warn: {}, cpu: 0, ram: 0, readyAt: 0, dsince: 0, flood: 0, rebuild: false, suspect: false, dataLost: false,
    pods: 0, br: { cpu: [], ram: [], disk: [] },
  };
}

/** A new game. */
export function newGame(prod: number, seed = (Date.now() ^ (Math.random() * 1e9)) | 0): Game {
  const k = newServer('keller', 'home', 'keller');
  k.tools.push('shop', 'pg');
  G = {
    v: 1, seed, prod, t: 0, money: 45, cust: 100, us: 0, custMax: 100, arrivals: [], lostShown: 0, lostT: -9, lostSince: 0, nlT: -999, ads: 0,
    campT: -999, msgQ: [], log: [], rev: 0, servers: [k], nameN: {}, saas: { cf: false, bunny: false, hlb: false, ur: 0, geo: '' }, ts: false,
    dbManaged: false, dbMove: false, bak: null, dns: 'keller', dnsP: null, dc: null, busy: null, q: [], outT: 0, slowT: 0, complained: false,
    spike: null, ddos: null, hacker: null, nextTrick: 0, last: {}, restarts: 0, pk: [], fx: [], income: 0, cost: 0, over: false, negT: 0,
    stats: { incidents: 0, downS: 0, releases: 0, badReleases: 0 }, cfDown: 0, tsDown: 0, maint: 0, corrupt: null, urT: 0, urSent: false,
    served: 1, cf: { grow: 0, leave: 0, arrive: 0 }, costItems: [], capWho: null, stage: 0, markets: ['de'], team: 0, cacheCold: 0,
    pooler: '', autoFail: '', readsToReplicas: false, deploy: 'manual', nextRel: 0, relN: 0, rel: null, tls: 'certbot', certAt: 0,
    certWarned: false, certDown: false, auto: '', ratelimit: false, orch: null, ipo: false, av: [], avCur: [0, 0], geoFail: 0,
    unl: 0, unlT: 0, fresh: [], les: null, lesQ: [], seen: [],
  };
  G.nextTrick = rnd(60, 75);
  say('Dein ' + PRODS[prod]!.s + ' ist live. Mehr Kunden bringen mehr Umsatz, aber auch mehr Last.');
  return G;
}

/** Restores a saved game (from `JSON.stringify(G)`); returns null if it is not one. */
export function loadGame(raw: unknown): Game | null {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as Game;
  if (g.v !== 1 || !Array.isArray(g.servers) || typeof g.t !== 'number' || g.over) return null;
  // in-flight alerts are delivered at once; their animation does not survive a reload
  G = g;
  // saves from before the soft start: everything is open
  if (typeof G.unl !== 'number') {
    G.unl = UNLOCKS.length;
    G.unlT = 0;
    G.fresh = [];
  }
  // saves from before the first-time lessons: nothing seen yet
  if (!Array.isArray(G.seen)) G.seen = [];
  if (!Array.isArray(G.lesQ)) G.lesQ = [];
  if (G.les === undefined) G.les = null;
  // saves from before the job queue: nothing waits
  if (!Array.isArray(G.q)) G.q = [];
  // saves from the old opening tutorial: a game saved in its middle goes on as a normal game, without its staged trouble
  const old = g as Game & { tut?: number };
  if (typeof old.tut === 'number' && old.tut >= 0) {
    G.hacker = null;
    const k = byName('keller');
    if (k) k.diskRate = Math.min(k.diskRate, 0.08);
  }
  delete old.tut;
  for (const p of G.pk) if (!p.done) deliver(p);
  G.pk = [];
  G.fx = [];
  return G;
}

// ---------- lookups ----------
export const servers = () => G.servers;
export const byName = (n: string | null | undefined) => (n ? (G.servers.find((s) => s.name === n) ?? null) : null);
export const kind = (s: Server) => KINDS[s.kind];
export const has = (s: Server | null | undefined, t: string) => !!s && s.tools.includes(t);
export function addTool(s: Server, t: string) {
  if (!s.tools.includes(t)) s.tools.push(t);
}
export function delTool(s: Server, ...ts: string[]) {
  s.tools = s.tools.filter((x) => !ts.includes(x));
}
export const ready = (s: Server) => !s.readyAt;
export const alive = (s: Server | null | undefined): boolean => !!s && ready(s) && !(s.fail && s.fail.whole) && !s.rebuild;
export const svcUp = (s: Server | null | undefined): boolean => alive(s) && !s!.fail;
export const dbSrv = () => G.servers.find((s) => has(s, 'pg')) ?? null;
export const promHost = () => G.servers.find((s) => has(s, 'prom')) ?? null;
export const lokiHost = () => G.servers.find((s) => has(s, 'loki')) ?? null;
export const kumaAny = () => G.servers.find((s) => has(s, 'kuma')) ?? null;
const kumaHost = (ex: Server | null) => G.servers.find((s) => has(s, 'kuma') && svcUp(s) && s !== ex) ?? null;
export const cacheSrv = () => G.servers.find((s) => has(s, 'redis') || has(s, 'memcached')) ?? null;
export const poolSrv = () => G.servers.find((s) => has(s, 'pgbouncer') || has(s, 'pgpool')) ?? null;
export const replicaSrvs = () => G.servers.filter((s) => has(s, 'pgrep'));
export const replicaSrv = () => replicaSrvs()[0] ?? null;
export const dcDown = (loc: Loc) => !!(G.dc && G.dc.loc === loc && G.t < G.dc.until);
export const cfOut = () => G.saas.cf && G.cfDown > G.t;
export const tsBlocked = (s: Server | null) => G.ts && G.tsDown > G.t && !!s && s.loc !== 'home';
export const stageN = () => G.stage;
export const maxServers = () => STAGES[G.stage]!.maxS;
/** Is this part of the soft start open yet (catalog.ts, UNLOCKS)? */
export const unlocked = (f: Feat) => G.unl > UNLOCKS.findIndex((u) => u.f === f);
/** Shop instances on a server: the shop process (manual) plus shop pods (orchestrated). */
export const shopN = (s: Server) => (has(s, 'shop') ? 1 : 0) + (has(s, 'node') ? s.pods : 0);
export const nodes = () => G.servers.filter((s) => has(s, 'node'));
export const cpSrvs = () => G.servers.filter((s) => has(s, 'cp'));
/** A node that keeps shop pods under a memory limit, like Docker. */
const limited = (s: Server) => has(s, 'docker') || has(s, 'sysd') || has(s, 'node');
export const relevant = (s: Server) =>
  shopN(s) > 0 || has(s, 'pg') || has(s, 'nginx') || has(s, 'haproxy') || has(s, 'pgrep') || has(s, 'redis') || has(s, 'memcached') || has(s, 'pgbouncer') || has(s, 'pgpool') || has(s, 'cp');

/** How long a job on this server takes: Docker images and config management make installs faster. */
export function sec(s: Server | null, x: number): number {
  let f = s && has(s, 'docker') ? 0.5 : 1;
  if (G.auto === 'ansible') f *= 0.5;
  else if (G.auto === 'puppet') f *= 0.4;
  return Math.max(1, Math.ceil(x * f));
}

export function shipped(s: Server): Server | 'bs' | null {
  if (has(s, 'loki')) return svcUp(s) ? s : null;
  if (has(s, 'promtail')) {
    const l = lokiHost();
    return l && svcUp(l) ? l : null;
  }
  if (has(s, 'vector')) return 'bs';
  return null;
}
/** The tools on a server plus what the backup puts there. */
export function svcList(s: Server): string[] {
  const l = [...s.tools];
  if (G.bak && !G.dbManaged) {
    if (dbSrv() === s) l.push(G.bak.tool);
    if (G.bak.target === s.name) l.push('bkt');
  }
  return l;
}
export const chipList = (s: Server) => {
  const l = svcList(s);
  return ORDER.filter((t) => l.includes(t));
};
export function toolName(t: string): string {
  if (G.orch && t === 'node') return ORCH[G.orch.kind].node.n;
  if (G.orch && t === 'cp') return ORCH[G.orch.kind].cp?.n ?? 'Control Plane';
  return T[t]?.n ?? t;
}
function toolCpu(t: string): number {
  if (G.orch && t === 'node') return ORCH[G.orch.kind].node.cpu;
  if (G.orch && t === 'cp') return ORCH[G.orch.kind].cp?.cpu ?? 0;
  return T[t]?.cpu ?? 0;
}
function toolRam(t: string): number {
  if (G.orch && t === 'node') return ORCH[G.orch.kind].node.ram;
  if (G.orch && t === 'cp') return ORCH[G.orch.kind].cp?.ram ?? 0;
  return T[t]?.ram ?? 0;
}
export const ddOn = () => G.servers.some((s) => has(s, 'dd'));
export const bsOn = () => G.servers.some((s) => has(s, 'vector'));
export function saasOn(k: string): boolean {
  switch (k) {
    case 'cf': return G.saas.cf;
    case 'bunny': return G.saas.bunny;
    case 'hlb': return G.saas.hlb;
    case 'geo': return !!G.saas.geo;
    case 'ur': return G.saas.ur > 0;
    case 'dd': return ddOn();
    case 'bs': return bsOn();
    case 'b2': return !!(G.bak && G.bak.target === 'b2' && !G.dbManaged);
    case 'mpg': return G.dbManaged;
    case 'ts': return G.ts;
    case 'gh': return G.deploy === 'ci' || G.deploy === 'canary';
    case 'gke': return G.orch?.kind === 'gke';
  }
  return false;
}
export const bsRate = () => 3 + r0(G.cust / 100);
export const mpgRate = () => 30 + 10 * Math.floor(G.cust / 3000);
export const revenue = () => G.income * 60;

/** Running costs in €/min, each with what it is for. */
export function costItems(): [string, number][] {
  const it: [string, number][] = [['Strom, Domain, Zahlungen', FIX]];
  if (G.stage >= 1) {
    it.push(['Team & Büro · ' + num(G.team) + ' Kunden × ' + de(TEAM_EUR[G.stage]!), r0(G.team * TEAM_EUR[G.stage]!)]);
    it.push(['Zahlungsgebühren · 2,5 % vom Umsatz', r0(revenue() * FEES)]);
  }
  for (const s of G.servers) if (kind(s).rent) it.push([s.name + ' (' + kind(s).n + ')', kind(s).rent]);
  const nd = G.servers.filter((s) => has(s, 'dd')).length;
  if (nd) it.push(['Datadog · ' + nd + ' Server × 12', 12 * nd]);
  if (bsOn()) it.push(['Better Stack · 3 + 1 pro 100 Kunden', bsRate()]);
  if (G.saas.ur === 2) it.push(['UptimeRobot Pro', 7]);
  if (G.saas.bunny) it.push(['Bunny CDN', 4]);
  if (G.saas.hlb) it.push(['Hetzner Load Balancer', 6]);
  if (G.saas.geo === 'cflb') it.push(['Cloudflare Load Balancing', 5]);
  if (G.saas.geo === 'r53') it.push(['AWS Route 53', 2]);
  if (saasOn('b2')) it.push(['Backblaze B2', 4]);
  if (G.dbManaged) it.push(['Managed PostgreSQL · wächst mit den Kunden', mpgRate()]);
  if (saasOn('gh')) it.push(['GitHub Actions', 2]);
  if (G.orch && ORCH[G.orch.kind].fee) it.push([ORCH[G.orch.kind].n + ': Control Plane', ORCH[G.orch.kind].fee]);
  if (G.tls === 'bought') it.push(['Zertifikat (gekauft, aufs Jahr gerechnet)', 1]);
  return it;
}

// ---------- the database path ----------
/** The database a shop on `s` reads from: the primary, or (US shops, reads to replicas) a replica in its region. */
function readDb(s: Server): Server | null {
  const d = dbSrv();
  if (G.readsToReplicas && d && LOCS[d.loc].region !== LOCS[s.loc].region) {
    const r = replicaSrvs().find((x) => LOCS[x.loc].region === LOCS[s.loc].region && svcUp(x));
    if (r) return r;
  }
  return d;
}
export function latMs(s: Server): number {
  if (G.dbManaged) return LOCS[s.loc].region === 'us' ? 90 : 3;
  const d = readDb(s);
  if (!d || d === s) return 0;
  return pathMs(d.loc, s.loc);
}
export function lat(s: Server): number {
  if (G.dbManaged) return LOCS[s.loc].region === 'us' ? 1.9 : 1.08;
  const d = readDb(s);
  if (!d || d === s) return 1;
  return pathFactor(pathMs(d.loc, s.loc), d.loc === 'home' || s.loc === 'home');
}

// ---------- messages ----------
export function say(m: string, cls = '') {
  G.log.unshift(m);
  G.log.length = Math.min(G.log.length, 6);
  G.rev++;
  const q = G.msgQ;
  if (q.length && q[q.length - 1]!.m === m) return;
  q.push({ m, cls });
  if (q.length > 3) q.splice(0, q.length - 3);
}

// ---------- monitoring ----------
/** Which tool would tell you about this server? `ex`: a server that just died completely. */
export function metrics(s: Server, ex?: Server | null): From | null {
  if (has(s, 'dd')) return 'dd';
  if (has(s, 'netdata') && s !== ex && alive(s)) return { s: s.name, t: 'netdata' };
  if (has(s, 'prom') && s !== ex && svcUp(s)) return { s: s.name, t: 'prom' };
  if (has(s, 'nodeexp')) {
    const h = promHost();
    if (h && h !== ex && svcUp(h)) return { s: h.name, t: 'prom' };
  }
  return null;
}
export const sees = (s: Server) => (alive(s) && !!metrics(s)) || s.peek > G.t;

export function fail(s: Server, cause: Cause, whole: boolean, auto = 0) {
  if (s.fail) return;
  s.fail = { cause, whole, at: G.t, auto };
  s.aware = false;
  s.causeKnown = false;
  G.stats.incidents++;
  lesson(FAIL_LESSON[cause] ?? cause, s, s.loc);
  const ex = whole ? s : null;
  const m = metrics(s, ex), k = kumaHost(ex);
  if (whole) {
    const dead = ['prom', 'kuma', 'netdata', 'loki'].filter((t) => has(s, t));
    if (dead.length && !m && !k) fxAt(s, dead[0]!, 'Alarm stirbt mit');
  }
  if (cause === 'dc' || cause === 'home') return; // the status page tells everybody
  const big = chipList(s).filter((t) => toolRam(t) > 3).map(toolName);
  const tail = whole && big.length > 1 ? ' Mit ihm weg: ' + big.slice(0, 4).join(', ') + '.' : '';
  if (m) alert(m, s.name + ' down: ' + CAUSE[cause] + '.' + tail, 'bad', { k: 'aware', s: s.name, known: true });
  else if (k) alert({ s: k.name, t: 'kuma' }, 'Uptime Kuma: ' + s.name + ' antwortet nicht. Grund unbekannt.', 'bad', { k: 'aware', s: s.name, known: false });
}
/** Which lesson a failure brings the first time. */
const FAIL_LESSON: Partial<Record<Cause, string>> = { oom: 'leak' };
export function alert(from: From, msg: string, cls: string, eff: Eff) {
  G.pk.push({ from, t0: G.t, dur: 1.1, msg, cls, eff });
}
function fxAt(s: Server, tool: string, txt: string) {
  G.fx.push({ s: s.name, tool, txt, t0: G.t });
}
function warnOnce(s: Server, key: string, on: boolean | null, msg: string) {
  if (!on) {
    if (s.warn[key] && on === false) s.warn[key] = false;
    return;
  }
  if (s.warn[key]) return;
  const m = metrics(s);
  if (!m) return;
  s.warn[key] = true;
  if (key === 'ram') lesson('leak', s);
  if (key === 'disk') lesson('disk', s);
  alert(m, msg, 'w', { k: 'none' });
}
function deliver(p: Packet) {
  p.done = true;
  const e = p.eff;
  if (e.k === 'aware') {
    const s = byName(e.s);
    if (s) {
      s.aware = true;
      if (e.known) s.causeKnown = true;
    }
  } else if (e.k === 'outside') {
    for (const s of G.servers) if (s.fail && relevant(s)) s.aware = true;
    if (G.rel?.bad) G.rel.known = true;
    if (G.certDown) G.certWarned = true;
  } else if (e.k === 'slow') {
    for (const n of e.ss) {
      const s = byName(n);
      if (s && !sees(s)) s.suspect = true;
    }
  } else if (e.k === 'cve') {
    for (const s of G.servers) if (cveHits(e.n, s) && !s.rebuild) s.cve = { id: e.id, n: e.n, patched: false, auto: G.t + rnd(9, 19) };
    const hit = G.servers.find((s) => s.cve?.id === e.id);
    if (hit) lesson(e.n === 'Shop-Bibliothek' ? 'cvelib' : e.n === 'Kubernetes' ? 'cvek8s' : 'cve', hit, hit.loc, e.n);
  } else if (e.k === 'rel') {
    if (G.rel) G.rel.known = true;
  }
  say(p.msg, p.cls);
}

// ---------- traffic & load ----------
const profileMult = () => 1; // room for per-product traffic profiles (catalog.ts, Product.profile)
export const traffic = () => (G.cust / 10) * (G.spike ? G.spike.m : 1) * profileMult();
export const buyers = () => (G.cust / 10) * (G.spike ? 1.3 : 1) * profileMult();
/** What reaches your servers per request; a CDN answers part of it. */
export function loadMult(): number {
  const m = G.spike ? G.spike.m : 1;
  if (G.saas.cf && !cfOut()) return 0.6 * (G.spike ? 1.6 : 1);
  if (G.saas.bunny) return 0.8 * m;
  return m;
}
/** Junk requests/s of a DDoS that get through to the shops. */
export function junk(): number {
  if (!G.ddos) return 0;
  const raw = (G.cust / 10) * 4;
  if (G.saas.cf && !cfOut()) return raw * 0.03;
  if (G.ratelimit && route().kind === 'nginx') return raw * 0.3;
  return raw;
}
export const usShare = () => (G.cust > 0 ? G.us / G.cust : 0);
export const geoOn = () => !!G.saas.geo && G.stage >= 4;

export interface Route {
  kind: 'dns' | 'nginx' | 'haproxy' | 'hlb';
  lb: Server | null;
  /** Servers with shop instances. */
  shops: Server[];
  /** Servers that get customers (EU pool, or all without geo-routing). */
  targets: Server[];
  /** Geo-routing: the US pool. */
  usTargets: Server[];
  up: (s: Server) => boolean;
  ok: boolean;
}
export function route(): Route {
  const shops = G.servers.filter((s) => shopN(s) > 0);
  const up = (s: Server) => svcUp(s) && s.blip <= G.t;
  const lbS = G.servers.find((s) => has(s, 'nginx') || has(s, 'haproxy')) ?? null;
  const grace = (g: number) => (s: Server) => up(s) || (!!s.dsince && G.t - s.dsince < g);
  const geo = geoOn();
  const pool = geo ? shops.filter((s) => LOCS[s.loc].region === 'eu') : shops;
  let kind: Route['kind'], lb: Server | null = null, targets: Server[] = [], ok = true;
  if (G.saas.hlb) {
    kind = 'hlb';
    ok = !dcDown('fsn');
    targets = ok ? pool.filter(grace(2)) : [];
  } else if (lbS) {
    lb = lbS;
    kind = has(lbS, 'nginx') ? 'nginx' : 'haproxy';
    ok = svcUp(lbS);
    targets = ok ? pool.filter(grace(kind === 'nginx' ? 7 : 2)) : [];
  } else {
    kind = 'dns';
    const d = byName(G.dns);
    if (!d || !shops.includes(d)) G.dns = shops[0]?.name ?? null;
    const dd = byName(G.dns);
    targets = dd && (!geo || LOCS[dd.loc].region === 'eu') ? [dd] : [];
  }
  let usTargets: Server[] = [];
  if (geo) usTargets = shops.filter((s) => LOCS[s.loc].region === 'us').filter(grace(G.saas.geo === 'cflb' ? 2 : 22));
  if (cfOut() && G.saas.geo !== 'r53') {
    ok = false;
    targets = [];
    usTargets = [];
  }
  return { kind, lb, shops, targets, usTargets, up, ok };
}
export const dbUp = () => {
  if (G.dbMove) return false;
  if (G.dbManaged) return !(G.maint > G.t);
  return svcUp(dbSrv());
};
/** Requests/s that go to the US pool and to the EU pool (geo-routing with a failover to the other pool). */
function split(R: Route, req: number): { eu: number; us: number } {
  if (!geoOn()) return { eu: req, us: 0 };
  let us = req * usShare(), eu = req - us;
  const usOk = R.usTargets.length > 0, euOk = R.targets.length > 0;
  if (!usOk && G.t >= G.geoFail) {
    eu += us;
    us = 0;
  } else if (!euOk && usOk && G.t >= G.geoFail) {
    us += eu;
    eu = 0;
  }
  return { eu, us };
}
const insts = (l: Server[]) => l.reduce((a, s) => a + shopN(s), 0);
/** Shop CPU factor that does not depend on the server: nginx cache, application cache. */
export const shopF = (R: Route) => (R.kind === 'nginx' ? 0.7 : 1) * (cacheUp() ? 0.9 : 1);
export const cacheUp = () => {
  const c = cacheSrv();
  return !!c && svcUp(c) && G.t >= G.cacheCold;
};
/** Queries per request that reach Postgres: the cache answers some, a fresh cache none. */
export function dbF(): number {
  const c = cacheSrv();
  let f = PG_CPU * (1 + G.cust / DB_GROW);
  if (c && svcUp(c)) f *= G.t < G.cacheCold ? 1.3 : has(c, 'redis') ? 0.5 : 0.6;
  return f;
}
/** Connections the shops open to Postgres, and how many it takes. */
export function conns(): { open: number; limit: number; toPg: number } {
  const open = G.servers.reduce((a, s) => a + (has(s, 'shop') ? CONN_SHOP : 0) + (has(s, 'node') ? s.pods * CONN_POD : 0), 0);
  const p = poolSrv();
  if (p && svcUp(p) && (G.pooler === 'pgbouncer' || G.pooler === 'pgpool')) return { open, limit: 1e9, toPg: Math.min(open, 50) };
  return { open, limit: G.pooler === 'maxconn' ? 500 : PG_MAX_CONN, toPg: open };
}

/** CPU demand per server for a given number of requests/s reaching your servers (rows for the breakdown). */
export function loads(req: number, R: Route): Map<Server, Rows> {
  const out = new Map<Server, Rows>();
  const add = (s: Server, a: string, v: number) => {
    if (!out.has(s)) out.set(s, []);
    out.get(s)!.push([a, v]);
  };
  const { eu, us } = split(R, req);
  const f = shopF(R);
  const pools: [Server[], number][] = [[R.targets, eu], [R.usTargets, us]];
  for (const [pool, r] of pools) {
    const n = insts(pool);
    if (!n || !r) continue;
    const share = r / n;
    for (const s of pool) {
      if (!R.up(s)) continue;
      const k = shopN(s);
      const v = share * k * REQ_CPU * f * lat(s);
      add(s, 'Shop-Anfragen: ' + de((share * k).toFixed(1)) + ' /s × ' + de(REQ_CPU) + (k > 1 ? ' (' + k + ' Pods)' : '') + (R.kind === 'nginx' ? ' × 0,7 (nginx-Cache)' : '') + (cacheUp() ? ' × 0,9 (Cache)' : '') + (lat(s) > 1 ? ' × ' + de(lat(s)) + ' (DB-Weg)' : ''), v);
    }
  }
  const d = dbSrv();
  if (d && !G.dbManaged) {
    const q = req * dbF();
    const reps = replicaSrvs().filter((x) => svcUp(x));
    const spread = G.pooler === 'pgpool' && reps.length > 0;
    const usReads = G.readsToReplicas ? reps.filter((x) => LOCS[x.loc].region === 'us') : [];
    let prim = q;
    if (spread) {
      const share = (0.6 * q) / (reps.length + 1);
      prim = 0.4 * q + share;
      for (const r of reps) add(r, 'Lese-Abfragen über Pgpool-II', share);
    } else if (usReads.length && us > 0) {
      const v = (us / Math.max(req, 0.001)) * q * 0.7;
      prim -= v;
      add(usReads[0]!, 'Lese-Abfragen der US-Shops', v);
    }
    add(d, 'Postgres-Abfragen: ' + de(req.toFixed(1)) + ' /s × ' + de(dbF().toFixed(2)) + (spread ? ', 60 % Lesen verteilt' : ''), prim);
    const c = conns();
    if (G.pooler === 'maxconn' && c.toPg > PG_MAX_CONN) add(d, 'Verbindungen: ' + c.toPg + ' Prozesse', c.toPg * 0.05);
    for (const r of replicaSrvs()) if (svcUp(r)) add(r, 'Replikation', req * 0.05);
  }
  const c = cacheSrv();
  if (c && svcUp(c)) add(c, 'Cache-Abfragen', req * 0.08);
  const p = poolSrv();
  if (p && svcUp(p) && G.pooler) add(p, 'Verbindungen bündeln', req * (G.pooler === 'pgpool' ? 0.06 : 0.02));
  return out;
}
export function baseCpu(s: Server): number {
  let b = 0;
  for (const t of svcList(s)) b += toolCpu(t);
  return b;
}
export function baseRam(s: Server): number {
  let b = 0;
  for (const t of svcList(s)) b += toolRam(t);
  if (has(s, 'node')) b += s.pods * POD_RAM;
  return b;
}
/** Customers the current setup can serve before the busiest server hits 100 % CPU. */
export function capacity(): number {
  const R = route();
  if (!insts(R.targets.filter(R.up)) && !insts(R.usTargets.filter(R.up))) return 0;
  if (!dbUp()) return 0;
  const lm = G.saas.cf && !cfOut() ? 0.6 : G.saas.bunny ? 0.8 : 1;
  const per = loads((1 / 10) * lm, R); // demand per customer
  let L = 1e9, who: Server | null = null;
  for (const [s, rows] of per) {
    if (!alive(s)) continue;
    const k = rows.reduce((a, x) => a + x[1], 0);
    if (k <= 0) continue;
    const v = Math.max(0, kind(s).cap - baseCpu(s) - (s.miner ? 0.75 * kind(s).cap : 0)) / k;
    if (v < L) {
      L = v;
      who = s;
    }
  }
  G.capWho = who?.name ?? null;
  const c = conns();
  if (c.toPg > c.limit) L = Math.min(L, G.cust * (c.limit / c.toPg));
  return L > 1e8 ? 0 : Math.round(L / 10) * 10;
}
/** The market: how many customers there can be at most, and how many of them in the USA. */
export function market(): { all: number; us: number; usFast: boolean } {
  let all = 0, us = 0;
  const fast = usFast();
  for (const m of G.markets) {
    const M = MARKETS[m];
    const n = m === 'us' && !fast ? M.slow! : M.size;
    all += n;
    if (m === 'us') us = n;
  }
  return { all, us, usFast: fast };
}
/** Americans buy when the shop is fast for them: a shop in the USA that gets their traffic through geo-routing. */
export function usFast(): boolean {
  if (!geoOn()) return false;
  const R = route();
  return R.usTargets.some((s) => R.up(s) && lat(s) < 1.5);
}

// ---------- the cluster ----------
export function cpUp(): boolean {
  const o = G.orch;
  if (!o) return false;
  if (o.kind === 'gke') return !dcDown('gcp');
  const cps = cpSrvs();
  if (!cps.length) return false;
  const live = cps.filter((s) => svcUp(s) && s.cpu <= 100).length;
  return live > cps.length / 2;
}
/** Free requests on a node: CPU and RAM the scheduler can still give to pods. */
export function nodeFree(s: Server): { cpu: number; ram: number } {
  const K = kind(s);
  let bc = 0, br = 0;
  for (const t of svcList(s)) {
    bc += toolCpu(t);
    br += toolRam(t);
  }
  return { cpu: K.cap - bc - s.pods * POD_CPU, ram: K.ramCap - br - s.pods * POD_RAM };
}
const schedulable = (s: Server) => has(s, 'node') && svcUp(s) && (ORCH[G.orch!.kind].podsOnCp || !has(s, 'cp'));
/** The autoscaler's wish: enough pods that each gets at most 70 % of its CPU request. */
export function hpaWant(): number {
  const R = route();
  const need = (G.cust / 10) * loadMult() * REQ_CPU * shopF(R) * 1.1 + junk() * REQ_CPU;
  const manual = G.servers.filter((s) => has(s, 'shop') && R.up(s)).length;
  return Math.max(2, Math.min(80, Math.ceil(need / (POD_CPU * 0.7)) - manual));
}
export const wantPods = () => (G.orch ? (G.orch.hpa && ORCH[G.orch.kind].hpa ? G.orch.hpaWant : G.orch.replicas) : 0);
function orchStep() {
  const o = G.orch;
  if (!o) return;
  const O = ORCH[o.kind];
  if (o.hpa && O.hpa && G.t - o.hpaT >= 4 && cpUp()) {
    o.hpaT = G.t;
    o.hpaWant = hpaWant();
  }
  if (G.t - o.tick < 0.5) return;
  o.tick = G.t;
  if (!cpUp()) return;
  // pods of a node that is gone for longer than the eviction delay start elsewhere
  for (const s of nodes()) if (s.pods && !svcUp(s) && s.fail && G.t - s.fail.at >= O.resched) s.pods = 0;
  for (const s of nodes()) if (s.pods && (s.rebuild || !ready(s))) s.pods = 0;
  const want = wantPods();
  const total = nodes().reduce((a, s) => a + s.pods, 0);
  if (total > want) {
    const s = nodes().filter((x) => x.pods > 0).sort((a, b) => (svcUp(a) ? 1 : 0) - (svcUp(b) ? 1 : 0) || b.pods - a.pods)[0];
    if (s) s.pods--;
    o.pending = 0;
    return;
  }
  if (total === want) {
    o.pending = 0;
    return;
  }
  const cand = nodes().filter((s) => schedulable(s) && nodeFree(s).cpu >= POD_CPU && nodeFree(s).ram >= POD_RAM);
  if (!cand.length) {
    o.pending = want - total;
    if (o.kind === 'gke' && o.scaling === 0 && G.servers.length < maxServers()) {
      o.scaling = 1;
      const s = orderServer('e2', 'gcp', true);
      s.tools.push('node');
      say('GKE-Autoscaler: ' + o.pending + ' Pods warten, ein neuer Node kommt (' + s.name + ').', 'g');
    }
    return;
  }
  const byLoc = (l: Loc) => nodes().filter((x) => x.loc === l).reduce((a, x) => a + x.pods, 0);
  cand.sort((a, b) => (o.spread ? byLoc(a.loc) - byLoc(b.loc) : 0) || a.pods - b.pods || nodeFree(b).cpu - nodeFree(a).cpu);
  cand[0]!.pods++;
  o.pending = Math.max(0, want - total - 1);
}

// ---------- the main step ----------
export function step(dt: number) {
  if (G.over) return;
  G.t += dt;
  if (G.spike && G.t > G.spike.until) {
    const k = G.spike.ok / Math.max(1, G.spike.n), gain = Math.round(G.cust * 0.2 * k * k * room());
    G.spike = null;
    if (gain > 2) {
      addCust(gain, 7);
      say('Der Ansturm ist vorbei. ' + num(gain) + ' neue Kunden bleiben bei dir.', 'g');
    } else say('Der Ansturm ist vorbei. Kaum jemand ist geblieben: der Shop war zu langsam.');
  }
  if (G.ddos && G.t > G.ddos.until) {
    G.ddos = null;
    say('Der DDoS-Angriff hat aufgehört.', 'g');
  }
  for (const s of G.servers) {
    if (s.readyAt && G.t >= s.readyAt) {
      s.readyAt = 0;
      if (G.orch?.kind === 'gke' && s.loc === 'gcp') G.orch.scaling = 0;
      say(s.name + ' ist geliefert und bereit.', 'g');
    }
    if (s.fail && s.fail.auto && G.t >= s.fail.auto) {
      s.fail = null;
      s.aware = false;
      s.causeKnown = false;
      s.overT = 0;
      if (cacheSrv() === s) G.cacheCold = G.t + (has(s, 'redis') ? 3 : 15);
      say(s.name + ' ist wieder da.', 'g');
    }
  }
  if (G.dnsP && G.t >= G.dnsP.at) {
    G.dns = G.dnsP.s;
    G.dnsP = null;
    say('DNS zeigt jetzt auf ' + G.dns + '.', 'g');
  }
  orchStep();
  const R0 = route();
  for (const s of R0.shops) {
    if (!R0.up(s)) {
      if (!s.dsince) s.dsince = G.t;
    } else s.dsince = 0;
  }
  if (geoOn()) {
    const usOk = R0.usTargets.length > 0, euOk = R0.targets.length > 0;
    if ((!usOk || !euOk) && G.geoFail <= 0) G.geoFail = G.t + (G.saas.geo === 'cflb' ? 2 : 22);
    if (usOk && euOk) G.geoFail = 0;
  }
  const R = route();
  const req = (G.cust / 10) * loadMult() + junk(); // requests/s that reach your servers
  const L = loads(req, R);
  for (const s of G.servers) {
    const bc: Rows = [], br: Rows = [];
    let cpu = 0, ram = 0;
    const K = kind(s);
    for (const t of svcList(s)) {
      const c = toolCpu(t), m = toolRam(t);
      cpu += c;
      ram += m;
      if (c) bc.push([toolName(t), c]);
      if (m) br.push([toolName(t), m]);
    }
    if (has(s, 'node') && s.pods) {
      ram += s.pods * POD_RAM;
      br.push(['Shop-Pods: ' + s.pods + ' × ' + POD_RAM, s.pods * POD_RAM]);
    }
    for (const [a, v] of L.get(s) ?? []) {
      cpu += v;
      bc.push([a, v]);
    }
    if (s.miner) {
      const v = 0.75 * K.cap;
      cpu += v;
      bc.push(['??? unbekannter Prozess', v]);
    }
    if (shopN(s) && s.leak > 0.5) {
      ram += s.leak;
      br.push(['Shop-Speicherleck', s.leak]);
    }
    if (has(s, 'pg')) {
      const c = conns();
      if (G.pooler === 'maxconn' && c.toPg > PG_MAX_CONN) {
        const v = c.toPg * 0.04;
        ram += v;
        br.push(['Verbindungen: ' + c.toPg + ' × 0,04', v]);
      }
    }
    s.cpu = (cpu / K.cap) * 100;
    s.ram = Math.min(100, (ram / K.ramCap) * 100);
    s.br.cpu = bc.map(([a, v]) => [a, (v / K.cap) * 100]);
    s.br.ram = br.map(([a, v]) => [a, (v / K.ramCap) * 100]);
    s.br.disk = [['System', 8]];
    if (has(s, 'pg')) s.br.disk.push(['Postgres-Daten', 15]);
    if (has(s, 'pgrep')) s.br.disk.push(['Replica-Daten', 15]);
    if (has(s, 'loki')) s.br.disk.push(['Loki: Logs aller Server', 25 + s.lokiData]);
    if (has(s, 'docker')) s.br.disk.push(['Docker-Images', 4]);
    if (has(s, 'node')) s.br.disk.push(['Container-Images', 6]);
    if (G.bak && G.bak.target === s.name && !G.dbManaged) s.br.disk.push([BK[G.bak.tool].n + '-Backups von ' + (dbSrv()?.name ?? '?'), BK[G.bak.tool].disk]);
    s.br.disk.push(['eigene Logs', s.logs]);
    s.disk = Math.min(100, s.br.disk.reduce((a, x) => a + x[1], 0));
    if (!alive(s)) {
      s.cpu = 0;
      continue;
    }
    // a lesson runs: nothing else grows towards a crash meanwhile (only the server it is about goes on)
    if (G.les && G.les.s !== s.name) continue;
    // memory leak
    if (shopN(s)) s.leak += s.leakRate * dt;
    const limit = limited(s);
    if (shopN(s) && limit && 28 + s.leak >= 46) {
      s.leak = 0;
      s.blip = G.t + (has(s, 'docker') || has(s, 'node') ? 1.5 : 2);
      if (metrics(s)) say((has(s, 'node') ? 'Kubernetes: ein Shop-Pod' : has(s, 'docker') ? 'Docker: der Shop' : 'systemd: der Shop') + ' auf ' + s.name + ' lief ins Speicherlimit und wurde neu gestartet.', 'g');
      s.warn.ram = false;
    } else if (shopN(s) && s.ram >= 100) fail(s, 'oom', true);
    // logs
    const sh = shipped(s), flood = s.flood > G.t;
    const capL = sh ? 3 : has(s, 'logrotate') && !flood ? 20 : 1e9;
    // a shipper whose target is down: the logs stay here, at the normal pace (the chatty bursts went out before)
    const lost = !sh && (has(s, 'promtail') || (has(s, 'loki') && !svcUp(s)));
    if (flood && sh && sh !== 'bs' && sh !== s) sh.lokiData += 4 * dt;
    else if (flood && sh === s) s.lokiData += 4 * dt;
    s.logs = Math.min(capL, s.logs + (lost && !flood ? Math.min(s.diskRate, 0.107) : s.diskRate) * dt);
    if (has(s, 'loki') && !flood) s.lokiData = Math.max(0, s.lokiData - 1.33 * dt); // retention: old chunks go after about a day
    if (s.disk >= 100 && !s.fail) fail(s, 'disk', false);
    // overload
    // a shop process falls over when it is overloaded; Postgres, caches and pods (CPU limits) only get slow
    if (s.cpu > 125 && !s.fail && has(s, 'shop')) {
      s.overT += dt;
      if (s.overT > 4) fail(s, 'overload', false);
    } else s.overT = Math.max(0, s.overT - dt);
    // compromise
    if (s.cve && !s.cve.patched && !G.les) {
      const p = s.cve.n === 'OpenSSH' && G.ts ? 0 : has(s, 'crowdsec') ? 0.00187 : 0.00533;
      if (!s.comp && rand() < dt * p) {
        s.comp = true;
        s.minerAt = G.t + rnd(6, 165);
      }
      autoPatch(s);
    }
    if (s.comp && !s.miner && G.t > s.minerAt && !G.les) {
      s.miner = true;
      lesson('miner', s);
    }
    // early warnings (only if a metrics tool looks at this server)
    warnOnce(s, 'ram', shopN(s) && !limit && s.ram >= 85 ? true : s.ram < 70 ? false : null, 'Warnung: RAM ' + r0(s.ram) + ' % auf ' + s.name + ', der Shop wächst.');
    warnOnce(s, 'disk', s.disk >= 85 && s.disk < 100 ? true : s.disk < 70 ? false : null, 'Warnung: Disk ' + r0(s.disk) + ' % auf ' + s.name + '.');
    warnOnce(s, 'miner', s.miner ? true : null, 'CPU-Bedarf ' + r0(s.cpu) + ' % auf ' + s.name + ': unbekannter Prozess „xmrig“.');
    if (s.miner && s.warn.miner && metrics(s)) s.minerKnown = true;
    warnOnce(s, 'cpu', s.cpu >= 100 && !s.miner ? true : s.cpu < 85 ? false : null, 'Warnung: CPU-Bedarf ' + r0(s.cpu) + ' % auf ' + s.name + ': mehr Anfragen, als er schafft.');
  }
  autoFailover();
  failoverLesson();
  if (G.orch && (G.orch.kind === 'gke' ? dcDown('gcp') : cpSrvs().length > 0 && !cpUp())) lesson('cp');
  // income
  const served = servedShare(R, req);
  G.served = served;
  G.income = buyers() * served * EUR_REQ;
  if (G.spike) {
    G.spike.n += dt;
    G.spike.ok += served * dt;
  }
  customers(dt, served);
  G.costItems = costItems();
  G.cost = G.costItems.reduce((a, x) => a + x[1], 0) / 60;
  G.money += (G.income - G.cost) * dt;
  // availability: share of time with at least 75 % served, in 10 s buckets
  G.avCur[0] += dt;
  if (served >= 0.75) G.avCur[1] += dt;
  else G.stats.downS += dt;
  if (G.avCur[0] >= AV_BUCKET) {
    G.av.push(G.avCur[1] / G.avCur[0]);
    if (G.av.length > AV_N) G.av.shift();
    G.avCur = [0, 0];
  }
  // UptimeRobot looks at the shop from outside
  if (G.saas.ur) {
    if (served < 0.5) {
      G.urT += dt;
      if (G.urT >= (G.saas.ur === 2 ? 2 : 7) && !G.urSent) {
        G.urSent = true;
        alert('ur', 'UptimeRobot: dein Shop antwortet nicht' + (served > 0 ? ' oder nur halb' : '') + '.', 'bad', { k: 'outside' });
      }
    } else {
      G.urT = 0;
      G.urSent = false;
    }
  }
  // outage → complaints
  if (served < 0.25) {
    G.outT += dt;
    // A server that fails unnoticed during an outage that was already complained about (e.g. Hacker News) brings a new complaint.
    const blind = G.servers.some((s) => s.fail && relevant(s) && !s.aware);
    if (!blind) G.cBlind = false;
    if (G.outT >= COMPLAIN && (!G.complained || (blind && !G.cBlind))) {
      G.complained = true;
      if (blind) G.cBlind = true;
      if (blind || !G.servers.some((s) => s.fail) || (G.rel?.bad && !G.rel.known) || G.certDown)
        alert('cloud', G.certDown ? 'Kunden: der Browser warnt, das Zertifikat ist abgelaufen!' : 'Kunden beschweren sich: der Shop geht nicht!', 'bad', { k: 'outside' });
    }
  } else {
    G.outT = 0;
    G.complained = false;
    G.cBlind = false;
  }
  if (served >= 0.25 && served < 0.75) {
    G.slowT += dt;
    if (G.slowT > 10) {
      G.slowT = -22;
      alert('cloud', G.rel?.bad && !G.rel.known ? 'Kunden: beim Bezahlen kommt oft ein Fehler.' : 'Kunden: der Shop ist furchtbar lahm.', 'w', G.rel?.bad ? { k: 'rel' } : { k: 'slow', ss: R.targets.map((s) => s.name) });
      if (!G.rel?.bad) lesson('slow');
    }
  } else if (G.slowT > 0) G.slowT = 0;
  else G.slowT = Math.min(0, G.slowT + dt);
  if (G.money < 0 && !G.les) {
    G.negT += dt;
    if (G.negT > 15) end();
  } else G.negT = 0;
  stageStep();
  unlockStep();
  releaseStep();
  certStep();
  // busy admin
  if (G.busy) {
    G.busy.left -= dt;
    if (G.busy.left <= 0) {
      const b = G.busy;
      G.busy = null;
      G.rev++;
      ACTS[b.act.id]!.done(b.act);
    }
  }
  queueStep();
  // alert packets
  for (const p of G.pk) if (!p.done && G.t - p.t0 >= p.dur) deliver(p);
  G.pk = G.pk.filter((p) => !p.done || G.t - p.t0 < p.dur + 0.6);
  G.fx = G.fx.filter((f) => G.t - f.t0 < 2.5);
  hackerStep(dt);
  incidentStep();
}

/** Share of the buyers' requests answered in time (0..1), with all the reasons that can cut it. */
function servedShare(R: Route, req: number): number {
  if (!dbUp() || G.certDown) return 0;
  const { eu, us } = split(R, req);
  let served = 0, w = 0;
  const perf = (s: Server) => (R.up(s) ? Math.min(1, 100 / Math.max(1, s.cpu)) : 0);
  for (const [pool, r] of [[R.targets, eu], [R.usTargets, us]] as [Server[], number][]) {
    if (r <= 0) continue;
    const n = insts(pool);
    w += r;
    if (!n) continue;
    served += (r * pool.reduce((a, s) => a + perf(s) * shopN(s), 0)) / n;
  }
  served = w ? served / w : 0;
  // every request needs the database (and the pooler in front of it): if they are over 100 %, everything waits
  const d = dbSrv(), p = poolSrv();
  if (d && !G.dbManaged && d.cpu > 100) served *= 100 / d.cpu;
  if (p && G.pooler && G.pooler !== 'maxconn' && p.cpu > 100 && p !== d) served *= 100 / p.cpu;
  if (G.corrupt) served *= 0.35;
  const c = conns();
  if (c.toPg > c.limit) served *= c.limit / c.toPg;
  if (G.rel?.bad) served *= 1 - G.rel.broken;
  if (G.ratelimit && R.kind === 'nginx') served *= 0.97;
  return served;
}
/** Room left in the markets (1 = empty, 0 = everybody who would buy already does). */
export function room(): number {
  return Math.max(0, 1 - G.cust / market().all);
}
function customers(dt: number, served: number) {
  let arr = 0;
  for (const a of G.arrivals) {
    const d = Math.min(a.left, a.rate * dt);
    a.left -= d;
    G.cust += d;
    G.us += d * a.us;
    arr += d;
  }
  G.arrivals = G.arrivals.filter((a) => a.left > 0.01);
  const M = market();
  const featF = G.deploy === 'freeze' && G.stage >= 1 ? 0.75 : 1;
  const grow = served >= 0.9 ? dt * (0.16 + G.cust * STAGES[G.stage]!.g) * room() * featF : 0;
  // new customers come where there is room: the USA by its share of the empty market
  const euRoom = Math.max(0, M.all - M.us - (G.cust - G.us)), usRoom = Math.max(0, M.us - G.us);
  const usF = euRoom + usRoom > 0 ? usRoom / (euRoom + usRoom) : 0;
  G.cust += grow;
  G.us += grow * usF;
  let leave = 0;
  if (served < 0.25 && G.outT >= COMPLAIN) leave = LEAVE;
  else if (served < 0.75 && G.slowT > 3) leave = LEAVE / 3;
  let lv = 0;
  if (leave) {
    lv = Math.min(G.cust - 10, G.cust * leave * dt);
    G.us -= lv * usShare();
    G.cust = Math.max(10, G.cust - lv);
    G.lostShown += lv;
    G.lostT = G.t;
    if (!G.lostSince) G.lostSince = G.t;
  }
  // Americans who find the shop slow drift away until only the slow-market share is left
  if (G.us > M.us) {
    const d = Math.min(G.us - M.us, G.us * 0.00533 * dt);
    G.us -= d;
    G.cust -= d;
    lv += d;
  }
  G.us = Math.max(0, Math.min(G.us, G.cust));
  const a = Math.min(1, dt / 4);
  G.cf.grow += ((grow / dt) * 60 - G.cf.grow) * a;
  G.cf.leave += ((lv / dt) * 60 - G.cf.leave) * a;
  G.cf.arrive += ((arr / dt) * 60 - G.cf.arrive) * a;
  if (G.lostShown >= 3 && (G.t - G.lostT > 3 || G.t - G.lostSince > 15)) {
    G.lostSince = leave ? G.t : 0;
    say(num(G.lostShown) + ' Kunden sind zur Konkurrenz gegangen: ' + (served < 0.25 ? 'der Shop war weg.' : 'der Shop war zu lahm.'), 'w');
    G.lostShown = 0;
  }
  G.custMax = Math.max(G.custMax, G.cust);
  if (G.stage >= 1) G.team += (G.cust - G.team) * Math.min(1, dt / 90);
}
export function addCust(n: number, secs: number, us = 0) {
  G.arrivals.push({ left: n, rate: n / secs, us });
}
export const availability = () => (G.av.length ? G.av.reduce((a, x) => a + x, 0) / G.av.length : 1);
function stageStep() {
  const next = STAGES[G.stage + 1];
  if (next && G.custMax >= next.at) {
    G.stage++;
    if (G.stage === 1) {
      G.team = G.cust;
      G.nextRel = G.t + 30;
      G.certAt = G.t + rnd(180, 240);
    }
    say(next.news, 'g');
  }
  if (!G.ipo && G.cust >= IPO_CUST && G.av.length >= AV_N && availability() >= IPO_AVAIL) {
    G.ipo = true;
    say('Börsengang! ' + num(G.cust) + ' Kunden, ' + de((availability() * 100).toFixed(1)) + ' % verfügbar. Die Glocke läutet für deinen Shop.', 'g');
  }
}
/** The soft start: opens the next step when its time has come and nothing is down (catalog.ts, UNLOCKS). */
function unlockStep() {
  if (G.unl >= UNLOCKS.length || G.les) return;
  if (G.stage >= 1) {
    // the Startup phase brings whatever is still held back
    const rest = UNLOCKS.slice(G.unl);
    G.unl = UNLOCKS.length;
    G.unlT = G.t;
    for (const u of rest) G.fresh.push(...u.tabs);
    say('Neu dazu: ' + rest.map((u) => '„' + u.tabs[0] + '“').join(', ') + '.', 'g');
    return;
  }
  const u = UNLOCKS[G.unl]!;
  if (G.t - G.unlT < 37 || (G.t < u.at && !(u.cust && G.cust >= u.cust))) return;
  if (G.servers.some((s) => s.fail) || G.spike) return;
  G.unl++;
  G.unlT = G.t;
  G.fresh.push(...u.tabs);
  G.nextTrick = Math.max(G.nextTrick, G.t + 22); // time to read before the new trouble
  say(u.news, 'g');
}
function end() {
  if (G.over) return;
  G.over = true;
  G.rev++;
}

// ---------- releases (from the Startup phase on) ----------
function releaseStep() {
  if (G.stage < 1) return;
  const r = G.rel;
  if (r && r.bad && r.auto && G.t >= r.auto) {
    G.rel = null;
    say('Argo Rollouts: Canary ' + r.v + ' hatte zu viele Fehler und wurde automatisch zurückgerollt.', 'g');
  }
  if (G.les) G.nextRel = Math.max(G.nextRel, G.t + 15); // no release while a lesson runs
  if (G.t < G.nextRel || G.deploy === 'freeze' || G.rel?.bad) return;
  G.nextRel = G.t + rnd(112, 172);
  const shops = route().shops;
  if (!shops.length) return;
  G.relN++;
  const v = '2.' + G.relN;
  G.stats.releases++;
  const bad = rand() < 0.2;
  if (!bad) {
    G.rel = null;
    say('Das Dev-Team hat Version ' + v + ' ausgerollt: ein neues Feature.', '');
    return;
  }
  G.stats.badReleases++;
  const n = insts(shops);
  const canary = G.deploy === 'canary' && !!G.orch && ORCH[G.orch.kind].hpa;
  const ci = G.deploy === 'ci' || (G.deploy === 'canary' && !canary);
  const broken = canary ? 0.05 : ci ? Math.min(1, 1 / Math.max(1, n)) : 1;
  G.rel = { v, bad: true, broken, known: ci || canary, at: G.t, auto: canary ? G.t + 7 : 0 };
  lesson('rel', null, undefined, v);
  if (canary) say('Canary ' + v + ' bekommt 5 % der Kunden. Die Fehlerquote steigt.', 'w');
  else if (ci) say('GitHub Actions: der Health-Check von ' + v + ' schlägt fehl, Rollout gestoppt. ' + (n > 1 ? '1 von ' + n + ' Shops hat die kaputte Version.' : 'Dein einziger Shop hat sie.'), 'bad');
  else say('Das Dev-Team hat Version ' + v + ' ausgerollt.', '');
}

// ---------- TLS certificate (from the Startup phase on) ----------
function certStep() {
  if (G.stage < 1 || !G.certAt) return;
  const left = G.certAt - G.t;
  const watch = G.saas.ur > 0 || !!kumaAny();
  if (!G.certWarned && left < 30 && left > 0 && watch && G.tls !== 'edge' && G.tls !== 'dns01') {
    if (G.tls === 'bought' || certbotFails()) {
      G.certWarned = true;
      alert(G.saas.ur ? 'ur' : { s: kumaAny()!.name, t: 'kuma' }, (G.saas.ur ? 'UptimeRobot' : 'Uptime Kuma') + ': das TLS-Zertifikat läuft bald ab.' + (G.tls === 'certbot' ? ' certbot hat nicht erneuert.' : ''), 'w', { k: 'none' });
    }
  }
  if (left > 0) return;
  if (G.certDown) return;
  if (G.les) {
    G.certAt = G.t + 11; // not while a lesson runs
    return;
  }
  if (G.tls === 'edge' || G.tls === 'dns01' || (G.tls === 'certbot' && !certbotFails())) {
    G.certAt = G.t + rnd(180, 240);
    G.certWarned = false;
    return;
  }
  G.certDown = true;
  G.stats.incidents++;
  lesson('cert');
  say('Das TLS-Zertifikat ist abgelaufen. Browser zeigen „Verbindung nicht sicher“.', 'bad');
}
/** certbot's HTTP challenge goes through the load balancer and lands on another shop: the renewal fails. */
export const certbotFails = () => route().shops.length > 1 && route().kind !== 'dns';

// ---------- attacker ----------
function hackerStep(dt: number) {
  const h = G.hacker;
  if (!h) return;
  const s = byName(h.s);
  if (G.les && G.les.k !== 'ssh') return; // he waits while another lesson runs
  // in his lesson the attacker waits short of the door until the player locks him out
  h.k = G.les?.k === 'ssh' ? Math.min(0.55, h.k + dt / h.dur) : h.k + dt / h.dur;
  if (!s) {
    G.hacker = null;
    return;
  }
  if (G.ts) {
    G.hacker = null;
    say('Tailscale: SSH ist von außen zu. Der Angreifer findet nichts.', 'g');
    return;
  }
  if (has(s, 'crowdsec') && h.k > 0.12) {
    G.hacker = null;
    say('CrowdSec: die IP steht auf der Blockliste. Abgewiesen.', 'g');
    return;
  }
  if (h.k >= 1) {
    G.hacker = null;
    if (!alive(s)) return;
    if (has(s, 'fail2ban')) {
      say('fail2ban: nach 5 Fehlversuchen gesperrt.', 'g');
      return;
    }
    s.comp = true;
    s.minerAt = G.t + rnd(3, 9);
    fxAt(s, chipList(s)[0] ?? 'shop', 'eingeloggt');
  }
}

// ---------- CVEs ----------
export interface CveKind {
  n: string;
  stage: number;
}
export const CVE_KINDS: readonly CveKind[] = [
  { n: 'OpenSSH', stage: 0 },
  { n: 'PostgreSQL', stage: 0 },
  { n: 'nginx', stage: 0 },
  { n: 'HAProxy', stage: 0 },
  { n: 'Redis', stage: 1 },
  { n: 'Shop-Bibliothek', stage: 3 },
  { n: 'Kubernetes', stage: 3 },
];
export function cveHits(n: string, s: Server): boolean {
  switch (n) {
    case 'OpenSSH': return true;
    case 'PostgreSQL': return has(s, 'pg') || has(s, 'pgrep');
    case 'nginx': return has(s, 'nginx');
    case 'HAProxy': return has(s, 'haproxy');
    case 'Redis': return has(s, 'redis');
    case 'Shop-Bibliothek': return shopN(s) > 0;
    case 'Kubernetes': return has(s, 'node') && G.orch?.kind !== 'gke';
  }
  return false;
}
/** unattended-upgrades (or the provider) patches by itself; services restart, now and then one hangs. */
function autoPatch(s: Server) {
  const c = s.cve!;
  if (c.n === 'Shop-Bibliothek' || c.n === 'Kubernetes') return; // only a new image / a cluster upgrade fixes these
  if (!has(s, 'unatt') || G.t <= c.auto) return;
  c.patched = true;
  const drained = has(s, 'node') && G.orch?.kured;
  if (relevant(s) && !drained && rand() < 0.25) {
    say('unattended-upgrades hat ' + s.name + ' gepatcht und dabei Dienste neu gestartet.');
    fail(s, 'update', false);
  } else if (drained) {
    s.blip = G.t + 2;
    say('kured: ' + s.name + ' wurde geleert, gepatcht und neu gestartet. Die Pods liefen derweil woanders.', 'g');
  } else say('unattended-upgrades hat ' + s.name + ' gepatcht.', 'g');
}

// ---------- automatic DB failover (Patroni) ----------
function autoFailover() {
  if (G.autoFail !== 'patroni' || G.dbManaged || G.dbMove) return;
  const d = dbSrv();
  if (!d || svcUp(d) || !has(d, 'patroni')) return;
  const since = d.fail ? G.t - d.fail.at : 0;
  // Patroni only promotes a replica in the same region (a primary across the ocean would slow every shop)
  const cand = replicaSrvs().filter((x) => svcUp(x) && has(x, 'patroni'));
  const r = cand.find((x) => LOCS[x.loc].region === LOCS[d.loc].region); // replicas abroad are tagged nofailover
  if (since >= 4 && r) {
    failover(r);
    say('Patroni: ' + d.name + ' antwortet nicht. ' + r.name + ' ist jetzt Primary.', 'g');
  }
}

/** The database is down and a replica could take over by hand: the failover lesson. */
function failoverLesson() {
  if (!LESSONS.on || G.seen.includes('failover') || G.autoFail === 'patroni' || G.dbManaged) return;
  const d = dbSrv();
  if (d && !svcUp(d) && (d.aware || d.fail?.cause === 'dc' || d.fail?.cause === 'home') && replicaSrvs().some((x) => svcUp(x))) lesson('failover', d);
}

// ---------- incidents: things just break; rare at first, more often later ----------
interface Weak {
  k: string;
  s?: Server;
  loc?: Loc;
}
function weak(): Weak[] {
  const w: Weak[] = [];
  const ss = G.servers.filter((s) => svcUp(s));
  for (const s of ss) {
    if (shopN(s) && !limited(s) && s.leakRate < 0.67) w.push({ k: 'leak', s });
    if (relevant(s) && !shipped(s) && !has(s, 'logrotate')) w.push({ k: 'logs', s });
    if (!has(s, 'fail2ban') && !has(s, 'crowdsec') && !G.ts && !G.hacker && G.t > 112 && unlocked('guard')) w.push({ k: 'ssh', s });
    if (relevant(s) && (shipped(s) || has(s, 'logrotate')) && unlocked('mon') && G.t > 4 * DAY && G.t - (G.last.flood ?? -999) > 225) w.push({ k: 'flood', s });
  }
  if (!G.spike && G.t > 150 && unlocked('rent') && G.t - (G.last.spike ?? -999) > 180) w.push({ k: 'spike' });
  return w;
}
function incidentStep() {
  if (G.les) {
    // the lessons are never interrupted, and after them there is time to look around
    G.nextTrick = Math.max(G.nextTrick, G.t + 22);
    return;
  }
  if (G.t < G.nextTrick) return;
  const day = G.t / DAY;
  // gap between incidents: ~67 s at the start, shrinking to ~19 s after about 7 minutes (~24 s once the platform runs itself)
  G.nextTrick = G.t + Math.max(G.stage >= 3 ? 24 : 19, 71 - day * 5.25) + rnd(0, 11);
  const last = (k: string) => G.last[k] ?? -999;
  const w = weak();
  const extra: Weak[] = [];
  if (G.t - last('cve') > Math.max(67, 120 - day * 6) && G.t > 127 && unlocked('guard')) extra.push({ k: 'cve' });
  const bk = unlocked('backup');
  if (bk && day > 4 && G.t - last('dead') > 150 && rand() < 0.5) {
    const ss = G.servers.filter((s) => svcUp(s));
    if (ss.length) {
      const d = dbSrv();
      extra.push({ k: 'dead', s: d && ss.includes(d) && rand() < 0.5 ? d : pickOne(ss) });
    }
  }
  if (bk && day > 6 && G.t - last('dc') > 315 && rand() < 0.4) {
    const locs = (['home', 'fsn', 'nbg', 'hel', 'ash', 'gcp'] as Loc[]).filter((l) => G.servers.some((s) => s.loc === l && alive(s)) || (l === 'fsn' && G.saas.hlb));
    if (locs.length) extra.push({ k: 'dc', loc: pickOne(locs) });
  }
  if (G.saas.cf && day > 5 && G.t - last('cf') > 375 && rand() < 0.4) extra.push({ k: 'cfdown' });
  if (G.ts && day > 5 && G.t - last('ts') > 375 && rand() < 0.4) extra.push({ k: 'tsdown' });
  if (G.dbManaged && G.t - last('maint') > 180) extra.push({ k: 'maint' });
  if (bk && day > 5 && G.t - last('migr') > 405 && !G.corrupt && dbUp() && rand() < 0.4) extra.push({ k: 'migr' });
  if (G.stage >= 2 && G.t - last('ddos') > 360 && rand() < 0.4) extra.push({ k: 'ddos' });
  let pick: Weak | null;
  if (extra.length && rand() < 0.5) pick = pickOne(extra);
  else pick = (w.length ? pickOne(w) : null) ?? extra[0] ?? null;
  if (pick) trick(pick);
}
function trick(p: Weak) {
  const s = p.s;
  if (p.k === 'leak' && s) s.leakRate = Math.min(4, 1.07 + G.t / 169);
  else if (p.k === 'logs' && s) s.diskRate = Math.min(3.2, 0.67 + G.t / 225);
  else if (p.k === 'flood' && s) {
    G.last.flood = G.t;
    s.flood = G.t + 30;
    s.diskRate = Math.max(s.diskRate, 0.4);
    if (!shipped(s)) s.diskRate = 4;
    lesson('flood', s);
    if (shipped(s) === 'bs') {
      G.money -= 22;
      say('Better Stack: eine Debug-Schleife auf ' + s.name + ' schreibt Logs ohne Ende. 22 € extra für das Volumen.', 'w');
    }
  } else if (p.k === 'ssh' && s) {
    G.hacker = { s: s.name, k: 0, dur: 10, ip: '185.' + Math.floor(rnd(10, 250)) + '.' + Math.floor(rnd(1, 250)) + '.' + Math.floor(rnd(1, 250)) };
    lesson('ssh', s);
  }
  else if (p.k === 'spike') {
    G.last.spike = G.t;
    G.spike = { m: 3, until: G.t + 26, n: 0, ok: 0 };
    say('Dein Shop ist auf Hacker News! Dreimal so viel Traffic. Wer jetzt gut bedient wird, bleibt.', 'w');
    lesson('spike');
  } else if (p.k === 'cve') {
    G.last.cve = G.t;
    const kinds = CVE_KINDS.filter((k) => k.stage <= G.stage);
    let k = pickOne(kinds);
    const managedOnly = k.n === 'PostgreSQL' && G.dbManaged;
    if (!G.servers.some((x) => cveHits(k.n, x)) && !managedOnly) k = kinds[0]!;
    const id = 'CVE-2026-' + Math.floor(rnd(10000, 49999));
    const extra =
      k.n === 'OpenSSH' && G.ts ? ' SSH ist bei dir nur über Tailscale offen.'
      : managedOnly && !G.servers.some((x) => cveHits(k.n, x)) ? ' Managed PG: der Anbieter patcht selbst.'
      : k.n === 'Shop-Bibliothek' ? ' Eine Bibliothek im Shop-Code: nur eine neue Version des Shops hilft.'
      : k.n === 'Kubernetes' ? ' Betrifft die Nodes deines Clusters: nur ein Cluster-Upgrade hilft.'
      : '';
    alert('cloud', 'Sicherheitslücke ' + id + ' in ' + k.n + ', kritisch.' + extra, 'w', { k: 'cve', n: k.n, id });
  } else if (p.k === 'dead' && s && alive(s)) {
    G.last.dead = G.t;
    if (!kind(s).metal) {
      fail(s, 'host', true, G.t + 9);
      return;
    }
    fail(s, 'deaddisk', true);
    if (has(s, 'pg') && !backupOk() && !replicaSrvs().some((r) => alive(r))) {
      s.dataLost = true;
      G.fx.push({ s: s.name, tool: 'pg', txt: 'Daten weg', t0: G.t });
      const l = Math.round(G.cust * 0.35);
      G.us -= l * usShare();
      G.cust -= l;
      say('Festplatte tot, kein Backup, keine Replica: alle Bestellungen weg. ' + num(l) + ' Kunden kommen nicht wieder.', 'bad');
    }
  } else if (p.k === 'dc' && p.loc) {
    G.last.dc = G.t;
    const dur = p.loc === 'home' ? 26 : 34;
    G.dc = { loc: p.loc, until: G.t + dur };
    for (const o of G.servers)
      if (o.loc === p.loc && alive(o)) {
        fail(o, p.loc === 'home' ? 'home' : 'dc', true, G.t + dur);
        o.aware = true;
        o.causeKnown = true;
      }
    const hit = G.servers.filter((o) => o.loc === p.loc).map((o) => o.name).concat(p.loc === 'fsn' && G.saas.hlb ? ['Hetzner LB'] : []);
    say(p.loc === 'home' ? 'Stromausfall bei dir zuhause: der Keller ist dunkel (etwa ' + dur + ' s).' : (p.loc === 'gcp' ? 'Google-Status' : 'Hetzner-Status') + ': Stromausfall in ' + LOCS[p.loc].n + '. Weg: ' + hit.slice(0, 6).join(', ') + (hit.length > 6 ? ' …' : '') + ' (etwa ' + dur + ' s).', 'bad');
  } else if (p.k === 'cfdown') {
    G.last.cf = G.t;
    G.cfDown = G.t + 22;
    say('Cloudflare hat eine weltweite Störung. Wer über Cloudflare läuft, ist weg, auch dein Shop.', 'bad');
    lesson('cfdown');
  } else if (p.k === 'tsdown') {
    G.last.ts = G.t;
    G.tsDown = G.t + 22;
    say('Tailscale hat eine Störung: du kommst gerade nicht per SSH auf deine Server im Rechenzentrum.', 'w');
    lesson('tsdown');
  } else if (p.k === 'maint') {
    G.last.maint = G.t;
    G.maint = G.t + 4;
    say('Managed PG: Wartungsfenster, die Datenbank startet neu (4 s).', 'w');
    lesson('maint');
  } else if (p.k === 'migr') {
    G.last.migr = G.t;
    G.corrupt = { at: G.t };
    alert('cloud', 'Kunden melden: ihre alten Bestellungen sind weg! Ein Shop-Update hat eine Tabelle gelöscht.' + (replicaSrv() ? ' Die Replica hat das sofort mitkopiert.' : ''), 'bad', { k: 'none' });
    lesson('migr');
  } else if (p.k === 'ddos') {
    G.last.ddos = G.t;
    G.ddos = { until: G.t + 30 };
    say('DDoS: ein Botnetz schickt viermal so viele Anfragen wie deine Kunden.' + (G.saas.cf ? ' Cloudflare filtert sie.' : ''), G.saas.cf ? 'w' : 'bad');
    lesson('ddos');
  }
}
/** Test hook: lets one incident happen now (k as in the scheduler: 'dead', 'dc', 'flood', 'spike', 'ddos', …). */
export function breakNow(k: string, s?: string, loc?: Loc) {
  trick({ k, s: byName(s) ?? undefined, loc });
}
export const backupOk = () => G.dbManaged || !!(G.bak && (G.bak.target === 'b2' || (alive(byName(G.bak.target)) && G.bak.target !== dbSrv()?.name)));

// ---------- jobs ----------
/** Starts a job if the admin is free. */
export function job(label: string, secs: number, act: Act): boolean {
  if (G.busy || G.over) return false;
  const A = ACTS[act.id];
  if (!A) return false;
  G.busy = { label, left: secs, total: secs, act };
  A.begin?.(act);
  G.rev++;
  return true;
}
/** Checks a waiting job when its turn comes: the fresh time and act, or why it cannot run (cards.ts sets it). */
export type QCheck = (j: QJob) => { secs: number; act: Act } | string;
let qCheck: QCheck = () => 'geht nicht mehr';
export function setQueueCheck(f: QCheck) {
  qCheck = f;
}
/** Puts a job in the queue. Lesson fixes go first, „Jetzt“ jobs before normal ones. Returns its place (1 = next) or 0 if the queue is full. */
export function queueJob(j: QJob): number {
  if (G.over || G.q.length >= QMAX) return 0;
  let i = G.q.length;
  if (j.les) i = G.q.filter((x) => x.les).length;
  else if (j.hot) i = G.q.filter((x) => x.les || x.hot).length;
  G.q.splice(i, 0, j);
  G.rev++;
  return i + 1;
}
/** Takes a waiting job out of the queue. */
export function unqueue(i: number) {
  if (i < 0 || i >= G.q.length) return;
  G.q.splice(i, 1);
  G.rev++;
}
/** Moves a waiting job to the front (behind a lesson's fix). */
export function queueFront(i: number) {
  if (i <= 0 || i >= G.q.length) return;
  const j = G.q.splice(i, 1)[0]!;
  G.q.splice(G.q.filter((x) => x.les).length, 0, j);
  G.rev++;
}
/** The admin is free: start the next waiting job that can still run; one that cannot is dropped with a message. While a lesson runs only its fix starts. */
export function queueStep() {
  if (G.over) {
    G.q = [];
    return;
  }
  while (!G.busy && G.q.length && (!G.les || G.q[0]!.les)) {
    const j = G.q.shift()!;
    G.rev++;
    const r = qCheck(j);
    if (typeof r === 'string') {
      say('„' + j.jl + '“ fällt weg: ' + r + '.', 'w');
      continue;
    }
    job(j.jl, r.secs, r.act);
  }
}
/** Finishes the current job at once (tests and the bot). */
export function finishJob() {
  if (!G.busy) return;
  const b = G.busy;
  G.busy = null;
  ACTS[b.act.id]!.done(b.act);
}
interface ActDef {
  begin?(a: Act): void;
  done(a: Act): void;
}
const S = (a: Act) => byName(a.s);

export function failover(r: Server) {
  const d = dbSrv();
  if (d) delTool(d, 'pg');
  delTool(r, 'pgrep');
  addTool(r, 'pg');
  if (G.bak && G.bak.target === r.name) {
    G.bak = null;
    say('Failover fertig: Postgres läuft auf ' + r.name + '. Das Backup-Ziel war ' + r.name + ': bitte neu wählen.', 'w');
  } else say('Failover fertig: Postgres läuft jetzt auf ' + r.name + '.' + (replicaSrvs().length ? '' : ' Eine neue Replica fehlt noch.'), 'g');
}
function restart(s: Server) {
  G.restarts++;
  if (!s.fail) return;
  const c = s.fail.cause;
  if (c === 'deaddisk') {
    s.causeKnown = true;
    say('Der Server bootet nicht.');
    return;
  }
  if (c === 'disk' && s.disk >= 100) {
    s.causeKnown = true; // the message names the cause: "Jetzt" offers "Logs löschen" (as with a dead disk)
    say('Neustart hilft nicht: die Disk ist voll, die Dienste stürzen sofort wieder ab.');
    return;
  }
  if (c === 'oom') {
    s.leak = 0;
    s.leakRate = Math.min(s.leakRate, 0.8);
    s.warn.ram = false;
  }
  if (c === 'overload') s.overT = 0;
  s.fail = null;
  s.aware = false;
  if (cacheSrv() === s) G.cacheCold = G.t + (has(s, 'redis') ? 3 : 15);
  say(s.name + ' läuft wieder.', 'g');
}
function investigate(s: Server) {
  if (s.fail) {
    s.causeKnown = true;
    say(s.name + ': ' + CAUSE[s.fail.cause] + '.', 'w');
    return;
  }
  s.peek = G.t + 15;
  s.suspect = false;
  if (s.miner) {
    s.minerKnown = true;
    say(s.name + ': fremder Prozess „xmrig“ frisst die CPU. Jemand ist drin!', 'w');
  } else if (G.rel?.bad && shopN(s)) {
    G.rel.known = true;
    say(s.name + ': im Log Fehler 500 seit Version ' + G.rel.v + '. Das Release ist kaputt.', 'w');
  } else say(s.name + ': CPU-Bedarf ' + r0(s.cpu) + ' %, RAM ' + r0(s.ram) + ' %, Disk ' + r0(s.disk) + ' %. Details im Bereich „Werte“.');
}
function rebuildDone(s: Server, msg: string, loss: number) {
  s.rebuild = false;
  s.fail = null;
  s.miner = false;
  s.comp = false;
  s.minerKnown = false;
  s.leak = 0;
  s.leakRate = Math.min(s.leakRate, 0.8);
  s.logs = 5;
  s.lokiData = 0;
  s.diskRate = Math.min(s.diskRate, 0.467);
  if (s.cve && s.cve.n !== 'Shop-Bibliothek' && s.cve.n !== 'Kubernetes') s.cve.patched = true;
  s.warn = {};
  if (loss) {
    const l = r0(G.cust * loss);
    G.us -= l * usShare();
    G.cust -= l;
    msg += ' ' + num(l) + ' Kunden hatten Bestellungen seit dem letzten Dump und sind sauer weg.';
  } else if (s.dataLost) msg += ' Die Datenbank ist leer.';
  s.dataLost = false;
  say(msg, 'g');
}
const logsClear = (s: Server) => {
  s.logs = 3;
  s.lokiData = 0;
  s.diskRate = Math.min(s.diskRate, 0.467);
  s.warn.disk = false;
};
const rmLB = () => {
  for (const o of G.servers) delTool(o, 'nginx', 'haproxy');
  G.saas.hlb = false;
};
export function orderServer(k: KindId, loc: Loc, auto = false): Server {
  G.nameN[loc] = (G.nameN[loc] ?? 0) + 1;
  const s = newServer(k, loc, loc + '-' + G.nameN[loc]);
  const K = KINDS[k];
  s.readyAt = G.t + (K.ready ?? 0);
  if (K.setup) G.money -= K.setup;
  G.servers.push(s);
  if (!auto) say(s.name + ' bestellt' + ((K.ready ?? 0) > 10 ? ': Lieferzeit ' + K.ready + ' s.' : '.'), 'g');
  return s;
}
function moveDbDone(s: Server | null) {
  G.dbMove = false;
  const d = dbSrv();
  if (d) delTool(d, 'pg', 'patroni');
  if (!s) {
    for (const o of G.servers) delTool(o, 'pgrep', 'patroni');
    G.dbManaged = true;
    G.bak = null;
    G.autoFail = '';
    say('Die Datenbank läuft jetzt bei Managed PG. Backups und Failover macht der Anbieter.', 'g');
    return;
  }
  G.dbManaged = false;
  addTool(s, 'pg');
  delTool(s, 'pgrep');
  if (G.bak && G.bak.target === s.name) {
    G.bak = null;
    say('Postgres läuft jetzt auf ' + s.name + '. Das Backup lag hier: neues Ziel wählen!', 'w');
  } else say('Postgres läuft jetzt auf ' + s.name + '.', 'g');
}
const clrMet = (x: Server) => delTool(x, 'nodeexp', 'netdata', 'dd');
const clrLog = (x: Server) => delTool(x, 'logrotate', 'promtail', 'vector');
const clrSsh = (x: Server) => delTool(x, 'fail2ban', 'crowdsec');
function leaveCluster(s: Server) {
  delTool(s, 'node', 'cp');
  s.pods = 0;
}

/** Every job's effect. `begin` runs when it starts (the server goes offline meanwhile), `done` when it is over. */
export const ACTS: Record<string, ActDef> = {
  logsFix: { done: (a) => { const s = S(a); if (!s) return; logsClear(s); s.fail = null; say('Logs gelöscht. ' + s.name + ' läuft wieder.', 'g'); } },
  logsClear: { done: (a) => { const s = S(a); if (!s) return; logsClear(s); say('Logs gelöscht.', 'g'); } },
  logsAll: {
    done: () => {
      let n = 0;
      for (const s of G.servers) {
        if (!alive(s)) continue;
        logsClear(s);
        if (s.fail?.cause === 'disk') {
          s.fail = null;
          n++;
        }
      }
      say('Logs auf allen Servern gelöscht' + (n ? ', ' + n + ' laufen wieder.' : '.'), 'g');
    },
  },
  rebuild: {
    begin: (a) => { const s = S(a); if (s) s.rebuild = true; },
    done: (a) => { const s = S(a); if (s) rebuildDone(s, a.x ?? s.name + ' läuft wieder.', a.n ?? 0); },
  },
  restart: { done: (a) => { const s = S(a); if (s) restart(s); } },
  investigate: { done: (a) => { const s = S(a); if (s) investigate(s); } },
  blockIp: { done: (a) => { if (G.hacker && G.hacker.s === a.s) { G.hacker = null; say('Gesperrt. Der Angreifer versucht es bald mit einer neuen IP.'); } } },
  patch: {
    done: (a) => {
      const s = S(a);
      if (!s?.cve) return;
      s.cve.patched = true;
      s.blip = G.t + 2;
      say(s.name + ' gepatcht: dieses Loch ist zu.', 'g');
    },
  },
  shopRestart: { done: (a) => { const s = S(a); if (!s) return; s.leak = 0; s.leakRate = Math.min(s.leakRate, 0.8); s.blip = G.t + 2; s.warn.ram = false; say('Shop frisch gestartet.', 'g'); } },
  failover: { done: (a) => { const r = S(a); if (r) failover(r); } },
  pitr: { done: () => { G.corrupt = null; say('Datenbank auf den Stand vor dem Update zurückgesetzt. Nichts verloren.', 'g'); } },
  restoreBak: {
    done: (a) => {
      G.corrupt = null;
      const l = r0(G.cust * (a.n ?? 0));
      G.cust -= l;
      say('Backup zurück. ' + (l > 2 ? num(l) + ' Kunden haben ihre neuesten Bestellungen verloren und sind weg.' : 'Kaum etwas verloren.'), 'g');
    },
  },
  handFix: { done: () => { G.corrupt = null; const l = r0(G.cust * 0.2); G.cust -= l; say('Geflickt, so gut es ging. ' + num(l) + ' Kunden sind weg.', 'w'); } },
  cfBypass: { done: () => { G.saas.cf = false; say('Cloudflare ist raus. DNS zeigt direkt auf deine Server.', 'g'); } },
  shopDeploy: {
    done: (a) => {
      const s = S(a);
      if (!s) return;
      addTool(s, 'shop');
      s.leak = 0;
      const R = route();
      say(R.kind === 'dns' ? 'Shop läuft auf ' + s.name + '. Kunden: keine, DNS zeigt auf ' + (G.dns ?? '?') + '.' : 'Shop läuft auf ' + s.name + '. Der Load Balancer verteilt jetzt auch hierher.', 'g');
    },
  },
  shopRemove: { done: (a) => { const s = S(a); if (!s) return; delTool(s, 'shop', 'sysd'); say('Shop auf ' + s.name + ' entfernt.'); } },
  shopBare: { done: (a) => { const s = S(a); if (!s) return; delTool(s, 'docker', 'sysd'); say('Der Shop läuft direkt auf ' + s.name + '.'); } },
  shopSysd: { done: (a) => { const s = S(a); if (!s) return; delTool(s, 'docker'); addTool(s, 'sysd'); say('systemd begrenzt den Shop auf ' + s.name + ' und startet ihn bei Bedarf neu.', 'g'); } },
  docker: {
    done: (a) => {
      const s = S(a);
      if (!s) return;
      addTool(s, 'docker');
      delTool(s, 'sysd');
      say('Docker läuft auf ' + s.name + '.' + (has(s, 'shop') ? ' Der Shop zieht in den Container um (3 s offline).' : ''), 'g');
      if (has(s, 'shop')) s.blip = G.t + 3;
    },
  },
  moveDb: {
    begin: () => { G.dbMove = true; },
    done: (a) => moveDbDone(a.s ? S(a) : null),
  },
  replica: {
    done: (a) => {
      const s = S(a);
      if (!s) return;
      if (!a.n) for (const o of G.servers) if (o !== s) delTool(o, 'pgrep');
      addTool(s, 'pgrep');
      if (G.autoFail === 'patroni') addTool(s, 'patroni');
      say('Replica läuft auf ' + s.name + ' und folgt ' + (dbSrv()?.name ?? '?') + ' live.', 'g');
    },
  },
  replicaRemove: { done: (a) => { const s = S(a); if (s) { delTool(s, 'pgrep', 'patroni'); say('Replica auf ' + s.name + ' entfernt.'); } } },
  lb: {
    done: (a) => {
      const s = S(a);
      if (!s || !a.x) return;
      rmLB();
      addTool(s, a.x);
      say('DNS zeigt jetzt auf ' + T[a.x]!.n + ' auf ' + s.name + '. Er verteilt auf alle Shops.', 'g');
    },
  },
  hlb: { done: () => { rmLB(); G.saas.hlb = true; say('DNS zeigt auf den Hetzner Load Balancer. Er verteilt auf alle Shops.', 'g'); } },
  lbNone: { done: () => { rmLB(); say('Kein Load Balancer mehr. DNS zeigt auf ' + (route().targets[0]?.name ?? '?') + '.'); } },
  dnsSwitch: { done: (a) => { if (a.s) { G.dnsP = { s: a.s, at: G.t + 7 }; say('DNS umgestellt. Bis alle es merken, dauert es 7 s (TTL).'); } } },
  cdn: {
    done: (a) => {
      G.saas.cf = a.x === 'cf';
      G.saas.bunny = a.x === 'bunny';
      say(a.x === 'cf' ? 'Cloudflare steht jetzt vor deinem Shop.' : a.x === 'bunny' ? 'Bunny CDN liefert jetzt die Bilder aus.' : 'Kein CDN mehr.', a.x ? 'g' : '');
    },
  },
  kuma: { done: (a) => { const s = S(a); if (!s) return; for (const o of G.servers) delTool(o, 'kuma'); addTool(s, 'kuma'); say('Uptime Kuma läuft auf ' + s.name + ' und prüft alle Server.', 'g'); } },
  ur: { done: (a) => { G.saas.ur = a.n ?? 1; say(G.saas.ur === 2 ? 'UptimeRobot Pro prüft jede Minute.' : 'UptimeRobot prüft deinen Shop von außen, alle 5 Minuten.', 'g'); } },
  upNone: { done: () => { for (const o of G.servers) delTool(o, 'kuma'); G.saas.ur = 0; say('Keine Uptime-Prüfung mehr.'); } },
  prom: { done: (a) => { const s = S(a); if (!s) return; clrMet(s); addTool(s, 'prom'); say('Prometheus läuft auf ' + s.name + '. Andere Server brauchen node_exporter.', 'g'); } },
  nodeexp: { done: (a) => { const s = S(a); if (!s) return; clrMet(s); addTool(s, 'nodeexp'); say('Prometheus auf ' + (promHost()?.name ?? '?') + ' sieht jetzt ' + s.name + '.', 'g'); } },
  nodeexpAll: {
    done: () => {
      const P = promHost();
      let n = 0;
      for (const s of G.servers) if (s !== P && !has(s, 'nodeexp') && !has(s, 'dd') && !has(s, 'netdata') && ready(s)) { addTool(s, 'nodeexp'); n++; }
      say('node_exporter läuft jetzt auf ' + n + ' weiteren Servern.', 'g');
    },
  },
  promMove: {
    done: (a) => {
      const s = S(a), P = promHost();
      if (!s) return;
      if (P) { delTool(P, 'prom'); addTool(P, 'nodeexp'); }
      clrMet(s);
      addTool(s, 'prom');
      say('Prometheus läuft jetzt auf ' + s.name + '.', 'g');
    },
  },
  netdata: { done: (a) => { const s = S(a); if (!s) return; clrMet(s); delTool(s, 'prom'); addTool(s, 'netdata'); say('Netdata überwacht ' + s.name + '.', 'g'); } },
  dd: { done: (a) => { const s = S(a); if (!s) return; clrMet(s); delTool(s, 'prom'); addTool(s, 'dd'); say('Datadog sieht ' + s.name + '.', 'g'); } },
  metNone: { done: (a) => { const s = S(a); if (!s) return; clrMet(s); delTool(s, 'prom'); say('Keine Metriken mehr auf ' + s.name + '.'); } },
  logrotate: { done: (a) => { const s = S(a); if (!s) return; clrLog(s); addTool(s, 'logrotate'); say('logrotate hält die Logs auf ' + s.name + ' klein.', 'g'); } },
  loki: { done: (a) => { const s = S(a); if (!s) return; clrLog(s); addTool(s, 'loki'); say('Loki läuft auf ' + s.name + '. Andere Server schicken ihre Logs mit Promtail.', 'g'); } },
  promtail: { done: (a) => { const s = S(a); if (!s) return; clrLog(s); addTool(s, 'promtail'); say(s.name + ' schickt seine Logs an Loki auf ' + (lokiHost()?.name ?? '?') + '.', 'g'); } },
  vector: { done: (a) => { const s = S(a); if (!s) return; clrLog(s); addTool(s, 'vector'); say(s.name + ' schickt seine Logs an Better Stack.', 'g'); } },
  logNone: { done: (a) => { const s = S(a); if (!s) return; clrLog(s); say('Logs auf ' + s.name + ' bleiben liegen.'); } },
  bak: {
    done: (a) => {
      const tool = a.x as BakTool;
      G.bak = { tool, target: a.s! };
      say('Backup läuft: ' + BK[tool].n + ' von ' + (dbSrv()?.name ?? '?') + ' nach ' + (a.s === 'b2' ? 'Backblaze B2' : a.s) + '.', 'g');
    },
  },
  bakNone: { done: () => { G.bak = null; say('Kein Backup mehr.', 'w'); } },
  f2b: { done: (a) => { const s = S(a); if (!s) return; clrSsh(s); addTool(s, 'fail2ban'); say('fail2ban wacht über SSH auf ' + s.name + '.', 'g'); } },
  crowdsec: { done: (a) => { const s = S(a); if (!s) return; clrSsh(s); addTool(s, 'crowdsec'); say('CrowdSec schützt ' + s.name + '.', 'g'); } },
  ts: { done: () => { G.ts = true; say('SSH geht jetzt nur noch über Tailscale.', 'g'); } },
  tsOff: { done: () => { G.ts = false; say('SSH ist wieder direkt erreichbar.'); } },
  manualPatch: { done: (a) => { const s = S(a); if (!s) return; delTool(s, 'unatt'); say(s.name + ': Updates wieder von Hand.'); } },
  unatt: { done: (a) => { const s = S(a); if (!s) return; addTool(s, 'unatt'); say('Updates kommen auf ' + s.name + ' jetzt von selbst.', 'g'); } },
  unattAll: { done: () => { for (const s of G.servers) addTool(s, 'unatt'); say('unattended-upgrades läuft jetzt auf allen Servern.', 'g'); } },
  cancel: {
    done: (a) => {
      const s = S(a);
      if (!s) return;
      G.servers.splice(G.servers.indexOf(s), 1);
      if (G.bak && G.bak.target === s.name) G.bak = null;
      if (G.dns === s.name) G.dns = null;
      say(s.name + ' gekündigt.');
    },
  },
  order: { done: (a) => { const s = orderServer(a.x as KindId, a.s as Loc); if (a.n) { addTool(s, 'node'); } } },
  newsletter: { done: () => { G.nlT = G.t; addCust(Math.max(15, r0(G.cust * 0.03 * room())), 15, usShare()); say('Newsletter ist raus. Ein paar alte Kunden kommen zurück.', 'g'); } },
  ads: {
    begin: (a) => { G.money -= a.n ?? 0; G.ads++; },
    done: () => { addCust(Math.max(5, r0(60 * room())), 22, usShare()); say('Die Werbung läuft. Neue Kunden kommen.', 'g'); },
  },
  campaign: {
    begin: (a) => { G.money -= a.n ?? 0; G.campT = G.t; },
    done: () => { const n = r0(G.cust * 0.12 * room()); addCust(n, 30, usShare()); say('Die Kampagne läuft: etwa ' + num(n) + ' neue Kunden in den nächsten 30 s.', 'g'); },
  },
  expand: {
    begin: (a) => { G.money -= MARKETS[a.x as MarketId].cost; },
    done: (a) => {
      const m = a.x as MarketId;
      if (!G.markets.includes(m)) G.markets.push(m);
      const n = r0(Math.min(MARKETS[m].size * 0.04, 600));
      addCust(n, 22, m === 'us' ? 1 : 0);
      say('Der Shop verkauft jetzt auch in ' + (m === 'us' ? 'die USA' : m === 'eu' ? 'der ganzen EU' : 'Österreich und der Schweiz') + '. Die ersten ' + num(n) + ' Kunden kommen.', 'g');
    },
  },
  cache: {
    done: (a) => {
      const s = S(a);
      if (!s || !a.x) return;
      for (const o of G.servers) delTool(o, 'redis', 'memcached');
      addTool(s, a.x);
      G.cacheCold = G.t + 4;
      say(T[a.x]!.n + ' läuft auf ' + s.name + '. Der Cache füllt sich, dann fragt der Shop die Datenbank viel seltener.', 'g');
    },
  },
  cacheNone: { done: () => { for (const o of G.servers) delTool(o, 'redis', 'memcached'); say('Kein Cache mehr: jede Anfrage geht an Postgres.'); } },
  pooler: {
    done: (a) => {
      const s = S(a);
      for (const o of G.servers) delTool(o, 'pgbouncer', 'pgpool');
      G.pooler = (a.x ?? '') as Game['pooler'];
      if (s && (a.x === 'pgbouncer' || a.x === 'pgpool')) addTool(s, a.x);
      say(a.x === 'pgbouncer' ? 'PgBouncer bündelt die Verbindungen der Shops zu Postgres.' : a.x === 'pgpool' ? 'Pgpool-II bündelt die Verbindungen und verteilt Lese-Abfragen auf die Replicas.' : a.x === 'maxconn' ? 'Postgres nimmt jetzt bis zu 500 Verbindungen an.' : 'Kein Connection-Pooling: max_connections ist wieder 100.', 'g');
    },
  },
  patroni: {
    done: (a) => {
      if (a.x === 'off') {
        G.autoFail = '';
        for (const o of G.servers) delTool(o, 'patroni');
        say('Failover wieder von Hand.');
        return;
      }
      G.autoFail = 'patroni';
      const d = dbSrv();
      if (d) addTool(d, 'patroni');
      for (const r of replicaSrvs()) addTool(r, 'patroni');
      say('Patroni wacht über Postgres: fällt der Primary aus, übernimmt eine Replica von selbst.', 'g');
    },
  },
  reads: { done: (a) => { G.readsToReplicas = a.x === 'on'; say(G.readsToReplicas ? 'Shops lesen jetzt von der Replica in ihrer Region.' : 'Alle Shops lesen wieder vom Primary.', 'g'); } },
  deploy: {
    done: (a) => {
      G.deploy = a.x as Game['deploy'];
      const M: Record<string, string> = {
        manual: 'Releases gehen wieder direkt auf alle Shops.',
        ci: 'Releases laufen jetzt über GitHub Actions: ein Shop nach dem anderen, mit Health-Check.',
        canary: 'Argo Rollouts: neue Versionen bekommen erst 5 % der Kunden.',
        freeze: 'Release-Freeze: das Dev-Team darf nichts ausrollen.',
      };
      say(M[G.deploy]!, 'g');
    },
  },
  rollback: { done: () => { if (G.rel) { say('Zurückgerollt: der Shop läuft wieder mit der vorigen Version.', 'g'); G.rel = null; } } },
  tls: {
    done: (a) => {
      G.tls = a.x as Game['tls'];
      if (G.tls === 'bought') { G.money -= 300; G.certAt = G.t + 450; }
      G.certWarned = false;
      if (G.certDown) { G.certDown = false; G.certAt = G.t + rnd(180, 240); }
      const M: Record<string, string> = {
        certbot: 'certbot erneuert das Zertifikat auf dem Shop-Server.',
        dns01: 'certbot erneuert jetzt über die DNS-Challenge: egal, wie viele Shops es gibt.',
        edge: 'Das Zertifikat liegt jetzt am Rand (Load Balancer bzw. Cloudflare), der Anbieter erneuert es.',
        bought: 'Gekauftes Zertifikat installiert: gültig 450 s. Danach musst du selbst erneuern.',
      };
      say(M[G.tls]!, 'g');
    },
  },
  renew: {
    done: () => {
      G.certDown = false;
      G.certWarned = false;
      if (G.tls === 'bought') { G.money -= 300; G.certAt = G.t + 450; }
      else G.certAt = G.t + rnd(180, 240);
      say('Neues Zertifikat installiert. Der Shop ist wieder sicher erreichbar.', 'g');
    },
  },
  auto: {
    done: (a) => {
      for (const o of G.servers) delTool(o, 'puppet');
      G.auto = (a.x ?? '') as Game['auto'];
      if (G.auto === 'puppet') for (const o of G.servers) addTool(o, 'puppet');
      say(G.auto === 'ansible' ? 'Ansible-Playbooks für alle Server: Einrichten und Neuaufsetzen gehen jetzt doppelt so schnell.' : G.auto === 'puppet' ? 'Puppet-Agent auf allen Servern: sie richten sich nach der Vorgabe selbst ein.' : 'Wieder alles von Hand per SSH.', 'g');
    },
  },
  ratelimit: { done: (a) => { G.ratelimit = a.x === 'on'; say(G.ratelimit ? 'nginx begrenzt Anfragen pro IP (limit_req).' : 'Kein Rate-Limit mehr.', 'g'); } },
  orch: {
    done: (a) => {
      const k = a.x as Orch;
      const s = S(a);
      for (const o of G.servers) leaveCluster(o);
      G.orch = { kind: k, replicas: 2, hpa: false, spread: false, kured: false, pending: 0, tick: 0, hpaT: -9, hpaWant: 2, scaling: 0 };
      if (k === 'gke') {
        for (let i = 0; i < 2 && G.servers.length < maxServers(); i++) {
          const n = orderServer('e2', 'gcp', true);
          addTool(n, 'node');
        }
        say('GKE-Cluster angelegt: Google betreibt die Control Plane, zwei Nodes kommen in Frankfurt.', 'g');
        return;
      }
      if (!s) return;
      addTool(s, 'node');
      addTool(s, 'cp');
      say(ORCH[k].n + ' läuft. ' + s.name + ' ist der erste Node und trägt die Control Plane. Weitere Server kannst du als Node anmelden.', 'g');
    },
  },
  orchNone: { done: () => { for (const o of G.servers) leaveCluster(o); G.orch = null; say('Cluster abgebaut. Shops laufen wieder nur dort, wo du sie von Hand hinstellst.', 'w'); } },
  join: { done: (a) => { const s = S(a); if (!s || !G.orch) return; addTool(s, 'node'); if (G.auto === 'puppet') addTool(s, 'puppet'); say(s.name + ' ist jetzt Node im Cluster.', 'g'); } },
  leave: { done: (a) => { const s = S(a); if (!s) return; const n = s.pods; leaveCluster(s); say(s.name + ' ist aus dem Cluster raus' + (n ? ': ' + n + ' Pods starten woanders.' : '.')); } },
  cpAdd: { done: (a) => { const s = S(a); if (!s) return; addTool(s, 'cp'); const n = cpSrvs().length; say('Control Plane jetzt auf ' + n + ' Servern. ' + (n === 2 ? 'Vorsicht: bei 2 braucht etcd beide.' : n === 3 ? 'Einer darf ausfallen.' : ''), n === 2 ? 'w' : 'g'); } },
  cpRemove: { done: (a) => { const s = S(a); if (!s) return; delTool(s, 'cp'); say('Control Plane auf ' + s.name + ' abgebaut.'); } },
  replicas: { done: (a) => { if (G.orch) { G.orch.replicas = Math.max(1, a.n ?? 2); say('Deployment „shop“: ' + G.orch.replicas + ' Pods gewünscht.', 'g'); } } },
  hpa: { done: (a) => { if (G.orch) { G.orch.hpa = a.x === 'on'; G.orch.hpaWant = hpaWant(); say(G.orch.hpa ? 'Autoscaler (HPA) an: die Zahl der Shop-Pods folgt der Last.' : 'Autoscaler aus: feste Zahl an Pods.', 'g'); } } },
  spread: { done: (a) => { if (G.orch) { G.orch.spread = a.x === 'on'; say(G.orch.spread ? 'Pods werden über die Standorte verteilt.' : 'Der Scheduler packt Pods, wo Platz ist.', 'g'); } } },
  kured: { done: (a) => { if (G.orch) { G.orch.kured = a.x === 'on'; if (G.orch.kured) for (const s of nodes()) addTool(s, 'unatt'); say(G.orch.kured ? 'kured: Nodes holen Patches von selbst und starten nacheinander neu, nachdem ihre Pods umgezogen sind.' : 'kured aus.', 'g'); } } },
  upgrade: {
    done: () => {
      for (const s of nodes()) if (s.cve && s.cve.n === 'Kubernetes') s.cve.patched = true;
      say('Cluster-Upgrade fertig: alle Nodes laufen mit der neuen Kubernetes-Version.', 'g');
    },
  },
  image: {
    done: () => {
      for (const s of G.servers) if (s.cve && s.cve.n === 'Shop-Bibliothek') { s.cve.patched = true; if (shopN(s)) s.blip = G.t + (has(s, 'node') ? 0 : 2); }
      say('Neue Shop-Version gebaut und ausgerollt' + (G.orch ? ', Pod für Pod' : '') + ': die Lücke in der Bibliothek ist zu.', 'g');
    },
  },
  geo: { done: (a) => { G.saas.geo = (a.x ?? '') as Game['saas']['geo']; say(G.saas.geo === 'cflb' ? 'Cloudflare Load Balancing schickt Amerikaner nach Ashburn, Europäer nach Europa.' : G.saas.geo === 'r53' ? 'Route 53 beantwortet DNS je nach Nähe: Amerikaner landen in Ashburn.' : 'Kein Geo-Routing: alle Kunden landen am selben Eingang.', 'g'); } },
};

/** Test and bot hook: starts an action as a job right away, ignoring the admin's time. */
export function runNow(act: Act) {
  const A = ACTS[act.id]!;
  A.begin?.(act);
  A.done(act);
}
