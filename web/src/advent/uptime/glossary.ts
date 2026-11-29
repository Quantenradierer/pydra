/**
 * Uptime: what the words mean. For a player who has never heard of Postgres, Prometheus or Kubernetes. A group
 * header in the panel carries a key (`Card.what`); its "Was ist das?" opens the text here: what the thing is for,
 * in plain words, then one line per name on the cards below it. Text only, no rules.
 */

export interface What {
  /** Plain paragraphs: what this area is about and why it matters. */
  p: string[];
  /** Names on the cards: [name, what it is]. */
  t?: [string, string][];
}

export const WHAT: Record<string, What> = {
  grow: {
    p: ['Mehr Kunden bringen mehr Umsatz. Aber jeder Kunde schickt Anfragen an deine Server. Wächst du schneller als deine Technik, wird der Shop lahm, und Kunden gehen wieder.'],
    t: [['Platz für … Kunden', 'So viele schaffen deine Server gerade. Woraus sich das ergibt: Bereich „Geschäft“.'], ['Phase', 'Mit mehr Kunden wird aus dem Keller ein Startup, dann eine größere Firma. Jede Phase bringt neue Möglichkeiten und neuen Ärger.']],
  },
  values: {
    p: [
      'Jeder Server hat drei Vorräte. CPU ist die Rechenleistung: jede Anfrage eines Kunden kostet etwas davon. RAM ist der Arbeitsspeicher: jedes Programm belegt dort Platz, solange es läuft. Disk ist die Festplatte: dort liegen Daten und Logs.',
      '100 % ist alles, was der Server hat. Darüber wird es eng: zu viel CPU macht den Shop lahm, volles RAM oder eine volle Disk lassen Programme abstürzen.',
      '„?“ heißt: auf diesem Server misst nichts. Dann siehst du nur, was die Programme laut Handbuch brauchen. Messen kannst du im Bereich „Überwachen“.',
    ],
  },
  server: {
    p: ['Server gibt es zum Mieten in Rechenzentren. Eine Cloud-VM ist ein Stück eines großen Rechners: schnell da, und geht der Rechner kaputt, startet die VM woanders neu. Ein Dedicated Server ist ein ganzer Rechner für dich: viel Leistung fürs Geld, aber seine echte Festplatte kann sterben.'],
    t: [['CX22, CX42, CCX33', 'Cloud-VMs von Hetzner, klein bis groß.'], ['AX42, AX102', 'Dedicated Server von Hetzner. Werden von Hand eingebaut, darum dauert die Lieferung.'], ['Kündigen', 'Der Server ist weg, mit allem, was darauf läuft.']],
  },
  rent: {
    p: [
      'Hetzner ist ein deutscher Anbieter mit Rechenzentren in Falkenstein, Nürnberg, Helsinki und den USA. Ein Rechenzentrum ist eine Halle voller Server mit eigener Stromversorgung und schnellem Internet.',
      'Steht alles an einem Ort, trifft ein Stromausfall dort alles. Ein zweiter Ort ist eine Versicherung.',
    ],
    t: [['Cloud-VM', 'Ein Stück eines großen Rechners. In Sekunden da. Ist der Rechner defekt, startet sie woanders neu.'], ['Dedicated Server', 'Ein ganzer Rechner nur für dich. Günstig pro Leistung, aber mit echter Festplatte, die sterben kann.'], ['ms', 'Millisekunden: so lange braucht ein Signal von Ort zu Ort. Liegt die Datenbank weit weg, wartet der Shop bei jeder Abfrage.']],
  },
  shop: {
    p: ['Der Shop ist das Programm, das die Webseite für jeden Kunden baut. Er kann auf mehreren Servern gleichzeitig laufen: dann teilen sie sich die Kunden, und fällt einer aus, sind die anderen noch da. Dafür braucht es einen Load Balancer (Bereich „Verkehr“).'],
  },
  proc: {
    p: ['Der Shop hat ein Speicherleck: er gibt Arbeitsspeicher (RAM) nicht wieder frei und belegt immer mehr. Ist das RAM voll, stürzt alles auf dem Server ab, nicht nur der Shop. Eine Grenze für den Shop sorgt dafür, dass nur er neu startet.'],
    t: [['systemd', 'Startet unter Linux die Programme. MemoryMax ist eine Obergrenze fürs RAM, Restart startet den Shop danach von selbst neu.'], ['Docker', 'Packt den Shop in einen Container: eine abgeschlossene Kiste mit eigenen Grenzen. Neue Versionen tauscht man als ganze Kiste aus.']],
  },
  db: {
    p: ['Die Datenbank speichert alles, was bleiben muss: Artikel, Kunden, Bestellungen. Jeder Shop fragt sie bei fast jeder Anfrage. Ist sie weg, steht jeder Shop.'],
    t: [
      ['Postgres', 'PostgreSQL, eine verbreitete freie Datenbank.'],
      ['Replica', 'Eine zweite Postgres auf einem anderen Server, die jede Änderung sofort mitschreibt. Stirbt der Server der Datenbank, übernimmt sie. Sie kopiert aber auch Fehler sofort mit: ein Backup ersetzt sie nicht.'],
      ['Primary', 'Die Haupt-Datenbank, in die geschrieben wird.'],
      ['Failover', 'Eine Replica wird zur neuen Haupt-Datenbank.'],
      ['Managed PostgreSQL', 'Ein Anbieter betreibt die Datenbank für dich, mit Backups und Failover. Kostet monatlich und liegt übers Netz weiter weg.'],
    ],
  },
  failover: {
    p: ['Stirbt der Server mit der Haupt-Datenbank, muss eine Replica übernehmen. Von Hand musst du es erst merken und dann umschalten. Ein Wächter-Programm macht das von selbst.'],
    t: [['Patroni', 'Wacht über Postgres. Antwortet die Haupt-Datenbank nicht mehr, macht es nach 4 s eine Replica in derselben Region (Europa oder USA) zur neuen.']],
  },
  reads: {
    p: ['Kunden in den USA warten bei jeder Abfrage nach Europa 90 ms. Eine Replica in den USA kann Lese-Abfragen dort beantworten. Geschrieben (bestellt) wird weiter in Europa.'],
  },
  cache: {
    p: ['Ein Cache ist ein Zwischenspeicher im RAM. Viele Kunden fragen dasselbe (die Startseite, beliebte Artikel). Der Cache merkt sich die Antwort, und die Datenbank muss nicht jedes Mal rechnen.'],
    t: [['Redis', 'Ein verbreiteter Cache. Schreibt ab und zu einen Snapshot auf die Disk: nach einem Neustart ist er schnell wieder voll.'], ['Memcached', 'Ein schlanker Cache. Nach einem Neustart ist er leer, bis er sich wieder gefüllt hat.']],
  },
  conn: {
    p: ['Jeder Shop hält Leitungen zur Datenbank offen, Verbindungen genannt. Postgres nimmt von sich aus höchstens 100. Mit vielen Shops reicht das nicht, dann gibt es Fehler.'],
    t: [['max_connections', 'Die Grenze in Postgres. Höher geht, aber jede Verbindung kostet die Datenbank CPU und RAM.'], ['PgBouncer', 'Ein Pooler: sitzt zwischen Shops und Datenbank und teilt wenige Verbindungen unter allen auf.'], ['Pgpool-II', 'Auch ein Pooler, schwerer. Kann Lese-Abfragen auf die Replicas verteilen.']],
  },
  lb: {
    p: ['Ein Load Balancer ist ein Verteiler vor deinen Shops. Jeder Kunde kommt erst bei ihm an, er schickt ihn zu einem der Shops. Läuft der Shop auf mehreren Servern, teilen die sich so die Last, und fällt einer aus, bekommt er keine Kunden mehr.'],
    t: [
      ['DNS', 'Das Telefonbuch des Internets: übersetzt den Namen deines Shops in die Adresse eines Servers. Ohne Load Balancer zeigt es auf genau einen Shop.'],
      ['TTL', 'Wie lange sich Rechner die alte DNS-Adresse merken. Darum wirkt eine Änderung erst nach einer Weile.'],
      ['Health-Check', 'Der Verteiler fragt jeden Shop regelmäßig: lebst du noch? Wer nicht antwortet, bekommt keine Kunden mehr.'],
      ['nginx', 'Ein Webserver, der verteilen und häufige Seiten zwischenspeichern kann.'],
      ['HAProxy', 'Ein reiner Verteiler. Merkt tote Shops sehr schnell.'],
      ['Hetzner Load Balancer', 'Ein Verteiler als Dienst von Hetzner. Läuft nicht auf deinen Servern.'],
    ],
  },
  cdn: {
    p: ['Ein CDN ist ein Netz von Servern auf der ganzen Welt, die Kopien deiner Seiten und Bilder ausliefern. Was das CDN beantwortet, kommt gar nicht erst bei deinen Servern an.'],
    t: [['Cloudflare', 'Das bekannteste CDN, in der kleinsten Stufe gratis. Filtert auch Angriffe. Ist Cloudflare gestört, ist alles dahinter weg.'], ['Bunny CDN', 'Ein kleines CDN für Bilder und Dateien. Der Shop selbst geht weiter direkt zu dir.']],
  },
  geo: {
    p: ['Geo-Routing schickt jeden Kunden zum nächsten Standort: Amerikaner nach Ashburn, Europäer nach Deutschland. Kurze Wege machen den Shop schnell.'],
    t: [['Cloudflare Load Balancing', 'Ein Verteiler bei Cloudflare, der Standorte prüft und in Sekunden umschaltet.'], ['AWS Route 53', 'Ein DNS-Dienst von Amazon. Antwortet je nach Ort mit einer anderen Adresse. Umschalten dauert, bis die alten Antworten vergessen sind.']],
  },
  saas: {
    p: ['SaaS heißt „Software as a Service“: ein Dienst, der bei einem Anbieter läuft. Du zahlst ein Abo und musst nichts betreiben. Er hängt an keinem deiner Server, aber hat der Anbieter eine Störung, trifft sie dich auch.'],
  },
  up: {
    p: ['Ohne Überwachung erfährst du von einem Ausfall erst, wenn Kunden sich beschweren. Eine Erreichbarkeits-Prüfung ruft deinen Shop regelmäßig auf und schlägt Alarm, sobald er nicht antwortet. Warum er nicht antwortet, sagt sie nicht.'],
    t: [['Uptime Kuma', 'Ein Prüfprogramm, das du selbst auf einem Server betreibst.'], ['UptimeRobot', 'Dasselbe als Dienst von außen: überlebt jeden Ausfall bei dir.']],
  },
  met: {
    p: ['Metriken sind Messwerte, die laufend gesammelt werden: CPU, RAM, Disk jedes Servers. Mit ihnen siehst du, was wird (Disk bei 80 %), bevor es knallt, und warum etwas ausgefallen ist. Ohne sie zeigt der Bereich „Werte“ nur „?“.'],
    t: [
      ['Prometheus', 'Sammelt Messwerte von allen Servern an einer Stelle und schlägt Alarm. Grafana zeigt sie als Kurven.'],
      ['node_exporter', 'Ein kleines Programm, das Prometheus die Werte seines Servers meldet.'],
      ['Netdata', 'Misst und warnt auf jedem Server für sich, ohne zentrale Stelle.'],
      ['Datadog', 'Überwachung als bezahlter Dienst. Merkt auch, wenn ein Server ganz still wird.'],
    ],
  },
  log: {
    p: ['Logs sind Protokolle: jedes Programm schreibt mit, was es tut und was schiefging. Sie helfen beim Untersuchen, aber sie wachsen und füllen irgendwann die Disk. Ist die Disk voll, stürzen die Dienste ab.'],
    t: [
      ['logrotate', 'Löscht alte Logs regelmäßig.'],
      ['Loki', 'Sammelt die Logs aller Server an einer Stelle. Grafana zeigt sie an, Untersuchen geht dann schnell.'],
      ['Promtail', 'Schickt die Logs eines Servers an Loki.'],
      ['Better Stack', 'Logs als bezahlter Dienst. Vector ist das kleine Programm, das sie dorthin schickt.'],
    ],
  },
  bak: {
    p: [
      'Ein Backup ist eine Kopie der Datenbank auf einem anderen Gerät. Stirbt die Festplatte oder löscht ein Fehler eine Tabelle, spielst du die Kopie zurück. Verloren ist nur, was seit der letzten Kopie passiert ist.',
      'Ein Backup auf demselben Server hilft nicht: stirbt die Disk, ist es mit weg.',
    ],
    t: [['pg_dump', 'Das Bordwerkzeug von Postgres: schreibt die ganze Datenbank in eine Datei. Hier einmal pro Nacht.'], ['restic', 'Ein Backup-Programm, das oft und verschlüsselt sichert, auch in die Cloud.'], ['Borg', 'Ein Backup-Programm, das Doppeltes nur einmal speichert: braucht wenig Platz.'], ['Backblaze B2', 'Speicherplatz in der Cloud, weit weg von deinen Servern.']],
  },
  ssh: {
    p: ['SSH ist der Fernzugang, über den du auf deine Server kommst. Im Internet probieren Bots rund um die Uhr Passwörter durch. Kommt einer rein, kann er auf deinem Server machen, was er will.'],
    t: [['fail2ban', 'Sperrt eine Adresse nach 5 falschen Versuchen.'], ['CrowdSec', 'Wie fail2ban, aber mit einer gemeinsamen Liste bekannter Angreifer.'], ['Tailscale', 'Ein privates Netz (VPN) nur für dich. SSH ist dann von außen gar nicht mehr zu sehen.']],
  },
  upd: {
    p: ['Ständig werden in Programmen Sicherheitslücken gefunden. Bis du die neue Version einspielst (patchst), kann ein Angreifer die Lücke nutzen. Patchen heißt meist: kurz neu starten.'],
    t: [['CVE', 'Die Nummer einer öffentlich bekannten Sicherheitslücke, z. B. CVE-2026-12345.'], ['OpenSSH', 'Das Programm hinter SSH, dem Fernzugang.'], ['unattended-upgrades', 'Spielt Sicherheits-Updates unter Linux von selbst ein.']],
  },
  ddos: {
    p: ['Bei einem DDoS-Angriff schicken tausende gekaperte Geräte (ein Botnetz) so viele Anfragen an deinen Shop, dass für echte Kunden nichts übrig bleibt. Helfen kann nur ein Filter, der die Bots vorher aussortiert.'],
    t: [['Rate-Limit', 'nginx nimmt von jeder Adresse nur so viele Anfragen an. limit_req heißt die Einstellung.'], ['NAT', 'Viele Menschen in einer Firma teilen sich eine Adresse. Für das Rate-Limit sehen sie aus wie einer.']],
  },
  rel: {
    p: ['Das Dev-Team baut laufend neue Versionen des Shops, Releases genannt. Manchmal ist eine kaputt. Dann kommt es darauf an, wie viele Kunden sie sehen, bevor jemand es merkt, und wie schnell die alte Version zurück ist (Zurückrollen).'],
    t: [
      ['GitHub Actions', 'Eine Pipeline: baut und verteilt jede neue Version von selbst.'],
      ['Rolling Update', 'Die neue Version kommt auf einen Shop nach dem anderen. Ist der erste kaputt, hört die Pipeline auf.'],
      ['Canary', 'Die neue Version bekommen erst 5 % der Kunden, wie der Kanarienvogel im Bergwerk. Gibt es Fehler, merken es nur wenige.'],
      ['Argo Rollouts', 'Macht Canary-Releases in Kubernetes.'],
      ['Release-Freeze', 'Es kommt einfach nichts Neues live.'],
    ],
  },
  tls: {
    p: ['Das TLS-Zertifikat sorgt für das Schloss im Browser: niemand kann mitlesen, und der Kunde weiß, dass er wirklich bei dir ist. Es gilt nur eine Zeit lang. Ist es abgelaufen, zeigen Browser eine Warnung, und kaum ein Kunde kauft noch.'],
    t: [
      ['certbot', 'Holt kostenlose Zertifikate von Let’s Encrypt und erneuert sie von selbst.'],
      ['Challenge', 'Die Prüfung, ob die Domain dir gehört. Bei der HTTP-Challenge legt certbot eine Datei auf den Shop, bei der DNS-Challenge einen Eintrag ins DNS.'],
      ['Zertifikat am Rand', 'Cloudflare oder der Hetzner Load Balancer kümmern sich ums Zertifikat.'],
    ],
  },
  auto: {
    p: ['Mit vielen Servern dauert alles, was du auf jedem einzeln tippst, ewig. Automatisierung heißt: einmal aufschreiben, wie ein Server sein soll, und das Werkzeug macht es auf allen.'],
    t: [['Ansible', 'Verbindet sich per SSH und führt deine Rezepte (Playbooks) aus. Auf den Servern läuft nichts extra.'], ['Puppet', 'Ein Programm (Agent) auf jedem Server holt sich regelmäßig, wie er sein soll, und stellt es her.']],
  },
  orch: {
    p: ['Bei vielen Servern willst du nicht mehr selbst festlegen, wo welcher Shop läuft. Ein Orchestrierer macht das: du sagst „ich will 6 Shops“, er verteilt sie auf die Server und startet sie woanders neu, wenn ein Server stirbt.'],
    t: [
      ['Container', 'Ein Programm in einer abgeschlossenen Kiste, die überall gleich läuft.'],
      ['Pod', 'In Kubernetes ein laufender Container, hier: eine Kopie des Shops.'],
      ['Node', 'Ein Server, auf dem der Cluster Pods starten darf.'],
      ['Control Plane', 'Das Gehirn des Clusters: entscheidet, welcher Pod wo läuft (Scheduler), und merkt sich alles in etcd. Fällt es aus, kann der Cluster nichts mehr umplanen.'],
      ['Docker Swarm', 'Ein einfacher Orchestrierer, schon in Docker eingebaut.'],
      ['Kubernetes', 'Der verbreitetste Orchestrierer, 2014 von Google veröffentlicht.'],
      ['k3s', 'Ein schlankes Kubernetes.'],
      ['kubeadm', 'Das offizielle Werkzeug, um ein vollständiges Kubernetes selbst aufzusetzen.'],
      ['GKE', 'Kubernetes als Dienst bei Google: Google betreibt die Control Plane.'],
    ],
  },
  node: {
    p: ['Der Server ist ein Node: der Cluster darf hier Pods (Kopien des Shops) starten. Die Control Plane muss für Ausfallsicherheit dreimal laufen, weil etcd immer eine Mehrheit braucht: von 3 darf einer ausfallen, von 2 keiner.'],
  },
  deploy: {
    p: ['Ein Deployment sagt dem Cluster, wie viele Pods vom Shop laufen sollen. Jeder Pod reserviert CPU und RAM auf seinem Node, auch wenn er gerade wenig zu tun hat.'],
    t: [['HPA', 'Horizontal Pod Autoscaler: startet mehr Pods, wenn die Last steigt, und baut sie wieder ab.']],
  },
  spread: {
    p: ['Wo die Pods landen, entscheidet der Scheduler. Liegen alle in einem Rechenzentrum, trifft ein Stromausfall dort alle.'],
    t: [['topologySpreadConstraints', 'Die Einstellung in Kubernetes, die Pods über Orte verteilt.'], ['kured', 'Startet Nodes nach Updates nacheinander neu und zieht die Pods vorher um.']],
  },
};
