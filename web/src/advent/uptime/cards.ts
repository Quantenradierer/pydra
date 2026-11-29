/**
 * Uptime: what the panel offers. For the selected thing on the map (the internet, the SaaS band, a server, "rent a
 * server") a set of tabs, each a list of cards: a job with its real alternatives, each with its honest pluses and
 * minuses, its time and its cost, or an info line. A card's `act` is started with `start(card)` as the admin's job.
 *
 * The breakdowns ("Werte", "Geschäft", "Cluster") are HTML strings built in explain.ts.
 */
import { BK, IPO_CUST, KINDS, LOCS, MARKETS, ORCH, POD_CPU, POD_RAM, RENTABLE, STAGES, T, type BakTool, type KindId, type Loc, type MarketId, type Orch } from './catalog.ts';
import { businessHTML, clusterHTML, valuesHTML } from './explain.ts';
import {
  G, type Act, type Server, alive, bsRate, byName, capacity, cacheSrv, certbotFails, chipList, cpSrvs, dbSrv, has, job, kind, queueJob, setQueueCheck, type QJob, kumaAny, lokiHost, maxServers,
  mpgRate, nodes, num, poolSrv, promHost, r0, replicaSrvs, route, sec, sees, servers, shipped, shopN, svcUp, toolName, tsBlocked, backupOk, room, unlocked,
} from './sim.ts';

export interface Card {
  grp?: string;
  html?: string;
  label?: string;
  /** Shown after the label: where it runs. */
  where?: string;
  saas?: boolean;
  plus?: string[];
  minus?: string[];
  sub?: string;
  secs?: number;
  cost?: string;
  /** Disabled, with this text on the right. */
  dis?: string;
  on?: boolean;
  hot?: boolean;
  info?: boolean;
  act?: Act;
  /** The job's name in the HUD (default: the label). */
  jl?: string;
  /** On a group header: the key of its explanation in glossary.ts ("Was ist das?"). */
  what?: string;
}
export type Tabs = Record<string, Card[]>;
export type Sel = 'net' | 'saas' | 'add' | string | null;

/** Starts a card's job. False if the admin is busy (or the card cannot run). */
export function start(c: Card): boolean {
  if (!c.act || c.dis) return false;
  return job(c.jl ?? c.label ?? '', c.secs ?? 1, c.act);
}
const sameAct = (a: Act, b: Act) => a.id === b.id && a.s === b.s && a.x === b.x;
/** Is this card's job already waiting in the queue? */
export const queued = (c: Card) => !!c.act && G.q.some((j) => j.label === c.label && sameAct(j.act, c.act!));
/**
 * The player's tap: starts the card's job, or, while the admin is busy, puts it in the queue.
 * 'run' = started, a number = its place in the queue, '' = not possible (full, already waiting, disabled).
 */
export function startOrQueue(c: Card, sel: Sel, les = false): 'run' | number | '' {
  if (!c.act || c.dis || !sel) return '';
  if (!G.busy && !G.q.length) return start(c) ? 'run' : '';
  if (!G.busy && les) return start(c) ? 'run' : '';
  if (queued(c)) return '';
  return queueJob({ sel, label: c.label ?? '', jl: c.jl ?? c.label ?? '', act: c.act, hot: c.hot || undefined, les: les || undefined }) || '';
}
// when its turn comes, a waiting job is checked against the card as it is now (price, target, still needed)
setQueueCheck((j: QJob) => {
  if (j.sel !== 'net' && j.sel !== 'saas' && j.sel !== 'add' && !byName(j.sel)) return 'den Server ' + j.sel + ' gibt es nicht mehr';
  const c = Object.values(tabsOf(j.sel)).flat().find((a) => a.label === j.label && !!a.act && sameAct(a.act, j.act));
  if (!c) return 'nicht mehr nötig';
  if (c.dis) return c.dis === 'zu teuer' ? 'zu wenig Geld' : c.dis === 'aktiv' ? 'ist schon aktiv' : 'geht gerade nicht (' + c.dis + ')';
  return { secs: c.secs ?? 1, act: c.act! };
});

const SV = (s: Server | null) => (s ? 'auf ' + s.name : 'auf einem Server');
function needS(s: Server | null, c: Card): Card {
  if (!s) {
    c.dis = 'Server antippen';
    c.act = undefined;
  } else if (tsBlocked(s) && !c.on) {
    c.dis = 'kein Zugang';
    c.act = undefined;
  } else if (!alive(s) && !c.on) {
    c.dis = 'Server ist aus';
    c.act = undefined;
  }
  return c;
}
const info = (label: string, sub: string): Card => ({ label, sub, dis: ' ', info: true });
const onOff = (on: boolean): Partial<Card> => ({ on, dis: on ? 'aktiv' : '' });

// ---------- "Jetzt": what is burning ----------
function nowCards(s: Server): Card[] {
  const A: Card[] = [];
  if (s.readyAt) return [info('Wird geliefert … noch ' + Math.ceil(s.readyAt - G.t) + ' s', kind(s).metal ? 'Dedicated Server werden von Hand eingebaut und installiert.' : 'Die VM wird angelegt.')];
  if (s.rebuild) return [info('Wird neu aufgesetzt …', '')];
  if (tsBlocked(s)) return [info('Kein Zugang: Tailscale gestört (noch ' + Math.ceil(G.tsDown - G.t) + ' s)', 'SSH geht nur über Tailscale. Der Keller ist zum Glück im Haus.')];
  if (s.fail && s.aware) {
    const c = s.fail.cause, known = s.causeKnown;
    A.push(info('Was ist los?', known || s.fail.auto ? causeHelp(c) : 'Der Server antwortet nicht. Warum, siehst du nicht: auf ' + s.name + ' misst nichts, was dir den Grund sagt. Neustarten geht schnell und hilft oft, aber nicht immer.' + (G.restarts >= 1 ? ' Untersuchen zeigt die Ursache.' : '') + (unlocked('mon') ? ' Mit Metriken (Bereich „Überwachen“) wüsstest du es sofort.' : ' Messen kommt bald dazu: Bereich „Überwachen“.')));
    if (s.fail.auto) A.push(info('Kommt von selbst wieder (noch ' + Math.ceil(s.fail.auto - G.t) + ' s)', causeText(c) + '. Du kannst nur warten oder umleiten.'));
    if (known && c === 'disk') A.push({ hot: true, label: 'Logs löschen', sub: 'Disk wieder frei. Die Logs wachsen nach.', secs: 3, act: { id: 'logsFix', s: s.name } });
    if (known && c === 'deaddisk') {
      const d = sec(s, 19);
      if (has(s, 'pg') && backupOk() && G.bak) {
        const b = BK[G.bak.tool], sc = G.bak.target === 'b2' ? 15 : b.secs;
        A.push({ hot: true, label: 'Neue Disk + Backup zurückspielen', sub: b.n + ' von ' + (G.bak.target === 'b2' ? 'Backblaze B2' : G.bak.target) + (b.loss > 0.05 ? '. Die Bestellungen seit dem letzten Dump sind weg.' : ''), secs: sc, jl: 'Neu aufsetzen', act: { id: 'rebuild', s: s.name, x: 'Backup zurückgespielt.', n: b.loss } });
      } else if (!(has(s, 'pg') && replicaSrvs().length))
        A.push({ hot: true, label: 'Neue Disk, neu aufsetzen', sub: has(s, 'pg') ? 'Ohne Backup: die Daten sind weg.' : 'Server neu installieren, Dienste wie vorher.', secs: d, jl: 'Neu aufsetzen', act: { id: 'rebuild', s: s.name } });
      else A.push({ label: 'Neue Disk, neu aufsetzen', sub: 'Erst die Replica übernehmen lassen (oben), sonst bleibt die DB weg.', secs: d, jl: 'Neu aufsetzen', act: { id: 'rebuild', s: s.name } });
    }
    if (!s.fail.auto && !(known && (c === 'disk' || c === 'deaddisk')))
      A.push({ hot: !known || c !== 'miner', label: 'Neustarten', sub: known ? 'Hilft gegen: ' + (c === 'oom' ? 'das Leck, für eine Weile' : c === 'overload' ? 'den Absturz, nicht gegen den Traffic' : c === 'update' ? 'das kaputte Update' : '?') : 'Vielleicht hilft’s.', secs: 4, act: { id: 'restart', s: s.name } });
    if (!known && G.restarts >= 1) A.push({ label: 'Untersuchen', sub: 'Logs und Prozesse ansehen: was ist los?' + (shipped(s) ? ' Logs liegen zentral: schnell.' : ''), secs: shipped(s) ? 2 : 6, act: { id: 'investigate', s: s.name } });
  }
  if (!s.fail) {
    if (G.hacker && G.hacker.s === s.name) A.push({ hot: true, label: 'IP ' + G.hacker.ip + ' sperren', sub: 'Der hier kommt nicht rein. Der nächste schon.', secs: 2, jl: 'IP sperren', act: { id: 'blockIp', s: s.name } });
    if (s.cve && !s.cve.patched && s.cve.n !== 'Kubernetes' && !(s.cve.n === 'Shop-Bibliothek' && has(s, 'node')))
      A.push({ hot: true, label: s.cve.n === 'Shop-Bibliothek' ? 'Shop hier aktualisieren' : 'Patchen: ' + s.cve.n, sub: s.cve.id + ': eine bekannte Sicherheitslücke. Bis du patchst, kann jemand einbrechen · kurz offline beim Neustart' + (has(s, 'docker') ? ' · Docker: neues Image, schneller' : ''), secs: sec(s, 4), jl: 'Patchen', act: { id: 'patch', s: s.name } });
    if (s.minerKnown || (s.miner && s.peek > G.t)) A.push({ hot: true, label: has(s, 'node') ? 'Node ersetzen: neu aufsetzen' : 'Säubern: neu aufsetzen', sub: 'Jemand ist eingebrochen. Patchen allein wirft ihn nicht raus.' + (has(s, 'node') ? ' Die Pods ziehen derweil um.' : ''), secs: sec(s, 22), jl: 'Neu aufsetzen', act: { id: 'rebuild', s: s.name, x: s.name + ' ist sauber neu aufgesetzt.' } });
    if (sees(s) && s.disk > 60 && (s.logs > 15 || s.lokiData > 10)) A.push({ label: 'Logs löschen', sub: 'Disk ' + r0(s.disk) + ' %, davon Logs ' + r0(s.logs + s.lokiData) + ' %', secs: 3, act: { id: 'logsClear', s: s.name } });
    if (has(s, 'shop') && !has(s, 'docker') && !has(s, 'sysd') && sees(s) && s.ram > 70) A.push({ label: 'Shop neu starten', sub: 'RAM ' + r0(s.ram) + ' %: Leck leeren, 2 s offline', secs: 2, act: { id: 'shopRestart', s: s.name } });
    if (!sees(s) && G.restarts >= 1) A.push({ label: 'Untersuchen', sub: 'Wie geht’s dem Server? Kurzer Blick, keine Überwachung.', secs: shipped(s) ? 2 : 6, act: { id: 'investigate', s: s.name } });
  }
  return A;
}
/** What a failure means and what helps, in plain words (the "Was ist los?" line in "Jetzt"). */
function causeHelp(c: string): string {
  return ({
    oom: 'Der Shop hat ein Speicherleck: er belegt immer mehr Arbeitsspeicher (RAM), bis nichts mehr frei ist. Dann stürzt alles auf dem Server ab. Neustarten leert den Speicher, das Leck wächst danach wieder. Dauerhaft hilft eine Grenze für den Shop: Bereich „Shop & DB“, systemd' + (unlocked('rent') ? ' oder Docker.' : '.'),
    disk: 'Die Festplatte ist voll, meist mit Logs: jedes Programm schreibt mit, was es tut. Ohne Platz stürzen die Dienste ab, und ein Neustart hilft nicht. Logs löschen hilft sofort. Damit es nicht wieder passiert: Bereich „Logs“.',
    overload: 'Zu viele Anfragen: der Server hätte mehr als 125 % rechnen müssen, da ist der Shop abgestürzt. Neustarten hilft, bis die Last wieder zu hoch ist. Dauerhaft: mehr Server mit einem Load Balancer, ein Cache oder ein CDN.' + (unlocked('rent') ? '' : ' Server mieten kommt bald dazu; bis dahin keine Werbung.'),
    update: 'Ein automatisches Update hat einen Dienst kaputt hinterlassen. Neustarten hilft.',
    deaddisk: 'Die Festplatte ist kaputt, alles darauf ist weg. Der Server braucht eine neue Disk und wird neu aufgesetzt. Lag hier die Datenbank, hilft nur ein Backup oder eine Replica.',
    miner: 'Jemand ist eingebrochen und lässt ein Programm laufen, das Kryptogeld schürft und die CPU frisst. Neustarten wirft ihn nicht raus, nur neu aufsetzen.',
    dc: 'Stromausfall im ganzen Rechenzentrum. Reparieren kannst du nichts. Nur Server an einem anderen Ort halten den Shop jetzt am Laufen.',
    host: 'Der Rechner unter dieser Cloud-VM ist kaputt. Der Anbieter startet die VM von selbst auf einem anderen neu. Deine Daten bleiben.',
    home: 'Stromausfall bei dir zuhause: der Keller-PC ist aus, bis der Strom wiederkommt. Nur Server im Rechenzentrum laufen weiter.',
  } as Record<string, string>)[c] ?? '';
}
const causeText = (c: string) => ({ oom: 'Speicher voll', disk: 'Disk voll', overload: 'Überlastet', update: 'Kaputtes Update', deaddisk: 'Festplatte tot', miner: 'Krypto-Miner', dc: 'Stromausfall im Rechenzentrum', host: 'Host-Hardware defekt, die VM startet woanders neu', home: 'Stromausfall zuhause' })[c] ?? c;

function globalNow(): Card[] {
  const A: Card[] = [];
  const d = dbSrv(), r = replicaSrvs().find((x) => svcUp(x)) ?? null;
  if (d && !svcUp(d) && (d.aware || d.fail?.cause === 'dc') && r && !tsBlocked(r)) A.push({ hot: true, label: 'Failover: Replica auf ' + r.name + ' wird Primary', sub: 'Die Kopie der Datenbank auf ' + r.name + ' wird zur Haupt-Datenbank. Nichts geht verloren.', secs: 3, jl: 'Failover', act: { id: 'failover', s: r.name } });
  if (G.corrupt) {
    if (G.dbManaged) A.push({ hot: true, label: 'Point-in-Time-Restore', sub: 'Managed PG springt auf die Minute vor dem Update zurück.', secs: 6, jl: 'Restore', act: { id: 'pitr' } });
    else if (backupOk() && G.bak) {
      const b = BK[G.bak.tool], sc = G.bak.target === 'b2' ? 15 : b.secs;
      A.push({ hot: true, label: 'Backup zurückspielen', sub: b.n + (b.loss > 0.05 ? ': der Stand von letzter Nacht.' : ': der Stand von vor 15 min.') + (replicaSrvs().length ? ' Die Replica hilft nicht, sie hat den Fehler.' : ''), secs: sc, act: { id: 'restoreBak', n: b.loss } });
    }
    A.push({ hot: !backupOk(), label: 'Tabelle von Hand flicken', sub: 'Ohne Backup: aus Logs und Mails rekonstruieren. Viele Kunden sind sauer.', secs: 22, jl: 'Von Hand flicken', act: { id: 'handFix' } });
  }
  if (G.saas.cf && G.cfDown > G.t) A.push({ hot: true, label: 'Cloudflare umgehen: DNS direkt', sub: 'Cloudflare ist gestört, und alle Kunden kommen über Cloudflare. Stellst du das DNS direkt auf deine Server, ist der Shop wieder erreichbar, ohne Cache.', secs: 2, jl: 'DNS umstellen', act: { id: 'cfBypass' } });
  if (G.rel?.bad && G.rel.known && !G.rel.auto) {
    const manual = G.deploy === 'manual';
    A.push({ hot: true, label: 'Release ' + G.rel.v + ' zurückrollen', sub: manual ? 'Auf jedem Shop die vorige Version auschecken und neu starten.' : 'Ein Klick in der Pipeline: die vorige Version wird wieder ausgerollt.', secs: manual ? sec(null, 6) : 2, jl: 'Zurückrollen', act: { id: 'rollback' } });
  }
  if (G.certDown && (G.certWarned || G.complained || G.outT > 4)) A.push({ hot: true, label: 'Zertifikat erneuern', sub: G.tls === 'certbot' && certbotFails() ? 'Von Hand: certbot läuft auf einem Shop, die Challenge landet aber beim Load Balancer auf einem anderen. Bereich „Betrieb“: TLS.' : 'Das Zertifikat (das Schloss im Browser) ist abgelaufen: Browser warnen, Kunden kaufen nicht. Neues holen und einspielen.', secs: 4, act: { id: 'renew' } });
  else if (G.certWarned && !G.certDown && (G.tls === 'bought' || G.tls === 'certbot')) A.push({ label: 'Zertifikat jetzt erneuern', sub: 'Es läuft in ' + Math.max(0, Math.ceil(G.certAt - G.t)) + ' s ab.' + (G.tls === 'bought' ? ' 300 €.' : ''), secs: 4, act: { id: 'renew' } });
  const full = servers().filter((s) => s.fail?.cause === 'disk' || (sees(s) && s.disk > 80)).length;
  if (G.auto && full >= 2) A.push({ hot: true, label: 'Logs auf allen Servern löschen', where: G.auto === 'ansible' ? 'Ansible ad hoc' : 'Puppet-Task', sub: full + ' Server haben volle oder fast volle Disks. Ein Befehl für alle.', secs: 4, jl: 'Logs überall', act: { id: 'logsAll' } });
  const k8sCve = nodes().some((s) => s.cve && !s.cve.patched && s.cve.n === 'Kubernetes');
  if (k8sCve && G.orch) A.push({ hot: true, label: 'Cluster-Upgrade', sub: ORCH[G.orch.kind].n + ': neue Version auf alle Nodes, einer nach dem anderen. Die Pods ziehen dabei um.', secs: sec(null, ORCH[G.orch.kind].upgrade), act: { id: 'upgrade' } });
  const lib = servers().filter((s) => s.cve && !s.cve.patched && s.cve.n === 'Shop-Bibliothek');
  if (lib.length) {
    const manual = lib.filter((s) => !has(s, 'node')).length;
    A.push({ hot: true, label: 'Neue Shop-Version bauen und ausrollen', sub: G.orch ? 'Ein Image, der Cluster tauscht die Pods nacheinander aus.' + (manual ? ' Dazu ' + manual + ' Shop(s) von Hand.' : '') : 'Bauen, dann auf jedem Shop-Server von Hand: ' + manual + ' Server.', secs: (G.orch ? 4 : 2) + manual * sec(null, 3), jl: 'Neue Version', act: { id: 'image' } });
  }
  return A;
}

// ---------- the jobs and their alternatives ----------
function jobShop(s: Server | null): Card[] {
  if (!s) return [];
  const A: Card[] = [{ grp: 'Shop', what: 'shop' }];
  const R = route();
  if (has(s, 'node') && G.orch) A.push(info('Shop-Pods hier: ' + s.pods, 'Wo Pods laufen, entscheidet der Scheduler. Wie viele: Bereich „Cluster“.'));
  if (!has(s, 'shop'))
    A.push(needS(s, { label: G.orch ? 'Shop von Hand hier (ohne Cluster)' : 'Shop hier deployen', where: SV(s), plus: [R.kind === 'dns' ? 'zweiter Shop als Reserve' : 'Load Balancer verteilt auch hierher'], minus: R.kind === 'dns' ? ['ohne Load Balancer: keine Kunden hier', 'braucht 28 RAM'] : ['braucht RAM, frisst CPU pro Anfrage'], secs: sec(s, 15), jl: 'Shop deployen', act: { id: 'shopDeploy', s: s.name } }));
  else {
    A.push({ label: 'Shop läuft hier', where: SV(s), plus: [route().targets.includes(s) || route().usTargets.includes(s) ? 'bekommt Kunden' : 'bekommt gerade keine Kunden'], minus: [], on: true, dis: 'aktiv' });
    if (R.shops.length > 1) A.push(needS(s, { label: 'Shop hier entfernen', plus: ['spart CPU und RAM'], minus: ['ein Shop weniger'], secs: 2, act: { id: 'shopRemove', s: s.name } }));
    A.push({ grp: 'Shop-Prozess · <i>was beim Speicherleck passiert</i>', what: 'proc' });
    const bare = !has(s, 'docker') && !has(s, 'sysd');
    A.push(needS(s, { label: 'Direkt als Prozess', where: SV(s), ...onOff(bare), plus: ['kein Overhead'], minus: ['Leck: RAM läuft voll, alles auf ' + s.name + ' stürzt ab'], secs: has(s, 'docker') ? 7 : 2, jl: 'Umstellen', act: { id: 'shopBare', s: s.name } }));
    A.push(needS(s, { label: 'systemd: MemoryMax + Restart', where: SV(s), ...onOff(has(s, 'sysd')), plus: ['Leck: nur der Shop startet neu (2 s)', 'kein Overhead'], minus: ['hilft nur gegen das Leck'], secs: 2, jl: 'systemd einrichten', act: { id: 'shopSysd', s: s.name } }));
  }
  if (unlocked('rent') || has(s, 'docker')) A.push(needS(s, { label: 'Docker', where: SV(s), ...onOff(has(s, 'docker')), plus: ['Speicherlimit + Neustart für den Shop', 'Installieren & Patchen hier doppelt so schnell'], minus: ['2 % CPU, 4 % RAM, Disk +4 %', 'Umzug: Shop 3 s offline'], secs: 15, jl: 'Docker einrichten', act: { id: 'docker', s: s.name } }));
  return A;
}
function jobDB(s: Server | null): Card[] {
  const A: Card[] = [{ grp: 'Datenbank · <i>alle Shops brauchen sie</i>', what: 'db' }];
  const d = dbSrv();
  if (!G.dbManaged) {
    if (s && s === d)
      A.push({ label: 'Postgres läuft hier', where: SV(s), on: true, dis: 'aktiv', plus: ['gratis' + (has(s, 'shop') ? ', neben dem Shop: kein Netzweg' : '')], minus: [has(s, 'shop') && !has(s, 'docker') && !has(s, 'sysd') ? 'Shop-Leck kann Postgres mit abschießen' : 'stirbt ' + s.name + ', steht jeder Shop'].concat(G.bak ? [] : ['noch kein Backup']) });
    else
      A.push(needS(s, { label: 'Postgres hierher umziehen', where: s ? 'von ' + (d?.name ?? '?') + ' auf ' + s.name : '', plus: [s && has(s, 'shop') ? 'neben dem Shop: kein Netzweg' : 'eigener Server: Shop-Leck trifft die DB nicht'], minus: ['11 s Ausfall beim Umzug'].concat(s && d && s.loc !== d.loc ? ['Shops in anderen Orten: längerer DB-Weg'] : []), secs: 11, jl: 'Postgres umziehen', act: s ? { id: 'moveDb', s: s.name } : undefined }));
    if ((!s || s !== d) && unlocked('backup')) {
      const reps = replicaSrvs();
      const many = G.stage >= 2;
      const here = has(s, 'pgrep');
      A.push(needS(s, { label: here ? 'Replica läuft hier' : many && reps.length ? 'Weitere Replica hier' : 'Streaming-Replica hier', where: SV(s), ...onOff(here), plus: ['DB-Server tot? Failover in 3 s, nichts verloren'].concat(many ? ['mit Pgpool-II oder in der US-Region: nimmt Lese-Abfragen'] : []), minus: ['kopiert Fehler sofort mit: kein Backup', '4 % CPU, 12 % RAM, Disk +15 %'].concat(!many && reps.length ? ['ersetzt die Replica auf ' + reps[0]!.name] : []), secs: sec(s, 9), jl: 'Replica einrichten', act: s ? { id: 'replica', s: s.name, n: many ? 1 : 0 } : undefined }));
      if (here && s) A.push(needS(s, { label: 'Replica hier entfernen', plus: ['spart CPU, RAM, Disk'], minus: ['ein Failover-Ziel weniger'], secs: 2, act: { id: 'replicaRemove', s: s.name } }));
    }
  } else if (s) A.push(needS(s, { label: 'Zurück: Postgres hier', where: SV(s), plus: ['spart ' + mpgRate() + ' €/min'], minus: ['Backups, Patches wieder deine Sache', '11 s Ausfall beim Umzug'], secs: 11, jl: 'Postgres umziehen', act: { id: 'moveDb', s: s.name } }));
  if (unlocked('backup') || G.dbManaged) A.push({ label: 'Managed PostgreSQL', where: 'SaaS', saas: true, ...onOff(G.dbManaged), plus: ['Backups, Patches, Failover inklusive'], minus: [mpgRate() + ' €/min, mehr mit mehr Kunden', 'übers Netz: Shop braucht 8 % mehr CPU', 'Wartung: ab und zu 4 s weg'], secs: 11, cost: mpgRate() + ' €/min', jl: 'Zu Managed PG', act: { id: 'moveDb' } });
  if (G.stage >= 2 && !G.dbManaged) {
    A.push({ grp: 'Failover · <i>wer merkt, dass der Primary tot ist?</i>', what: 'failover' });
    A.push({ label: 'Failover von Hand', ...onOff(G.autoFail === ''), plus: ['nichts dazwischen, nichts zu warten'], minus: ['du musst merken, dass die DB weg ist, und dann tippen'], secs: 2, jl: 'Umstellen', act: { id: 'patroni', x: 'off' } });
    A.push({ label: 'Patroni', where: 'auf DB und Replicas', ...onOff(G.autoFail === 'patroni'), plus: ['Primary tot: eine Replica übernimmt nach 4 s von selbst'], minus: ['braucht eine Replica in derselben Region', '2 % CPU, 3 % RAM auf jedem DB-Server', 'hilft nicht gegen gelöschte Tabellen'], secs: sec(null, 9), jl: 'Patroni einrichten', act: { id: 'patroni', x: 'on' } });
  }
  if (G.stage >= 4 && !G.dbManaged) {
    A.push({ grp: 'Lesen · <i>Shops in den USA</i>', what: 'reads' });
    A.push({ label: 'Alle Shops lesen vom Primary', ...onOff(!G.readsToReplicas), plus: ['immer der neueste Stand'], minus: ['US-Shops: jede Abfrage über den Atlantik (90 ms)'], secs: 2, jl: 'Umstellen', act: { id: 'reads', x: 'off' } });
    A.push({ label: 'Lesen von der Replica in der Region', ...onOff(G.readsToReplicas), plus: ['US-Shops mit Replica in Ashburn: kurzer Weg'], minus: ['Replica ist ein paar ms hinterher', 'Schreiben geht weiter nach Europa'], secs: 3, jl: 'Umstellen', act: { id: 'reads', x: 'on' } });
  }
  return A;
}
function jobCache(s: Server | null): Card[] {
  if (G.stage < 1) return [];
  const A: Card[] = [{ grp: 'Cache · <i>fängt Abfragen vor Postgres ab</i>', what: 'cache' }];
  const c = cacheSrv();
  const tool = c ? (has(c, 'redis') ? 'redis' : 'memcached') : '';
  for (const t of ['redis', 'memcached']) {
    const on = !!s && has(s, t);
    A.push(needS(s, { label: T[t]!.n + (c && c !== s && tool === t ? ' hierher (von ' + c.name + ')' : ''), where: SV(s), ...onOff(on), plus: t === 'redis' ? ['−50 % Abfragen an Postgres, Shop −10 % CPU', 'nach Neustart in 3 s wieder warm (Snapshot)'] : ['−40 % Abfragen an Postgres, Shop −10 % CPU', 'leicht: 1 % CPU, 8 % RAM'], minus: t === 'redis' ? ['12 % RAM', 'stirbt ' + (s?.name ?? 'sein Server') + ': volle Last auf Postgres'] : ['nach Neustart leer: 15 s lang 30 % mehr Last auf Postgres', 'stirbt ' + (s?.name ?? 'sein Server') + ': volle Last auf Postgres'], secs: sec(s, 6), jl: T[t]!.n + ' einrichten', act: s ? { id: 'cache', s: s.name, x: t } : undefined }));
  }
  A.push({ label: 'Kein Cache', ...onOff(!c), plus: ['nichts, das ausfallen kann'], minus: ['jede Anfrage fragt Postgres'], secs: 1, jl: 'Cache abschalten', act: { id: 'cacheNone' } });
  A.push({ grp: 'Verbindungen · <i>Postgres nimmt höchstens 100</i>', what: 'conn' });
  const p = poolSrv();
  A.push({ label: 'Keine Bündelung (max. 100)', ...onOff(G.pooler === ''), plus: ['nichts dazwischen'], minus: ['jeder Shop 20 Verbindungen, jeder Pod 10: ab 6 Shops gibt es Fehler'], secs: 1, jl: 'Umstellen', act: { id: 'pooler', x: '' } });
  A.push({ label: 'max_connections = 500', where: 'Postgres-Einstellung', ...onOff(G.pooler === 'maxconn'), plus: ['gratis, eine Zeile'], minus: ['jede Verbindung ist ein Prozess: kostet CPU und RAM auf dem DB-Server'], secs: 2, jl: 'Postgres umstellen', act: { id: 'pooler', x: 'maxconn' } });
  for (const t of ['pgbouncer', 'pgpool']) {
    const on = G.pooler === t && !!s && has(s, t);
    A.push(needS(s, { label: T[t]!.n + (p && p !== s && G.pooler === t ? ' hierher (von ' + p.name + ')' : ''), where: SV(s), ...onOff(on), plus: t === 'pgbouncer' ? ['bündelt alles auf 50 Verbindungen', 'leicht: 1 % CPU'] : ['bündelt auf 50 Verbindungen', 'verteilt Lese-Abfragen auf die Replicas'], minus: t === 'pgbouncer' ? ['stirbt ' + (s?.name ?? 'sein Server') + ': kein Shop erreicht die DB'] : ['4 % CPU, 4 % RAM', 'stirbt ' + (s?.name ?? 'sein Server') + ': kein Shop erreicht die DB'], secs: sec(s, t === 'pgbouncer' ? 4 : 9), jl: T[t]!.n + ' einrichten', act: s ? { id: 'pooler', s: s.name, x: t } : undefined }));
  }
  return A;
}
function jobLB(s: Server | null): Card[] {
  const R = route();
  const A: Card[] = [{ grp: 'Load Balancer · <i>verteilt auf mehrere Shops</i>', what: 'lb' }];
  for (const t of ['nginx', 'haproxy']) {
    const on = has(s, t);
    const elsewhere = R.lb && R.lb !== s;
    A.push(needS(s, {
      label: T[t]!.n + (elsewhere || (R.lb === s && !on) ? ' hier (statt ' + (R.lb ? T[R.kind]!.n + ' auf ' + R.lb.name : '') + ')' : ''), where: SV(s), ...onOff(on),
      plus: t === 'nginx' ? ['Cache: −30 % Last auf den Shops', 'gratis'] : ['Health-Check: tote Shops raus in 2 s', 'gratis'],
      minus: t === 'nginx' ? ['merkt tote Shops erst nach 7 s', 'stirbt ' + (s?.name ?? 'sein Server') + ', ist der Shop weg'] : ['kein Cache', 'stirbt ' + (s?.name ?? 'sein Server') + ', ist der Shop weg'],
      secs: sec(s, t === 'nginx' ? 6 : 7), jl: T[t]!.n + ' einrichten', act: s ? { id: 'lb', s: s.name, x: t } : undefined,
    }));
  }
  A.push({ label: 'Hetzner Load Balancer', where: 'SaaS · Falkenstein', saas: true, ...onOff(G.saas.hlb), plus: ['Health-Check: tote Shops raus in 2 s', 'hängt an keinem deiner Server'], minus: ['kein Cache', 'fällt mit dem RZ Falkenstein'], secs: 2, cost: '6 €/min', jl: 'Hetzner LB einrichten', act: { id: 'hlb' } });
  A.push({ label: 'Kein Load Balancer: DNS direkt', ...onOff(R.kind === 'dns'), plus: ['gratis, nichts dazwischen'], minus: ['nur ' + (G.dns ?? 'ein Shop') + ' bekommt Kunden', 'fällt er aus: DNS von Hand umstellen'], secs: 2, jl: 'LB entfernen', act: { id: 'lbNone' } });
  if (s && R.kind === 'dns' && shopN(s) && G.dns !== s.name) A.push(needS(s, { label: 'DNS auf diesen Shop umstellen', where: SV(s), plus: ['gratis'], minus: ['wirkt erst nach 7 s (TTL)'], secs: 2, jl: 'DNS umstellen', act: { id: 'dnsSwitch', s: s.name } }));
  return A;
}
function jobCDN(): Card[] {
  const A: Card[] = [{ grp: 'CDN · <i>vor dem Shop, fängt Last ab</i>', what: 'cdn' }];
  const none = !G.saas.cf && !G.saas.bunny;
  A.push({ label: 'Cloudflare (Free)', where: 'SaaS', saas: true, ...onOff(G.saas.cf), plus: ['cacht viel: −40 % Last', 'schluckt den Ansturm'].concat(G.stage >= 2 ? ['filtert DDoS fast ganz'] : []), minus: ['Störung bei Cloudflare: Shop weg'], secs: 4, cost: '0 €', jl: 'Cloudflare einrichten', act: { id: 'cdn', x: 'cf' } });
  A.push({ label: 'Bunny CDN', where: 'SaaS', saas: true, ...onOff(G.saas.bunny), plus: ['cacht Bilder: −20 % Last', 'Störung dort: Shop läuft weiter'], minus: ['hilft kaum beim Ansturm', '4 €/min'].concat(G.stage >= 2 ? ['kein DDoS-Filter für den Shop'] : []), secs: 3, cost: '4 €/min', jl: 'Bunny einrichten', act: { id: 'cdn', x: 'bunny' } });
  A.push({ label: 'Kein CDN', ...onOff(none), plus: ['nichts dazwischen'], minus: ['volle Last auf deinen Servern'], secs: 1, jl: 'CDN abschalten', act: { id: 'cdn', x: '' } });
  return A;
}
function jobGeo(): Card[] {
  if (G.stage < 4) return [];
  const A: Card[] = [{ grp: 'Geo-Routing · <i>Amerikaner nach Ashburn</i>', what: 'geo' }];
  const us = servers().some((s) => s.loc === 'ash' && shopN(s));
  A.push({ label: 'Cloudflare Load Balancing', where: 'SaaS', saas: true, ...onOff(G.saas.geo === 'cflb'), plus: ['schickt jeden zum nächsten Standort', 'Health-Check: fällt einer aus, in 2 s zum anderen'], minus: ['5 €/min', 'Cloudflare gestört: alles weg'], secs: 4, cost: '5 €/min', jl: 'Geo-Routing einrichten', act: { id: 'geo', x: 'cflb' } });
  A.push({ label: 'AWS Route 53 (Latency-DNS)', where: 'SaaS', saas: true, ...onOff(G.saas.geo === 'r53'), plus: ['DNS je nach Nähe', 'unabhängig von Cloudflare'], minus: ['fällt ein Standort aus: 22 s, bis die DNS-Caches es merken'], secs: 4, cost: '2 €/min', jl: 'Route 53 einrichten', act: { id: 'geo', x: 'r53' } });
  A.push({ label: 'Kein Geo-Routing', ...onOff(!G.saas.geo), plus: ['nichts dazwischen'], minus: ['Amerikaner landen in Europa: 90 ms pro Klick'], secs: 1, jl: 'Abschalten', act: { id: 'geo', x: '' } });
  if (!us) A.push(info('Noch kein Shop in Ashburn', 'Geo-Routing braucht dort einen Shop (Server mieten → Ashburn).'));
  return A;
}
function jobUp(s: Server | null): Card[] {
  const A: Card[] = [{ grp: 'Erreichbarkeit · <i>ist der Shop da?</i>', what: 'up' }];
  const k = kumaAny();
  A.push(needS(s, { label: k && k !== s ? 'Uptime Kuma hierher (von ' + k.name + ')' : 'Uptime Kuma', where: SV(s), ...onOff(has(s, 'kuma')), plus: ['prüft jeden Server, Alarm sofort', 'gratis'].concat(G.stage >= 1 ? ['warnt vor ablaufenden Zertifikaten'] : []), minus: ['sagt nur „down“, nicht warum', 'stirbt ' + (s?.name ?? 'sein Server') + ', schweigt er'], secs: sec(s, 6), jl: 'Uptime Kuma einrichten', act: s ? { id: 'kuma', s: s.name } : undefined }));
  A.push({ label: 'UptimeRobot Free', where: 'SaaS', saas: true, ...onOff(G.saas.ur === 1), plus: ['läuft draußen, überlebt alles', 'gratis'], minus: ['prüft nur alle 5 min: Alarm spät', 'sieht nur den Shop von außen'], secs: 2, cost: '0 €', jl: 'UptimeRobot einrichten', act: { id: 'ur', n: 1 } });
  A.push({ label: 'UptimeRobot Pro', where: 'SaaS', saas: true, ...onOff(G.saas.ur === 2), plus: ['läuft draußen, überlebt alles', 'prüft jede Minute: Alarm schnell'], minus: ['7 €/min', 'sieht nur den Shop von außen'], secs: 2, cost: '7 €/min', jl: 'UptimeRobot Pro', act: { id: 'ur', n: 2 } });
  if (k || G.saas.ur) A.push({ label: 'Keine Erreichbarkeits-Prüfung', plus: ['spart Last/Geld'], minus: ['du hörst es von den Kunden'], secs: 1, jl: 'Abschalten', act: { id: 'upNone' } });
  return A;
}
function jobMet(s: Server | null): Card[] {
  const A: Card[] = [{ grp: 'Metriken · <i>CPU, RAM, Disk, Frühwarnung</i>' + (s ? ' · ' + s.name : ''), what: 'met' }];
  const P = promHost();
  if (!P || P === s)
    A.push(needS(s, { label: 'Prometheus + Grafana', where: SV(s), ...onOff(has(s, 'prom')), plus: ['warnt früh, sieht die Ursache', 'sieht andere Server mit node_exporter', 'gratis'], minus: ['stirbt ' + (s?.name ?? 'sein Server') + ': alle blind', '6 % CPU, 14 % RAM'], secs: sec(s, 18), jl: 'Prometheus einrichten', act: s ? { id: 'prom', s: s.name } : undefined }));
  else {
    A.push(needS(s, { label: 'node_exporter → Prometheus auf ' + P.name, where: SV(s), ...onOff(has(s, 'nodeexp')), plus: ['leicht: 1 % CPU', 'warnt früh, sieht die Ursache'], minus: ['blind, wenn ' + P.name + ' stirbt'], secs: 2, jl: 'node_exporter', act: s ? { id: 'nodeexp', s: s.name } : undefined }));
    A.push(needS(s, { label: 'Prometheus hierher umziehen', where: 'von ' + P.name, plus: ['woanders hin als der Shop: stirbt nicht mit ihm'], minus: ['6 % CPU, 14 % RAM hier'], secs: sec(s, 12), jl: 'Prometheus umziehen', act: s ? { id: 'promMove', s: s.name } : undefined }));
  }
  if (P && G.stage >= 2) {
    const n = servers().filter((o) => o !== P && !has(o, 'nodeexp') && !has(o, 'dd') && !has(o, 'netdata') && o.readyAt === 0).length;
    if (n) A.push({ label: 'node_exporter auf alle übrigen Server', where: n + ' Server', plus: ['alle auf einmal: Prometheus sieht alles'], minus: ['blind, wenn ' + P.name + ' stirbt'], secs: G.auto ? 3 : 2 * n, jl: 'node_exporter überall', act: { id: 'nodeexpAll' } });
  }
  A.push(needS(s, { label: 'Netdata', where: SV(s), ...onOff(has(s, 'netdata')), plus: ['warnt früh, jede Sekunde', 'braucht keinen zentralen Server'], minus: ['stirbt der Server, schweigt Netdata', '3 % CPU, 6 % RAM auf jedem Server'], secs: sec(s, 3), jl: 'Netdata einrichten', act: s ? { id: 'netdata', s: s.name } : undefined }));
  A.push(needS(s, { label: 'Datadog-Agent', where: SV(s) + ' + SaaS', saas: true, ...onOff(has(s, 'dd')), plus: ['sieht alles, meldet auch tote Server'], minus: ['12 €/min pro Server'], secs: 2, cost: '12 €/min', jl: 'Datadog-Agent', act: s ? { id: 'dd', s: s.name } : undefined }));
  if (s && (has(s, 'nodeexp') || has(s, 'netdata') || has(s, 'dd') || has(s, 'prom'))) A.push(needS(s, { label: 'Keine Metriken auf ' + s.name, plus: ['spart Last'], minus: ['Werte hier: „?“'].concat(has(s, 'prom') ? ['andere Server verlieren Prometheus'] : []), secs: 1, jl: 'Abschalten', act: { id: 'metNone', s: s.name } }));
  return A;
}
function jobLog(s: Server | null): Card[] {
  const A: Card[] = [{ grp: 'Logs · <i>wohin mit den Logs von ' + (s ? s.name : 'einem Server') + '</i>', what: 'log' }];
  const L = lokiHost();
  A.push(needS(s, { label: 'logrotate', where: SV(s), ...onOff(has(s, 'logrotate')), plus: ['gratis, keine Last', 'Disk bleibt klein'], minus: ['Log-Flut füllt trotzdem die Disk', 'Untersuchen dauert 6 s'], secs: 4, jl: 'logrotate einrichten', act: s ? { id: 'logrotate', s: s.name } : undefined }));
  if (!unlocked('mon')) {
    if (s && has(s, 'logrotate')) A.push(needS(s, { label: 'Nichts: Logs bleiben liegen', plus: ['keine Arbeit'], minus: ['die Disk läuft langsam voll'], secs: 1, jl: 'Abschalten', act: { id: 'logNone', s: s.name } }));
    return A;
  }
  if (!L || L === s)
    A.push(needS(s, { label: 'Loki + Grafana', where: SV(s), ...onOff(has(s, 'loki')), plus: ['Logs aller Server hier: Untersuchen 2 s', 'andere Disks bleiben leer'], minus: ['alle Logs landen auf ' + (s ? s.name : 'ihm') + ': Disk +25 %', 'stirbt ' + (s ? s.name : 'er') + ', wachsen die Logs wieder lokal'], secs: sec(s, 10), jl: 'Loki einrichten', act: s ? { id: 'loki', s: s.name } : undefined }));
  else A.push(needS(s, { label: 'Promtail → Loki auf ' + L.name, where: SV(s), ...onOff(has(s, 'promtail')), plus: ['Untersuchen 2 s', 'Disk hier bleibt leer'], minus: ['Log-Flut von hier füllt ' + L.name], secs: 2, jl: 'Promtail', act: s ? { id: 'promtail', s: s.name } : undefined }));
  A.push(needS(s, { label: 'Better Stack (Vector)', where: SV(s) + ' + SaaS', saas: true, ...onOff(has(s, 'vector')), plus: ['nichts auf deinen Disks', 'Untersuchen 2 s, überlebt alles'], minus: ['Preis wächst mit dem Traffic: jetzt ' + bsRate() + ' €/min', 'Log-Flut kostet extra'], secs: 2, cost: bsRate() + ' €/min', jl: 'Vector einrichten', act: s ? { id: 'vector', s: s.name } : undefined }));
  if (s && (has(s, 'logrotate') || has(s, 'promtail') || has(s, 'vector'))) A.push(needS(s, { label: 'Nichts: Logs bleiben liegen', plus: ['keine Arbeit'], minus: ['die Disk läuft langsam voll'], secs: 1, jl: 'Abschalten', act: { id: 'logNone', s: s.name } }));
  return A;
}
function jobBak(s: Server | null): Card[] {
  const A: Card[] = [{ grp: 'Backup der Datenbank', what: 'bak' }];
  if (G.dbManaged) {
    A.push({ label: 'Managed PG sichert selbst', plus: ['Point-in-Time: nichts verloren'], minus: ['kostet mit ' + mpgRate() + ' €/min'], on: true, dis: 'inklusive' });
    return A;
  }
  const d = dbSrv(), b = G.bak;
  if (!d) return A;
  const secsOf = (t: BakTool) => (t === 'borg' ? 7 : 4);
  A.push({ label: 'restic → Backblaze B2', where: 'SaaS', saas: true, ...onOff(!!(b && b.target === 'b2')), plus: ['außer Haus: überlebt jeden Ausfall', 'alle 15 min: kaum Verlust'], minus: ['4 €/min', 'Zurückspielen 15 s (Download)'], secs: 4, cost: '4 €/min', jl: 'restic einrichten', act: { id: 'bak', x: 'restic', s: 'b2' } });
  if (s && s !== d) {
    A.push({ grp: 'Backup-Ziel: ' + s.name + ' · <i>von ' + d.name + '</i>' });
    const P: Record<BakTool, [string[], string[]]> = {
      pgdump: [['einfach, gratis'], ['nur nachts: Bestellungen des Tages weg', 'Zurückspielen 19 s', 'Disk hier +20 %']],
      restic: [['alle 15 min: kaum Verlust', 'Zurückspielen 11 s', 'gratis'], ['Disk hier +10 %']],
      borg: [['dedupliziert: Disk hier nur +5 %', 'Zurückspielen 7 s', 'gratis'], ['kann nicht in die Cloud (B2)', 'Einrichten 7 s']],
    };
    for (const t of ['pgdump', 'restic', 'borg'] as BakTool[]) {
      const on = !!(b && b.tool === t && b.target === s.name);
      A.push(needS(s, { label: BK[t].n + ' → ' + s.name, where: 'läuft auf ' + d.name, ...onOff(on), plus: P[t][0], minus: P[t][1], secs: secsOf(t), jl: BK[t].n + ' einrichten', act: { id: 'bak', x: t, s: s.name } }));
    }
  } else if (s === d) {
    A.push({ label: 'Backup auf denselben Server', plus: [], minus: ['stirbt die Disk, ist das Backup mit weg'], dis: 'sinnlos' });
    A.push(info('Anderer Server als Ziel?', 'Tippe den Ziel-Server in der Übersicht an, dort Bereich „Backup“.'));
  }
  if (b) A.push({ label: 'Kein Backup', plus: ['spart Zeit, Geld, Disk'], minus: ['Disk tot oder Fehler in der DB: Bestellungen weg'], secs: 1, jl: 'Backup abschalten', act: { id: 'bakNone' } });
  return A;
}
function jobSSH(s: Server | null): Card[] {
  const A: Card[] = [{ grp: 'SSH-Schutz · <i>gegen Passwort-Rater</i>', what: 'ssh' }];
  A.push(needS(s, { label: 'fail2ban', where: SV(s), ...onOff(has(s, 'fail2ban')), plus: ['sperrt nach 5 Fehlversuchen', 'leicht: 1 % CPU'], minus: ['nichts gegen Exploits (CVE)'], secs: 4, jl: 'fail2ban einrichten', act: s ? { id: 'f2b', s: s.name } : undefined }));
  A.push(needS(s, { label: 'CrowdSec', where: SV(s), ...onOff(has(s, 'crowdsec')), plus: ['Community-Blockliste: Angreifer kommen kaum ran', 'Exploits gelingen viel seltener'], minus: ['3 % CPU, 7 % RAM'], secs: sec(s, 7), jl: 'CrowdSec einrichten', act: s ? { id: 'crowdsec', s: s.name } : undefined }));
  A.push({ label: 'Tailscale: SSH nur über VPN', where: 'alle Server · SaaS', saas: true, ...onOff(G.ts), plus: ['SSH von außen zu: kein Raten, OpenSSH-Lücken egal', 'gratis'], minus: ['Störung bei Tailscale: du kommst nicht auf Server im Rechenzentrum'], secs: 6, cost: '0 €', jl: 'Tailscale einrichten', act: { id: 'ts' } });
  if (G.ts) A.push({ label: 'Tailscale abschalten', plus: ['kein Ausfallrisiko durch Tailscale'], minus: ['SSH wieder offen im Netz'], secs: 2, jl: 'Tailscale aus', act: { id: 'tsOff' } });
  A.push({ grp: 'Sicherheits-Updates' + (s ? ' · <i>' + s.name + '</i>' : ''), what: 'upd' });
  A.push(needS(s, { label: 'Von Hand patchen', where: SV(s), ...onOff(!!s && !has(s, 'unatt')), plus: ['du bestimmst, wann neu gestartet wird'], minus: ['kostet deine Zeit, Lücke bleibt offen, bis du dran bist'], secs: 1, jl: 'Umstellen', act: s ? { id: 'manualPatch', s: s.name } : undefined }));
  A.push(needS(s, { label: 'unattended-upgrades', where: SV(s), ...onOff(has(s, 'unatt')), plus: ['patcht nach etwa 15 s von selbst'], minus: ['startet Dienste neu: jedes 4. Mal hängt danach etwas'], secs: 3, jl: 'Auto-Updates einrichten', act: s ? { id: 'unatt', s: s.name } : undefined }));
  if (G.stage >= 2) {
    const n = servers().filter((o) => !has(o, 'unatt')).length;
    if (n) A.push({ label: 'unattended-upgrades auf allen Servern', where: n + ' Server', plus: ['eine Rolle für alle'], minus: ['jedes 4. Mal hängt danach etwas'], secs: G.auto ? 3 : 2 * n, jl: 'Auto-Updates überall', act: { id: 'unattAll' } });
    A.push({ grp: 'DDoS · <i>Botnetze, die den Shop fluten</i>', what: 'ddos' });
    const ng = route().kind === 'nginx';
    A.push({ label: 'Rate-Limit in nginx (limit_req)', where: ng ? 'auf dem nginx-LB' : 'braucht nginx als LB', ...onOff(G.ratelimit), plus: ['filtert 70 % der Bot-Anfragen', 'gratis'], minus: ['trifft auch Kunden hinter Firmen-NAT: −3 % Umsatz', 'wirkt nur mit nginx als Load Balancer'], secs: 2, jl: 'Rate-Limit', act: { id: 'ratelimit', x: G.ratelimit ? 'off' : 'on' } });
    A.push(info('Cloudflare filtert DDoS fast ganz', 'Bereich „Verkehr“ → CDN. Hetzners eigener DDoS-Schutz hält nur Angriffe aufs Netz ab, nicht Anfragen an den Shop.'));
  }
  return A;
}
function jobOps(): Card[] {
  if (G.stage < 1) return [];
  const A: Card[] = [{ grp: 'Releases · <i>wie neue Versionen live gehen</i>', what: 'rel' }];
  const n = route().shops.reduce((a, s) => a + shopN(s), 0);
  const k8s = !!G.orch && ORCH[G.orch.kind].hpa;
  A.push({ label: 'Direkt auf alle Shops', where: 'git pull + Neustart', ...onOff(G.deploy === 'manual'), plus: ['gratis, schnell'], minus: ['kaputtes Release: alle Shops kaputt, bis du zurückrollst'], secs: 1, jl: 'Umstellen', act: { id: 'deploy', x: 'manual' } });
  A.push({ label: 'GitHub Actions + Rolling Update', where: 'SaaS', saas: true, ...onOff(G.deploy === 'ci'), plus: ['Health-Check stoppt ein kaputtes Release nach dem ersten Shop', 'Zurückrollen in 2 s'], minus: ['nur mit mehreren Shops: bei einem ist der eine kaputt' + (n < 2 ? ' (du hast ' + n + ')' : ''), '2 €/min'], secs: sec(null, 7), cost: '2 €/min', jl: 'Pipeline einrichten', act: { id: 'deploy', x: 'ci' } });
  A.push({ label: 'Canary mit Argo Rollouts', where: 'im Cluster', ...onOff(G.deploy === 'canary'), plus: ['neue Version erst für 5 % der Kunden', 'zu viele Fehler: rollt sich selbst zurück'], minus: ['braucht Kubernetes (k3s, kubeadm, GKE)', '2 €/min für die Pipeline'], secs: sec(null, 9), cost: '2 €/min', dis: G.deploy === 'canary' ? 'aktiv' : k8s ? undefined : 'braucht Kubernetes', jl: 'Argo Rollouts', act: { id: 'deploy', x: 'canary' } });
  A.push({ label: 'Release-Freeze', ...onOff(G.deploy === 'freeze'), plus: ['keine kaputten Releases'], minus: ['keine neuen Features: Wachstum −25 %'], secs: 1, jl: 'Freeze', act: { id: 'deploy', x: 'freeze' } });
  A.push({ grp: 'TLS-Zertifikat · <i>ohne gültiges Zertifikat warnt jeder Browser</i>', what: 'tls' });
  const edgeOk = G.saas.hlb || G.saas.cf;
  A.push({ label: 'certbot (HTTP-Challenge)', where: 'auf dem Shop', ...onOff(G.tls === 'certbot'), plus: ['gratis, erneuert von selbst'], minus: ['hinter einem Load Balancer mit mehreren Shops scheitert die Challenge' + (certbotFails() ? ' (bei dir: ja)' : '')], secs: 2, jl: 'certbot', act: { id: 'tls', x: 'certbot' } });
  A.push({ label: 'certbot (DNS-Challenge)', where: 'über die DNS-API', ...onOff(G.tls === 'dns01'), plus: ['klappt mit beliebig vielen Shops', 'gratis'], minus: ['Einrichten dauert: API-Token, Hook-Skripte'], secs: sec(null, 9), jl: 'DNS-Challenge', act: { id: 'tls', x: 'dns01' } });
  A.push({ label: 'Zertifikat am Rand', where: G.saas.cf ? 'Cloudflare' : 'Hetzner LB', ...onOff(G.tls === 'edge'), plus: ['der Anbieter erneuert, du merkst nichts'], minus: ['nur mit Cloudflare oder Hetzner LB vor dem Shop'], secs: 2, dis: edgeOk || G.tls === 'edge' ? (G.tls === 'edge' ? 'aktiv' : undefined) : 'braucht CF/LB', jl: 'Zertifikat am Rand', act: { id: 'tls', x: 'edge' } });
  A.push({ label: 'Gekauftes Zertifikat (1 Jahr)', where: '300 €', ...onOff(G.tls === 'bought'), plus: ['läuft lange ohne Zutun'], minus: ['erneuern musst du selbst, sonst ist der Shop weg', '300 € je Jahr'], secs: 3, cost: '300 €', jl: 'Zertifikat kaufen', act: { id: 'tls', x: 'bought' } });
  if (G.certAt) A.push(info('Läuft ab in ' + Math.max(0, Math.ceil(G.certAt - G.t)) + ' s', G.tls === 'certbot' ? (certbotFails() ? 'certbot wird scheitern: die Challenge landet auf einem anderen Shop.' : 'certbot erneuert vorher von selbst.') : G.tls === 'bought' ? 'Dann musst du erneuern. Uptime Kuma oder UptimeRobot warnen vorher.' : 'Wird von selbst erneuert.'));
  if (G.stage >= 2) {
    A.push({ grp: 'Automatisierung · <i>wie schnell du Server einrichtest</i>', what: 'auto' });
    A.push({ label: 'Von Hand per SSH', ...onOff(G.auto === ''), plus: ['nichts zu lernen, nichts zu pflegen'], minus: ['jeder Server dauert so lange wie der erste'], secs: 1, jl: 'Umstellen', act: { id: 'auto', x: '' } });
    A.push({ label: 'Ansible', where: 'Playbooks, ohne Agent', ...onOff(G.auto === 'ansible'), plus: ['Einrichten, Neuaufsetzen, Patchen: halbe Zeit', 'nichts läuft auf den Servern'], minus: ['Einrichten 22 s: Playbooks schreiben'], secs: 22, jl: 'Ansible einrichten', act: { id: 'auto', x: 'ansible' } });
    A.push({ label: 'Puppet', where: 'Agent auf jedem Server', ...onOff(G.auto === 'puppet'), plus: ['Einrichten, Neuaufsetzen, Patchen: 40 % der Zeit'], minus: ['Agent auf jedem Server: 1 % CPU, 2 % RAM', 'Einrichten 30 s: Puppet-Server, Manifeste'], secs: 30, jl: 'Puppet einrichten', act: { id: 'auto', x: 'puppet' } });
  }
  return A;
}
function jobCluster(s: Server | null): Card[] {
  if (G.stage < 3) return [];
  const A: Card[] = [];
  const o = G.orch;
  if (o) A.push({ html: clusterHTML() });
  A.push({ grp: 'Orchestrierung · <i>wer entscheidet, wo Shops laufen</i>', what: 'orch' });
  const kinds: [Orch, string[], string[]][] = [
    ['swarm', ['in Docker eingebaut, leicht', 'Node tot: Container laufen nach 4 s woanders'], ['kein Autoscaler, kein Canary', 'kleines Ökosystem']],
    ['k3s', ['leichtes Kubernetes: Autoscaler, Canary', 'Pods dürfen auch auf den Control-Plane-Server'], ['Control Plane läuft neben den Pods: viel Last dort bremst den Cluster']],
    ['kubeadm', ['echtes Upstream-Kubernetes', 'Control Plane ohne Pods: Last stört sie nicht'], ['Control Plane braucht eigene Server (3 für Ausfallsicherheit)', 'Einrichten 45 s, Upgrades 22 s']],
    ['gke', ['Google betreibt die Control Plane, Upgrades von selbst', 'Autoscaler bestellt Nodes von selbst'], ['nur Google-VMs: 90 €/min für 320 CPU', 'deine Hetzner-Server bleiben draußen', '8 €/min Gebühr']],
  ];
  for (const [k, plus, minus] of kinds) {
    const on = o?.kind === k;
    const needSrv = k !== 'gke';
    const c: Card = { label: ORCH[k].n, where: needSrv ? SV(s) + (ORCH[k].cp ? ' (Control Plane)' : '') : 'SaaS · Frankfurt', saas: k === 'gke', ...onOff(on), plus, minus: o && !on ? minus.concat(['Umbau: alle Pods weg, bis neu verteilt']) : minus, secs: sec(null, ORCH[k].setup), cost: ORCH[k].fee ? ORCH[k].fee + ' €/min' : undefined, jl: ORCH[k].n + ' einrichten', act: { id: 'orch', x: k, s: s?.name } };
    A.push(needSrv && !on ? needS(s, c) : c);
  }
  if (o) A.push({ label: 'Kein Cluster', plus: ['nichts zu warten'], minus: ['alle Pods sind weg: nur Shops von Hand bleiben'], secs: 4, jl: 'Cluster abbauen', act: { id: 'orchNone' } });
  if (!o) return A;
  const O = ORCH[o.kind];
  if (s && o.kind !== 'gke') {
    A.push({ grp: 'Dieser Server im Cluster · <i>' + s.name + '</i>', what: 'node' });
    if (!has(s, 'node')) A.push(needS(s, { label: 'Als Node anmelden', where: SV(s), plus: ['der Scheduler darf hier Pods starten'], minus: [O.node.n + ': ' + O.node.cpu + ' CPU, ' + O.node.ram + ' RAM'], secs: sec(s, 4), jl: 'Node anmelden', act: { id: 'join', s: s.name } }));
    else {
      A.push(needS(s, { label: 'Aus dem Cluster nehmen', plus: ['Server wieder frei für anderes'], minus: s.pods ? ['seine ' + s.pods + ' Pods starten woanders, wenn Platz ist'] : ['nichts'], secs: 2, jl: 'Node abmelden', act: { id: 'leave', s: s.name } }));
      const n = cpSrvs().length;
      if (O.cp && !has(s, 'cp') && n < 3) A.push(needS(s, { label: 'Control Plane auch hier', where: SV(s), plus: n === 2 ? ['3 Kopien: einer darf ausfallen'] : ['Vorbereitung auf 3'], minus: (n === 1 ? ['bei 2 Kopien braucht etcd beide: schlechter als 1'] : []).concat([O.cp.n + ': ' + O.cp.cpu + ' CPU, ' + O.cp.ram + ' RAM']), secs: sec(s, 7), jl: 'Control Plane', act: { id: 'cpAdd', s: s.name } }));
      if (has(s, 'cp') && n > 1) A.push(needS(s, { label: 'Control Plane hier abbauen', plus: ['spart CPU, RAM'], minus: ['eine Kopie weniger'], secs: 2, jl: 'Control Plane', act: { id: 'cpRemove', s: s.name } }));
    }
  }
  if (o.kind === 'gke') A.push({ label: 'GKE-Node dazu', where: 'Google Frankfurt', saas: true, plus: ['in 6 s da', 'Defekt: Google startet ihn neu'], minus: ['90 €/min'], secs: 2, cost: '90 €/min', dis: servers().length >= maxServers() ? 'max. ' + maxServers() : undefined, jl: 'Node bestellen', act: { id: 'order', x: 'e2', s: 'gcp', n: 1 } });
  A.push({ grp: 'Deployment „shop“ · <i>wie viele Pods</i>', what: 'deploy' });
  const auto = o.hpa && O.hpa;
  A.push({ label: 'Feste Zahl: ' + o.replicas + ' Pods', ...onOff(!auto), plus: ['planbar'], minus: ['Ansturm: nicht mehr Pods als eingestellt'], secs: 1, jl: 'Umstellen', act: { id: 'hpa', x: 'off' } });
  if (!auto) {
    A.push({ label: 'Mehr Pods: ' + (o.replicas + 1), plus: ['mehr Leistung, wenn die Nodes Platz haben'], minus: ['je Pod ' + POD_CPU + ' CPU und ' + POD_RAM + ' RAM reserviert'], secs: 1, jl: 'Skalieren', act: { id: 'replicas', n: o.replicas + 1 } });
    A.push({ label: 'Mehr Pods: ' + (o.replicas + 4), plus: ['vier auf einmal'], minus: ['je Pod ' + POD_CPU + ' CPU und ' + POD_RAM + ' RAM reserviert'], secs: 1, jl: 'Skalieren', act: { id: 'replicas', n: o.replicas + 4 } });
    if (o.replicas > 1) A.push({ label: 'Weniger Pods: ' + (o.replicas - 1), plus: ['gibt Platz frei'], minus: ['weniger Leistung'], secs: 1, jl: 'Skalieren', act: { id: 'replicas', n: o.replicas - 1 } });
  }
  A.push({ label: 'Autoscaler (HPA)', ...onOff(auto), plus: ['Pods folgen der Last, auch beim Ansturm'].concat(o.kind === 'gke' ? ['GKE bestellt dazu Nodes'] : []), minus: ['nur so viele, wie auf die Nodes passen'].concat(O.hpa ? [] : ['gibt es in Docker Swarm nicht']), secs: 2, dis: O.hpa ? (auto ? 'aktiv' : undefined) : 'nicht in Swarm', jl: 'Autoscaler', act: { id: 'hpa', x: 'on' } });
  A.push({ grp: 'Verteilung und Pflege', what: 'spread' });
  A.push({ label: 'Pods über Standorte verteilen', where: 'topologySpreadConstraints', ...onOff(o.spread), plus: ['Stromausfall an einem Ort: die anderen tragen weiter'], minus: ['Pods auch an Orten mit weitem DB-Weg'], secs: 2, jl: 'Verteilung', act: { id: 'spread', x: 'on' } });
  if (o.spread) A.push({ label: 'Packen, wo Platz ist', plus: ['kürzere Wege, große Nodes zuerst'], minus: ['ein Ausfall kann viele Pods auf einmal treffen'], secs: 2, jl: 'Verteilung', act: { id: 'spread', x: 'off' } });
  if (o.kind !== 'gke') A.push({ label: 'kured + unattended-upgrades', where: 'auf allen Nodes', ...onOff(o.kured), plus: ['Nodes patchen sich selbst und starten nacheinander neu', 'Pods ziehen vorher um: kein Ausfall'], minus: ['hilft nicht gegen Lücken im Shop-Code oder in Kubernetes selbst'], secs: sec(null, 6), jl: 'kured', act: { id: 'kured', x: o.kured ? 'off' : 'on' } });
  return A;
}
function jobServer(s: Server): Card[] {
  const K = kind(s);
  const A: Card[] = [{ grp: 'Dieser Server', what: 'server' }];
  A.push({ label: K.long + ' · ' + LOCS[s.loc].n, plus: K.metal ? (s.kind === 'keller' ? ['gehört dir, kostet nichts'] : ['viel Leistung pro €']) : ['Defekt: startet woanders neu, Daten bleiben'], minus: K.metal ? ['echte Festplatte: kann sterben'].concat(s.loc === 'home' ? ['Stromausfall zuhause'] : []) : ['Leistung ist teuer'], dis: K.rent ? K.rent + ' €/min' : '0 €', info: true });
  A.push(info('Leistung: ' + K.cap + ' CPU · ' + K.ramCap + ' RAM', '100 % auf den Balken = alles, was dieser Server hat. Keller = 100.'));
  if (s.kind !== 'keller') {
    const lost = chipList(s).map(toolName);
    A.push(needS(s, { label: 'Kündigen', plus: ['spart ' + K.rent + ' €/min'], minus: lost.length ? ['weg ist: ' + lost.slice(0, 5).join(', ')] : ['nichts drauf'], secs: 2, dis: has(s, 'pg') ? 'erst DB umziehen' : undefined, act: has(s, 'pg') ? undefined : { id: 'cancel', s: s.name } }));
    if (!alive(s) && !has(s, 'pg')) {
      const c = A[A.length - 1]!;
      c.dis = undefined;
      c.act = { id: 'cancel', s: s.name };
    }
  }
  return A;
}
function addTabs(): Tabs {
  const A: Tabs = {};
  if (!unlocked('rent')) return A;
  const descr: Record<string, string> = {
    fsn: 'Falkenstein · <i>Stromausfall dort trifft alle Server dort</i>',
    nbg: 'Nürnberg · <i>nah an Falkenstein (3 ms), eigenes Rechenzentrum</i>',
    hel: 'Helsinki · <i>anderes Land, überlebt Ausfälle in Deutschland</i>',
    ash: 'Ashburn, USA · <i>nur Cloud-VMs, 90 ms nach Europa</i>',
  };
  const P: Record<string, [string[], string[]]> = {
    cx22: [['in 4 s da', 'Defekt: startet woanders neu, Daten bleiben'], ['klein: 0,8 × Keller']],
    cx42: [['1,6 × Keller', 'in 4 s da, Defekt: startet woanders neu'], ['Leistung ist teuer']],
    ccx33: [['3,2 × Keller, eigene Kerne', 'in 4 s da, Defekt: startet woanders neu'], ['80 €/min: teuer']],
    ax42: [['3,2 × Keller: viel Leistung pro €'], ['225 € einmalig, 30 s Lieferzeit', 'echte Festplatte: kann sterben']],
    ax102: [['8 × Keller: am meisten pro €'], ['600 € einmalig, 45 s Lieferzeit', 'echte Festplatte: kann sterben', 'fällt er aus, fehlt viel auf einmal']],
  };
  const d = dbSrv();
  for (const loc of ['fsn', 'nbg', 'hel', 'ash'] as Loc[]) {
    if (LOCS[loc].stage > G.stage) continue;
    const L: Card[] = [{ grp: descr[loc]!, what: 'rent' }];
    for (const k of RENTABLE) {
      const K = KINDS[k as KindId];
      if (K.stage > G.stage || !K.locs.includes(loc)) continue;
      const far = d && !G.dbManaged && d.loc !== loc ? ['DB-Weg nach ' + d.name + ': ' + (loc === 'ash' || d.loc === 'ash' ? '90' : loc === 'hel' || d.loc === 'hel' ? '25' : d.loc === 'home' ? '20' : '3') + ' ms'] : [];
      L.push({ label: K.long + ' ' + K.n, where: 'Hetzner ' + LOCS[loc].n, plus: P[k]![0], minus: P[k]![1].concat(far), secs: G.auto ? 1 : 2, cost: K.rent + ' €/min', dis: servers().length >= maxServers() ? 'max. ' + maxServers() : G.money < (K.setup ?? 0) + 15 ? 'zu teuer' : undefined, jl: 'Server bestellen', act: { id: 'order', x: k, s: loc } });
    }
    A[LOCS[loc].n] = L;
  }
  return A;
}

// ---------- the internet: growing the business ----------
function netTabs(): Tabs {
  const A: Tabs = { Jetzt: globalNow(), Wachsen: [], Geschäft: [{ html: businessHTML() }] };
  const W = A.Wachsen!;
  W.push({ grp: 'Kunden gewinnen', what: 'grow' });
  const nlWait = Math.ceil(G.nlT + 67 - G.t);
  const nl = Math.max(15, r0(G.cust * 0.03 * room()));
  W.push({ label: 'Newsletter schreiben', sub: 'Erinnert alte Kunden an dich. Kostet nur deine Zeit. Etwa +' + num(nl) + ' Kunden.', secs: 7, dis: nlWait > 0 ? 'in ' + nlWait + ' s' : undefined, jl: 'Newsletter', act: { id: 'newsletter' } });
  const ad = 75 + G.ads * 38;
  W.push({ label: 'Werbung schalten', sub: 'Etwa +' + num(Math.max(5, r0(60 * room()))) + ' Kunden in den nächsten 22 s. Mehr Kunden, mehr Last.', secs: 2, cost: ad + ' €', dis: G.money < ad ? 'zu teuer' : undefined, jl: 'Werbung', act: { id: 'ads', n: ad } });
  if (G.stage >= 1) {
    const cost = r0(G.cust * 1.125), wait = Math.ceil(G.campT + 90 - G.t);
    W.push({ label: 'Marketing-Kampagne', sub: 'Etwa +' + num(r0(G.cust * 0.12 * room())) + ' Kunden in 30 s (12 % von heute, solange der Markt Platz hat).', secs: 4, cost: num(cost) + ' €', dis: wait > 0 ? 'in ' + wait + ' s' : G.money < cost ? 'zu teuer' : undefined, jl: 'Kampagne', act: { id: 'campaign', n: cost } });
  }
  const mk = (['dach', 'eu', 'us'] as MarketId[]).filter((m) => MARKETS[m].stage <= G.stage && !G.markets.includes(m));
  if (mk.length) W.push({ grp: 'Neue Märkte' });
  for (const m of mk) {
    const M = MARKETS[m];
    W.push({ label: 'Expansion: ' + M.n, plus: [M.plus], minus: m === 'us' ? ['ohne Shop in den USA kaufen nur ' + num(M.slow!) + ' (zu langsam)', 'mehr Kunden, mehr Last'] : ['mehr Kunden, mehr Last'], secs: M.secs, cost: num(M.cost) + ' €', dis: G.money < M.cost ? 'zu teuer' : undefined, jl: 'Expansion', act: { id: 'expand', x: m } });
  }
  W.push(info('Platz für ≈ ' + num(capacity()) + ' Kunden', 'Darüber wird der Shop lahm. Woraus sich das ergibt: Bereich „Geschäft“.'));
  const next = STAGES[G.stage + 1];
  if (next) W.push(info('Nächste Phase: ' + next.n + ' ab ' + num(next.at) + ' Kunden', 'Bringt neue Orte, Werkzeuge und Ärger.'));
  else if (!G.ipo) W.push(info('Ziel: Börsengang', num(IPO_CUST) + ' Kunden und 98 % verfügbar in den letzten 10 Tagen.'));
  return A;
}

/** The soft start: tabs whose part is not open yet are left out (catalog.ts, UNLOCKS). */
function held(T: Tabs) {
  if (!unlocked('mon')) delete T.Überwachen;
  if (!unlocked('rent')) delete T.Verkehr;
  if (!unlocked('guard')) delete T.Schutz;
  if (!unlocked('backup')) delete T.Backup;
}
function saasTabs(): Tabs {
  const T: Tabs = { Jetzt: globalNow(), Verkehr: [{ grp: 'Draußen · SaaS', what: 'saas' }, ...jobLB(null), ...jobCDN(), ...jobGeo()], Überwachen: [...jobUp(null), ...jobMet(null)], Logs: jobLog(null), Backup: jobBak(null), 'Shop & DB': [...jobDB(null), ...jobCache(null)], Schutz: jobSSH(null) };
  held(T);
  if (!unlocked('mon')) return { Jetzt: [info('Noch nichts hier', 'Dienste, die woanders laufen, kommen mit dem Bereich „Überwachen“ dazu.')] };
  if (G.stage >= 1) T.Betrieb = jobOps();
  if (G.stage >= 3) T.Cluster = jobCluster(null);
  return T;
}
function serverTabs(s: Server): Tabs {
  if (s.readyAt || s.rebuild) return { Jetzt: nowCards(s) };
  const T: Tabs = { Jetzt: [...nowCards(s), ...globalNow()], Werte: [{ grp: 'CPU, RAM, Disk', what: 'values' }, { html: valuesHTML(s) }], 'Shop & DB': [...jobShop(s), ...jobDB(s), ...jobCache(s)], Verkehr: [...jobLB(s), ...jobCDN(), ...jobGeo()], Überwachen: [...jobUp(s), ...jobMet(s)], Logs: jobLog(s), Backup: jobBak(s), Schutz: jobSSH(s) };
  held(T);
  if (G.stage >= 1) T.Betrieb = jobOps();
  if (G.stage >= 3) T.Cluster = jobCluster(s);
  // the soft start: values come with „Überwachen“ (or for a look with „Untersuchen“), this server's facts with renting more
  if (!unlocked('mon') && !sees(s)) delete T.Werte;
  if (unlocked('rent')) T.Server = jobServer(s);
  return T;
}

/** The tabs for a selection on the map. */
export function tabsOf(sel: Sel): Tabs {
  if (sel === 'net') return netTabs();
  if (sel === 'saas') return saasTabs();
  if (sel === 'add') return addTabs();
  const s = byName(sel);
  return s ? serverTabs(s) : {};
}
/** Title and subtitle of the panel. */
export function panelHead(sel: Sel): { title: string; sub: string } | null {
  if (sel === 'net') return { title: 'Internet · ' + ['📚 Bücher', '🏂 Snowboards', '🩴 Flip-Flops', '📀 DVD-Verleih', '🔨 Auktionen'][G.prod], sub: 'Platz für ≈ ' + num(capacity()) + ' Kunden' };
  if (sel === 'saas') return { title: 'Draußen · SaaS', sub: 'Abos und Dienste, die woanders laufen' };
  if (sel === 'add') return { title: 'Server mieten', sub: servers().length + ' von ' + maxServers() + ' · Hetzner Cloud oder Dedicated' };
  const s = byName(sel);
  if (!s) return null;
  const K = kind(s);
  return { title: s.name + ' · ' + K.n + (K.rent ? ' · ' + K.rent + ' €/min' : ''), sub: statusLine(s) };
}
export function statusLine(s: Server): string {
  if (s.readyAt) return 'wird geliefert';
  if (s.rebuild) return 'wird neu aufgesetzt';
  if (s.fail && s.aware) return s.causeKnown ? 'down: ' + causeText(s.fail.cause) : 'down, Grund unbekannt';
  if (sees(s)) return 'CPU ' + r0(s.cpu) + ' % · RAM ' + r0(s.ram) + ' % · Disk ' + r0(s.disk) + ' %';
  return s.suspect ? 'irgendwas stimmt nicht' : unlocked('mon') ? 'keine Metriken: Werte „?“' : 'hier misst noch nichts';
}
/** Is there a burning card for this selection's "Jetzt"? */
export const hotIn = (t: Tabs) => (t.Jetzt ?? []).some((a) => a.hot);
/** The first burning job anywhere (internet first, then the servers): for the bot and tests. */
export function firstHot(): { sel: string; card: Card } | null {
  for (const k of ['net', ...servers().map((s) => s.name)]) {
    const A = tabsOf(k);
    for (const a of A.Jetzt ?? []) if (a.hot && a.act && !a.dis) return { sel: k, card: a };
  }
  return null;
}
/** Finds a card by label prefix in a selection's tabs (only runnable, not active ones). */
export function findCard(sel: Sel, prefix: string, tab?: string): Card | null {
  const A = tabsOf(sel);
  for (const n in A) {
    if (tab && n !== tab) continue;
    for (const a of A[n]!) if (a.label && a.label.startsWith(prefix) && a.act && !a.dis && !a.on) return a;
  }
  return null;
}
