/**
 * Uptime: the fixed content of the game. Tuning numbers, places, server kinds, tools, the company's phases and
 * markets, the products. Everything here is data; the rules that use it are in sim.ts.
 *
 * The early numbers are the prototype's (prototypes/uptime/index.html, pass 3) unchanged; later phases add to them.
 * Tempo pass: every game time is 25 % shorter than the prototype's (20 s → 15 s), per-second rates are 4/3, one-off
 * prices and the starting money are 25 % lower; €/min prices stay. A game reaches the same points in 75 % of the time.
 */

// ---------- tuning (prototype values) ----------
/** Seconds of game time per in-game day. */
export const DAY = 45;
/** Share of customers leaving per second while the shop is gone. */
export const LEAVE = 0.008;
/** €/min fixed costs (power, domain, payments) in every phase. */
export const FIX = 20;
/** Seconds until customers complain (without monitoring). */
export const COMPLAIN = 4;
/** € per served request. */
export const EUR_REQ = 0.1;
/** CPU units per request/s on a shop. */
export const REQ_CPU = 2.4;
/** CPU units per request/s on Postgres (at a small database). */
export const PG_CPU = 0.25;

// ---------- tuning (added for the long arc) ----------
/** The database's tables grow with the customers: each query costs × (1 + customers / DB_GROW). */
export const DB_GROW = 30000;
/** Postgres' default max_connections. */
export const PG_MAX_CONN = 100;
/** Connections one shop process keeps open (a pod keeps fewer). */
export const CONN_SHOP = 20;
export const CONN_POD = 10;
/** What a pod asks the scheduler for (requests): CPU units and RAM units. */
export const POD_CPU = 50;
export const POD_RAM = 28;
/** Payment fees: share of the revenue. */
export const FEES = 0.025;
/** Team & office from the Startup phase on: € per minute per customer (follows the customers with a delay), by phase. */
export const TEAM_EUR: readonly number[] = [0, 0.08, 0.12, 0.16, 0.2, 0.22];

export type Loc = 'home' | 'fsn' | 'nbg' | 'hel' | 'ash' | 'gcp';
export interface LocInfo {
  /** Short name. */
  n: string;
  /** Map heading. */
  h: string;
  /** From which phase on servers can be rented here (gcp: only through GKE). */
  stage: number;
  /** Where on the planet: the database path and the customers care. */
  region: 'eu' | 'us';
}
export const LOCS: Record<Loc, LocInfo> = {
  home: { n: 'Keller', h: 'KELLER · DEIN INTERNETANSCHLUSS', stage: 0, region: 'eu' },
  fsn: { n: 'Falkenstein', h: 'HETZNER FALKENSTEIN', stage: 0, region: 'eu' },
  nbg: { n: 'Nürnberg', h: 'HETZNER NÜRNBERG', stage: 1, region: 'eu' },
  hel: { n: 'Helsinki', h: 'HETZNER HELSINKI', stage: 0, region: 'eu' },
  ash: { n: 'Ashburn', h: 'HETZNER ASHBURN · USA', stage: 4, region: 'us' },
  gcp: { n: 'Google Frankfurt', h: 'GOOGLE CLOUD FRANKFURT · GKE', stage: 3, region: 'eu' },
};
export const LOC_ORDER: readonly Loc[] = ['home', 'fsn', 'nbg', 'hel', 'gcp', 'ash'];

/** Network delay between two places in ms, as an ops person would measure it (one way, rounded). */
export function pathMs(a: Loc, b: Loc): number {
  if (a === b) return 0.5;
  const pair = [a, b].sort().join('-');
  const T: Record<string, number> = { 'fsn-nbg': 3, 'fsn-gcp': 6, 'gcp-nbg': 6 };
  if (T[pair]) return T[pair];
  if (a === 'ash' || b === 'ash') return 90;
  if (a === 'home' || b === 'home') return 20;
  return 25; // Helsinki to Germany
}
/** CPU factor on a shop for its path to the database: waiting on the network holds workers. */
export function pathFactor(ms: number, viaHome: boolean): number {
  if (ms <= 0.5) return 1.03;
  if (ms <= 3) return 1.05;
  if (ms <= 6) return 1.08;
  if (viaHome) return 1.3; // your DSL upload, slower than its ms say
  if (ms <= 25) return 1.2;
  return 1.9; // across the Atlantic
}

export type KindId = 'keller' | 'cx22' | 'cx42' | 'ccx33' | 'ax42' | 'ax102' | 'e2';
export interface Kind {
  n: string;
  long: string;
  cap: number;
  ramCap: number;
  /** €/min */
  rent: number;
  /** € once */
  setup?: number;
  /** Seconds until delivered. */
  ready?: number;
  /** Bare metal: a real disk that can die. Cloud VMs restart elsewhere. */
  metal?: boolean;
  locs: readonly Loc[];
  stage: number;
}
export const KINDS: Record<KindId, Kind> = {
  keller: { n: 'alter PC', long: 'alter PC im Keller', cap: 100, ramCap: 100, rent: 0, metal: true, locs: ['home'], stage: 0 },
  cx22: { n: 'CX22', long: 'Cloud-VM klein', cap: 80, ramCap: 80, rent: 15, ready: 4, locs: ['fsn', 'nbg', 'hel', 'ash'], stage: 0 },
  cx42: { n: 'CX42', long: 'Cloud-VM groß', cap: 160, ramCap: 160, rent: 35, ready: 4, locs: ['fsn', 'nbg', 'hel', 'ash'], stage: 0 },
  ccx33: { n: 'CCX33', long: 'Cloud-VM, eigene Kerne', cap: 320, ramCap: 320, rent: 80, ready: 4, locs: ['fsn', 'nbg', 'hel', 'ash'], stage: 1 },
  ax42: { n: 'AX42', long: 'Dedicated Server', cap: 320, ramCap: 320, rent: 45, setup: 225, ready: 30, metal: true, locs: ['fsn', 'nbg', 'hel'], stage: 0 },
  ax102: { n: 'AX102', long: 'Dedicated Server groß', cap: 800, ramCap: 800, rent: 100, setup: 600, ready: 45, metal: true, locs: ['fsn', 'nbg', 'hel'], stage: 1 },
  e2: { n: 'e2-standard-8', long: 'GKE-Node (Google-VM)', cap: 320, ramCap: 320, rent: 90, ready: 6, locs: ['gcp'], stage: 3 },
};
export const RENTABLE: readonly KindId[] = ['cx22', 'cx42', 'ccx33', 'ax42', 'ax102'];

export interface Tool {
  n: string;
  cpu: number;
  ram: number;
  /** monitoring, logs, backup, SaaS agent: only for the colour on the map */
  m?: 1;
  lg?: 1;
  bk?: 1;
  saas?: 1;
}
/** What runs on a server. cpu/ram are units of a server (the Keller has 100 of each). */
export const T: Record<string, Tool> = {
  shop: { n: 'Shop', cpu: 0, ram: 28 },
  pg: { n: 'Postgres', cpu: 8, ram: 18 },
  pgrep: { n: 'PG-Replica', cpu: 4, ram: 12 },
  patroni: { n: 'Patroni', cpu: 2, ram: 3 },
  nginx: { n: 'nginx', cpu: 3, ram: 4 },
  haproxy: { n: 'HAProxy', cpu: 3, ram: 4 },
  kuma: { n: 'Uptime Kuma', cpu: 1, ram: 5, m: 1 },
  prom: { n: 'Prometheus', cpu: 6, ram: 14, m: 1 },
  nodeexp: { n: 'node_exporter', cpu: 1, ram: 2, m: 1 },
  netdata: { n: 'Netdata', cpu: 3, ram: 6, m: 1 },
  dd: { n: 'Datadog-Agent', cpu: 2, ram: 5, m: 1, saas: 1 },
  logrotate: { n: 'logrotate', cpu: 0, ram: 0, lg: 1 },
  loki: { n: 'Loki', cpu: 4, ram: 10, lg: 1 },
  promtail: { n: 'Promtail', cpu: 1, ram: 2, lg: 1 },
  vector: { n: 'Vector', cpu: 1, ram: 3, lg: 1, saas: 1 },
  pgdump: { n: 'pg_dump', cpu: 1, ram: 1, bk: 1 },
  restic: { n: 'restic', cpu: 2, ram: 3, bk: 1 },
  borg: { n: 'Borg', cpu: 2, ram: 3, bk: 1 },
  bkt: { n: 'Backups', cpu: 0, ram: 0, bk: 1 },
  fail2ban: { n: 'fail2ban', cpu: 1, ram: 2 },
  crowdsec: { n: 'CrowdSec', cpu: 3, ram: 7 },
  unatt: { n: 'auto-updates', cpu: 0, ram: 0 },
  docker: { n: 'Docker', cpu: 2, ram: 4 },
  sysd: { n: 'systemd-Limit', cpu: 0, ram: 0 },
  redis: { n: 'Redis', cpu: 2, ram: 12 },
  memcached: { n: 'Memcached', cpu: 1, ram: 8 },
  pgbouncer: { n: 'PgBouncer', cpu: 1, ram: 1 },
  pgpool: { n: 'Pgpool-II', cpu: 4, ram: 4 },
  puppet: { n: 'Puppet-Agent', cpu: 1, ram: 2 },
  node: { n: 'kubelet', cpu: 2, ram: 6 },
  cp: { n: 'Control Plane', cpu: 6, ram: 12 },
};
/** Order of the chips on a server box. */
export const ORDER: readonly string[] = ['cp', 'node', 'shop', 'pg', 'pgrep', 'patroni', 'pgbouncer', 'pgpool', 'redis', 'memcached', 'nginx', 'haproxy', 'docker', 'sysd', 'prom', 'nodeexp', 'netdata', 'dd', 'kuma', 'loki', 'promtail', 'vector', 'logrotate', 'pgdump', 'restic', 'borg', 'bkt', 'fail2ban', 'crowdsec', 'puppet', 'unatt'];

export type BakTool = 'pgdump' | 'restic' | 'borg';
export const BK: Record<BakTool, { n: string; secs: number; loss: number; disk: number }> = {
  pgdump: { n: 'pg_dump', secs: 19, loss: 0.08, disk: 20 },
  restic: { n: 'restic', secs: 11, loss: 0.02, disk: 10 },
  borg: { n: 'BorgBackup', secs: 7, loss: 0.02, disk: 5 },
};

/** The SaaS band on the map: key and label. */
export const SAAS: readonly (readonly [string, string])[] = [
  ['cf', 'Cloudflare'],
  ['bunny', 'Bunny CDN'],
  ['hlb', 'Hetzner LB'],
  ['geo', 'Geo-Routing'],
  ['ur', 'UptimeRobot'],
  ['dd', 'Datadog'],
  ['bs', 'Better Stack'],
  ['b2', 'Backblaze B2'],
  ['mpg', 'Managed PG'],
  ['ts', 'Tailscale'],
  ['gh', 'GitHub Actions'],
  ['gke', 'GKE'],
];

export type Cause = 'oom' | 'disk' | 'overload' | 'update' | 'deaddisk' | 'miner' | 'dc' | 'host' | 'home';
export const CAUSE: Record<Cause, string> = {
  oom: 'Speicher voll: der Shop hat ein Speicherleck',
  disk: 'Disk voll',
  overload: 'Überlastet: zu viel Traffic',
  update: 'Ein Auto-Update hat einen Dienst kaputt gemacht',
  deaddisk: 'Festplatte tot',
  miner: 'Fremder Prozess: Krypto-Miner',
  dc: 'Stromausfall im Rechenzentrum',
  host: 'Host-Hardware defekt, die VM startet woanders neu',
  home: 'Stromausfall bei dir zuhause',
};

export interface Product {
  i: string;
  n: string;
  /** The famous company that started like this. */
  c: string;
  /** "Dein … ist live." */
  s: string;
  /**
   * Room for per-product traffic profiles (seasons, evening peaks, auction ends). All products use the same flat
   * profile for now; sim.ts multiplies the traffic by `profileMult`, which is 1 for 'flat'.
   */
  profile: 'flat';
}
export const PRODS: readonly Product[] = [
  { i: '📚', n: 'Bücher', c: 'Amazon', s: 'Bücherladen', profile: 'flat' },
  { i: '🏂', n: 'Snowboards', c: 'Shopify', s: 'Snowboard-Shop', profile: 'flat' },
  { i: '🩴', n: 'Flip-Flops', c: 'Zalando', s: 'Flip-Flop-Shop', profile: 'flat' },
  { i: '📀', n: 'DVD-Verleih per Post', c: 'Netflix', s: 'DVD-Verleih', profile: 'flat' },
  { i: '🔨', n: 'Gebrauchtes, Auktionen', c: 'eBay', s: 'Auktionshaus', profile: 'flat' },
];

/** The company's phases: reached by the most customers ever; each one opens new places, tools and troubles. */
export interface Stage {
  n: string;
  at: number;
  /** Servers you can have at once. */
  maxS: number;
  /** Word of mouth per customer and second (growth while ≥ 90 % are served). */
  g: number;
  /** What the phase brings, said once when it starts. */
  news: string;
}
export const STAGES: readonly Stage[] = [
  { n: 'Keller', at: 0, maxS: 5, g: 0.0008, news: '' },
  {
    n: 'Startup',
    at: 400,
    maxS: 8,
    g: 0.00107,
    news: 'Phase Startup: 400 Kunden! Du stellst Leute für Support und Einkauf ein, das Dev-Team liefert jetzt regelmäßig neue Versionen. Neu: Nürnberg, größere Server, Cache, Connection-Pooling, Releases und TLS (Bereich „Betrieb“).',
  },
  {
    n: 'Scale-up',
    at: 1500,
    maxS: 11,
    g: 0.00133,
    news: 'Phase Scale-up: 1500 Kunden. Investoren steigen ein. Neu: Expansion nach Österreich und in die Schweiz, Automatisierung (Ansible, Puppet), automatischer DB-Failover, Lese-Replicas. Angreifer werden größer: DDoS.',
  },
  {
    n: 'Plattform',
    at: 4000,
    maxS: 16,
    g: 0.0016,
    news: 'Phase Plattform: 4000 Kunden. Zu viele Server für Handarbeit. Neu: Orchestrierung (Docker Swarm, k3s, kubeadm, GKE) im Bereich „Cluster“, Expansion in die EU, Lücken in Shop-Bibliotheken.',
  },
  {
    n: 'International',
    at: 10000,
    maxS: 20,
    g: 0.00173,
    news: 'Phase International: 10 000 Kunden. Neu: Hetzner Ashburn in den USA, Geo-Routing, Expansion in die USA. Amerikaner kaufen nur, wenn der Shop für sie schnell ist.',
  },
  {
    n: 'Börsengang',
    at: 25000,
    maxS: 22,
    g: 0.00173,
    news: 'Phase Börsengang: 25 000 Kunden. Die Bank fragt nach dem Börsengang. Bedingung: 30 000 Kunden und 98 % Verfügbarkeit in den letzten 10 Tagen.',
  },
];
/**
 * The soft start: in the Keller the player first meets only the shop, the database, logrotate and the two
 * troubles they fix (memory leak, full disk). The rest arrives step by step, each with its trouble. A step opens
 * when its time has come (or, for renting, the customers), nothing is down, and the last step is 37 s ago;
 * the Startup phase opens whatever is left. Everything held back here is the prototype's, unchanged.
 */
export type Feat = 'mon' | 'rent' | 'guard' | 'backup';
export interface Unlock {
  f: Feat;
  /** Game seconds from which it may open. */
  at: number;
  /** ... or this many customers, whichever comes first. */
  cust?: number;
  /** Tabs that are new (marked "neu" until opened). */
  tabs: readonly string[];
  /** Said once when it opens. */
  news: string;
}
export const UNLOCKS: readonly Unlock[] = [
  {
    f: 'mon',
    at: 112,
    tabs: ['Überwachen', 'Werte'],
    news: 'Neu: Bereich „Überwachen“. Bisher merkst du einen Ausfall erst, wenn Kunden sich beschweren. Mit Überwachung weißt du es sofort. Dazu: CPU, RAM und Disk in der Übersicht und im Bereich „Werte“ (erst „?“, bis etwas misst), Logs an einem Ort (Bereich „Logs“) und oben Dienste von draußen (SaaS).',
  },
  {
    f: 'rent',
    at: 202,
    cust: 200,
    tabs: ['Verkehr', 'Server'],
    news: 'Neu: Server mieten (unten in der Übersicht), Bereich „Verkehr“ und „Server“ (was ein Server kann und kostet). Dein Keller schafft nur ein paar hundert Kunden. Mehr Server, ein Load Balancer davor, ein CDN: so wächst der Shop. Und jetzt kann ein Ansturm kommen.',
  },
  {
    f: 'guard',
    at: 292,
    tabs: ['Schutz'],
    news: 'Neu: Bereich „Schutz“. Dein Shop ist jetzt bekannt genug für Angreifer: Leute, die Passwörter raten (eine IP sperren hilft nur einmal, fail2ban & Co. immer), und Sicherheitslücken (CVE) in deiner Software.',
  },
  {
    f: 'backup',
    at: 382,
    tabs: ['Backup'],
    news: 'Neu: Bereich „Backup“ und eine Kopie der Datenbank (Replica). Festplatten sterben, der Strom fällt aus. Ohne Backup sind dann alle Bestellungen weg.',
  },
];

export const IPO_CUST = 30000;
export const IPO_AVAIL = 0.98;
/** Availability window: buckets of 10 s, 45 of them = 10 days. */
export const AV_BUCKET = 10;
export const AV_N = 45;

export type MarketId = 'de' | 'dach' | 'eu' | 'us';
export interface Market {
  n: string;
  /** Customers this market can bring. */
  size: number;
  /** Without servers in the USA (only 'us'): how many buy anyway. */
  slow?: number;
  stage: number;
  cost: number;
  secs: number;
  plus: string;
}
export const MARKETS: Record<MarketId, Market> = {
  de: { n: 'Deutschland', size: 6000, stage: 0, cost: 0, secs: 0, plus: '' },
  dach: { n: 'Österreich & Schweiz', size: 2500, stage: 2, cost: 1500, secs: 7, plus: 'Platz für 2500 Kunden mehr' },
  eu: { n: 'EU', size: 15000, stage: 3, cost: 11250, secs: 11, plus: 'Platz für 15 000 Kunden mehr' },
  us: { n: 'USA', size: 40000, slow: 3000, stage: 4, cost: 37500, secs: 11, plus: 'Platz für 40 000 Kunden mehr, wenn der Shop dort schnell ist' },
};

export type Orch = 'swarm' | 'k3s' | 'kubeadm' | 'gke';
export interface OrchInfo {
  n: string;
  /** Agent on every node. */
  node: { n: string; cpu: number; ram: number };
  /** Control plane on your servers (none for GKE). */
  cp: { n: string; cpu: number; ram: number; count: number } | null;
  /** Seconds until pods of a dead node start elsewhere. */
  resched: number;
  hpa: boolean;
  /** Pods may run on control-plane nodes. */
  podsOnCp: boolean;
  setup: number;
  upgrade: number;
  /** €/min for the control plane. */
  fee: number;
}
export const ORCH: Record<Orch, OrchInfo> = {
  swarm: { n: 'Docker Swarm', node: { n: 'Swarm-Node', cpu: 1, ram: 3 }, cp: { n: 'Swarm-Manager', cpu: 2, ram: 4, count: 1 }, resched: 4, hpa: false, podsOnCp: true, setup: 11, upgrade: 7, fee: 0 },
  k3s: { n: 'k3s', node: { n: 'k3s-agent', cpu: 1, ram: 4 }, cp: { n: 'k3s-server', cpu: 4, ram: 10, count: 1 }, resched: 6, hpa: true, podsOnCp: true, setup: 19, upgrade: 9, fee: 0 },
  kubeadm: { n: 'Kubernetes (kubeadm)', node: { n: 'kubelet', cpu: 2, ram: 6 }, cp: { n: 'API + etcd', cpu: 7, ram: 16, count: 3 }, resched: 6, hpa: true, podsOnCp: false, setup: 45, upgrade: 22, fee: 0 },
  gke: { n: 'GKE (Google)', node: { n: 'kubelet', cpu: 2, ram: 6 }, cp: null, resched: 6, hpa: true, podsOnCp: true, setup: 15, upgrade: 0, fee: 8 },
};
