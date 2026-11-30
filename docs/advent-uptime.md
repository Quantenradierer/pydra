# Advent door UP: Uptime

Door 24 of the advent calendar (`UP`, it took the unbuilt placeholder `O3`). An ops game: you are the admin of an
online shop, from one old PC in the basement up to Kubernetes, a second continent and the stock exchange. German UI,
real names for services and tools, the shop itself is fictional. Full screen, phone portrait first, tap only, dark
mode, reduced motion. Long games are saved in `localStorage` (`pydra.advent.uptime.save`) and offered as
"Weiterspielen" on the start screen.

Basis: `prototypes/uptime/index.html` (pass 3, accepted by the user). Its mechanics, numbers, texts and map look are
ported; the long arc is added on top.

## Code (`web/src/advent/uptime/`)
- `catalog.ts`: data only. Tuning (prototype values), places, server kinds, tools, phases, markets, orchestrators.
- `sim.ts`: the simulation. `Game` is plain JSON (saved as is); `step(dt)` moves it; seeded random numbers; the hidden
  incident scheduler; every job's effect in `ACTS` (`begin` when it starts, `done` when the admin is finished).
- `cards.ts`: what the panel offers for the selection (internet, SaaS band, a server, "Server mieten"): tabs of cards,
  each a job with its alternatives, pluses/minuses, time and cost. `start(card)` runs it as the admin's job.
- `explain.ts`: the breakdowns (server values, business, market, connections, phase, cluster) as HTML.
- `glossary.ts`: plain-word explanations for newcomers ("Was ist das?" on group headers), text only.
- `view.ts`: the numbers row, the message line, the overview (tiles with their fixes), a tile's page (Jetzt, areas,
  jobs), the dock (lesson, incident strip, job and queue), loop, saving.
- `lessons.ts`: the first-time lessons (texts, the card each fix points at, `clockRuns`).
- `bot.ts`: scripted players (`goodBot`, `passiveBot`, `runArc`) for tests and balance runs.
- `door.ts`: story, the play step (`fullscreenGame`), Auflösung. No „Wo gibt es das heute?“ quiz (the user dropped it
  for this door; `today` is optional in `advent/door.ts`, without it the frame goes from the game to the Auflösung).
- `web/src/advent-uptime.css`: the game's CSS scoped under `.advent-uptime` (rewritten for the „Screen“, see below).

## The arc (phases reached by the most customers ever)
| Phase | from | Servers | What it brings |
| --- | --- | --- | --- |
| Keller | start | 5 | the prototype as it was |
| Startup | 400 | 8 | team & payment fees as costs; Nürnberg, CCX33, AX102; cache, connection pooling; releases from the dev team; TLS certificates; tab "Betrieb"; marketing campaigns |
| Scale-up | 1500 | 11 | expansion Österreich & Schweiz; Ansible/Puppet; Patroni; several replicas; DDoS attacks; "for all servers" jobs |
| Plattform | 4000 | 16 | tab "Cluster": Docker Swarm, k3s, kubeadm, GKE; expansion EU; CVEs in the shop's libraries and in Kubernetes |
| International | 10 000 | 20 | Hetzner Ashburn (USA), geo-routing, expansion USA, reads from a regional replica |
| Börsengang | 25 000 | 22 | goal: 30 000 customers and 98 % available over the last 10 days (450 s) |

Growth is word of mouth (only while ≥ 90 % are served) times the room left in the markets (Deutschland 6000,
+ DACH 2500, + EU 15 000, + USA 40 000, of which only 3000 buy while the shop is slow for them).
The database's cost per request grows with the customers (bigger tables), so it becomes the late bottleneck.

## Alternatives added beyond the prototype (each with its trade-off on the card)
- Cache: Redis (−50 % DB queries, warm again in 3 s) / Memcached (−40 %, lighter, cold for 15 s after a restart) / none.
- Connections (Postgres takes 100): none / `max_connections = 500` (CPU+RAM on the DB) / PgBouncer (light) / Pgpool-II (heavier, spreads reads over replicas).
- DB failover: by hand / Patroni (automatic in 4 s, only to a replica in the same region).
- Reads: from the primary / from the regional replica (US shops).
- Releases: directly on all shops / GitHub Actions rolling update (stops after the first shop) / Argo Rollouts canary (5 %, rolls back itself, needs Kubernetes) / release freeze (−25 % growth).
- TLS: certbot HTTP challenge (fails behind a load balancer with several shops) / certbot DNS challenge / certificate at the edge (Cloudflare or Hetzner LB) / bought certificate (renew yourself).
- Automation: by hand / Ansible (half the time) / Puppet (40 %, agent on every server).
- DDoS: Cloudflare filters / nginx `limit_req` (70 %, costs 3 % revenue) / nothing (Hetzner's own protection stops only network floods).
- Orchestration: Docker Swarm / k3s / kubeadm / GKE, plus control-plane copies (1, 2 = worse, 3), fixed pod count or HPA, spread over places, kured.
- Geo-routing: Cloudflare Load Balancing (2 s failover) / AWS Route 53 latency DNS (22 s) / none.
- New server kinds and places: CCX33, AX102, Nürnberg, Ashburn (cloud only), GKE nodes in Google Frankfurt.

## Changes to the prototype (and why)
- State is JSON (servers by name, jobs and alert effects as data, seeded random numbers): needed for saving.
- More servers: two columns of small tiles (helpers counted), the page gets longer (see „Screen“; the prototype
  drew everything smaller, down to 62 %).
- Incidents that the prototype could repeat back to back now have cooldowns (log flood 225 s, Hacker News 180 s);
  the gap between incidents is at least 24 s once the cluster phase starts.
- Loki keeps logs for about one game day (retention), and a server whose Loki is gone grows its logs at the normal
  pace (the prototype's fast growth made 20 disks fill at once).
- Overload: only a server with a shop process crashes (prototype rule); Postgres, caches and pods get slow instead.
  Database or pooler over 100 % CPU now slows every request (the prototype did not count the DB's CPU).
- "Tempo" 1×/2×/3× in the tab "Geschäft" (the arc is long).
- Bankruptcy after 15 s below zero (the prototype: 20 s, see „Tempo“). It does not end the door: the end card says how far the door is
  (Startup at 400 customers) and offers „Nochmal“ (a new game with the same shop); ✕ leaves as usual.
  Once the Startup phase or the IPO was reached, the game's end is the door's end: bankruptcy, the IPO or ✕ save the
  game and go to `stage.end()`, the door's one final page (end text and numbers, Auflösung, „Noch mal“, „Zurück zum
  Kalender“). „Noch mal“ opens the start screen again, whose „Weiterspielen“ goes on with the saved shop.

## UX pass for newcomers
For a player who has never heard of Postgres, Prometheus or Kubernetes. No mechanic, number or phase changed.
- "Was ist das?" on every group header in the panel (Load Balancer, Cache, Verbindungen, Metriken, Backup, TLS,
  Orchestrierung, …): opens a short plain text on what the area is for and one line per name on its cards
  (`glossary.ts`). Also on "CPU, RAM, Disk" (tab "Werte"), "Dieser Server", "Server mieten" and the SaaS band.
- "Jetzt" starts with "Was ist los?" when a server is down: the cause in plain words and what helps now and for
  good, or, with the cause unknown, why you cannot see it and what Neustarten/Untersuchen/metrics do. Hot cards
  for a CVE, a failover, a Cloudflare outage and an expired certificate say what happened in plain words.
- A restart on a full disk now marks the cause as known (it already said "die Disk ist voll"): "Jetzt" offers
  "Logs löschen" instead of the same restart again (newcomers looped on it). As with a dead disk.
- Explanations and breakdowns stand in the areas of a tile's page (see „Screen“).
- The CVE message says "Sicherheitslücke" instead of "Sicherheitswarnung".

## Soft start
For a newcomer the Keller showed 9 tabs with about 30 tool names at once, and within 6 minutes leak, full disk, SSH
attacker, CVE, Hacker News, dead disk, deleted table and a power cut could all happen. Now the Keller starts with
the shop, Postgres, systemd and logrotate (tabs Werte, Shop & DB, Logs, Server; on the internet Wachsen,
Geschäft) and only the two troubles they fix: memory leak and full disk. The rest opens in four steps
(`UNLOCKS` in `catalog.ts`), each with its trouble. A step opens when its time has come, nothing is down and the
last step is 37 s ago; it says „Neu: …“ in the message line, its tab says „neu“ until opened, and the next
incident waits at least 22 s. The Startup phase opens whatever is still held back.

| Step | from | Opens | Its trouble starts |
| --- | --- | --- | --- |
| Überwachen | 112 s | tab Überwachen, Loki/Promtail/Better Stack in Logs, the SaaS band | log floods |
| Mehr Server | 202 s or 200 customers | „+ Server mieten“, tab Verkehr, Docker | Hacker News |
| Schutz | 292 s | tab Schutz | SSH attackers, CVEs (and so miners) |
| Backup | 382 s | tab Backup, Replica, Managed PostgreSQL | dead disks, deleted table, power cuts |

Texts that pointed at a closed tab say it comes soon („Messen kommt bald“). „Untersuchen“ still appears after the
first restart: it teaches "try a restart, then look", and with the softer start that first restart comes calmly.

Hidden until usable (the start shows only what the player can act on):

| What | appears with |
| --- | --- |
| the SaaS band „Draußen · SaaS“ on the map | step Überwachen (or once a SaaS runs, e.g. in old saves) |
| CPU/RAM/Disk bars on the server boxes, tab „Werte“ | step Überwachen (tab marked „neu“); before that only for the 15 s look after „Untersuchen“ |
| tab „Server“ (what a server can do and costs, „Kündigen“) | step Mehr Server (tab marked „neu“) |
| „+ Server mieten“, tabs Verkehr/Schutz/Backup/Überwachen | their step, as before |

The panel line under a server says „hier misst noch nichts“ instead of „Werte „?““ before Überwachen. The step
texts name what comes with them („Neu: Reiter „Überwachen“ … CPU, RAM und Disk … oben Dienste von draußen (SaaS)“).

No tutorial: a new game starts straight on the map and the panel, the clock running. The user wants to experience
the game; a lesson comes only on an issue's first real occurrence („First-time lessons“). The first incident comes
after 60–75 s. (An earlier 7-step opening tutorial with two staged troubles was removed. A save from its middle loads
as a normal game without its staged attacker; old saves without `unl` load with everything open.)

## First-time lessons
The first time each kind of trouble happens in a game, a lesson that cannot be skipped takes a card in the dock
(„Zum ersten Mal: … · 1 von 3“): 1. what happened and why („Weiter“), 2. the fix right now, guided tap by tap
(the fix button on the server's tile is marked, and the same card on its page; the step ends by itself when the fix is done), 3. what prevents it
and where („Verstanden“). Lessons without a fix right now have only 1 and 3. Texts only send the player to what is
open; what comes later says so („kommt bald“, „ab der Phase …“). When a lesson begins, its place's page opens.

| Lesson | starts when | guided fix |
| --- | --- | --- |
| Disk voll (`disk`) | a disk is full, or the disk warning | „Logs löschen“ |
| Speicherleck (`leak`) | out of memory, or the RAM warning | „Neustarten“ / „Shop neu starten“ |
| Überlastet (`overload`) | a shop crashed from load | „Neustarten“ |
| Kaputtes Update (`update`) | unattended-upgrades left a service hanging | „Neustarten“ |
| Angreifer (`ssh`) | an SSH attacker appears | „IP … sperren“ |
| Einbruch (`miner`) | xmrig starts | „Säubern: neu aufsetzen“ |
| Sicherheitslücke (`cve`) | a CVE in OpenSSH/PostgreSQL/nginx/HAProxy/Redis arrives | „Patchen: …“ on the first hit server |
| Lücke im Shop-Code (`cvelib`) | CVE in the shop library | „Neue Shop-Version bauen und ausrollen“ |
| Lücke in Kubernetes (`cvek8s`) | CVE in Kubernetes | „Cluster-Upgrade“ |
| Log-Flut (`flood`) | a log flood | none (where to look, what helps) |
| Ansturm (`spike`) | Hacker News | none |
| Shop zu lahm (`slow`) | the customers' "furchtbar lahm" complaint | none |
| Festplatte tot (`deaddisk`) | a dead disk | failover first if a replica can take over, then „Neue Disk …“ |
| Cloud-Host defekt (`host`) | a cloud VM's host dies | none (comes back by itself) |
| Stromausfall zuhause (`home`) / im Rechenzentrum (`dc`) | a power cut | the failover, if one is possible |
| Datenbank weg (`failover`) | the DB is down and a replica could take over by hand | „Failover: …“ (also counts as seen when another lesson guided it) |
| Cloudflare gestört (`cfdown`) | Cloudflare outage | „Cloudflare umgehen: DNS direkt“ |
| Tailscale gestört (`tsdown`), Wartungsfenster (`maint`), DDoS-Angriff (`ddos`) | that incident | none |
| Tabelle gelöscht (`migr`) | the deleted table | PITR / „Backup zurückspielen“ / „Tabelle von Hand flicken“ |
| Kaputtes Release (`rel`) | a bad release | „Release … zurückrollen“ |
| Zertifikat abgelaufen (`cert`) | the certificate expired | „Zertifikat erneuern“ |
| Control Plane weg (`cp`) | the cluster's control plane is lost | none |

The lesson tells what the game would hide: the failure is known with its cause (`aware`, `causeKnown`), a miner is
seen, a bad release and a coming certificate expiry are known; that is how the fix card appears.

Fair: game time stands while a lesson waits for the player (reading, or the fix not yet tapped; the box says
„Zeit steht“). It runs only while the admin works on the fix (`clockRuns`). While a lesson runs no incident, release,
certificate expiry, unlock step, break-in, auto-patch or waiting attacker starts or moves on, nothing on other
servers grows towards a crash (only the lesson's own server goes on), and nobody goes bankrupt. After it the next
incident waits at least 22 s. Two lessons from one trouble (a dead DB disk → failover) wait in `G.lesQ`; one whose
trouble is already gone is dropped. Seen lessons are in the save (`G.seen`);
an old save without it has seen nothing. „Nochmal“ after a bankruptcy keeps them seen; a new game from the start
screen starts fresh. Lessons are only on in the game the player
sees (`LESSONS.on`, set by `view.ts`): the bots play without them, so the balance numbers below are unchanged.

## Job queue
The user: "Please make a queue." The admin still does one job at a time, but a tap while „Du“ is busy no longer
bounces: the job waits in a queue and starts by itself when its turn comes.
- Where: „Danach“ in the dock right under the „Du“ line, one row per waiting job with its number. A waiting job's card says „wartet“ and cannot be tapped twice.
- Order: tap order; „Jetzt“ jobs (hot cards) go before the normal ones; ↑ on a chip moves it to the front, ✕ takes
  it out. At most 4 jobs wait (`QMAX`); a fifth tap shakes and says the queue is full.
- Money: paid when the job starts, not when it is queued (the job's `begin` pays, as before).
- Checked when its turn comes: the job's card is built again for its place (`cards.ts`, `setQueueCheck`). If it is
  gone (trouble fixed, label changed), its server is gone, or it is disabled now (too dear, already active, „in 30 s“),
  the job is dropped with „„…“ fällt weg: …“ in the message line and the next one starts.
- Lessons: while a lesson runs, the queue does not start new jobs. The lesson's fix, tapped while the admin is busy,
  goes first (`les`, no ↑/✕) and starts as soon as the running job is done; the guide text says so. After the lesson
  the queue goes on.
- Save: the queue is part of `Game` (`G.q`); an old save loads with an empty queue. A new game starts empty.
- Bots and tests call `start(card)` as before (one job at a time, false while busy); only the player's tap
  (`startOrQueue`) queues, so the balance below is unchanged (one run after the queue, seed 1: same shape).

## Testing
- Unit: `web/src/advent/uptime/queue.test.ts` (queue order, hot first, ↑ and ✕, limit, paid at start, dropped when too
  dear / fixed / server gone, save/load, a lesson's fix runs first and the rest waits for the lesson).
- Unit: `web/src/advent/uptime/lessons.test.ts` (each incident kind brings its lesson once, played through with the
  card it points at; nothing breaks and nobody goes bankrupt during a lesson; queued lessons; save/load of `seen`).
- Unit: `web/src/advent/uptime/sim.test.ts` (start values, one job at a time, disk/CVE/dead disk, load balancer,
  DB path, breakdown sums, connections, cache, Patroni, scheduler and evictions, control-plane quorum, releases, TLS,
  USA, phases, save/load, card trade-offs, and a whole scripted game).
- e2e: `e2e/advent-uptime.spec.ts` (door 24, pick, no tutorial: straight to map and panel, tap a server, a job,
  the first attacker's lesson (via `breakNow`) step by step with the time standing and no lesson the second time,
  the queue (a job tapped while busy waits in „Danach“, ✕ takes it out, then it runs next), HUD breakdown, pause/resume, reload and "Weiterspielen", Startup phase → door goes on → Auflösung (no quiz); a tab
  opening with „neu“, bankruptcy → „Nochmal“ without „Weiter“, an old save (with the old tutorial's field) opening
  everything; the first memory leak's lesson step by step, then no lesson the next time).
- Manual: `/?heute=2026-12-24#/advent` → door 24. `?speed=4` runs the game faster.

## Tempo (everything 25 % faster)
The user: "everything should be a bit faster … 15 s instead of 20, 4 s instead of 6 s". Every game time is × 0.75
(round half down, whole seconds; 1–2 s stay): admin jobs, incident gaps and lengths, unlock steps, deliveries,
failover/rescheduling/warm-up/TTL times, release and certificate timers, bankruptcy (15 s), complaints (4 s), one
in-game day (45 s, so "10 days" = 450 s). Per-second rates are × 4/3 (customer growth, leaving, leak and log growth,
the chance of a break-in, the team's catch-up). Money keeps its shape by a 25 % lower starting money (45 €) and
one-off prices (servers' setup, ads, campaign, expansion, certificate, Better Stack's flood fee); €/min prices and
the € per request stay, so all €/min on the cards stay true. Cards and texts show the new seconds. Lessons still
stop the clock; the message line's minimum time (real time) and Tempo 1×/2×/3× are unchanged. The bots' money and
time thresholds are scaled the same way.

## Balance (scripted good player, 150 min of game time, 4 seeds, after the tempo pass)
Phases reached at about: Startup 7 min, Scale-up 14–16 min, Plattform (Kubernetes) 25–34 min, International
37–46 min, Börsengang phase 59–86 min (three seeds). Peak 21 000–35 000 customers; no seed reached the IPO, one
(seed 2) went bankrupt at 54 min in the International phase after spending its money on a campaign just before a
run of outages. The passive player goes bankrupt after 10–13 min. Six more seeds (5–10, 112 min, the same span
as 150 min before): one IPO, one bankrupt; before the tempo pass, 150 min: no IPO, one bankrupt. Rates are within the
bots' noise, the phases come about 25–30 % earlier.
(Before the tempo pass, same run: Startup 9–10 min, Scale-up 19–23 min, Plattform 37–57 min, International 54–74 min,
Börsengang phase 75–105 min, peak 27 000–36 000, one IPO, none bankrupt; passive bankrupt after 13–18 min.)

## Screen (fourth design: "a calm list")
The user asked for a simplistic complete redesign. The rack room (cabinets, LED meters, cables on a canvas, a drawer
under the unit) is gone. No mechanic, number or game text changed.

- Look: flat, quiet surfaces in one system sans font. There are no icons on tiles, no canvas and no decoration;
  the only drawing is the connections (plain lines, see below). Colour means trouble: red is down or burning, amber is a warning, and the accent marks what to tap.
  Light and dark tokens sit on `.advent-uptime`. Text is ≥ 13 px everywhere and every target is ≥ 44 px.
- Top: one row of numbers (Konto and €/min, Kunden and „Platz für ≈“, Tag and phase) and ✕/„Weiter“ at its right
  end, with a thin load line under it (grey, amber over 85 %, red when full). A tap on the numbers opens the internet's
  „Geschäft“. Under it is one message line over the full width. A message cut after two lines shows an arrow, and a
  tap shows all of it.
- One view at a time in the one page scroll (nothing scrolls inside it):
  - „Übersicht“ shows the Internet, „Draußen“ (the SaaS by name), the places as plain headings with their servers
    as tiles, „+ Server mieten“, and „Zuletzt“ (the last messages; this replaces the Logbuch).
  - A tile shows the name, its kind, CPU/RAM/Disk as text with a thin meter under each (grey, amber/red when
    full; or „hier misst noch nichts“), and its services as plain outlined chips („Shop · 555 Kunden“, „Shop ·
    keine Kunden“, a node with its pods). More than 5 services: the helpers are counted („+ 6 Helfer“).
  - Connections (fifth pass, the user missed the original's cables): an SVG behind the tiles draws plain lines in
    two gutters. Left: the traffic, Internet → „Draußen“ (Cloudflare/Bunny, Hetzner LB, Geo-Routing) or a
    nginx/HAProxy server → every server with a shop, with an arrow into each. Right: shops → PgBouncer/Postgres (or
    Managed PG in „Draußen“), replicas, shops → cache (dashed), Postgres → backup target (dotted), and an attacker's
    SSH line from the Internet straight to his server (red, a dot shows how far he got). Grey while it works, moving
    dots on working traffic and DB lines; red dashed exactly where it stops (a down shop, Cloudflare out, a dead
    LB, a Stromausfall), amber during an Ansturm. A shop that DNS does not point to gets a grey dashed stub without
    arrow, so you see why traffic stays on one server. Working lines paint over broken ones on a shared run.
    The Internet tile names the way in step by step („2221 Kunden → Cloudflare ✕ → Hetzner LB → kein Server ✕“),
    a server's page says its connections in words under the title. A legend under the overview names the kinds on
    screen. With more than 8 servers the lines are grouped: they end at the place's heading, and only the hubs
    (LB, DB, pooler, cache, replicas, backup server; shown first in their place, full width) and tiles with a fix
    get their own line. Wide screen: with a server open, the lines not touching it are dimmed.
  - With up to 8 servers, tiles are full-width rows. With more, they become two columns of small tiles (name, the
    worst value, the main services, helpers counted).
  - A tile with trouble gets a red or amber edge, says what is wrong („Angreifer rät SSH-Passwörter“,
    „Disk 93 %: fast voll“) and carries its fix as a full-width button: one tap. In two columns it spans the row.
  - A tap on a tile opens its page: „‹ Übersicht“, the title and status, „Jetzt“ (red only when something burns,
    otherwise „Jetzt möglich“), the areas as text buttons (count of startable jobs, or „neu“), and the open area's
    jobs. Each job row has its text on the left and a go button on the right (seconds and price; „Danach“ while busy;
    „läuft“, „wartet“, ✓ aktiv, or why not). „Was ist das?“ and the breakdowns stay in their areas.
  - A new game opens on the Keller's page.
- Dock: the lesson card, the incident strip (the worst trouble whose fix is not on screen, what is wrong, and its
  fix; its name opens the page), „Du: …“ with a thin progress line, and „Danach“ (one row per job, ↑ and ✕). A fix
  the admin is already doing says „läuft“ and cannot be tapped again, and the strip skips it.
- First-time lessons: when a lesson begins, its place's page opens and shows only „Jetzt“. Step 2 says the next tap
  and marks the fix on the page and on the tile. The last step opens the page and area its text names, outlines the
  named card, and scrolls it into view above the dock.
- The dock follows a short page instead of sitting at the bottom of the screen (no empty gap above a lesson).
  More than 4 areas: they sit in a 4-column grid (Scale-up: 3 rows instead of 4).
- Wide screens (≥ 860 px): the overview on the left and the page on the right, each scrolling by itself. The dock is
  in one row.
- Hover only in `@media (hover: hover)`. Reduced motion turns off the pulse on the marked fix, the shake, the
  transitions of the load and progress lines and the moving dots on the connections (the lines stay).

Measured at 390 × 844 for day 1, a server's jobs, a lesson, Scale-up with a server, and 22 servers (rack room → list):
- boxes scrolling inside the page: 0 → 0;
- smallest text: 13 → 13 px;
- smallest target: 44 → 44 px;
- taps from a broken server to its fix: 1 → 1;
- distinct colours on screen (CSS, plus the canvas before): 15/14/18/18/17 + canvas → 9/8/11/10/11;
- visible tap targets: 11/8/7/17/9 → 11/6/4/16/14 (late game shows more servers per screen).

Connections pass, same 5 states (list → list with connections): boxes scrolling inside 0 → 0; smallest text 13 →
13 px (the SVG has no text); smallest target 44 → 44 px; taps to a fix 1 → 1; visible tap targets 11/6/4/16/14 →
10/6/4/16/11; distinct colours 9/8/11/10/11 → 9/8/11/10/12. Gap above the lesson card 217 → 37 px; Scale-up areas
4 rows (200 px) → 3 rows (156 px).

UX pass (played a new game, Scale-up and 22 servers at phone size; fixes worst first):
- ✕/„Weiter“ sat right of the message line and read as „close this message“: a tap left the game, after Startup it
  went on to the Auflösung. It now sits in the row of numbers. The numbers keep their width; only the €/min line is
  cut when a high tempo („· 2×“) makes the row too narrow (390 px with „Weiter“ fits).
- „Du: Neustarten“ and „Danach: 1. Neustarten“ did not say where. They now name the server („Neustarten · ash-3“).
- Tiles said „CPU ? RAM ? Disk ?“ without a reason, e.g. on every server once the Prometheus server died. A running
  server's tile now says why: „Werte ?: hier misst nichts“ or „Werte ?: Prometheus (hel-1) antwortet nicht“.
- The message line lagged behind the tiles („fsn-3 down“ after fsn-3 was back up): the next message comes after
  2.6 s, after 1.6 s when more wait (was 3.2/2.2 s). All of them stay under „Zuletzt“.
- The legend of the lines stood under the whole overview where nobody saw it; it now stands under „Draußen“, where
  the lines start. Lines are 2.5 px (was 2).
- Texts said „auf der Karte“; the screen is called „Übersicht“. The attacker lesson names his red line, the CVE
  lesson the word the tile shows („Sicherheitslücke“, not „CVE“).
Measured at 390 × 844 (same states): boxes scrolling inside 0 → 0; smallest text 13 → 13 px; smallest target 44 →
44 px; taps from a broken server to its fix 1 → 1; width of the message line 332 px (✕) or about 290 px („Weiter“) → 390 px.

e2e: tiles are tapped by `up-srv-<name>` (the spec goes back to „Übersicht“ first), areas are tabs in `up-tabs`,
and `up-back` returns to the overview. There is no `up-canvas` any more; the spec checks a traffic line
(`.up-wires path.k-t`) and „DNS → keller“ on `up-net`. The leak lesson checks the marked fix on
the tile from the overview.
