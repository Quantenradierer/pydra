/**
 * Door RS "Router-Schalter": a near line-by-line port of prototypes/router/index.html (its <script>).
 *
 * Three days: memo → shift → summary, then an end screen. Day 1 is the reworked "living houses" deck (tap the window
 * of the receiving device); Days 2 and 3 are the older card-and-stamp shift that runs in real time.
 * Differences to the prototype (see docs/advent-router.md): DOM queries run inside the stage host, ids carry the
 * prefix `rs-`, timers are tracked so `dispose` can stop them, the stage's exit button sits in the top bar (or in the
 * screen's top right corner), `stage.finish()` comes with Day 1's summary and the end screen has a "Weiter".
 */
import type { Stage, StageGame } from '../stage.ts';

type Door = 'A' | 'B' | 'NET';
type Stamp = Door | 'DROP';

interface Dev {
  ip: string;
  ic: string;
  name: string;
  person?: string;
  door: Door;
  unknown?: boolean;
}

interface Packet {
  id: number;
  from: Dev;
  to: Dev;
  via: Door;
  text: string;
  effect: string;
  scam?: boolean;
  story?: boolean;
  fake?: boolean;
  bot?: boolean;
}

interface Extra {
  via?: Door;
  scam?: boolean;
  story?: boolean;
  fake?: boolean;
  bot?: boolean;
}

/** A Day-1 card. */
interface Card1 {
  f: string;
  t: string;
  text: string;
  ok: string | (() => string);
  bad: string;
  secret?: number;
  show?: number;
  hint?: number;
  item?: string;
  arrive?: 'rosa' | 'box';
}

/** The packet on the desk on Day 1. */
interface Cur1 {
  from: Dev;
  to: Dev;
  toK: string;
  text: string;
  ok: string;
  bad: string;
  x: Card1;
  want: Door;
}

interface Stats {
  ok: number;
  wrong: number;
  dropped: number;
  lost: number;
}

interface State {
  day: number;
  t: number;
  queue: Packet[];
  busy: boolean;
  fails: string[];
  stats: Stats;
  raf?: number;
  // Days 2 and 3
  nextAt?: number;
  storyIdx?: number;
  burstIdx?: number;
  burstLeft?: number;
  burstNext?: number;
  fakeThrough?: boolean;
  last?: number;
  slipT?: number;
  // Day 1
  dupSeen?: boolean;
  hidSeen?: boolean;
  items?: Record<string, boolean>;
  idx?: number;
  streak?: number;
  sus?: number;
  deck?: Card1[];
  d1?: Cur1;
  t0?: number;
}

type StoryText = string | ((s: State) => string);
type StoryRow = [number, string, string, StoryText, Extra?];
type TrafficRow = [string, string, string, string];

interface Hooks {
  __speed?: number;
  __game?: unknown;
}

export function startGame(stage: Stage): StageGame {
  const app = document.createElement('div');
  app.className = 'rs-app';
  stage.host.appendChild(app);
  const $ = (s: string) => app.querySelector(s) as HTMLElement;
  const RM = stage.reducedMotion;
  const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!;
  const hooks = window as unknown as Hooks;

  // Port: every timer goes through here so that dispose() can stop it.
  const timers = new Set<number>();
  const later = (fn: () => void, ms: number): number => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  };
  const cancel = (id: number | undefined) => {
    if (id === undefined) return;
    clearTimeout(id);
    timers.delete(id);
  };
  let paused = false;

  // Port: the stage's exit button sits in the top bar; screens without one get it in their top right corner.
  const placeExit = () => {
    const right = app.querySelector('.rs-right');
    if (right) right.appendChild(stage.exitButton);
    else app.appendChild(stage.exitButton);
  };

  // ---------- world ----------
  // door: A = Wohnhaus, B = Büro, NET = Internet
  const DEV: Record<string, Dev> = {
    oma: { ip: '192.168.1.5', ic: '👵', name: 'Omas Tablet', person: 'Oma', door: 'A' },
    lena: { ip: '192.168.1.7', ic: '👧', name: 'Lenas Handy', person: 'Lena', door: 'A' },
    fridge: { ip: '192.168.1.9', ic: '🧊', name: 'Kühlschrank', door: 'A' },
    tv: { ip: '192.168.1.2', ic: '📺', name: 'Fernseher', door: 'A' },
    papa: { ip: '192.168.2.3', ic: '💻', name: 'Papas Laptop', person: 'Papa', door: 'B' },
    kim: { ip: '192.168.2.5', ic: '🖥️', name: 'Kims PC', person: 'Kim', door: 'B' },
    printer: { ip: '192.168.2.8', ic: '🖨️', name: 'Drucker', door: 'B' },
    // public
    rosa: { ip: '84.152.33.10', ic: '👩', name: 'Tante Rosa', door: 'NET' },
    video: { ip: '142.250.185.78', ic: '🎬', name: 'Videoportal', door: 'NET' },
    wetter: { ip: '151.101.66.49', ic: '⛅', name: 'Wetterdienst', door: 'NET' },
    markt: { ip: '185.15.58.224', ic: '🛒', name: 'Supermarkt', door: 'NET' },
    schule: { ip: '194.25.0.68', ic: '🏫', name: 'Schule', door: 'NET' },
    such: { ip: '216.58.206.4', ic: '🔍', name: 'Suchmaschine', door: 'NET' },
    chat: { ip: '157.240.20.35', ic: '💬', name: 'Chat-App', door: 'NET' },
    bot: { ip: '45.155.205.233', ic: '❓', name: 'unbekannt', door: 'NET', unknown: true },
  };
  const dev = (k: string) => DEV[k]!;
  const LOCAL_A = ['oma', 'lena', 'fridge', 'tv'],
    LOCAL_B = ['papa', 'kim', 'printer'];
  const DOOR_NAME: Record<Stamp, string> = { A: 'Wohnhaus', B: 'Büro', NET: 'Internet', DROP: 'Verwerfen' };
  const DOOR_IC: Record<Door, string> = { A: '🏠', B: '🏢', NET: '🌐' };
  const DOOR_VAR: Record<Stamp, string> = { A: '--a', B: '--b', NET: '--net', DROP: '--drop' };

  const DAYS: Record<number, { len: number; start: number; end: number; from: number }> = {
    1: { len: 75, start: 3.0, end: 1.9, from: 17 * 60 },
    2: { len: 80, start: 3.2, end: 2.2, from: 18 * 60 },
    3: { len: 80, start: 3.2, end: 2.2, from: 19 * 60 },
  };
  const BEDTIME = 20 * 60;
  const MAXQ = 5;

  const clockMin = () => DAYS[S!.day]!.from + Math.floor((S!.t / DAYS[S!.day]!.len) * 120);
  const fmt = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;

  // ordinary traffic: [from, to, text, effect]
  const TRAFFIC: TrafficRow[] = [
    ['oma', 'rosa', 'Videoanruf: „Hallo Rosa!“', 'Omas Videoanruf mit Tante Rosa ruckelt.'],
    ['rosa', 'oma', 'Videoanruf: „Hallo Ilse!“', 'Omas Videoanruf mit Tante Rosa ruckelt.'],
    ['schule', 'lena', 'Hausaufgabe: Mathe S. 42', 'Lena verpasst ihre Hausaufgabe.'],
    ['video', 'lena', 'Video: Katzen-Tricks, Bild 812', 'Lenas Video bleibt hängen.'],
    ['video', 'tv', 'Film, Minute 47', 'Der Film im Wohnzimmer bleibt stehen.'],
    ['wetter', 'tv', 'Wetter: morgen Sonne', 'Im Fernseher fehlt das Wetter.'],
    ['fridge', 'markt', 'Milch ist alle. Bitte liefern.', 'Morgen gibt es keine Milch.'],
    ['markt', 'fridge', 'Lieferung kommt um 9 Uhr.', 'Der Kühlschrank weiß nichts von der Lieferung.'],
    ['papa', 'kim', 'Bericht.pdf, Teil 2', 'Kim wartet auf den Bericht.'],
    ['kim', 'printer', 'Druckauftrag: 3 Seiten', 'Der Drucker druckt nichts.'],
    ['printer', 'kim', 'Papier ist alle!', 'Kim merkt nicht, dass Papier fehlt.'],
    ['kim', 'papa', 'Mittagessen morgen um 12?', 'Papa verpasst Kims Frage.'],
    ['papa', 'such', 'Suche: Zug nach Hamburg', 'Papas Suche lädt nicht.'],
    ['such', 'kim', 'Ergebnis: 12 Treffer', 'Kims Suche lädt nicht.'],
    ['lena', 'papa', 'Papa, wann kommst du heim?', 'Papa liest Lenas Frage nicht.'],
    ['papa', 'lena', 'Bin bald da.', 'Lena wartet umsonst auf Antwort.'],
    ['oma', 'lena', 'Hast du schon gegessen, Schatz?', 'Oma wartet auf Antwort.'],
    ['lena', 'oma', 'Ja, Nudeln!', 'Oma wartet auf Antwort.'],
    ['tv', 'video', 'Film weiter abspielen', 'Der Film im Wohnzimmer bleibt stehen.'],
    ['papa', 'printer', 'Druckauftrag: Fahrkarte', 'Papas Fahrkarte wird nicht gedruckt.'],
    ['oma', 'wetter', 'Wetter für Samstag?', 'Oma weiß nicht, ob es regnet.'],
    ['kim', 'markt', 'Bestellung: Kaffee, 2 Packungen', 'Im Büro gibt es morgen keinen Kaffee.'],
    ['lena', 'schule', 'Hausaufgabe abgeben: Mathe', 'Lenas Hausaufgabe kommt nicht in der Schule an.'],
    ['papa', 'video', 'Video: Kuchen backen', 'Papas Video bleibt hängen.'],
  ];
  const LENA_NET: TrafficRow[] = [
    ['lena', 'chat', 'Mia, bist du noch wach?', 'Mia bekommt Lenas Nachricht nicht.'],
    ['lena', 'video', 'Video: Tanz-Challenge', 'Lenas Video bleibt hängen.'],
    ['lena', 'chat', 'Hast du die Hausaufgabe?', 'Mia bekommt Lenas Nachricht nicht.'],
    ['lena', 'video', 'Video: noch eins …', 'Lenas Video bleibt hängen.'],
  ];
  const SCAM = ['Schatz, mein Handy ist kaputt. Schick mir 200 Euro!', 'Neue Nummer! Bitte schnell Geld überweisen.', 'Hilfe, ich brauche dringend 300 Euro!', 'Hallo! Hast du kurz Zeit?', 'Wie geht es dir? Melde dich mal.', 'Kannst du mir einen Gefallen tun?'];

  // story: [time, from, to, text]  (text may be fn of state)  extra flags
  const STORY: Record<number, StoryRow[]> = {
    1: [
      [3, 'lena', 'papa', 'Oma wird Samstag 80! Machen wir eine Überraschung?'],
      [13, 'papa', 'lena', 'Ja! Ich frage Kim nach Lichterketten.'],
      [24, 'papa', 'kim', 'Kim, hast du Lichterketten für Samstag?'],
      [35, 'kim', 'papa', 'Drei Stück! Ich bringe sie mit.'],
      [46, 'lena', 'markt', 'Bestellung: 80 Luftballons, bunt.'],
      [57, 'lena', 'papa', 'Pssst! Oma darf nichts merken.'],
      [67, 'oma', 'lena', 'Warum flüstert ihr eigentlich alle?'],
    ],
    2: [
      [3, 'oma', 'lena', 'Kommst du Samstag zum Kaffee, Schatz?'],
      [12, 'lena', 'oma', 'Klar, Oma! Um 15 Uhr.'],
      [19, 'oma', 'lena', 'Schatz, mein Handy ist kaputt. Schick mir 200 Euro!', { fake: true }],
      [36, 'lena', 'papa', 'Oma will Geld? Sie hat doch ein Tablet …'],
      [47, 'papa', 'lena', (s) => (s.fakeThrough ? 'Das war nicht Oma! Bloß nichts überweisen!' : 'Komisch. Oma sagt, sie hat nichts geschrieben.')],
      [57, 'kim', 'papa', 'Die Ballons sind bei mir im Keller.'],
      [68, 'papa', 'kim', 'Super. Den Kuchen backe ich morgen.'],
    ],
    3: [
      [3, 'papa', 'lena', 'Der Apfelkuchen ist im Ofen!'],
      [13, 'lena', 'chat', 'Mia, Samstag ist Omas Party!'],
      [25, 'oma', 'lena', 'Hier riecht es nach Apfel. Komisch …'],
      [45, 'lena', 'video', 'Video: Ballons knoten lernen'],
      [55, 'papa', 'lena', 'Handy weg, Lena! Morgen ist der große Tag.'],
      [64, 'lena', 'papa', 'Gute Nacht, Papa.'],
      [72, 'oma', 'lena', 'Gute Nacht, Schatz. Ich ahne nichts. ;-)'],
    ],
  };
  // chatty fridge bursts: [time, count]
  const BURSTS: Record<number, [number, number][]> = {
    1: [],
    2: [
      [27, 4],
      [58, 5],
    ],
    3: [[33, 3]],
  };

  // ---------- rules ----------
  function local(ip: string) {
    return ip.startsWith('192.168.');
  }
  function routeOf(ip: string): Door {
    if (ip.startsWith('192.168.1.')) return 'A';
    if (ip.startsWith('192.168.2.')) return 'B';
    return 'NET';
  }
  function why(p: Packet, day: number, min: number): { want: Stamp; reason: string } {
    // returns {want, reason}
    if (day >= 2) {
      if (local(p.from.ip) && p.via === 'NET') return { want: 'DROP', reason: 'fake' };
      if (p.from === DEV.fridge && p.to.unknown) return { want: 'DROP', reason: 'bot' };
    }
    if (day >= 3 && p.from === DEV.lena && routeOf(p.to.ip) === 'NET' && min >= BEDTIME) return { want: 'DROP', reason: 'bed' };
    return { want: routeOf(p.to.ip), reason: 'route' };
  }

  let S: State | null = null,
    seq = 0;

  function packet(fromK: string, toK: string, text: string, effect: string, extra?: Extra): Packet {
    const from = dev(fromK),
      to = dev(toK);
    return Object.assign({ id: ++seq, from, to, via: from.door, text, effect }, extra || {});
  }
  function makePacket(day: number): Packet {
    const r = Math.random();
    if (day >= 2 && r < 0.17) {
      const victim = pick(['lena', 'papa', 'kim', 'lena']);
      const as = pick(['oma', 'oma', 'lena', 'papa'].filter((k) => k !== victim));
      return packet(as, victim, pick(SCAM), '', { via: 'NET', scam: true });
    }
    if (day >= 3 && r < (clockMin() >= BEDTIME - 10 ? 0.6 : 0.42)) {
      // bedtime traffic: Lena on her phone, mostly to Internet
      if (Math.random() < 0.82) {
        const t = pick(LENA_NET);
        return packet(...t);
      }
      const t = pick(TRAFFIC.filter((t) => t[0] === 'lena'));
      return packet(...t);
    }
    const t = pick(TRAFFIC.filter((t) => !(day >= 3 && t[0] === 'lena')));
    return packet(...t);
  }
  function makeStory(_day: number, s: StoryRow): Packet {
    const [, f, t, text, extra] = s;
    const txt = typeof text === 'function' ? text(S!) : text;
    const p = packet(f, t, txt, '', Object.assign({ story: true }, extra || {}));
    if (p.fake) {
      p.via = 'NET';
      p.scam = true;
    }
    const who = p.to.person || p.to.name;
    p.effect = `${who} bekommt die Nachricht von ${p.from.person || p.from.name} nicht.`;
    return p;
  }
  function makeBot() {
    return packet('fridge', 'bot', `Daten-Paket ${rnd(1000, 9999)} ${pick(['AAAA', 'BBBB', 'XXXX', '####'])}`, '', { bot: true });
  }

  // ---------- screens ----------
  function screen(html: string) {
    stopLoop();
    app.innerHTML = `<div class="screen">${html}</div>`;
    placeExit();
  }

  function startScreen() {
    screen(`<h1>Router-Schalter</h1>
    <p>Du bist der Router im Haus: Schau, für wen jedes Datenpaket ist, und schick es durch die richtige Tür.</p>
    <button class="big" id="rs-go">Schicht beginnen</button>`);
    $('#rs-go').onclick = () => memo(1);
  }
  const MEMOS: Record<number, string[]> = {
    1: [
      'Jedes Paket hat eine <b>Adresse</b> aus 4 Zahlen:<div class="addr"><span class="seg n"><b>192.168</b><i>Netz</i></span><span class="dot">.</span><span class="seg h"><b>2</b><i>Haus</i></span><span class="dot">.</span><span class="seg g"><b>7</b><i>Gerät</i></span></div>',
      'Netz <b>192.168</b> heißt: bei uns. Dann zeigt die <b>Haus</b>-Zahl das Haus und die letzte Zahl das <b>Gerät</b>.',
      'Anderes Netz? Dann ab ins <b>Internet</b>.',
      'Psst: Die Familie plant heimlich Omas 80. Geburtstag.',
    ],
    2: [
      'Neuer Stempel: <span class="door dX">Verwerfen</span>.',
      '<b>Falsche Oma:</b> Ein Paket sagt „Von: Omas Tablet“, kam aber durch die Tür <b>Internet</b>? Oma sitzt im Wohnhaus. Das ist ein Betrüger → Verwerfen.',
      '<b>Kühlschrank:</b> Er wurde gehackt und schickt viele Pakete an eine <b>unbekannte</b> Adresse → Verwerfen. Zum Supermarkt darf er weiter.',
    ],
    3: [
      'Die Uhr oben läuft durch den Abend.',
      '<b>Ab 20:00 Uhr</b> darf Lenas Handy nicht mehr ins <b>Internet</b> → Verwerfen.',
      'Nachrichten von Lena an Papa oder Oma sind weiter okay.',
      'Falsche Oma und Kühlschrank gelten weiter.',
    ],
  };
  function memo(day: number) {
    screen(`<h1>Tag ${day}</h1>
    <div class="memo"><h2>Notiz vom Netzbetrieb</h2><ul>${MEMOS[day]!.map((i) => `<li>${i}</li>`).join('')}</ul></div>
    <button class="big" id="rs-go">Schalter öffnen</button>`);
    $('#rs-go').onclick = () => (day === 1 ? startDay1() : startDay(day));
  }
  function summary() {
    const d = S!.day,
      st = S!.stats;
    const verdict = st.wrong === 0 && st.lost === 0 ? 'Fehlerfrei. Der Netzbetrieb ist begeistert.' : st.wrong <= 5 ? 'Gute Schicht. Ein paar Pakete gingen daneben.' : 'Holprige Schicht. Morgen wird es besser.';
    const fails = [...new Set(S!.fails)].slice(0, 3);
    screen(`<h1>Feierabend, Tag ${d}</h1>
    <div class="stats">
      <span>Zugestellt</span><b>${st.ok}</b>
      ${d >= 2 ? `<span>Richtig verworfen</span><b>${st.dropped}</b>` : ''}
      <span>${d === 1 ? 'Falsch zugestellt' : 'Falsch gestempelt'}</span><b>${st.wrong}</b>
      ${d >= 2 ? `<span>Puffer voll, verloren</span><b>${st.lost}</b>` : ''}
    </div>
    ${d === 1 && S!.items ? partyHtml() : ''}
    ${fails.length ? `<ul class="fails">${fails.map((f) => `<li>${f}</li>`).join('')}</ul>` : ''}
    <p>${verdict}</p>
    <button class="big" id="rs-go">${d < 3 ? `Weiter zu Tag ${d + 1}` : 'Weiter'}</button>`);
    $('#rs-go').onclick = () => (d < 3 ? memo(d + 1) : endScreen());
    // Port: Day 1 done is the door's goal; Days 2 and 3 are play-on.
    stage.finish();
  }
  function endScreen() {
    screen(`<h1>Samstag, 15 Uhr</h1>
    <p>Im Hof hängen Kims Lichterketten, 80 Ballons und Papas Apfelkuchen. Oma tut sehr überrascht.</p>
    <p style="color:var(--muted)">Jede Nachricht dazu ist durch deinen Schalter gegangen.</p>
    <div class="rs-btns"><button class="big" id="rs-go">Nochmal spielen</button></div>`);
    $('#rs-go').onclick = startScreen;
    // Port: the door goes on from the end card.
    const next = stage.nextButton('Weiter');
    next.classList.add('big');
    $('.rs-btns').appendChild(next);
  }

  // ---------- day ----------
  function devRow(k: string) {
    const d = dev(k);
    return `<div class="dev"><span>${d.ic}</span><span>${d.name}</span><span class="mono">.${d.ip.split('.')[3]}</span></div>`;
  }
  function startDay(day: number) {
    S = { day, t: 0, nextAt: 1, queue: [], busy: false, storyIdx: 0, burstIdx: 0, burstLeft: 0, burstNext: 0, fakeThrough: false, fails: [], stats: { ok: 0, wrong: 0, dropped: 0, lost: 0 }, last: performance.now(), slipT: 0 };
    const drop: string[] = [];
    if (day >= 2) drop.push('<b>Falsche Oma:</b> Von Hausgerät, kam durch 🌐 Internet', '<b>Kühlschrank</b> an ❓ unbekannt');
    if (day >= 3) drop.push('<b>Ab 20:00:</b> Lenas Handy → Internet');
    app.innerHTML = `
    <div id="rs-top"><span>Tag ${day}</span><span id="rs-clock" class="mono">--:--</span><span class="rs-right"><span id="rs-score">✓ 0 · ✗ 0</span></span></div>
    <div id="rs-rules">
      <button id="rs-rulesHead"><span>Hausverzeichnis</span><span id="rs-rArrow">▲ zu</span></button>
      <div id="rs-rulesBody">
        <div class="dir">
          <div class="dcol" style="--c:var(--a)"><h3><span>Wohnhaus</span><span class="mono">192.168.1</span></h3>${LOCAL_A.map(devRow).join('')}</div>
          <div class="dcol" style="--c:var(--b)"><h3><span>Büro</span><span class="mono">192.168.2</span></h3>${LOCAL_B.map(devRow).join('')}</div>
        </div>
        <div class="else">Alles andere → <span class="door dN">🌐 Internet</span></div>
        ${drop.length ? `<div class="droprules"><span class="door dX">Verwerfen</span> ${drop.map((x) => `<div>• ${x}</div>`).join('')}</div>` : ''}
      </div>
    </div>
    <div id="rs-desk"><div id="rs-queue"></div><div id="rs-slip"></div><div id="rs-slot"><div class="empty">Warte auf Pakete …</div></div><div id="rs-flash"></div></div>
    <div id="rs-stamps">
      <button class="st A" data-s="A">🏠 Wohnhaus</button>
      <button class="st B" data-s="B">🏢 Büro</button>
      <button class="st NET ${day < 2 ? 'wide' : ''}" data-s="NET">🌐 Internet</button>
      ${day >= 2 ? '<button class="st DROP" data-s="DROP">✖ Verwerfen</button>' : ''}
    </div>`;
    placeExit();
    $('#rs-rulesHead').onclick = () => {
      const r = $('#rs-rules');
      r.classList.toggle('closed');
      $('#rs-rArrow').textContent = r.classList.contains('closed') ? '▼ auf' : '▲ zu';
    };
    app.querySelectorAll<HTMLElement>('.st').forEach((b) => (b.onclick = () => stamp(b.dataset.s as Stamp)));
    updateQueue();
    if (!paused) S.raf = requestAnimationFrame(loop);
  }
  function stopLoop() {
    if (S && S.raf) cancelAnimationFrame(S.raf);
    if (S) S.raf = 0;
  }

  function loop(now: number) {
    const s = S!;
    const dt = Math.min(0.1, (now - s.last!) / 1000);
    s.last = now;
    s.t += dt * (hooks.__speed || 1);
    const D = DAYS[s.day]!;
    const st = STORY[s.day]!;
    while (s.storyIdx! < st.length && s.t >= st[s.storyIdx!]![0]) {
      arrive(makeStory(s.day, st[s.storyIdx!]!));
      s.storyIdx!++;
    }
    const bs = BURSTS[s.day]!;
    if (s.burstIdx! < bs.length && s.t >= bs[s.burstIdx!]![0]) {
      s.burstLeft = bs[s.burstIdx!]![1];
      s.burstNext = s.t;
      s.burstIdx!++;
      s.nextAt = Math.max(s.nextAt!, s.t + bs[s.burstIdx! - 1]![1] * 1.1);
    }
    if (s.burstLeft && s.t >= s.burstNext!) {
      arrive(makeBot());
      s.burstLeft--;
      s.burstNext = s.t + 1.0;
    }
    if (s.t >= s.nextAt! && s.t < D.len - 2) {
      arrive(makePacket(s.day));
      const f = s.t / D.len;
      s.nextAt = s.t + (D.start + (D.end - D.start) * f) * (0.85 + Math.random() * 0.3);
    }
    const m = Math.min(clockMin(), D.from + 120);
    const c = $('#rs-clock');
    c.textContent = fmt(m);
    c.classList.toggle('late', s.day >= 3 && m >= BEDTIME);
    if (s.slipT && now > s.slipT) {
      $('#rs-slip').classList.remove('on');
      s.slipT = 0;
    }
    if (s.t >= D.len) {
      s.raf = 0;
      summary();
      return;
    }
    s.raf = requestAnimationFrame(loop);
  }

  function arrive(p: Packet) {
    const s = S!;
    if (s.queue.length > MAXQ) {
      s.stats.lost++;
      showSlip(`<b>Puffer voll.</b> Ein Paket ging verloren. Schneller stempeln!`, true);
      updateQueue();
      return;
    }
    s.queue.push(p);
    if (s.queue.length === 1 && !s.busy) render();
    updateQueue();
  }
  function updateQueue() {
    if (!$('#rs-queue')) return;
    const n = Math.max(0, S!.queue.length - 1);
    let h = n ? 'Warten: ' : '';
    for (let i = 0; i < MAXQ; i++) h += `<span class="qdot ${i < n && n >= MAXQ - 1 ? 'full' : ''}" style="${i < n ? '' : 'opacity:.12'}"></span>`;
    $('#rs-queue').innerHTML = h;
  }
  function ipHtml(ip: string, cls: string) {
    if (!local(ip)) return `<span class="ip mono ${cls}">${ip}</span>`;
    const p = ip.split('.');
    return `<span class="ip mono ${cls}"><span class="net">${p[0]}.${p[1]}.${p[2]}</span><span class="host">.${p[3]}</span></span>`;
  }
  function addrHtml(ip: string) {
    const q = ip.split('.');
    return `<span class="addr" id="rs-addr"><span class="seg n"><b>${q[0]}.${q[1]}</b><i>Netz</i></span><span class="dot">.</span><span class="seg h"><b>${q[2]}</b><i>Haus</i></span><span class="dot">.</span><span class="seg g"><b>${q[3]}</b><i>Gerät</i></span></span>`;
  }
  function decode(p: Cur1) {
    // after the tap: the labels turn into the reading
    const a = $('#rs-addr');
    if (!a) return;
    const n = a.querySelector('.seg.n') as HTMLElement,
      h = a.querySelector('.seg.h') as HTMLElement,
      g = a.querySelector('.seg.g') as HTMLElement;
    const label = (el: HTMLElement) => el.querySelector('i') as HTMLElement;
    if (p.want === 'NET') {
      a.classList.add('netw');
      n.classList.add('no');
      label(n).textContent = 'nicht 192.168 → Internet';
    } else {
      n.classList.add('ok');
      label(n).textContent = 'bei uns ✓';
      const c = `var(${DOOR_VAR[p.want]})`;
      h.style.setProperty('--c', c);
      g.style.setProperty('--c', c);
      label(h).textContent = DOOR_NAME[p.want];
      label(g).textContent = p.to.person || p.to.name;
    }
    a.classList.add('dec');
  }
  function whoHtml(d: Dev, cls?: string) {
    return `<span class="who ${cls || ''} ${d.unknown ? 'unk' : ''}"><span class="ic">${d.ic}</span>${d.name}</span>`;
  }
  function render() {
    const p = S!.queue[0];
    const slot = $('#rs-slot');
    if (!slot) return;
    if (!p) {
      slot.innerHTML = `<div class="empty">Warte auf Pakete …</div>`;
      return;
    }
    slot.innerHTML = `<div id="rs-card" class="in">
    <div class="no">PAKET #${String(p.id).padStart(3, '0')}</div>
    <div class="row"><span class="lab">An</span>${ipHtml(p.to.ip, 'to')}${whoHtml(p.to, 'to')}</div>
    <div class="row"><span class="lab">Von</span>${ipHtml(p.from.ip, '')}${whoHtml(p.from, '')}</div>
    <div class="row"><span class="lab"></span><span style="font-size:13px;color:var(--muted)">kam durch&nbsp; <span class="via" style="--c:var(${DOOR_VAR[p.via]})">${DOOR_IC[p.via]} ${DOOR_NAME[p.via]}</span></span></div>
    <div class="msg">„${p.text}“</div>
    <div class="stampMark" id="rs-mark"></div>
  </div>`;
  }

  function stamp(s: Stamp) {
    const St = S!;
    if (St.busy || !St.queue.length) return;
    const p = St.queue[0]!,
      min = clockMin(),
      { want, reason } = why(p, St.day, min);
    St.busy = true;
    const card = $('#rs-card'),
      mark = $('#rs-mark');
    mark.textContent = DOOR_NAME[s];
    mark.style.color = getComputedStyle(stage.host).getPropertyValue(DOOR_VAR[s]);
    mark.classList.add('on');
    if (p.fake && s !== 'DROP') St.fakeThrough = true;
    if (s === want) {
      if (s === 'DROP') St.stats.dropped++;
      else St.stats.ok++;
      const f = $('#rs-flash');
      f.classList.add('on');
      later(() => f.classList.remove('on'), 120);
    } else {
      St.stats.wrong++;
      const [msg, short] = explain(p, s, want, reason, min);
      St.fails.push(short);
      showSlip('<b>Netzbetrieb:</b> ' + msg);
    }
    $('#rs-score').textContent = `✓ ${St.stats.ok + St.stats.dropped} · ✗ ${St.stats.wrong}`;
    later(
      () => {
        card.classList.remove('in');
        card.classList.add('out', 'out' + s);
        later(
          () => {
            St.queue.shift();
            St.busy = false;
            render();
            updateQueue();
          },
          RM ? 60 : 250,
        );
      },
      RM ? 120 : 170,
    );
  }

  function explain(p: Packet, got: Stamp, want: Stamp, reason: string, min: number): [string, string] {
    const victim = p.to.person || p.to.name;
    if (reason === 'fake') {
      const c = `Der Betrüger hat ${victim} geschrieben, ${victim === 'Papa' ? 'er' : 'sie'} soll Geld überweisen.`;
      return [`„${p.from.name}“ kam durch die Tür Internet. Das war nicht ${p.from.person || 'das Gerät'}! ${c}`, c];
    }
    if (reason === 'bot') {
      const c = 'Der gehackte Kühlschrank hilft jetzt Hackern, eine Webseite lahmzulegen.';
      return [`Kühlschrank an unbekannt: verwerfen! ${c}`, c];
    }
    if (reason === 'bed') {
      const c = `Lena ist um ${fmt(min)} noch online. Morgen ist sie müde in der Schule.`;
      return [`Nach 20:00 kein Internet für Lenas Handy. ${c}`, c];
    }
    if (got === 'DROP') return [`Das Paket war echt. Folge: ${p.effect}`, p.effect];
    return [`${p.to.name} ist ${want === 'NET' ? 'im Internet' : want === 'A' ? 'im Wohnhaus' : 'im Büro'}, nicht ${got === 'NET' ? 'im Internet' : got === 'A' ? 'im Wohnhaus' : 'im Büro'}. Folge: ${p.effect}`, p.effect];
  }
  function showSlip(html: string, info?: boolean) {
    const sl = $('#rs-slip');
    sl.innerHTML = html;
    sl.classList.toggle('info', !!info);
    sl.classList.add('on');
    S!.slipT = performance.now() + 3400;
  }

  // ---------- Day 1: scripted deck, living houses ----------
  // Each card is delivered to one exact window (device), or to the Internet strip.
  // Lures: "Von" points elsewhere, the same last number in both houses (.5 = Oma AND Kim),
  // 192.0… is not 192.168…, and Tante Rosa moves from the Internet into the Wohnhaus.
  DEV.rosaH = { ip: '192.168.1.4', ic: '👩', name: 'Rosas Handy', person: 'Rosa', door: 'A' };
  DEV.box = { ip: '192.168.2.7', ic: '🔊', name: 'Musikbox', door: 'B' };
  DEV.ballon = { ip: '192.0.78.24', ic: '🎈', name: 'Ballonladen', door: 'NET' };
  const D1_A = ['oma', 'lena', 'tv'],
    D1_B = ['papa', 'kim', 'printer'];
  const ITEMS = ['💡', '✉️', '🎵', '🍰', '🎈'];
  const ITEM_NAME: Record<string, string> = { '💡': 'Lichterketten', '✉️': 'Einladungen', '🎵': 'Musik', '🍰': 'Apfelkuchen', '🎈': 'Ballons' };
  const D1_STORY: Record<string, Card1> = {
    start: { f: 'lena', t: 'papa', text: 'Oma wird Samstag 80! Machen wir eine Überraschung?', ok: 'Ja! Aber pssst! 🤫', bad: 'Papa erfährt nichts von der Party.', secret: 1, show: 1, hint: 1 },
    licht: { f: 'papa', t: 'kim', text: 'Hast du Lichterketten für Samstag?', ok: 'Drei Stück! 💡', bad: 'Kim erfährt nichts von den Lichterketten.', secret: 1, item: '💡' },
    karten: { f: 'kim', t: 'printer', text: 'Drucken: 20 Einladungen 🎂', ok: 'Rrrrt … 20 Einladungen!', bad: 'Die Einladungen werden nicht gedruckt.', secret: 1, item: '✉️' },
    mia: { f: 'lena', t: 'chat', text: 'Mia! Oma ahnt nichts. 😄', ok: 'Haha! Ich halte dicht. 🤐', bad: 'Mia bekommt Lenas Nachricht nicht.', secret: 1 },
    rosa: { f: 'rosa', t: 'oma', text: 'Ilse, ich komme heute vorbei! 🚗', ok: 'Wie schön! Ich koche Tee. ☕', bad: 'Oma weiß nicht, dass Rosa kommt.', arrive: 'rosa' },
    ablenk: { f: 'lena', t: 'rosaH', text: 'Tante Rosa, lenkst du Oma am Samstag ab?', ok: 'Klar! Ich zeige ihr Urlaubsfotos. 📷', bad: 'Rosa weiß nichts von ihrer Aufgabe.', secret: 1 },
    box: { f: 'kim', t: 'papa', text: 'Ich bringe meine Musikbox mit! 🔊', ok: 'Super! Stell sie ins Büro.', bad: 'Papa weiß nichts von der Musikbox.', secret: 1, arrive: 'box' },
    kuchen: { f: 'papa', t: 'lena', text: 'Ich backe einen Kuchen. Apfel oder Schoko?', ok: 'Apfel! Omas Liebling. 🍎', bad: 'Papa weiß nicht, welchen Kuchen.', secret: 1, item: '🍰' },
    lied: { f: 'lena', t: 'box', text: 'Spiel mal Omas Lieblingslied! 🎵', ok: '🎵 Tanze mit mir in den Morgen …', bad: 'Die Musikbox kennt Omas Lied nicht.', secret: 1, item: '🎵' },
    ballon: { f: 'lena', t: 'ballon', text: 'Bestellung: 80 Luftballons, bunt', ok: '80 Ballons kommen Samstag! 🎈', bad: 'Die Ballons werden nie bestellt.', secret: 1, item: '🎈' },
    sahne: { f: 'papa', t: 'rosaH', text: 'Bringst du Samstag Sahne mit? Für den Kuchen!', ok: 'Mach ich! Pssst. 🤫', bad: 'Rosa weiß nichts von der Sahne.', secret: 1 },
    ende: { f: 'oma', t: 'lena', text: 'Warum flüstert ihr eigentlich alle?', ok: () => (S!.sus ? 'Ähm … wir flüstern doch gar nicht! 😬' : 'Ähm … nur so! 😅'), bad: 'Lena bekommt Omas Frage nicht.' },
  };
  const IS_STORY = (c: Card1) => Object.values(D1_STORY).includes(c);
  const D1_FIXED2: Card1 = { f: 'schule', t: 'lena', text: 'Hausaufgabe: Mathe, Seite 42', ok: 'Och nö. 😩', bad: 'Lena verpasst ihre Hausaufgabe.', show: 1, hint: 2 };
  const D1_FIXED3: Card1 = { f: 'oma', t: 'wetter', text: 'Regnet es am Samstag?', ok: 'Nein. Sonne! ☀️', bad: 'Oma weiß nicht, ob es regnet.', show: 1, hint: 3 };
  // fillers: the text never names the receiver; several point somewhere else on purpose
  const D1_FILL: Card1[] = [
    { f: 'printer', t: 'kim', text: 'Papier ist alle!', ok: 'Schon wieder? 🙄', bad: 'Kim merkt nicht, dass Papier fehlt.' },
    { f: 'papa', t: 'kim', text: 'Druckst du mir das bitte aus?', ok: 'Klar, mach ich! 🖨️', bad: 'Papas Blatt wird nicht gedruckt.' },
    { f: 'video', t: 'lena', text: 'Film: Der kleine Drache, Teil 2', ok: 'Psst, nur kurz! 🐉', bad: 'Lenas Film bleibt hängen.' },
    { f: 'lena', t: 'oma', text: 'Was läuft gerade im Fernsehen?', ok: 'Ein Krimi! Spannend. 🕵️', bad: 'Oma wartet auf Antwort.' },
    { f: 'schule', t: 'papa', text: 'Lena war heute sehr fleißig.', ok: 'Schön! 😊', bad: 'Papa erfährt nichts vom Lob.' },
    { f: 'wetter', t: 'papa', text: 'Samstag: Sonne, 22 Grad', ok: 'Party im Garten! ☀️', bad: 'Papa plant die Party im Regen.' },
    { f: 'papa', t: 'such', text: 'Suche: Kuchen backen ohne Ärger', ok: '12 Treffer! 🔍', bad: 'Papas Suche lädt nicht.' },
    { f: 'tv', t: 'video', text: 'Nächster Film, bitte.', ok: 'Kommt sofort! 🎬', bad: 'Der Fernseher bleibt schwarz.' },
    { f: 'kim', t: 'tv', text: 'Oma, schau mal: Kanal 3! 📺', ok: 'Läuft! Oma schaut zu.', bad: 'Der Fernseher bleibt schwarz.' },
    { f: 'such', t: 'kim', text: 'Ergebnis: 12 Treffer', ok: 'Danke! 🔍', bad: 'Kims Suche lädt nicht.' },
    { f: 'lena', t: 'video', text: 'Video: Katzen-Tricks', ok: 'Läuft! 🐱', bad: 'Lenas Video bleibt hängen.' },
  ];
  const D1_WRONG: Record<string, string> = {
    oma: 'Hä? Das ist nicht für mich.',
    lena: 'Ist nicht für mich. 🤔',
    tv: 'Steht jetzt groß im Fernseher. 📺',
    papa: 'Das ist nicht für mich.',
    kim: 'Falscher Tisch!',
    printer: 'Rrrrt … druckt es einfach aus. 🖨️',
    rosaH: 'Für mich? Nein. 🤷',
    box: 'Ich lese es laut vor! 🔊',
  };
  const D1_LEAK: Record<string, string> = {
    // a secret lands where Oma can see it
    oma: 'Eine Überraschung? Für wen denn?',
    tv: '📺 Steht groß im Fernseher. Oma schaut hin!',
  };
  const OMA_FACE = ['👵', '🤨', '🧐', '😲'];
  const OMA_TXT = ['ahnt nichts', 'wundert sich', 'wird neugierig', 'ahnt etwas!'];
  const PLACE: Record<Door, string> = { A: 'im Wohnhaus', B: 'im Büro', NET: 'im Internet' };
  const HOUSE: Record<string, string> = { A: 'das Wohnhaus', B: 'das Büro' };
  const shuffle = <T>(a: readonly T[]): T[] => {
    const r = a.slice();
    for (let i = r.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [r[i], r[j]] = [r[j]!, r[i]!];
    }
    return r;
  };

  function buildDeck1(): Card1[] {
    // pick fillers so that both houses and the Internet all show up
    let f: Card1[];
    do {
      f = shuffle(D1_FILL).slice(0, 5);
    } while (new Set(f.map((c) => routeOf(dev(c.t).ip))).size < 3 || f.filter((c) => c.t === 'kim').length > 1);
    const s = D1_STORY;
    return [s.start!, D1_FIXED2, D1_FIXED3, s.licht!, f[0]!, s.karten!, f[1]!, s.mia!, s.rosa!, s.ablenk!, f[2]!, s.box!, s.kuchen!, s.lied!, f[3]!, s.ballon!, s.sahne!, f[4]!, s.ende!];
  }

  function win(k: string, extra?: string) {
    const d = dev(k);
    return `<button class="win ${extra || ''}" id="rs-w-${k}" data-k="${k}" data-s="${d.door}"><span class="e">${k === 'oma' ? '<span id="rs-omaFace">👵</span>' : d.ic}<b class="mono">.${d.ip.split('.')[3]}</b></span><small>${d.person || d.name}</small></button>`;
  }
  const FREE = '<div class="win free">frei</div>';
  function startDay1() {
    stopLoop();
    S = { day: 1, dupSeen: false, hidSeen: false, t: 0, queue: [], busy: false, fails: [], stats: { ok: 0, wrong: 0, dropped: 0, lost: 0 }, items: {}, idx: 0, streak: 0, sus: 0, deck: buildDeck1() };
    app.innerHTML = `<div id="rs-d1">
    <div id="rs-top"><span>Tag 1</span><span id="rs-clock" class="mono">17:00</span><span class="rs-right"><span id="rs-score">✓ 0</span></span></div>
    <div id="rs-d1desk"><div id="rs-d1slip"></div>
      <div id="rs-board"><span class="lb">Party:</span>${ITEMS.map((i) => `<span class="it" data-i="${i}">${i}</span>`).join('')}<span id="rs-oma"><span class="f">👵</span><span id="rs-omaT">${OMA_TXT[0]}</span></span></div>
      <div id="rs-chat"><div class="hd">🎂 GEHEIMER PARTY-CHAT <span>· Oma darf nichts sehen!</span></div></div><div id="rs-d1slot"></div></div>
    <div id="rs-world">
      <div class="bld" data-s="A" style="--c:var(--a)"><div class="sign"><span>🏠 Wohnhaus</span><span class="mono">192.168.<b>1</b></span></div><div class="wins" id="rs-winsA">${D1_A.map((k) => win(k)).join('')}${FREE}</div></div>
      <div class="bld" data-s="B" style="--c:var(--b)"><div class="sign"><span>🏢 Büro</span><span class="mono">192.168.<b>2</b></span></div><div class="wins" id="rs-winsB">${D1_B.map((k) => win(k)).join('')}${FREE}</div></div>
      <button class="bld net" data-s="NET" style="--c:var(--net)"><div class="sign"><span>🌐 Internet</span></div><span class="else1">Netz nicht 192.168</span><span class="far" id="rs-far">👩🛒🎬🔍</span></button>
    </div></div>`;
    placeExit();
    bind1();
    S.t0 = performance.now();
    next1();
  }
  function bind1() {
    app.querySelectorAll<HTMLElement>('#rs-world .win:not(.free)').forEach((b) => (b.onclick = () => stamp1(b.dataset.s as Door, b.dataset.k!)));
    $('#rs-world .bld.net').onclick = () => stamp1('NET', null);
  }
  function cur1() {
    return S && S.day === 1 && S.d1 ? S.d1 : null;
  }
  function next1() {
    const s = S!;
    const deck = s.deck!;
    if (s.idx! >= deck.length) {
      s.t = (performance.now() - s.t0!) / 1000;
      later(summary, 1400);
      return;
    }
    const c = deck[s.idx!]!;
    s.d1 = { from: dev(c.f), to: dev(c.t), toK: c.t, text: c.text, ok: typeof c.ok === 'function' ? c.ok() : c.ok, bad: c.bad, x: c, want: routeOf(dev(c.t).ip) };
    s.idx!++;
    $('#rs-clock').textContent = fmt(17 * 60 + Math.round(((s.idx! - 1) * 120) / deck.length));
    const p = s.d1,
      hidden = !c.show,
      story = IS_STORY(c);
    const hints: string[] = [];
    if (c.hint === 1) hints.push('👇 Haus 2 ist das Büro, Gerät 3 ist Papa. Tippe auf Papa!');
    if (c.hint === 2) hints.push('👇 Haus 1 ist das Wohnhaus. Welches Gerät hat die 7?');
    if (c.hint === 3) hints.push('👇 Das Netz ist nicht 192.168? Dann ab ins Internet.');
    if (hidden && !s.hidSeen) {
      s.hidSeen = true;
      hints.push('Ab jetzt ist der Name verdeckt. Lies die Adresse!');
    }
    const hostN = p.to.ip.split('.')[3];
    if (
      hidden &&
      !s.dupSeen &&
      p.want !== 'NET' &&
      app.querySelectorAll(`#rs-world .win b`).length &&
      [...app.querySelectorAll('#rs-world .win .e b')].filter((b) => b.textContent === '.' + hostN).length > 1
    ) {
      s.dupSeen = true;
      hints.push(`⚠️ Gerät ${hostN} gibt es in beiden Häusern. Schau auf die Haus-Zahl!`);
    }
    $('#rs-d1slot').innerHTML = `<div class="pc in ${story ? 'story' : ''}" id="rs-pc">
    <div class="hd"><span>PAKET ${s.idx} / ${deck.length}</span>${story ? '<span class="tag">🎂 Geheim: Omas Party</span>' : ''}</div>
    <div class="an"><span class="lab">An</span>${addrHtml(p.to.ip)}</div>
    <div class="rcpt ${hidden ? 'q' : ''}" id="rs-rcpt">${hidden ? '<span>?</span>&nbsp;Wer ist das?' : `${p.to.ic} ${p.to.name}`}</div>
    <div class="txt">„${p.text}“</div>
    <div class="from">Von ${p.from.ic} ${p.from.person || p.from.name}</div>
    ${hints.map((h) => `<div class="hint">${h}</div>`).join('')}
  </div>`;
    app.querySelectorAll('#rs-world .pulse, #rs-world .right').forEach((b) => b.classList.remove('pulse', 'right'));
    if (c.hint === 1) $('#rs-w-' + p.toK).classList.add('pulse');
    s.busy = false;
  }
  let bubbleT: number | undefined;
  function bubble(door: Door, html: string, bad: boolean, winK: string | null) {
    const b = $(`#rs-world .bld[data-s="${door}"]`);
    app.querySelectorAll('#rs-world .bub').forEach((x) => x.remove());
    app.querySelectorAll('.win.lit').forEach((w) => w.classList.remove('lit'));
    const el = document.createElement('div');
    el.className = 'bub' + (bad ? ' bad' : '');
    el.innerHTML = html;
    b.appendChild(el);
    if (winK && $('#rs-w-' + winK)) $('#rs-w-' + winK).classList.add('lit');
    cancel(bubbleT);
    bubbleT = later(
      () => {
        el.remove();
        if (winK && $('#rs-w-' + winK)) $('#rs-w-' + winK).classList.remove('lit');
      },
      bad ? 3200 : 2300,
    );
  }
  function moveIn(k: string, box: string) {
    if ($('#rs-w-' + k)) return;
    const fr = $(box + ' .win.free');
    fr.insertAdjacentHTML('afterend', win(k, 'new'));
    fr.remove();
    bind1();
  }
  function rosaArrives() {
    moveIn('rosaH', '#rs-winsA');
    $('#rs-far').textContent = '🛒🎬🔍';
    chat1('👩 <i>Tante Rosa ist zu Besuch. Ihr Handy hat jetzt <b class="mono">192.168.1.4</b>.</i>', null, true);
  }
  function boxArrives() {
    moveIn('box', '#rs-winsB');
    chat1('🔊 <i>Kims Musikbox steht jetzt im Büro: <b class="mono">192.168.2.7</b>. Gerät 7 gibt es jetzt zweimal!</i>', null, true);
  }
  function setItem(i: string, ok: boolean) {
    const el = app.querySelector(`#rs-board .it[data-i="${i}"]`);
    if (el) el.className = 'it ' + (ok ? 'got' : 'lost');
  }
  function omaUp() {
    const s = S!;
    s.sus!++;
    const n = Math.min(s.sus!, 3),
      o = $('#rs-oma');
    o.className = 's' + n;
    void o.offsetWidth;
    o.classList.add('bump');
    (o.querySelector('.f') as HTMLElement).textContent = OMA_FACE[n]!;
    $('#rs-omaT').textContent = OMA_TXT[n]!;
    const f = $('#rs-omaFace');
    if (f) f.textContent = OMA_FACE[n]!;
  }
  function stamp1(s: Door, k: string | null) {
    const p = cur1();
    const St = S!;
    if (!p || St.busy) return;
    St.busy = true;
    const right = s === p.want && (s === 'NET' || k === p.toK);
    const card = $('#rs-pc'),
      r = $('#rs-rcpt');
    r.className = 'rcpt rev';
    r.innerHTML = `${p.to.ic} ${p.to.name}`;
    decode(p);
    const target = k ? $('#rs-w-' + k) : $(`#rs-world .bld[data-s="${s}"]`);
    later(
      () => {
        if (!RM) {
          const a = card.getBoundingClientRect(),
            b = target.getBoundingClientRect();
          card.style.transform = `translate(${b.left + b.width / 2 - (a.left + a.width / 2)}px,${b.top + b.height / 2 - (a.top + a.height / 2)}px) scale(.15)`;
        }
        card.style.opacity = '0';
      },
      RM ? 650 : 800,
    );
    later(
      () => {
        const who = p.to.person || p.to.name,
          x = p.x;
        const fromLine = `${p.from.ic} <b>${p.from.person || p.from.name}:</b> ${p.text}`;
        if (right) {
          St.stats.ok++;
          St.streak!++;
          if (x.item && St.items![x.item] !== false) {
            St.items![x.item] = true;
            setItem(x.item, true);
          }
          bubble(s, `${p.to.ic} ${who}: ${p.ok}`, false, s === 'NET' ? null : p.toK);
          if (IS_STORY(x)) chat1(fromLine, `${p.to.ic} <b>${who}:</b> ${p.ok}`);
        } else {
          St.stats.wrong++;
          St.streak = 0;
          if (x.item) {
            St.items![x.item] = false;
            setItem(x.item, false);
          }
          const leak = x.secret && (k === 'oma' || k === 'tv');
          let line: string;
          if (leak) {
            omaUp();
            line = D1_LEAK[k!]!;
          } else if (k) line = x.secret && k === 'lena' ? 'Nicht für mich! Aber ich verrate nix. 🤐' : D1_WRONG[k]!;
          else line = x.secret ? `Eine Party? Wer ist ${who}? 🤷` : `Wer ist ${who}? 🤷`;
          bubble(s, `${k === 'oma' ? OMA_FACE[Math.min(St.sus!, 3)] : k ? dev(k).ic : '🌐 Ein Fremder:'} ${line}`, true, k);
          const rightEl = p.want === 'NET' ? $('#rs-world .bld.net') : $('#rs-w-' + p.toK);
          rightEl.classList.add('right');
          St.fails.push(p.bad);
          if (IS_STORY(x)) chat1(fromLine, null);
          const ip = p.to.ip,
            parts = ip.split('.');
          let rule: string;
          if (s === p.want) rule = `<b>Falsches Gerät!</b> Gerät ${parts[3]} ${PLACE[p.want]} ist ${who}.`;
          else if (p.want !== 'NET') rule = `<b>Falsches Haus!</b> Haus ${parts[2]} ist ${HOUSE[p.want]}.`;
          else rule = `<b>Falsch!</b> Netz ${parts[0]}.${parts[1]} ist nicht 192.168. Also: Internet.`;
          if (s !== p.want && routeOf(p.from.ip) === s && p.from.door !== p.want) rule += ' Nur „An“ zählt.';
          if (k && k !== p.toK && dev(k).ip.split('.')[3] === parts[3]) rule += ` Gerät ${parts[3]} gibt es in beiden Häusern!`;
          if (leak) rule += ' Oma hat etwas gesehen!';
          else rule += ' ' + p.bad;
          const sl = $('#rs-d1slip');
          sl.innerHTML = rule;
          sl.classList.add('on');
          cancel(slipT1);
          slipT1 = later(() => sl.classList.remove('on'), 3600);
        }
        if (x.arrive === 'rosa') later(rosaArrives, 500);
        if (x.arrive === 'box') later(boxArrives, 500);
        $('#rs-score').textContent = `✓ ${St.stats.ok}` + (St.stats.wrong ? ` · ✗ ${St.stats.wrong}` : '') + (St.streak! >= 3 ? ` · 🔥${St.streak}` : '');
        later(next1, right ? 60 : 1100);
      },
      RM ? 700 : 1120,
    );
  }
  let slipT1: number | undefined;
  function chat1(a: string, b: string | null, sys?: boolean) {
    const c = $('#rs-chat');
    c.querySelectorAll('.ln').forEach((l) => l.classList.add('old'));
    c.insertAdjacentHTML('beforeend', `<div class="ln ${b || sys ? '' : 'lost'} ${sys ? 'sys' : ''}">${a}</div>` + (b ? `<div class="ln re">${b}</div>` : ''));
    const ls = c.querySelectorAll('.ln');
    for (let i = 0; i < ls.length - 4; i++) ls[i]!.remove();
  }
  function partyHtml() {
    const s = S!;
    const n = ITEMS.filter((i) => s.items![i]).length;
    const oma = s.sus === 0 ? '🤫 Oma ahnt nichts.' : s.sus! < 3 ? '🤨 Oma ist ein bisschen misstrauisch.' : '😲 Oma ahnt etwas!';
    return `<p style="font-size:15px;color:var(--muted)">Für Omas Party: ${n} von ${ITEMS.length}</p><div class="party">${ITEMS.map((i) => `<span class="${s.items![i] ? '' : 'no'}">${i} ${ITEM_NAME[i]}</span>`).join('')}</div><p style="font-size:17px;font-weight:700">${oma}</p>`;
  }

  hooks.__game = {
    get S() {
      return S;
    },
    why,
    clockMin,
    cur1,
  };
  startScreen();

  return {
    // Port: Days 2 and 3 run in real time; while the stage is closed their clock stands still.
    pause() {
      paused = true;
      stopLoop();
    },
    resume() {
      paused = false;
      if (S && S.day >= 2 && !S.raf && app.querySelector('#rs-stamps')) {
        S.last = performance.now();
        S.raf = requestAnimationFrame(loop);
      }
    },
    dispose() {
      stopLoop();
      for (const id of timers) clearTimeout(id);
      timers.clear();
      if (hooks.__game) delete hooks.__game;
      app.remove();
    },
  };
}
