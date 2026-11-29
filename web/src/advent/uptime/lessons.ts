/**
 * The first time each kind of trouble happens, a short lesson that cannot be skipped: what happened, the fix
 * right now (the player taps it, guided step by step), and what prevents it in future and where to find that.
 * State `G.les` (sim.ts, saved); sim.ts starts a lesson (`lesson()`), holds every other trouble and the bankruptcy
 * while it runs; this file moves it on. The clock stands while the player reads and runs only while the admin
 * works on the fix (`clockRuns`). Text only points at what is open; what comes later says so.
 */
import { LOCS } from './catalog.ts';
import { type Sel, tabsOf } from './cards.ts';
import {
  G, type Les, type Server, backupOk, byName, certbotFails, cpSrvs, dbSrv, has, kumaAny, markSeen, metrics, replicaSrvs, shipped, unlocked,
} from './sim.ts';

/** The card the player should tap now: where it is and its label. */
export interface Tap {
  sel: Sel;
  tab: string;
  label: string;
  act: string;
}
type Txt = (L: Les, s: Server | null) => string;
interface Def {
  title: string;
  what: Txt;
  /** The fix right now: the jobs that do it (cards in „Jetzt“), where, and a line on what they do. */
  fix?: { acts: string[]; at?: 'net'; t: Txt };
  prevent: Txt;
  /** Start effects: what the lesson tells the player becomes known in the game too. */
  begin?(L: Les, s: Server | null): void;
  /** Is the trouble still there? (A lesson waiting behind another one is dropped if not.) */
  on(L: Les, s: Server | null): boolean;
}

const q = (x: string) => '„' + x + '“';
const soon = (f: Parameters<typeof unlocked>[0], tab: string, now: string, later = ''): string =>
  unlocked(f) ? now : later || 'Was dagegen hilft, kommt später: Bereich ' + q(tab) + '.';
/** A failure the lesson explains: the player knows about it and its cause from now on. */
const know = (_L: Les, s: Server | null) => {
  if (s) {
    s.aware = true;
    s.causeKnown = true;
  }
};
const failed = (_L: Les, s: Server | null) => !!s?.fail;
const blind = (s: Server | null) => (s && !metrics(s) ? (unlocked('mon') ? ' Ohne Metriken auf ' + s.name + ' hättest du das nicht gesehen: Bereich „Überwachen“.' : '') : '');
const more = 'mehr Server (' + q('+ Server mieten') + ' in der Übersicht) mit einem Load Balancer davor (Bereich „Verkehr“)';

export const LESSON: Record<string, Def> = {
  disk: {
    title: 'Disk voll',
    what: (_L, s) =>
      (s?.fail
        ? 'Die Festplatte von ' + s.name + ' ist voll. Meist sind es Logs: jedes Programm schreibt mit, was es tut, und das wächst. Ohne Platz stürzen die Dienste ab, ein Neustart hilft nicht.'
        : 'Die Festplatte von ' + (s?.name ?? '?') + ' ist fast voll. Meist sind es Logs: jedes Programm schreibt mit, was es tut, und das wächst. Ist sie voll, stürzen die Dienste ab.'),
    fix: { acts: ['logsFix', 'logsClear', 'logsAll'], t: () => 'Alte Logs löschen macht sofort Platz.' },
    prevent: () => 'Damit es nicht wieder passiert: Bereich „Logs“. logrotate löscht alte Logs von selbst' + (unlocked('mon') ? '; Loki oder Better Stack sammeln die Logs woanders.' : '.'),
    begin: know,
    on: (_L, s) => !!s && (!!s.fail || s.disk >= 85),
  },
  leak: {
    title: 'Speicherleck',
    what: (_L, s) =>
      (s?.fail ? 'Der Shop auf ' + s.name + ' ist abgestürzt: der Arbeitsspeicher (RAM) war voll.' : 'Der Arbeitsspeicher (RAM) auf ' + (s?.name ?? '?') + ' wird voll.') +
      ' Der Shop hat ein Speicherleck: er nimmt sich immer mehr RAM und gibt nichts zurück. Ist nichts mehr frei, stürzt alles auf dem Server ab.' + blind(s),
    fix: { acts: ['restart', 'shopRestart'], t: () => 'Ein Neustart leert den Speicher. Das hilft sofort, aber nur eine Weile: das Leck wächst wieder.' },
    prevent: () =>
      'Dauerhaft hilft eine Grenze für den Shop: Bereich „Shop & DB“ → „systemd: MemoryMax + Restart“. Dann startet nur der Shop neu (2 s), sobald er zu viel nimmt.' +
      (unlocked('rent') ? ' Docker kann das auch.' : '') +
      soon('mon', 'Überwachen', ' Metriken (Bereich „Überwachen“) zeigen den RAM wachsen, bevor etwas abstürzt.', ' Mit Messen (kommt bald: Bereich „Überwachen“) siehst du den RAM wachsen, bevor etwas abstürzt.'),
    begin: know,
    on: (_L, s) => !!s && (!!s.fail || s.ram >= 85),
  },
  overload: {
    title: 'Überlastet',
    what: (_L, s) => 'Zu viele Anfragen: ' + (s?.name ?? '?') + ' hätte mehr als 125 % rechnen müssen. Da ist der Shop abgestürzt. Oben bei „Platz ≈“ steht, wie viele Kunden deine Server schaffen.',
    fix: { acts: ['restart'], t: () => 'Ein Neustart bringt den Shop zurück, bis die Last wieder zu hoch ist.' },
    prevent: () =>
      unlocked('rent')
        ? 'Dauerhaft hilft mehr Platz: ' + more + ', ein Cache oder ein CDN. Tippe oben auf „Platz ≈“: im Bereich „Geschäft“ steht, wo es eng ist.'
        : 'Mehr Server kommen bald dazu. Bis dahin: keine Werbung, wenn „Platz ≈“ oben schon knapp ist.',
    begin: know,
    on: failed,
  },
  update: {
    title: 'Kaputtes Update',
    what: (_L, s) => 'unattended-upgrades hat ' + (s?.name ?? '?') + ' gepatcht und dabei Dienste neu gestartet. Einer davon hängt jetzt.',
    fix: { acts: ['restart'], t: () => 'Ein Neustart bringt ihn zurück.' },
    prevent: () =>
      'Das ist der Preis der Auto-Updates: jedes 4. Mal hängt danach etwas. Mit mehreren Shops hinter einem Load Balancer merken die Kunden davon wenig.' +
      (G.stage >= 3 ? ' Im Cluster leert kured einen Node vor dem Neustart (Bereich „Cluster“).' : ''),
    begin: know,
    on: failed,
  },
  ssh: {
    title: 'Angreifer',
    what: (_L, s) => 'Jemand rät Passwörter, um sich per SSH (so loggen sich Admins aus der Ferne ein) auf ' + (s?.name ?? '?') + ' anzumelden. In der Übersicht zeigt eine rote Linie, wie weit er ist. Schafft er es, lässt er ein Programm laufen, das deine CPU frisst.',
    fix: { acts: ['blockIp'], t: () => 'Sperr seine IP-Adresse, dann kommt er nicht rein.' },
    prevent: () =>
      'Der Nächste kommt mit einer neuen IP. ' +
      soon('guard', 'Schutz', 'Dauerhaft hilft Bereich „Schutz“: fail2ban sperrt jeden nach 5 Fehlversuchen, CrowdSec nutzt eine Blockliste, mit Tailscale ist SSH von außen ganz zu.'),
    on: (L) => G.hacker?.s === L.s,
  },
  miner: {
    title: 'Einbruch',
    what: (_L, s) =>
      'Jemand ist in ' + (s?.name ?? '?') + ' eingebrochen, über ein geratenes Passwort oder eine Sicherheitslücke. Er lässt „xmrig“ laufen: ein Programm, das Kryptogeld schürft und die CPU frisst. Dein Shop wird lahm.' + blind(s),
    fix: { acts: ['rebuild'], t: () => 'Neustarten und Patchen werfen ihn nicht raus. Nur neu aufsetzen macht den Server sauber.' },
    prevent: () =>
      soon('guard', 'Schutz', 'Damit keiner reinkommt: Bereich „Schutz“. fail2ban, CrowdSec oder Tailscale gegen Passwort-Rater, und Sicherheitslücken (CVE) schnell patchen, von Hand oder mit unattended-upgrades.'),
    begin: (_L, s) => {
      if (s) s.minerKnown = true;
    },
    on: (_L, s) => !!s?.miner,
  },
  cve: {
    title: 'Sicherheitslücke',
    what: (L) => {
      const n = G.servers.filter((s) => s.cve && !s.cve.patched).map((s) => s.name);
      return 'Eine Sicherheitslücke (CVE) in ' + (L.x ?? '?') + ': ein bekannter Fehler, durch den jemand einbrechen kann. Betroffen: ' + n.slice(0, 4).join(', ') + (n.length > 4 ? ' …' : '') + '. In der Übersicht steht dort „Sicherheitslücke“. Bis du patchst, ist die Tür offen.';
    },
    fix: { acts: ['patch'], t: () => 'Patchen spielt die reparierte Version ein. Der Dienst ist dabei kurz offline.' },
    prevent: () =>
      (G.servers.some((s) => s.cve && !s.cve.patched && s.cve.n !== 'Kubernetes') ? 'Die anderen Server mit „CVE“ patchst du genauso. ' : '') +
      soon('guard', 'Schutz', 'Damit du nicht jedes Mal selbst ran musst: Bereich „Schutz“ → unattended-upgrades patcht nach etwa 15 s von selbst. Dafür hängt danach ab und zu ein Dienst.'),
    on: (_L, s) => !!s?.cve && !s.cve.patched,
  },
  cvelib: {
    title: 'Lücke im Shop-Code',
    what: () => 'Eine Sicherheitslücke in einer Bibliothek, die dein Shop benutzt. Den Server patchen hilft hier nicht: der Fehler steckt im Shop selbst.',
    fix: { acts: ['image'], at: 'net', t: () => 'Die Bibliothek gibt es repariert. Bau damit eine neue Shop-Version und roll sie aus.' },
    prevent: () => 'Mit einem Cluster tauscht ein neues Image alle Pods von selbst aus (Bereich „Cluster“). Shops ohne Cluster aktualisierst du einzeln.',
    on: () => G.servers.some((s) => s.cve && !s.cve.patched && s.cve.n === 'Shop-Bibliothek'),
  },
  cvek8s: {
    title: 'Lücke in Kubernetes',
    what: () => 'Eine Sicherheitslücke in Kubernetes selbst, auf den Nodes deines Clusters. unattended-upgrades hilft hier nicht.',
    fix: { acts: ['upgrade'], at: 'net', t: () => 'Ein Cluster-Upgrade bringt die neue Version auf alle Nodes, einen nach dem anderen. Die Pods ziehen derweil um.' },
    prevent: () => 'Bei GKE spielt Google solche Upgrades selbst ein (Bereich „Cluster“). Bei k3s und kubeadm bleibt das deine Arbeit.',
    on: () => G.servers.some((s) => s.cve && !s.cve.patched && s.cve.n === 'Kubernetes'),
  },
  flood: {
    title: 'Log-Flut',
    what: (_L, s) => {
      const sh = s ? shipped(s) : null;
      return 'Eine Debug-Schleife auf ' + (s?.name ?? '?') + ' schreibt Logs ohne Ende, etwa 30 s lang. ' +
        (sh === 'bs' ? 'Better Stack nimmt alles an und berechnet das Volumen: 22 € extra.' : sh && sh !== s ? 'Die Logs landen bei Loki auf ' + sh.name + ': dessen Disk füllt sich.' : 'Die Disk füllt sich schnell, logrotate kommt nicht hinterher.');
    },
    prevent: () => 'Behalte die Disk im Blick (Bereich „Werte“). Wird sie fast voll, steht in „Jetzt“ „Logs löschen“. Loki auf einem eigenen Server oder Better Stack (Bereich „Logs“) halten die Disks deiner Shops frei.',
    on: (_L, s) => !!s && s.flood > G.t,
  },
  spike: {
    title: 'Ansturm',
    what: () => 'Dein Shop ist auf Hacker News, einer großen Nachrichtenseite. 26 s lang kommt dreimal so viel Traffic. Wer jetzt schnell bedient wird, bleibt als Kunde. Ist der Shop zu lahm, gehen sie wieder.',
    prevent: () => 'Jetzt kannst du nur durchhalten. Oben bei „Platz ≈“ steht, wie viele Kunden du schaffst. Für so einen Ansturm brauchst du Reserve: ' + more + ' oder ein CDN wie Cloudflare (auch „Verkehr“).',
    on: () => !!G.spike,
  },
  slow: {
    title: 'Shop zu lahm',
    what: () => 'Die Kunden beschweren sich: der Shop ist furchtbar lahm. Es kommen mehr Anfragen, als deine Server schaffen. Wer zu lange wartet, geht zur Konkurrenz.',
    prevent: () =>
      'Oben bei „Platz ≈“ steht, wie viele Kunden du schaffst. Tippe darauf: im Bereich „Geschäft“ steht, wo es eng ist. ' +
      (unlocked('rent') ? 'Mehr Platz bringen ' + more + ', ein Cache oder ein CDN.' : 'Mehr Server kommen bald. Bis dahin: keine Werbung.'),
    on: () => G.served < 0.75,
  },
  deaddisk: {
    title: 'Festplatte tot',
    what: (_L, s) =>
      'Die Festplatte von ' + (s?.name ?? '?') + ' ist kaputt. Echte Festplatten sterben irgendwann. Alles darauf ist weg, der Server startet nicht mehr.' +
      (s?.dataLost ? ' Hier lag die Datenbank, ohne Backup und Replica: die Bestellungen sind weg.' : has(s, 'pg') ? (replicaSrvs().length ? ' Hier lag die Datenbank. Zum Glück hat die Replica eine Kopie.' : ' Hier lag die Datenbank. Zum Glück gibt es ein Backup.') : ''),
    fix: { acts: ['failover', 'rebuild'], t: (_L, s) => (has(s, 'pg') && replicaSrvs().length ? 'Erst übernimmt die Replica die Datenbank (Failover), dann bekommt der Server eine neue Disk.' : 'Er bekommt eine neue Disk und wird neu aufgesetzt.') },
    prevent: () =>
      soon('backup', 'Backup',
        'Gegen tote Disks: Bereich „Backup“ sichert die Datenbank regelmäßig, am besten außer Haus. Eine Replica (Bereich „Shop & DB“ auf einem anderen Server) ist eine laufende Kopie, die sofort übernehmen kann. Cloud-VMs haben keine eigene Disk, die sterben kann.'),
    begin: know,
    on: failed,
  },
  host: {
    title: 'Cloud-Host defekt',
    what: (_L, s) => 'Der Rechner unter der Cloud-VM ' + (s?.name ?? '?') + ' ist kaputt. Hetzner startet die VM von selbst auf einem anderen Rechner neu, in etwa 9 s. Deine Daten bleiben.',
    prevent: () => 'Du kannst nur warten. Damit der Shop derweil weiterläuft: mindestens zwei Shop-Server hinter einem Load Balancer (Bereich „Verkehr“).',
    begin: know,
    on: failed,
  },
  home: {
    title: 'Stromausfall zuhause',
    what: () => 'Der Strom bei dir zuhause ist weg, etwa 26 s lang. Der Keller-PC ist aus, und mit ihm alles, was darauf läuft.',
    fix: { acts: ['failover'], at: 'net', t: () => 'Die Datenbank läuft als Replica auch woanders: lass sie übernehmen.' },
    prevent: () =>
      'Reparieren kannst du das nicht. ' +
      (unlocked('rent') ? 'Server im Rechenzentrum (' + q('+ Server mieten') + ') laufen weiter, wenn zuhause der Strom fehlt. Mit Shop und einer Kopie der Datenbank dort merkt kaum ein Kunde etwas.' : 'Server im Rechenzentrum kommen bald dazu.'),
    on: () => !!G.dc && G.dc.loc === 'home' && G.t < G.dc.until,
  },
  dc: {
    title: 'Stromausfall im Rechenzentrum',
    what: (L) => 'Stromausfall im Rechenzentrum ' + (L.loc ? LOCS[L.loc].n : '') + ', etwa 34 s lang. Alle deine Server dort sind weg. Reparieren kannst du nichts.',
    fix: { acts: ['failover'], at: 'net', t: () => 'Die Datenbank läuft als Replica auch woanders: lass sie übernehmen.' },
    prevent: () => 'Was hilft: Server an verschiedenen Orten, eine Replica der Datenbank an einem anderen Ort, und ein Load Balancer, der nur zu den Shops schickt, die noch laufen.',
    on: (L) => !!G.dc && G.dc.loc === L.loc && G.t < G.dc.until,
  },
  failover: {
    title: 'Datenbank weg',
    what: () => {
      const d = dbSrv(), r = replicaSrvs()[0];
      return 'Der Server mit der Datenbank (' + (d?.name ?? '?') + ') ist weg. Ohne Datenbank kann kein Shop verkaufen. Zum Glück läuft auf ' + (r?.name ?? '?') + ' eine Replica: eine Kopie, die ständig mitläuft.';
    },
    fix: { acts: ['failover'], at: 'net', t: () => 'Failover: die Replica wird zur Haupt-Datenbank. Nichts geht verloren.' },
    prevent: () =>
      'Danach fehlt eine neue Replica: richte sie auf einem anderen Server ein (Bereich „Shop & DB“). ' +
      (G.stage >= 2 ? 'Ohne dich geht das mit Patroni (auch „Shop & DB“): die Replica übernimmt nach 4 s von selbst.' : 'Ohne dich geht das später mit Patroni (ab der Phase Scale-up).'),
    on: () => !!dbSrv()?.fail,
  },
  cfdown: {
    title: 'Cloudflare gestört',
    what: () => 'Cloudflare hat eine weltweite Störung, etwa 22 s lang. Alle deine Kunden kommen über Cloudflare, also ist auch dein Shop weg. Deine Server laufen.',
    fix: { acts: ['cfBypass'], at: 'net', t: () => 'Stell das DNS direkt auf deine Server. Dann kommen die Kunden ohne Cloudflare an, nur ohne Cache.' },
    prevent: () => 'Jeder Dienst von draußen kann ausfallen. Bunny CDN cacht nur Bilder: fällt es aus, läuft der Shop weiter. Cloudflare holst du in „Verkehr“ zurück, wenn du willst.',
    on: () => G.saas.cf && G.cfDown > G.t,
  },
  tsdown: {
    title: 'Tailscale gestört',
    what: () => 'Tailscale hat eine Störung, etwa 22 s lang. Dein Shop läuft weiter, aber du kommst nicht per SSH auf deine Server im Rechenzentrum. Geht dort jetzt etwas kaputt, kannst du nichts tun. Den Keller erreichst du: er steht bei dir im Haus.',
    prevent: () => 'Warte es ab. Das ist der Preis für zugesperrtes SSH. Tailscale abschalten (Bereich „Schutz“) öffnet SSH wieder nach außen, auch für Angreifer.',
    on: () => G.tsDown > G.t,
  },
  maint: {
    title: 'Wartungsfenster',
    what: () => 'Managed PostgreSQL startet die Datenbank für ein Update neu, 4 s lang. Das macht der Anbieter, nicht du.',
    prevent: () => 'Du musst nichts tun. Das ist der Tausch bei Managed PG: Backups, Patches und Failover macht der Anbieter, dafür bestimmt er, wann gewartet wird.',
    on: () => G.maint > G.t,
  },
  migr: {
    title: 'Tabelle gelöscht',
    what: () =>
      'Ein Shop-Update hat aus Versehen eine Tabelle mit alten Bestellungen gelöscht. Kunden finden ihre Bestellungen nicht mehr, viele kaufen nicht.' +
      (!G.dbManaged && replicaSrvs().length ? ' Die Replica hilft nicht: sie hat das Löschen sofort mitkopiert.' : ''),
    fix: {
      acts: ['pitr', 'restoreBak', 'handFix'],
      at: 'net',
      t: () => (G.dbManaged ? 'Managed PG springt auf die Minute vor dem Update zurück.' : backupOk() ? 'Spiel das Backup zurück: dann ist die Tabelle wieder da.' : 'Ohne Backup bleibt nur Flicken von Hand, aus Logs und Mails. Das dauert, und Kunden gehen.'),
    },
    prevent: () => 'Gegen Fehler in den Daten hilft nur ein Backup, keine Replica (Bereich „Backup“). restic sichert alle 15 min, pg_dump nur nachts.',
    on: () => !!G.corrupt,
  },
  ddos: {
    title: 'DDoS-Angriff',
    what: () =>
      'Ein Botnetz schickt viermal so viele Anfragen wie deine Kunden, etwa 30 s lang. ' +
      (G.saas.cf ? 'Cloudflare filtert fast alle heraus.' : 'Deine Server kommen nicht hinterher, echte Kunden warten.'),
    prevent: () =>
      G.saas.cf
        ? 'Du musst nichts tun: Cloudflare (Bereich „Verkehr“) ist dein Filter.'
        : 'Schnell hilft Cloudflare vor dem Shop (Bereich „Verkehr“): es filtert fast alles. Ist nginx dein Load Balancer, hilft ein Rate-Limit (Bereich „Schutz“). Sonst: durchhalten.',
    on: () => !!G.ddos,
  },
  rel: {
    title: 'Kaputtes Release',
    what: (L) =>
      'Das Dev-Team hat Version ' + (L.x ?? '?') + ' ausgerollt, und sie ist kaputt: beim Bezahlen kommt oft ein Fehler. ' +
      (G.rel?.auto ? 'Argo Rollouts gibt sie erst 5 % der Kunden und rollt sie gleich selbst zurück.' : G.deploy === 'manual' ? 'Sie läuft auf allen Shops.' : 'GitHub Actions hat den Rollout nach dem ersten Shop gestoppt.'),
    fix: { acts: ['rollback'], at: 'net', t: () => 'Roll zurück auf die vorige Version.' },
    prevent: () => 'Wie Releases live gehen, stellst du im Bereich „Betrieb“ ein (an jedem Server): mit GitHub Actions stoppt ein Test ein kaputtes Release nach dem ersten Shop' + (G.stage >= 3 ? ', Argo Rollouts probiert es erst an 5 % der Kunden.' : '.'),
    begin: () => {
      if (G.rel?.bad && !G.rel.auto) G.rel.known = true;
    },
    on: () => !!G.rel?.bad,
  },
  cert: {
    title: 'Zertifikat abgelaufen',
    what: () =>
      'Das TLS-Zertifikat ist abgelaufen. Es steckt hinter dem Schloss im Browser: ohne gültiges Zertifikat warnt jeder Browser „Verbindung nicht sicher“, und keiner kauft.' +
      (G.tls === 'certbot' && certbotFails() ? ' certbot hat nicht erneuert: hinter dem Load Balancer landet seine Prüfung auf einem anderen Shop.' : G.tls === 'bought' ? ' Ein gekauftes Zertifikat erneuerst du selbst.' : ''),
    fix: { acts: ['renew'], at: 'net', t: () => 'Hol ein neues Zertifikat und spiel es ein.' },
    prevent: () =>
      'Damit es von selbst klappt: Bereich „Betrieb“ (an jedem Server) → TLS. Die DNS-Challenge klappt mit beliebig vielen Shops; mit Cloudflare oder Hetzner LB erneuert der Anbieter.' +
      (G.saas.ur || kumaAny() ? '' : ' Uptime Kuma oder UptimeRobot (Bereich „Überwachen“) warnen vorher.'),
    begin: () => {
      G.certWarned = true;
    },
    on: () => G.certDown,
  },
  cp: {
    title: 'Control Plane weg',
    what: () =>
      (G.orch?.kind === 'gke'
        ? 'Google Frankfurt ist gestört: die Control Plane deines GKE-Clusters antwortet nicht.'
        : 'Die Control Plane deines Clusters antwortet nicht: sie entscheidet, wo Pods laufen. Ihr Server ist weg oder überlastet' + (cpSrvs().length === 2 ? ', und bei 2 Kopien braucht etcd beide' : '') + '.') +
      ' Laufende Pods laufen weiter, aber tote werden nicht ersetzt.',
    prevent: () =>
      G.orch?.kind === 'gke'
        ? 'Du kannst nur warten: die Control Plane gehört Google.'
        : 'Bring ihre Server zurück (in „Jetzt“ am Server). Dauerhaft: 3 Kopien der Control Plane auf verschiedenen Servern (Bereich „Cluster“). Dann darf eine ausfallen. Bei GKE kümmert sich Google darum.',
    on: () => !!G.orch,
  },
};
let tapNow: Tap | null = null;
const sOf = (L: Les) => byName(L.s);

/** The card that does the fix right now, or null. */
function findTap(L: Les): Tap | null {
  const D = LESSON[L.k];
  if (!D?.fix) return null;
  const sel: Sel = D.fix.at ?? L.s ?? 'net';
  const A = tabsOf(sel).Jetzt ?? [];
  const ok = A.filter((a) => a.act && !a.dis && D.fix!.acts.includes(a.act.id));
  const c = ok.find((a) => a.hot) ?? ok[0];
  return c ? { sel, tab: 'Jetzt', label: c.label!, act: c.act!.id } : null;
}

/** Moves the running lesson on (call every frame). True when a lesson just began: the view shows its place. */
export function lessonTick(): boolean {
  tapNow = null;
  while (!G.les && G.lesQ.length) {
    const L = G.lesQ.shift()!;
    if (LESSON[L.k]?.on(L, sOf(L))) G.les = L;
  }
  const L = G.les;
  if (!L) return false;
  const D = LESSON[L.k];
  if (!D) {
    lessonEnd();
    return false;
  }
  let began = false;
  if (!L.b) {
    L.b = true;
    D.begin?.(L, sOf(L));
    L.f = !!findTap(L);
    began = true;
    G.rev++;
  }
  if (L.n === 1) {
    tapNow = findTap(L);
    // a failover done here counts as its lesson too
    if (tapNow?.act === 'failover') markSeen('failover');
    if (!G.busy && !tapNow) {
      L.n = 2;
      G.rev++;
    }
  }
  return began;
}
/** The button of a reading step. */
export function lessonGo() {
  const L = G.les;
  if (!L) return;
  if (L.n === 0) L.n = L.f ? 1 : 2;
  else if (L.n === 2) lessonEnd();
  G.rev++;
  lessonTick();
}
function lessonEnd() {
  const L = G.les;
  if (!L) return;
  markSeen(L.k);
  G.les = null;
  // after a lesson there is time to look around
  G.nextTrick = Math.max(G.nextTrick, G.t + 22);
  if (G.stage >= 1) G.nextRel = Math.max(G.nextRel, G.t + 15);
  G.rev++;
}
/** Does game time run? Not while a lesson waits for the player to read or tap; only while the admin does its fix. */
export function clockRuns(): boolean {
  const L = G.les;
  if (!L) return true;
  return !!L.b && L.n === 1 && !!G.busy;
}
/** What the lesson box shows. */
export function lessonView(): { k: string; title: string; n: number; of: number; text: string; go?: string; tap: Tap | null } | null {
  const L = G.les;
  if (!L?.b) return null;
  const D = LESSON[L.k]!, s = sOf(L);
  const of = L.f ? 3 : 2;
  const n = L.n === 0 ? 1 : L.n === 1 ? 2 : of;
  if (L.n === 0) return { k: L.k, title: D.title, n, of, text: D.what(L, s), go: 'Weiter', tap: null };
  if (L.n === 1) return { k: L.k, title: D.title, n, of, text: D.fix!.t(L, s), tap: tapNow };
  return { k: L.k, title: D.title, n, of, text: D.prevent(L, s), go: 'Verstanden', tap: null };
}
/** Where a lesson shows itself when it begins. */
export function lessonSel(): Sel {
  const L = G.les;
  if (!L) return null;
  return findTap(L)?.sel ?? L.s ?? 'net';
}
