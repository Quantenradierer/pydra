/**
 * Uptime: where the numbers come from. Every number the game shows can be broken down here: a server's CPU, RAM
 * and disk (what each part is made of, what over 100 % means), what dies with a server, revenue, costs, customers,
 * capacity, connections, the market, the phase and the cluster. Plain HTML strings for the panel.
 */
import { AV_N, CONN_POD, CONN_SHOP, DB_GROW, EUR_REQ, IPO_AVAIL, IPO_CUST, LOCS, MARKETS, ORCH, POD_CPU, POD_RAM, REQ_CPU, STAGES, TEAM_EUR } from './catalog.ts';
import {
  G, type Route, type Server, availability, backupOk, buyers, cacheSrv, cacheUp, capacity, cfOut, chipList, conns, cpSrvs, cpUp, dbF, dbSrv, dbUp, de, has,
  junk, kind, latMs, lat, loadMult, market, nodeFree, nodes, num, pct, poolSrv, r0, replicaSrvs, route, sees, servers, shipped,
  shopN, svcUp, traffic, wantPods, byName, unlocked,
} from './sim.ts';

type Note = [string, string?];
const row = (a: string, b: string, cls?: string) => '<div class="r' + (cls ? ' ' + cls : '') + '"><span>' + a + '</span><span>' + b + '</span></div>';
function brk(title: string, val: string, rows: string[], sum: string, notes: Note[]): string {
  return '<div class="brk"><h4><span>' + title + '</span><span>' + val + '</span></h4>' + rows.join('') + sum + notes.map((n) => '<p class="' + (n[1] ?? '') + '">' + n[0] + '</p>').join('') + '</div>';
}
const instOf = (R: Route) => R.targets.concat(R.usTargets);

export function valuesHTML(s: Server): string {
  const k = sees(s), h: string[] = [];
  const R = route();
  const L = s.br;
  const dep = depsHTML(s, R), dFirst = (s.fail && s.fail.whole) || s.rebuild;
  if (dFirst) h.push(dep);
  if (!k) {
    const dyn = (x: [string, number]) => /Anfragen|Abfragen|Replikation|Leck|Logs|Prozess|Pods|Verbindungen/.test(x[0]);
    const st = (s.fail && s.fail.whole) || s.rebuild || s.readyAt;
    const rows = (k2: 'cpu' | 'ram' | 'disk') => L[k2].map((x) => row(x[0].replace(/:.*$/, ''), dyn(x) ? '?' : pct(x[1])));
    h.push(brk('CPU', '?', rows('cpu'), '', [[st ? s.name + ' ist aus: nichts läuft, nichts misst.' : 'Auf ' + s.name + ' misst nichts (' + (unlocked('mon') ? 'Bereich „Überwachen“' : 'Messen kommt bald: Bereich „Überwachen“') + '). Bekannt ist nur, was die Dienste laut Handbuch brauchen. Was Kunden, Leck und Logs dazutun, siehst du erst mit Metriken.', 'w']]));
    h.push(brk('RAM', '?', rows('ram'), '', []));
    h.push(brk('Disk', '?', rows('disk'), '', []));
    if (!dFirst) h.push(dep);
    return h.join('');
  }
  const cn: Note[] = [];
  if (s.cpu > 100) {
    cn.push(['Über 100 % heißt: ' + s.name + ' müsste ' + r0(s.cpu) + ' % leisten, schafft aber nur 100 %. Nur ' + r0((100 / s.cpu) * 100) + ' % der Anfragen werden rechtzeitig fertig, der Rest wartet. Der Shop ist lahm, Kunden gehen.', 'bad']);
    if (s.cpu > 125) cn.push([has(s, 'shop') ? 'Über 125 % hält der Shop-Prozess das nur 4 s, dann stürzt er ab.' : has(s, 'node') ? 'Die Pods laufen unter CPU-Limits: der Node wird langsam, stürzt aber nicht ab.' : 'Er stürzt nicht ab, aber alles, was auf ihn wartet, wird langsam.', 'bad']);
  } else if (s.cpu > 85) cn.push(['Fast voll. Mehr Kunden oder ein Ansturm bringen ihn über 100 %.', 'w']);
  if (L.cpu.some((x) => x[0].startsWith('Shop-Anfragen'))) {
    const n = instOf(R).reduce((a, x) => a + shopN(x), 0);
    cn.push(['Rechnung: ' + num(G.cust) + ' Kunden' + (G.spike ? ' × ' + G.spike.m + ' (Ansturm)' : '') + ' ÷ 10 = ' + de(traffic().toFixed(1)) + ' Anfragen/s' + (loadMult() !== (G.spike ? G.spike.m : 1) ? ', CDN fängt einen Teil ab: ' + de(((G.cust / 10) * loadMult()).toFixed(1)) + ' /s' : '') + (junk() ? ', dazu ' + de(junk().toFixed(0)) + ' /s vom DDoS' : '') + (n > 1 ? ', verteilt auf ' + n + ' Shop-Instanzen' : '') + '. Je Anfrage ' + de(REQ_CPU) + ' CPU von ' + kind(s).cap + '.', '']);
  }
  if (L.cpu.some((x) => x[0].startsWith('Postgres-Abfragen'))) cn.push(['Je Anfrage ' + de(dbF().toFixed(2)) + ' CPU für Postgres: 0,25 × ' + de((1 + G.cust / DB_GROW).toFixed(2)) + ' (große Tabellen)' + (cacheSrv() ? (cacheUp() ? ' × Cache' : G.t < G.cacheCold ? ' × 1,3 (Cache noch leer)' : ' (Cache ist weg)') : '') + '.', '']);
  h.push(brk('CPU-Bedarf', pct(s.cpu), L.cpu.map(([a, v]) => row(a, pct(v))), row('Summe', pct(s.cpu), 'sum'), cn));
  const rn: Note[] = [];
  if (shopN(s) && s.leak > 0.5) rn.push([has(s, 'docker') || has(s, 'sysd') || has(s, 'node') ? 'Das Leck wächst, aber ' + (has(s, 'node') ? 'das Pod-Limit' : has(s, 'docker') ? 'Docker' : 'systemd') + ' startet den Shop bei 46 RAM neu.' : 'Das Leck wächst. Bei 100 % stürzt der ganze Server ab, mit allem darauf.', 'w']);
  h.push(brk('RAM', pct(s.ram), L.ram.map(([a, v]) => row(a, pct(v))), row('Summe (von ' + kind(s).ramCap + ')', pct(s.ram), 'sum'), rn));
  const sh = shipped(s);
  const dn: Note[] = [[!sh && has(s, 'promtail') ? 'Loki ist nicht erreichbar: die Logs bleiben hier liegen und wachsen wieder (bis zu 6 % pro Minute).' : sh ? 'Logs gehen an ' + (sh === 'bs' ? 'Better Stack' : 'Loki auf ' + sh.name) + ': hier bleibt nur ein Puffer.' : has(s, 'logrotate') ? 'logrotate hält die eigenen Logs unter 20 %.' : 'Die Logs wachsen ohne Grenze: ' + de((s.diskRate * 60).toFixed(0)) + ' % pro Minute.', sh || has(s, 'logrotate') ? '' : 'w']];
  if (s.flood > G.t) dn.push(['Log-Flut läuft (Debug-Schleife).', 'bad']);
  dn.push(['Bei 100 % stürzen die Dienste hier ab.', '']);
  h.push(brk('Disk', pct(s.disk), L.disk.map(([a, v]) => row(a, pct(v))), '', dn));
  if (shopN(s)) {
    const on = instOf(R).includes(s);
    const lm = latMs(s);
    const total = instOf(R).reduce((a, x) => a + shopN(x), 0);
    const kd = R.kind === 'dns' ? 'DNS' : R.kind === 'hlb' ? 'Hetzner LB' : R.kind === 'nginx' ? 'nginx' : 'HAProxy';
    h.push(brk('Shop hier', '', [
      row('Instanzen', has(s, 'node') ? s.pods + ' Pods' + (has(s, 'shop') ? ' + 1 von Hand' : '') : '1'),
      row('bekommt Kunden', on ? 'ja, ≈ ' + num((G.cust * shopN(s)) / Math.max(1, total)) + ' (' + (R.usTargets.includes(s) ? 'Geo-Routing' : kd) + ')' : 'nein'),
      row('Datenbank', G.dbManaged ? 'Managed PG' : (dbSrv()?.name ?? '—')),
      row('Weg zur DB', lm ? '+' + de(lm) + ' ms → CPU × ' + de(lat(s)) : 'gleicher Server'),
    ], '', on ? [] : [[R.kind === 'dns' ? 'Ohne Load Balancer zeigt DNS nur auf ' + (G.dns ?? 'einen Shop') + '.' : 'Der Load Balancer schickt keine Kunden: der Shop ist down oder der LB merkt es gerade.', 'w']]));
  }
  if (has(s, 'node') && G.orch) {
    const f = nodeFree(s);
    h.push(brk('Node im Cluster', s.pods + ' Pods', [row('je Pod reserviert', POD_CPU + ' CPU · ' + POD_RAM + ' RAM'), row('noch frei für Pods', Math.max(0, r0(f.cpu)) + ' CPU · ' + Math.max(0, r0(f.ram)) + ' RAM')], '', [['Der Scheduler startet einen Pod nur dort, wo seine Reservierung noch Platz hat. Wie viel ein Pod wirklich rechnet, steht oben bei CPU.', '']]));
  }
  if (!dFirst) h.push(dep);
  return h.join('');
}

function depsHTML(s: Server, R: Route): string {
  const out: [string, string][] = [];
  for (const t of chipList(s)) {
    if (t === 'shop') out.push(['Shop', R.kind === 'dns' ? (G.dns === s.name ? 'DNS zeigt hierher: Shop ganz weg' : 'bekommt eh keine Kunden') : R.kind === 'nginx' ? 'nginx schickt noch 7 s Kunden hierher, dann zu den anderen' : 'der Load Balancer schickt Kunden zu den anderen Shops']);
    else if (t === 'node') out.push(['Node', s.pods ? 'seine ' + s.pods + ' Pods starten nach ' + ORCH[G.orch!.kind].resched + ' s woanders, wenn dort Platz ist' : 'keine Pods hier']);
    else if (t === 'cp') out.push(['Control Plane', cpSrvs().length >= 3 ? 'die anderen zwei halten den Cluster' : 'der Cluster kann nichts mehr umplanen: tote Pods bleiben tot']);
    else if (t === 'pg') out.push(['Postgres', (R.shops.length > 1 ? 'alle Shops stehen' : 'der Shop steht') + (G.autoFail === 'patroni' && replicaSrvs().length ? '. Patroni macht eine Replica zum Primary' : replicaSrvs().length ? '. Replica auf ' + replicaSrvs()[0]!.name + ' kann übernehmen' : backupOk() ? '. Nur das Backup bleibt' : '. Ohne Backup: Bestellungen weg, falls die Disk stirbt')]);
    else if (t === 'nginx' || t === 'haproxy') out.push([t === 'nginx' ? 'nginx' : 'HAProxy', 'niemand kommt mehr zu den Shops']);
    else if (t === 'prom') {
      const blind = servers().filter((o) => has(o, 'nodeexp')).map((o) => o.name);
      out.push(['Prometheus', 'blind für ' + [s.name, ...blind].slice(0, 5).join(', ') + (blind.length > 4 ? ' …' : '')]);
    } else if (t === 'kuma') out.push(['Uptime Kuma', 'kein Down-Alarm, auch nicht für ' + s.name + ' selbst']);
    else if (t === 'netdata') out.push(['Netdata', 'der Server kann seinen eigenen Tod nicht melden']);
    else if (t === 'loki') out.push(['Loki', 'andere Server behalten ihre Logs, Disks wachsen']);
    else if (t === 'bkt') out.push(['Backups', 'Zurückspielen geht erst, wenn ' + s.name + ' wieder da ist']);
    else if (t === 'pgrep') out.push(['Replica', 'ein Failover-Ziel weniger']);
    else if (t === 'redis' || t === 'memcached') out.push([t === 'redis' ? 'Redis' : 'Memcached', 'jede Anfrage geht wieder an Postgres: die DB-Last springt hoch']);
    else if (t === 'pgbouncer' || t === 'pgpool') out.push([t === 'pgbouncer' ? 'PgBouncer' : 'Pgpool-II', 'kein Shop erreicht die Datenbank']);
  }
  if (!out.length) return '';
  const now = (s.fail && s.fail.whole) || s.rebuild;
  return brk(now ? s.name + ' ist aus. Damit fällt aus:' : 'Wenn ' + s.name + ' ausfällt', '', out.map(([a, b]) => row(a, '<span class="t">' + b + '</span>')), '', []);
}

export function whyServed(): string {
  const R = route();
  if (G.certDown) return 'das TLS-Zertifikat ist abgelaufen, Browser blocken den Shop.';
  if (cfOut()) return 'Cloudflare ist gestört, niemand kommt durch.';
  if (G.dbMove) return 'die Datenbank zieht gerade um.';
  if (!dbUp()) return 'die Datenbank ist weg, kein Shop kann verkaufen.';
  if (G.corrupt) return 'Bestellungen fehlen, die Bestellseite wirft Fehler.';
  if (G.rel?.bad) return 'Version ' + G.rel.v + ' ist kaputt: ' + pct(G.rel.broken * 100) + ' der Shops antworten mit Fehlern.';
  const c = conns();
  if (c.toPg > c.limit) return 'Postgres nimmt nur ' + c.limit + ' Verbindungen, die Shops wollen ' + c.toPg + ': „too many clients“.';
  if (!R.ok) return R.kind === 'hlb' ? 'der Hetzner LB ist weg (Falkenstein).' : 'der Load Balancer auf ' + (R.lb?.name ?? '?') + ' ist weg.';
  if (!R.targets.length && !R.usTargets.length) return G.orch && !wantPods() ? 'kein Shop bekommt Kunden.' : G.orch?.pending ? G.orch.pending + ' Shop-Pods finden keinen Platz.' : 'kein Shop bekommt Kunden.';
  const all = instOf(R);
  const dead = all.filter((s) => !R.up(s));
  if (dead.length) return dead.map((s) => s.name).slice(0, 3).join(', ') + ' antwortet nicht, bekommt aber Kunden.';
  const slow = all.filter((s) => s.cpu > 100);
  if (slow.length) return slow.map((s) => s.name + ' braucht ' + r0(s.cpu) + ' % CPU').slice(0, 3).join(', ') + '.';
  const db = dbSrv();
  if (db && !G.dbManaged && db.cpu > 100) return 'die Datenbank auf ' + db.name + ' braucht ' + r0(db.cpu) + ' % CPU.';
  return '';
}

export function businessHTML(): string {
  const h: string[] = [];
  const R = route();
  const cap = capacity();
  const inc = G.income * 60;
  h.push(brk('Umsatz', '+' + num(inc) + ' €/min', [row(num(G.cust) + ' Kunden' + (G.spike ? ' × 1,3 (Ansturm)' : '') + ' ÷ 10', de(buyers().toFixed(1)) + ' Anfragen/s'), row('× davon bedient', '× ' + pct(G.served * 100)), row('× ' + de(EUR_REQ.toFixed(2)) + ' € × 60 s', '= ' + num(inc) + ' €/min')], '', [[G.served < 0.99 ? 'Nur ' + pct(G.served * 100) + ' bedient: ' + whyServed() : 'Alle Anfragen werden bedient.', G.served < 0.75 ? 'bad' : G.served < 0.99 ? 'w' : 'g']]));
  h.push(brk('Kosten', '−' + num(G.cost * 60) + ' €/min', G.costItems.map(([a, v]) => row(a, num(v) + ' €/min')), '', G.stage >= 1 ? [['Das Team wächst und schrumpft mit den Kunden, mit etwa 90 s Verzögerung.', '']] : []));
  const c = G.cf;
  const net = c.grow + c.arrive - c.leave;
  const M = market();
  h.push(brk('Kunden', (net >= 0 ? '+' : '') + de(net.toFixed(1)) + ' /min', [row('Weiterempfehlung', '+' + de(c.grow.toFixed(1))), row('Newsletter, Werbung, Ansturm', '+' + de(c.arrive.toFixed(1))), row('Abwanderung', '−' + de(c.leave.toFixed(1)))], '', [
    ['Empfohlen wirst du nur, wenn mindestens 90 % bedient werden. Unter 75 % gehen Kunden, unter 25 % (Shop weg) viele.' + (G.deploy === 'freeze' && G.stage >= 1 ? ' Release-Freeze: Weiterempfehlung −25 %.' : ''), ''],
    [G.served >= 0.9 ? 'Gerade: ' + pct(G.served * 100) + ' bedient, du wächst.' : 'Gerade: ' + pct(G.served * 100) + ' bedient: ' + whyServed(), G.served >= 0.9 ? 'g' : 'bad'],
  ]));
  const mrows = G.markets.map((m) => row(MARKETS[m].n, m === 'us' && !M.usFast ? num(MARKETS.us.slow!) + ' (zu langsam)' : num(MARKETS[m].size)));
  h.push(brk('Markt', num(G.cust) + ' von ' + num(M.all), mrows, row('Summe', num(M.all), 'sum'), ([
    ['Je voller der Markt, desto langsamer wächst du: Weiterempfehlung × ' + de((1 - G.cust / M.all).toFixed(2)) + '. Mehr Platz: neue Märkte (Bereich „Wachsen“).', G.cust / M.all > 0.85 ? 'w' : ''],
  ] as Note[]).concat(G.markets.includes('us') ? [[M.usFast ? 'USA: Shop in Ashburn mit Geo-Routing, schnell genug. ' + num(G.us) + ' Amerikaner kaufen.' : 'USA: Amerikaner landen in Europa, 90 ms pro Klick und mehr. Nur ' + num(MARKETS.us.slow!) + ' kaufen trotzdem. Nötig: Shop in Ashburn, Geo-Routing, kurzer DB-Weg (Replica dort, Lesen in der Region).', M.usFast ? 'g' : 'w'] as Note] : [])));
  const who = byName(G.capWho);
  const cn = conns();
  h.push(brk('Platz', '≈ ' + num(cap) + ' Kunden', [
    row('Engpass', who ? who.name + (has(who, 'pg') && !shopN(who) ? ' (Postgres)' : '') : '—'),
    row('Shop-Instanzen mit Kunden', String(instOf(R).filter(R.up).reduce((a, s) => a + shopN(s), 0))),
    row('CDN', G.saas.cf && !cfOut() ? 'Cloudflare: −40 %' : G.saas.bunny ? 'Bunny: −20 %' : 'keins'),
    row('Cache', cacheSrv() ? (cacheUp() ? (has(cacheSrv(), 'redis') ? 'Redis' : 'Memcached') + ': DB × ' + (has(cacheSrv(), 'redis') ? '0,5' : '0,6') : 'leer oder weg') : 'keiner'),
  ], '', [['So viele Kunden gehen, bevor der Engpass-Server 100 % CPU erreicht. Mehr Platz: größerer Server, mehr Shops hinter einem Load Balancer, CDN, Cache, Dienste vom Engpass weg.', '']]));
  if (G.stage >= 1 || cn.open > 60) {
    const p = poolSrv();
    h.push(brk('Verbindungen zu Postgres', cn.toPg + ' von ' + (cn.limit > 1e8 ? '∞' : cn.limit), [
      row('Shops von Hand × ' + CONN_SHOP, String(servers().filter((s) => has(s, 'shop')).length * CONN_SHOP)),
      row('Pods × ' + CONN_POD, String(nodes().reduce((a, s) => a + s.pods, 0) * CONN_POD)),
      row('Pooler', p && G.pooler !== 'maxconn' && G.pooler ? (G.pooler === 'pgbouncer' ? 'PgBouncer' : 'Pgpool-II') + ' auf ' + p.name + ': 50 zu Postgres' : G.pooler === 'maxconn' ? 'keiner, max_connections 500' : 'keiner'),
    ], '', [[cn.toPg > cn.limit ? 'Zu viele: ' + pct((1 - cn.limit / cn.toPg) * 100) + ' der Anfragen bekommen „too many clients“.' : 'Postgres macht für jede Verbindung einen eigenen Prozess. Mehr als max_connections lehnt er ab.', cn.toPg > cn.limit ? 'bad' : '']]));
  }
  const st = STAGES[G.stage]!, next = STAGES[G.stage + 1];
  const av = availability();
  h.push(brk('Phase', st.n, [row('höchste Kundenzahl', num(G.custMax)), row('Server erlaubt', String(st.maxS)), row('Verfügbarkeit, letzte ' + Math.min(AV_N, G.av.length) + '0 s', de((av * 100).toFixed(1)) + ' %')], '', [
    [next ? 'Nächste Phase „' + next.n + '“ ab ' + num(next.at) + ' Kunden.' : G.ipo ? 'Börsengang geschafft. Weiterspielen geht.' : 'Börsengang bei ' + num(IPO_CUST) + ' Kunden und ' + de(IPO_AVAIL * 100) + ' % verfügbar über 10 Tage (450 s).', ''],
    ['Verfügbar heißt: mindestens 75 % der Anfragen bedient.', ''],
  ]));
  if (G.stage >= 1) h.push(brk('Team', num(G.team * TEAM_EUR[G.stage]!) + ' €/min', [row('folgt den Kunden', num(G.team) + ' × ' + de(TEAM_EUR[G.stage]!) + ' €')], '', [['Je größer die Firma, desto mehr Leute pro Kunde: Support, Einkauf, Entwicklung, Recht.', '']]));
  return h.join('');
}

export function clusterHTML(): string {
  const o = G.orch;
  if (!o) return '';
  const O = ORCH[o.kind];
  const ns = nodes();
  const running = ns.reduce((a, s) => a + (svcUp(s) ? s.pods : 0), 0);
  const dead = ns.reduce((a, s) => a + (svcUp(s) ? 0 : s.pods), 0);
  const cps = cpSrvs();
  const notes: Note[] = [];
  if (!cpUp()) notes.push([O.cp ? 'Control Plane nicht erreichbar' + (cps.length === 2 ? ' (bei 2 Kopien braucht etcd beide)' : '') + ': der Cluster plant nichts um. Laufende Pods laufen weiter, tote bleiben tot.' : 'Google Frankfurt ist gestört.', 'bad']);
  if (o.pending) notes.push([o.pending + ' Pods warten: kein Node hat noch ' + POD_CPU + ' CPU und ' + POD_RAM + ' RAM frei' + (O.podsOnCp ? '' : ' (Control-Plane-Server nehmen keine Pods)') + '. Mehr Nodes oder größere.', 'w']);
  if (dead) notes.push([dead + ' Pods auf toten Nodes: sie starten nach ' + O.resched + ' s woanders.', 'w']);
  notes.push([o.hpa && O.hpa ? 'Autoscaler: ein Pod je ' + r0(POD_CPU * 0.7) + ' CPU Bedarf (70 % seiner Reservierung), mindestens 2.' : 'Feste Zahl an Pods: die Karten unten.', '']);
  return brk(O.n, running + ' / ' + wantPods() + ' Pods', [
    row('Nodes', ns.length + (ns.some((s) => !svcUp(s)) ? ' (' + ns.filter((s) => !svcUp(s)).length + ' weg)' : '')),
    row('Control Plane', O.cp ? cps.map((s) => s.name).join(', ') + (cps.length ? ' · ' + (cpUp() ? 'ok' : 'weg') : ' fehlt') : 'bei Google'),
    row('Pods laufen / gewünscht', running + ' / ' + wantPods()),
    row('nach Ort', [...new Set(ns.map((s) => s.loc))].map((l) => LOCS[l].n + ' ' + ns.filter((s) => s.loc === l).reduce((a, s) => a + s.pods, 0)).join(' · ') || '—'),
  ], '', notes);
}
