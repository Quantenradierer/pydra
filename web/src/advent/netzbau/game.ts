/**
 * Netzbau, the game of advent door NB: a near line-by-line TypeScript port of prototypes/netzbau/index.html
 * (the version the user accepted). Same tuning, texts, hints, drawing and pacing; see docs/advent-netzbau.md for
 * the few changes the app forces (scoped DOM and CSS, pause/resume, dispose, the exit and "Weiter" buttons).
 */
import type { Stage, StageGame } from '../stage.ts';

type NodeType = 'dc' | 'house' | 'town' | 'sw' | 'radio' | 'cache' | 'gone';
/** Buildings the player places from a delivery: Verteiler, Funkmast, Datenlager. */
type Build = 'sw' | 'radio' | 'cache';
interface Pt {
  x: number;
  y: number;
}
interface NNode extends Pt {
  id: number;
  type: NodeType;
  demand: number;
  ok: number;
  jam: number;
  born: number;
  pat: number;
  plusT: number;
  state: 'ok' | 'jam' | 'off';
  ever: boolean;
  risk: boolean;
  /** A Verteiler's own (free) cables. */
  free: number;
  /** Funkmast: data sent through the air this routing round (shared by every house in its circle). */
  air: number;
  /** Datenlager: how full its copies are (1 = fresh, drains while it is cut off) and data handed out this round. */
  fill: number;
  served: number;
  cutAt?: number;
  why?: string;
  lostAt: number;
}
interface Edge {
  a: NNode;
  b: NNode;
  level: number;
  cost: number;
  own: NNode | null;
  cap: number;
  len: number;
  used: number;
  over: number;
  brokenUntil: number;
  dir: number;
  /** A radio link: the Funkmast whose shared air this link uses (not a cable, the excavator can't cut it). */
  air?: NNode;
}
interface Seg {
  a: Pt;
  b: Pt;
}
interface Ghost extends Pt {
  g?: number;
  sc?: number;
}
interface Offer {
  kind: 'cab' | Build | 'stop' | 'fix';
  cab: number;
}
interface Fx {
  kind: string;
  o: NNode | Seg | undefined;
  t: number;
}
interface Game {
  t: number;
  started: boolean;
  nodes: NNode[];
  edges: Edge[];
  cables: number;
  score: number;
  lives: number;
  sel: NNode | null;
  selE: Edge | null;
  nid: number;
  nextSpawn: number;
  nextDC: number;
  nextDeliv: number;
  nextDig: number;
  dig: { e: Edge; at: number } | null;
  digN: number;
  toast: { msg: string; until: number; kind: string } | null;
  over: boolean;
  stats: { houses: number; saved: number; digs: number; lost: string[]; sw: number };
  seen: Record<string, boolean>;
  hint: string;
  fx: Fx[];
  routeT: number;
  tut: number;
  tutH: NNode | null;
  delivLen: number;
  draft: boolean;
  offer: Offer[] | null;
  sw: number;
  placing: boolean;
  vtut: number;
  vtutT: number;
  vnode: NNode | null;
  ghost: Ghost | null;
  dtut: number;
  /** Funkmasten and Datenlager waiting to be placed, the kind being placed now, offers made, the last building offered. */
  inv: { radio: number; cache: number };
  pk: Build;
  drafts: number;
  lastB: Build | '';
  /** The radio links of this routing round (rebuilt by route()). */
  air: Edge[];
  paused?: boolean;
  slow?: boolean;
}

const BEST_KEY = 'pydra.v1.advent-netzbau-best';

const HTML = `<div class="nb-app">
  <div class="nb-hud">
    <div class="box"><span class="nb-score" data-testid="nb-score">0</span><small>Daten</small></div>
    <div class="nb-lives" data-testid="nb-lives"></div>
    <div class="box cab"><span class="nb-cables" data-testid="nb-cables">3</span><small>Kabel</small><div class="dbar"><i class="nb-dbar"></i></div></div>
  </div>
  <div class="nb-hint" data-testid="nb-hint"></div>
  <canvas class="nb-cv" data-testid="nb-canvas"></canvas>
  <div class="nb-end hidden" data-testid="nb-end">
    <h2 class="nb-endT">Netz verloren</h2>
    <p class="nb-endWhy"></p>
    <p class="m nb-endStats"></p>
    <button type="button" class="nb-again" data-testid="nb-again">Noch mal</button>
  </div>
  <div class="nb-tray hidden" data-testid="nb-tray"><div class="th">Pause · Lieferung: wähle eins</div><div class="cards"></div></div>
  <button type="button" class="nb-chip hidden" data-testid="nb-chip"></button>
</div>`;

export function startNetzbau(stage: Stage): StageGame {
  const host = stage.host;
  host.innerHTML = HTML;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => host.querySelector(s) as T;
  $('.nb-hud').append(stage.exitButton);
  $('.nb-again').after(stage.nextButton('Weiter'));
  const cv = $<HTMLCanvasElement>('.nb-cv'),
    ctx = cv.getContext('2d') as CanvasRenderingContext2D;
  const RM = stage.reducedMotion;
  const Q = new URLSearchParams(location.search);
  const SPEED = +(Q.get('speed') || 1);
  let W = 390,
    H = 600;
  const C: Record<string, string> = {};
  function readColors() {
    const s = getComputedStyle(host);
    for (const k of ['bg', 'fg', 'muted', 'line', 'ok', 'warn', 'bad', 'dc', 'panel', 'panel2', 'lit', 'dark', 'sw', 'air', 'cache']) C[k] = s.getPropertyValue('--' + k).trim();
  }
  const darkMQ = matchMedia('(prefers-color-scheme: dark)');
  const onScheme = () => {
    readColors();
    drawLives();
  };
  darkMQ.addEventListener('change', onScheme);
  function resize() {
    const r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return; // the stage is closed: keep the last size
    W = r.width;
    H = r.height;
    const d = devicePixelRatio || 1;
    cv.width = Math.round(W * d);
    cv.height = Math.round(H * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  addEventListener('resize', resize);

  // ---------- tuning ----------
  const RANGE = 150; // reach of one cable
  const CAP = [0, 4, 8, 12]; // data per cable level (3 = Verteiler cable)
  const LIVES = 3;
  const START_CABLES = 3,
    DELIV_EVERY = 12,
    DELIV_N = 3;
  const PAT_OFF = 1 / 14; // patience lost per second with no data at all
  const PAT_JAM = 1 / 18; // ... per second, scaled by the share of data that is stuck
  const PAT_FILL = 1 / 4; // regained per second when fully served
  const DIG_FIRST = 24,
    DIG_WARN = 7,
    REPAIR = 22;
  // delivery draft and Verteiler (switch)
  const DRAFT_AT = 45; // first delivery after this brings the free Verteiler, then drafts start
  const DRAFT_EVERY = 16; // seconds between offers (the timer waits while an offer is open)
  const OFFER_CAB = 5,
    OFFER_GROW = 80; // cable bundle: 5 + 1 per 80 s
  const OFFER_COST = 2; // Baustopp/Reparatur offer: that many cables less than the bundle
  const OFFER_SW = 2; // Verteiler offer: that many cables less than the bundle
  const STOP_S = 25; // Baustopp: no excavator for this long
  const VRANGE = 215,
    VPORTS = 99; // Verteiler: longer reach, as many cables as you like
  const VFREE = 4; // ... and its first 4 cables are its own: they cost nothing
  const SW_LEVEL = 3; // cables at a Verteiler are extra thick from the start
  const SLOW = 0.3; // slow motion while the first Verteiler is being connected
  // Funkmast (radio mast): houses in its circle go online without a cable, but all of them share the air
  const AIR_R = 125,
    AIR_CAP = 6;
  // Datenlager (cache): a copy of the data near the houses; serves that many data, keeps serving a while when cut off
  const CACHE_CAP = 6,
    CACHE_HOLD = 20;
  const BUILD_NAME: Record<Build, string> = { sw: 'Verteiler', radio: 'Funkmast', cache: 'Datenlager' };

  let G: Game = null as unknown as Game; // set by newGame() before anything reads it
  let started = false;
  let last = 0,
    running = false,
    WT = 0; // WT: clock of the moving world (stops during a pause)
  let WW = 390,
    WH = 600; // world size = canvas size at game start
  const cam = { s: 1.8, x: 0, y: 0 };
  const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  const isHouse = (n: NNode) => n.type === 'house' || n.type === 'town';
  const reachOf = (n: NNode) => (n.type === 'sw' ? VRANGE : RANGE);
  const reachAB = (a: NNode, b: NNode) => Math.max(reachOf(a), reachOf(b));
  const ports = (n: NNode) => G.edges.reduce((k, e) => k + (e.a === n || e.b === n ? 1 : 0), 0);
  const other = (e: Edge, n: NNode) => (e.a === n ? e.b : e.a);
  const broken = (e: Edge) => e.brokenUntil > G.t;
  function edgeBetween(a: NNode, b: NNode) {
    return G.edges.find((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a));
  }
  function mkNode(id: number, type: NodeType, x: number, y: number, born: number): NNode {
    return { id, type, x, y, demand: 0, ok: 0, jam: 0, born, pat: 1, plusT: 1, state: 'off', ever: false, risk: false, free: 0, air: 0, fill: 0, served: 0, lostAt: 0 };
  }

  function newGame() {
    resize();
    readColors();
    WW = W;
    WH = H;
    G = {
      t: 0, started: false, nodes: [], edges: [], cables: START_CABLES, score: 0, lives: LIVES, sel: null, selE: null, nid: 1,
      nextSpawn: 3, nextDC: 95, nextDeliv: DELIV_EVERY, nextDig: DIG_FIRST, dig: null, digN: 0, toast: null, over: false,
      stats: { houses: 1, saved: 0, digs: 0, lost: [], sw: 0 }, seen: {}, hint: '', fx: [], routeT: 0, tut: 0, tutH: null,
      delivLen: DELIV_EVERY, draft: false, offer: null, sw: 0, placing: false, vtut: 0, vtutT: 0, vnode: null, ghost: null, dtut: 0,
      inv: { radio: 0, cache: 0 }, pk: 'sw', drafts: 0, lastB: '', air: [],
    };
    showTray();
    showChip();
    const dc = mkNode(0, 'dc', WW / 2, WH * 0.42, 0);
    G.nodes.push(dc);
    addHouse(dc.x - 70, dc.y + 105);
    route();
    drawLives();
    camTarget(true);
  }
  function addHouse(x: number, y: number, town?: boolean) {
    const n = mkNode(G.nid++, town ? 'town' : 'house', x, y, G.t);
    n.demand = town ? 3 : 1;
    G.nodes.push(n);
    return n;
  }
  function spawn() {
    const dcs = G.nodes.filter((n) => n.type === 'dc');
    const reach = Math.min(RANGE * 0.9 + G.t * 2.4, Math.max(WW, WH));
    let best: (Pt & { s: number }) | null = null;
    for (let i = 0; i < 350; i++) {
      const dc = dcs[i % dcs.length];
      const a = rnd(0, Math.PI * 2),
        r = rnd(80, reach);
      const p = { x: dc.x + Math.cos(a) * r, y: dc.y + Math.sin(a) * r * 1.2 };
      if (p.x < 28 || p.x > WW - 28 || p.y < 34 || p.y > WH - 36) continue;
      let md = 1e9,
        nb = 0;
      for (const n of G.nodes) {
        const d = dist(n, p);
        md = Math.min(md, d);
        if (d <= RANGE * 0.92) nb++;
      }
      if (G.ghost) md = Math.min(md, dist(G.ghost, p));
      if (md < 62 || nb < 1) continue;
      const s = rnd(0, 60) + (nb >= 2 ? 40 : 0) + (nb >= 3 ? 10 : 0) - Math.abs(md - 95) * 0.3;
      if (!best || s > best.s) best = { ...p, s };
    }
    if (!best) {
      // no room left: a house grows into a town, so the pressure keeps rising
      const h = G.nodes.filter((n) => n.type === 'house').sort((a, b) => a.born - b.born)[0];
      if (h) {
        h.type = 'town';
        h.born = G.t;
        h.demand = 3;
        fx('lit', h);
      }
      return;
    }
    addHouse(best.x, best.y, G.t > 100 && Math.random() < 0.25);
    G.stats.houses++;
  }
  function spawnDC() {
    if (G.nodes.filter((n) => n.type === 'dc').length >= 3) return;
    let best: (Pt & { sc: number }) | null = null;
    for (let i = 0; i < 400; i++) {
      const p = { x: rnd(50, WW - 50), y: rnd(50, WH - 50) };
      let md = 1e9,
        nb = 0,
        dd = 1e9;
      for (const n of G.nodes) {
        const d = dist(n, p);
        md = Math.min(md, d);
        if (d <= RANGE * 0.9) nb++;
        if (n.type === 'dc') dd = Math.min(dd, d);
      }
      if (md < 62 || nb < 2) continue;
      const sc = dd + nb * 20;
      if (!best || sc > best.sc) best = { ...p, sc };
    }
    if (!best) return;
    G.nodes.push(mkNode(G.nid++, 'dc', best.x, best.y, G.t));
    toast('Neues Rechenzentrum! Noch eine Quelle für Daten.', 'good');
  }

  // ---------- routing ----------
  function adjacency(skip?: Edge) {
    const adj = new Map<NNode, Edge[]>(G.nodes.map((n) => [n, []]));
    for (const e of G.edges) {
      if (broken(e) || e === skip) continue;
      adj.get(e.a)!.push(e);
      adj.get(e.b)!.push(e);
    }
    for (const e of G.air) {
      if (!adj.has(e.b)) continue; // the house was lost since the last round
      adj.get(e.a)!.push(e);
      adj.get(e.b)!.push(e);
    }
    return adj;
  }
  /** A Datenlager that still has copies is a source of data, like a data centre (while it has room). */
  const isSource = (n: NNode) => n.type === 'dc' || (n.type === 'cache' && n.fill > 0);
  /** A cable or radio link is full; all radio links of one Funkmast share its air. */
  const full = (e: Edge) => (e.air ? e.air.air >= AIR_CAP : e.used >= e.cap);
  function syncAir() {
    // every house in a Funkmast's circle has a radio link to it
    G.air = [];
    for (const r of G.nodes) {
      if (r.type !== 'radio') continue;
      r.air = 0;
      for (const h of G.nodes) {
        if (!isHouse(h) || dist(r, h) > AIR_R) continue;
        G.air.push({ a: r, b: h, level: 0, cost: 0, own: null, cap: AIR_CAP, len: dist(r, h), used: 0, over: 0, brokenUntil: 0, dir: 1, air: r });
      }
    }
  }
  function reachable(skip?: Edge, caches = false) {
    // nodes connected to any data centre (or, with caches, to a Datenlager that still has copies)
    const adj = adjacency(skip),
      dcs = G.nodes.filter((n) => (caches ? isSource(n) : n.type === 'dc')),
      on = new Set(dcs),
      q = [...dcs];
    while (q.length) {
      const u = q.pop()!;
      for (const e of adj.get(u)!) {
        if (e.air && u !== e.air) continue; // radio goes out from the mast only (the mast itself needs a cable)
        const v = other(e, u);
        if (!on.has(v)) {
          on.add(v);
          q.push(v);
        }
      }
    }
    return on;
  }
  function path(adj: Map<NNode, Edge[]>, src: NNode, free: boolean): { es: Edge[]; end: NNode } | null {
    const d = new Map([[src, 0]]),
      prev = new Map<NNode, Edge>(),
      done = new Set<NNode>();
    for (;;) {
      let u: NNode | null = null,
        du = 1e18;
      for (const [n, v] of d)
        if (!done.has(n) && v < du) {
          u = n;
          du = v;
        }
      if (!u) return null;
      if (u.type === 'dc' || (u.type === 'cache' && u.fill > 0 && (!free || u.served < CACHE_CAP))) {
        const out: Edge[] = [];
        let n = u;
        while (n !== src) {
          const e = prev.get(n)!;
          out.push(e);
          n = other(e, n);
        }
        return { es: out, end: u };
      }
      done.add(u);
      for (const e of adj.get(u)!) {
        if (e.air && u === e.air) continue; // a Funkmast gets its data by cable, not by air
        if (free && full(e)) continue;
        const v = other(e, u),
          nd = du + e.len;
        if (!d.has(v) || nd < d.get(v)!) {
          d.set(v, nd);
          prev.set(v, e);
        }
      }
    }
  }
  function route() {
    syncAir();
    for (const n of G.nodes) n.served = 0;
    const adj = adjacency();
    for (const e of G.edges) {
      e.used = 0;
      e.over = 0;
    }
    const hs = G.nodes.filter(isHouse);
    let maxD = 0;
    for (const h of hs) {
      h.ok = 0;
      h.jam = 0;
      maxD = Math.max(maxD, h.demand);
    }
    for (let k = 1; k <= maxD; k++)
      for (const h of hs) {
        if (h.demand < k) continue;
        const p = path(adj, h, true);
        if (p) {
          for (const e of p.es) {
            e.used++;
            if (e.air) e.air.air++;
          }
          if (p.end.type === 'cache') p.end.served++;
          h.ok++;
          continue;
        }
        const any = path(adj, h, false);
        if (any) {
          for (const e of any.es) if (full(e)) e.over++;
          h.jam++;
        }
      }
    for (const h of hs) {
      h.state = h.ok >= h.demand ? 'ok' : h.ok + h.jam > 0 ? 'jam' : 'off';
      if (h.ok > 0) h.ever = true;
    }
    // direction of flow: away from data centres (and Datenlager)
    const dcs = G.nodes.filter(isSource),
      hop = new Map<NNode, number>(dcs.map((n) => [n, 0])),
      q = [...dcs];
    while (q.length) {
      const u = q.shift()!;
      for (const e of adj.get(u)!) {
        if (e.air && u !== e.air) continue; // radio goes out from the mast only
        const v = other(e, u);
        if (!hop.has(v)) {
          hop.set(v, hop.get(u)! + 1);
          q.push(v);
        }
      }
    }
    for (const e of [...G.edges, ...G.air]) {
      const ha = hop.get(e.a) ?? 99,
        hb = hop.get(e.b) ?? 99;
      e.dir = ha <= hb ? 1 : -1;
    }
    // who would go dark if the digger hits?
    for (const h of hs) h.risk = false;
    if (G.dig) {
      const on = reachable(G.dig.e, true);
      for (const h of hs) if (h.ok > 0 && !on.has(h)) h.risk = true;
    }
  }
  function cutVictims(e: Edge) {
    const on = reachable(e, true);
    return G.nodes.filter((h) => isHouse(h) && h.ok > 0 && !on.has(h));
  }

  // ---------- input ----------
  function segDist(p: Pt, a: Pt, b: Pt) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      l = dx * dx + dy * dy;
    let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
  }
  const mid = (e: Seg) => ({ x: (e.a.x + e.b.x) / 2, y: (e.a.y + e.b.y) / 2 });
  cv.addEventListener('pointerdown', (ev) => {
    if (!started || G.over) return;
    const r = cv.getBoundingClientRect();
    tap(toWorld(ev.clientX - r.left, ev.clientY - r.top));
  });
  function tap(p: Pt) {
    if (G.offer) {
      const t = $('.nb-tray');
      t.classList.remove('nudge');
      void t.offsetWidth;
      if (!RM) t.classList.add('nudge');
      return;
    }
    if (G.placing) {
      placeSw(p);
      return;
    }
    if (G.selE) {
      const m = mid(G.selE);
      if (dist(m, p) < Math.max(20, 28 / cam.s)) {
        removeEdge(G.selE);
        return;
      }
    }
    let hit: NNode | null = null,
      hd = Math.max(30, 36 / cam.s);
    for (const n of G.nodes) {
      const d = dist(n, p);
      if (d < hd) {
        hd = d;
        hit = n;
      }
    }
    if (hit) {
      G.selE = null;
      if (!G.sel) {
        G.sel = hit;
        return;
      }
      if (G.sel === hit) {
        G.sel = null;
        return;
      }
      connect(G.sel, hit);
      return;
    }
    let he: Edge | null = null,
      ed = Math.max(10, 18 / cam.s);
    for (const e of G.edges) {
      const d = segDist(p, e.a, e.b);
      if (d < ed) {
        ed = d;
        he = e;
      }
    }
    G.sel = null;
    G.selE = he && he !== G.selE ? he : null;
  }
  function connect(a: NNode, b: NNode) {
    if (dist(a, b) > reachAB(a, b)) {
      toast('Zu weit. Ein Kabel reicht nur bis zum Kreis.');
      G.sel = a;
      return false;
    }
    const e = edgeBetween(a, b);
    if (e && broken(e)) {
      toast('Dieses Kabel wird gerade repariert.');
      G.sel = null;
      return false;
    }
    if (e && e.level >= 2) {
      toast('Dicker geht nicht. Bau einen zweiten Weg.');
      G.sel = null;
      return false;
    }
    const sw = !e ? [a, b].find((n) => n.type === 'sw' && n.free > 0) : null; // a Verteiler's own cable costs nothing
    if (!sw && G.cables <= 0) {
      noCables();
      G.sel = null;
      return false;
    }
    if (sw) sw.free--;
    else G.cables--;
    if (e) {
      e.level++;
      e.cost++;
      e.cap = CAP[e.level];
      fx('flash', e);
      toast('Dickes Kabel: passt jetzt ' + e.cap + ' statt ' + CAP[1] + '.');
    } else {
      const lv = a.type === 'sw' || b.type === 'sw' ? SW_LEVEL : 1;
      const ne: Edge = { a, b, level: lv, cost: sw ? 0 : 1, own: sw || null, cap: CAP[lv], len: dist(a, b), used: 0, over: 0, brokenUntil: 0, dir: 1 };
      G.edges.push(ne);
      fx('flash', ne);
      if (sw) fx('gratis', ne);
    }
    G.sel = null;
    if (!G.started) {
      G.started = true;
      G.tut = 1;
    }
    const before = new Map(G.nodes.filter(isHouse).map((h) => [h, h.state]));
    route();
    for (const [h, s] of before) if (s !== 'ok' && h.state === 'ok') fx('lit', h);
    newOnline();
    if (G.vnode && (a === G.vnode || b === G.vnode)) {
      if (G.vtut === 2) {
        G.vtut = 3;
        G.vtutT = G.t;
      } else if (G.vtut === 3 && ports(G.vnode) >= 2) {
        G.vtut = 4;
        toast(G.vnode.free > 0 ? 'Stark! Noch ' + G.vnode.free + ' Gratis-Kabel im Verteiler.' : 'Stark! Verteiler-Kabel tragen ' + CAP[SW_LEVEL] + ' statt ' + CAP[1] + '.', 'good');
      }
    }
    return true;
  }
  // ---------- Funkmast and Datenlager ----------
  const stock = (k: Build) => (k === 'sw' ? G.sw : G.inv[k]);
  function newOnline() {
    // the first time a Funkmast or Datenlager is joined to a data centre, it says what it does
    let on: Set<NNode> | null = null;
    for (const n of G.nodes) {
      if ((n.type !== 'radio' && n.type !== 'cache') || n.ever) continue;
      on ??= reachable();
      if (!on.has(n)) continue;
      n.ever = true;
      fx('lit', n);
      if (n.type === 'radio' && !G.seen.radioOn)
        toast('Funk! Häuser im großen Kreis sind ohne Kabel online. Der Bagger trifft keinen Funk, aber alle teilen sich ' + AIR_CAP + ' Daten.', 'good');
      if (n.type === 'cache' && !G.seen.cacheOn)
        toast('Das Datenlager hat jetzt Kopien der Daten (ein Cache). Häuser in der Nähe holen sie hier, nicht im fernen Rechenzentrum.', 'good');
      G.seen[n.type + 'On'] = true;
    }
  }
  function placeBuilding(p: Pt, k: 'radio' | 'cache') {
    const n = mkNode(G.nid++, k, p.x, p.y, G.t);
    G.nodes.push(n);
    G.inv[k]--;
    G.placing = false;
    G.ghost = null;
    G.selE = null;
    G.sel = n; // the next tap lays its cable
    fx('flash', { a: n, b: n });
    if (!G.seen[k]) toast(k === 'radio' ? 'Funkmast steht. Er braucht ein Kabel ans Netz, dann funkt er.' : 'Datenlager steht. Es braucht ein Kabel ans Netz, dann füllt es sich.');
    G.seen[k] = true;
    route();
    showChip();
    return n;
  }
  // ---------- Verteiler ----------
  function placeSw(p: Pt) {
    if (G.ghost && dist(p, G.ghost) < 44) p = { x: G.ghost.x, y: G.ghost.y };
    p = { x: Math.max(24, Math.min(WW - 24, p.x)), y: Math.max(30, Math.min(WH - 30, p.y)) };
    for (const n of G.nodes)
      if (dist(n, p) < 40) {
        toast('Zu nah. Tippe eine freie Stelle.');
        return null;
      }
    if (G.pk !== 'sw') return placeBuilding(p, G.pk);
    const n = mkNode(G.nid++, 'sw', p.x, p.y, G.t);
    n.free = VFREE;
    G.nodes.push(n);
    G.sw--;
    G.placing = false;
    G.ghost = null;
    G.stats.sw++;
    G.sel = null;
    G.selE = null;
    if (G.vtut === 1) {
      G.vtut = 2;
      G.vnode = n;
      G.vtutT = G.t;
    }
    fx('flash', { a: n, b: n });
    route();
    showChip();
    return n;
  }
  function ringSpot(): Ghost | null {
    // a free place between two far-apart parts of the network: a Verteiler there closes a loop
    const adj = adjacency(),
      dcs = G.nodes.filter((n) => n.type === 'dc'),
      par = new Map<NNode, NNode | null>(dcs.map((n) => [n, null])),
      dep = new Map<NNode, number>(dcs.map((n) => [n, 0])),
      q = [...dcs];
    while (q.length) {
      const u = q.shift()!;
      for (const e of adj.get(u)!) {
        if (e.air && u !== e.air) continue; // radio goes out from the mast only
        const v = other(e, u);
        if (!par.has(v)) {
          par.set(v, u);
          dep.set(v, dep.get(u)! + 1);
          q.push(v);
        }
      }
    }
    const ns = [...par.keys()].filter((n) => n.type !== 'gone');
    const hops = (a: NNode, b: NNode) => {
      const up = new Map<NNode, number>();
      let n: NNode | null | undefined = a,
        k = 0;
      while (n) {
        up.set(n, k++);
        n = par.get(n);
      }
      n = b;
      k = 0;
      while (n) {
        if (up.has(n)) return up.get(n)! + k;
        n = par.get(n);
        k++;
      }
      return dep.get(a)! + dep.get(b)! + 2;
    };
    let best: (Ghost & { g: number }) | null = null;
    for (let i = 0; i < ns.length; i++)
      for (let j = i + 1; j < ns.length; j++) {
        const a = ns[i],
          b = ns[j],
          d = dist(a, b);
        if (d < RANGE * 0.9 || d > VRANGE * 1.85 || edgeBetween(a, b)) continue;
        const g = hops(a, b);
        if (g < 3 || (best && g <= best.g)) continue;
        const mx = (a.x + b.x) / 2,
          my = (a.y + b.y) / 2,
          ux = -(b.y - a.y) / d,
          uy = (b.x - a.x) / d;
        for (const o of [0, 28, -28, 56, -56]) {
          const p = { x: mx + ux * o, y: my + uy * o };
          if (p.x < 24 || p.x > WW - 24 || p.y < 30 || p.y > WH - 30 || dist(p, a) > VRANGE * 0.95 || dist(p, b) > VRANGE * 0.95) continue;
          if (G.nodes.some((n) => dist(n, p) < 45)) continue;
          best = { x: p.x, y: p.y, g };
          break;
        }
      }
    return best;
  }
  function suggestSpot(): Ghost | null {
    // a loop-closing place if there is one, else a place near houses that need a cable
    const r = ringSpot();
    if (r) return r;
    const on = reachable();
    let best: (Ghost & { sc: number }) | null = null;
    for (let i = 0; i < 500; i++) {
      const p = { x: rnd(40, WW - 40), y: rnd(40, WH - 40) };
      let md = 1e9,
        src = 0,
        sc = 0;
      for (const n of G.nodes) {
        const d = dist(n, p);
        md = Math.min(md, d);
        if (d > VRANGE * 0.92) continue;
        if (on.has(n) && n.type !== 'gone') src++;
        if (isHouse(n)) sc += 1 + (n.state !== 'ok' ? 3 : 0);
      }
      if (md < 55 || !src) continue;
      sc += Math.min(md, 110) / 40;
      if (!best || sc > best.sc) best = { ...p, sc };
    }
    return best;
  }
  // ---------- delivery draft ----------
  function makeOffers(): Offer[] {
    const n = OFFER_CAB + Math.floor(G.t / OFFER_GROW),
      r = Math.max(1, n - OFFER_COST);
    const third = G.edges.some(broken) && (G.dig ? Math.random() < 0.4 : true) ? 'fix' : 'stop';
    return [
      { kind: 'cab', cab: n },
      { kind: nextBuilding(), cab: Math.max(1, n - OFFER_SW) },
      { kind: third, cab: r },
    ];
  }
  function nextBuilding(): Build {
    // the first delivery brings the Verteiler as before; then the Funkmast, then the Datenlager, then any of the three
    G.drafts++;
    let k: Build;
    if (G.drafts === 1) k = 'sw';
    else if (G.drafts === 2) k = 'radio';
    else if (G.drafts === 3) k = 'cache';
    else {
      const ks = (['sw', 'radio', 'cache'] as const).filter((b) => b !== G.lastB);
      k = ks[Math.floor(Math.random() * ks.length)];
    }
    G.lastB = k;
    return k;
  }
  const ICON = {
    cab: '<svg viewBox="0 0 32 32"><circle cx="15" cy="16" r="9" style="fill:none;stroke:var(--ok);stroke-width:4"/><circle cx="15" cy="16" r="3" style="fill:var(--ok)"/><path d="M24 16h5" style="stroke:var(--ok);stroke-width:4;stroke-linecap:round"/></svg>',
    sw: '<svg viewBox="0 0 32 32"><rect x="7" y="7" width="18" height="18" rx="4" transform="rotate(45 16 16)" style="fill:var(--sw)"/><path d="M11 16h5l5-4M16 16h5M16 16l5 4" style="fill:none;stroke:var(--panel);stroke-width:2;stroke-linecap:round"/></svg>',
    stop: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" style="fill:var(--warn)"/><rect x="8" y="13.5" width="16" height="5" rx="2" style="fill:var(--panel)"/></svg>',
    fix: '<svg viewBox="0 0 32 32"><path d="M3 16h26" style="stroke:var(--line);stroke-width:4;stroke-linecap:round"/><circle cx="16" cy="16" r="9" style="fill:var(--ok)"/><path d="M11.5 16l3 3 6-6" style="fill:none;stroke:var(--panel);stroke-width:3;stroke-linecap:round;stroke-linejoin:round"/></svg>',
    radio:
      '<svg viewBox="0 0 32 32"><path d="M16 12l-5.5 17M16 12l5.5 17M12.2 23.5h7.6" style="fill:none;stroke:var(--air);stroke-width:2.6;stroke-linecap:round"/><circle cx="16" cy="10" r="3" style="fill:var(--air)"/><path d="M10.3 4.6a8 8 0 0 0 0 10.8M21.7 4.6a8 8 0 0 1 0 10.8M6.6 2a13 13 0 0 0 0 16M25.4 2a13 13 0 0 1 0 16" style="fill:none;stroke:var(--air);stroke-width:2.2;stroke-linecap:round"/></svg>',
    cache:
      '<svg viewBox="0 0 32 32"><path d="M4 13L16 5l12 8v15H4z" style="fill:var(--cache)"/><rect x="9" y="15" width="14" height="4" rx="1" style="fill:var(--panel)"/><rect x="9" y="21" width="14" height="4" rx="1" style="fill:var(--panel)"/><circle cx="20" cy="17" r="1.1" style="fill:var(--cache)"/><circle cx="20" cy="23" r="1.1" style="fill:var(--cache)"/></svg>',
  };
  function offerHtml(o: Offer) {
    if (o.kind === 'cab') return ICON.cab + '<b>+' + o.cab + '</b><small>Kabel</small>';
    if (o.kind === 'sw') return ICON.sw + '<b>Verteiler</b><small>mit ' + VFREE + ' Gratis-Kabeln · +' + o.cab + '</small>';
    if (o.kind === 'radio') return ICON.radio + '<b>Funkmast</b><small>Häuser im Kreis ohne Kabel · +' + o.cab + '</small>';
    if (o.kind === 'cache') return ICON.cache + '<b>Datenlager</b><small>Daten-Kopien nah am Haus · +' + o.cab + '</small>';
    if (o.kind === 'stop') return ICON.stop + '<b>Baustopp</b><small>' + STOP_S + ' s kein Bagger · +' + o.cab + '</small>';
    return ICON.fix + '<b>Reparatur</b><small>alles heil · +' + o.cab + ' Kabel</small>';
  }
  function showTray() {
    const t = $('.nb-tray'),
      on = !!(G && G.offer && !G.over);
    t.classList.toggle('hidden', !on);
    t.classList.toggle('first', on && G.dtut === 1);
    if (!on) return;
    const c = t.querySelector('.cards') as HTMLElement;
    c.innerHTML = '';
    G.offer!.forEach((o, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'card';
      b.dataset.k = o.kind;
      b.dataset.testid = 'nb-card';
      b.innerHTML = offerHtml(o);
      b.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        pick(i);
      });
      c.appendChild(b);
    });
  }
  function pick(i: number) {
    if (!G.offer || G.over) return;
    const o = G.offer[i];
    G.offer = null;
    G.cables += o.cab;
    let msg = '+' + o.cab + ' Kabel.';
    if (o.kind === 'radio' || o.kind === 'cache') {
      G.inv[o.kind]++;
      G.pk = o.kind;
      G.placing = true;
      G.sel = null;
      G.selE = null;
      msg = BUILD_NAME[o.kind] + ' und ' + msg + ' Tippe eine freie Stelle. Das Spiel wartet.';
    }
    if (o.kind === 'sw') {
      G.sw++;
      G.pk = 'sw';
      G.placing = true;
      G.sel = null;
      G.selE = null;
      msg = 'Verteiler und ' + msg + ' Tippe eine freie Stelle. Das Spiel wartet.';
    }
    if (o.kind === 'stop') {
      if (G.dig) {
        G.dig = null;
        route();
      }
      G.nextDig = Math.max(G.nextDig, G.t) + STOP_S;
      msg = 'Baustopp: ' + STOP_S + ' s kein Bagger. ' + msg;
    }
    if (o.kind === 'fix') {
      let k = 0;
      for (const e of G.edges)
        if (broken(e)) {
          e.brokenUntil = G.t;
          k++;
        }
      msg = (k === 1 ? '1 Kabel' : k + ' Kabel') + ' repariert. ' + msg;
    }
    G.nextDeliv = G.t + DRAFT_EVERY;
    G.delivLen = DRAFT_EVERY;
    if (G.dtut === 1) G.dtut = 2;
    toast(msg, 'good');
    fx('deliv');
    showTray();
    showChip();
  }
  function showChip() {
    const c = $('.nb-chip'),
      k = chipKind(),
      on = !!(G && !G.over && k && !G.offer && G.vtut !== 1);
    c.classList.toggle('hidden', !on);
    if (on && k) c.textContent = G.placing ? 'Abbrechen' : BUILD_NAME[k] + ' hinstellen' + (stock(k) > 1 ? ' (' + stock(k) + ')' : '');
  }
  /** The building the chip places: the one being placed, else the first one in stock. */
  function chipKind(): Build | null {
    if (!G) return null;
    if (stock(G.pk) > 0) return G.pk;
    return (['sw', 'radio', 'cache'] as const).find((k) => stock(k) > 0) ?? null;
  }
  $('.nb-chip').addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    if (!started || G.over) return;
    const k = chipKind();
    if (!k) return;
    G.pk = k;
    G.placing = !G.placing;
    G.sel = null;
    G.selE = null;
    showChip();
  });
  function removeEdge(e: Edge) {
    G.edges.splice(G.edges.indexOf(e), 1);
    G.cables += e.cost;
    G.selE = null;
    if (G.dig && G.dig.e === e) {
      G.dig = null;
      G.nextDig = G.t + 4;
    }
    if (e.own) {
      e.own.free++;
      if (e.cost === 0) {
        toast('Abgebaut: das Gratis-Kabel ist wieder im Verteiler.');
        route();
        return;
      }
    }
    toast(e.cost > 1 ? 'Abgebaut: +' + e.cost + ' Kabel zurück.' : 'Abgebaut: +1 Kabel zurück.');
    route();
  }
  function noCables() {
    toast('Keine Kabel mehr. Tipp ein Kabel an, um es abzubauen.', 'bad');
    const c = $('.nb-cables');
    c.classList.remove('shake');
    void c.offsetWidth;
    if (!RM) c.classList.add('shake');
  }
  const delivN = () => DELIV_N + Math.floor(G.t / 80);
  function fx(kind: string, o?: NNode | Seg) {
    G.fx.push({ kind, o, t: performance.now() });
  }
  function toast(msg: string, kind = '') {
    G.toast = { msg, until: performance.now() + (kind ? 3600 : 2600), kind };
  }

  // ---------- simulation ----------
  function step(dt: number) {
    if (!G.started || G.over) return;
    G.paused = !!(G.offer || G.placing); // the game waits while the player picks a delivery or places a Verteiler
    if (G.paused) return;
    const guided = G.vtut >= 2 && G.vtut <= 3;
    if (guided) dt *= SLOW;
    G.slow = guided;
    G.t += dt;
    // guided second house: out of reach of the data centre, but in reach of the first house
    if (G.tut === 1) {
      if (!G.tutH && G.t >= 1.4) {
        const h1 = G.nodes[1],
          dc = G.nodes[0];
        const y = Math.min(WH - 40, h1.y + 110),
          x = Math.max(30, h1.x - (dist({ x: h1.x, y }, dc) < RANGE + 20 ? 40 : 0));
        G.tutH = addHouse(x, y);
        G.stats.houses++;
        route();
      }
      if (G.tutH) {
        G.tutH.pat = 1;
        if (G.tutH.state === 'ok') {
          G.tut = 2;
          G.nextSpawn = G.t + 2.5;
          G.nextDig = Math.max(G.nextDig, G.t + 18);
          toast('Häuser leiten Daten weiter!', 'good');
        }
      }
      G.nextSpawn = Math.max(G.nextSpawn, G.t + 1);
    }
    if (G.t >= G.nextSpawn) {
      spawn();
      G.nextSpawn = G.t + Math.max(4.2, 8 - G.t / 50);
    }
    if (G.t >= G.nextDC) {
      spawnDC();
      G.nextDC = G.t + 110;
    }
    for (const n of G.nodes) {
      const age = G.t - n.born;
      if (n.type === 'house') n.demand = age > 150 ? 3 : age > 60 ? 2 : 1;
      if (n.type === 'town') n.demand = age > 110 ? 5 + Math.floor((age - 110) / 60) : age > 55 ? 4 : 3; // towns keep growing
    }
    if (G.t >= G.nextDeliv && !G.offer) {
      if (!G.draft) {
        if (G.t >= DRAFT_AT && G.tut >= 2 && !G.dig) {
          // a free Verteiler, with a guided first use
          G.draft = true;
          G.sw++;
          G.pk = 'sw';
          G.cables += DELIV_N;
          G.placing = true;
          G.vtut = 1;
          G.vtutT = G.t;
          G.ghost = suggestSpot();
          G.sel = null;
          G.selE = null;
          G.nextDeliv = G.t + DRAFT_EVERY;
          G.delivLen = DRAFT_EVERY;
          fx('deliv');
          showChip();
        } else {
          G.cables += delivN();
          G.nextDeliv += DELIV_EVERY;
          fx('deliv');
        }
      } else if (G.vtut >= 1 && G.vtut <= 3) G.nextDeliv = G.t + 1;
      else {
        G.offer = makeOffers();
        if (!G.dtut) G.dtut = 1;
        G.sel = null;
        G.selE = null;
        showTray();
        showChip();
      }
    }
    if (G.vtut >= 1 && G.vtut <= 3) {
      G.nextDig = Math.max(G.nextDig, G.t + 6);
      const lim = G.vtut === 1 ? 10 : G.vtut === 2 ? 8 : 6; // game seconds (slow motion) before the guide lets go
      if (G.t - G.vtutT > lim) {
        if (G.vtut === 1) {
          G.placing = false;
          G.ghost = null;
        }
        G.vtut = 4;
        showChip();
      }
    }
    // Datenlager: fills up while joined to a data centre, then keeps serving its copies a while when cut off
    const caches = G.nodes.filter((n) => n.type === 'cache');
    if (caches.length) {
      const on = reachable();
      for (const c of caches) {
        const was = c.fill;
        c.fill = on.has(c) ? Math.min(1, c.fill + dt / 1.5) : Math.max(0, c.fill - dt / CACHE_HOLD);
        if (!on.has(c) && was === 1 && c.served > 0) toast('Datenlager abgeschnitten! Seine Kopien reichen noch ' + CACHE_HOLD + ' s.', 'bad');
        if ((was > 0) !== (c.fill > 0)) G.routeT = 0;
      }
    }
    // digger
    if (!G.dig && G.t >= G.nextDig) {
      const cand = G.edges.filter((e) => !broken(e) && e.used > 0);
      if (cand.length) {
        const scored = cand.map((e) => ({ e, v: cutVictims(e).length }));
        const hurt = scored.filter((s) => s.v > 0);
        let pick: Edge;
        if (hurt.length && Math.random() < 0.8) {
          if (G.digN === 0) {
            hurt.sort((a, b) => a.v - b.v);
            pick = hurt[0].e;
          } // the first one is gentle
          else pick = hurt[Math.floor(Math.random() * hurt.length)].e;
        } else pick = cand[Math.floor(Math.random() * cand.length)];
        G.dig = { e: pick, at: G.t + DIG_WARN };
        G.digN++;
        if (G.digN === 1 && G.cables < 2) {
          G.cables = 2;
          fx('deliv');
        }
        route();
      } else G.nextDig = G.t + 4;
    }
    if (G.dig && G.t >= G.dig.at) {
      const e = G.dig.e,
        lost = cutVictims(e);
      e.brokenUntil = G.t + REPAIR;
      G.stats.digs++;
      G.dig = null;
      G.nextDig = G.t + Math.max(11, rnd(18, 24) - G.t / 25);
      if (lost.length) {
        toast(lost.length === 1 ? 'Kabel kaputt! 1 Haus ist offline.' : 'Kabel kaputt! ' + lost.length + ' Häuser sind offline.', 'bad');
        for (const h of lost) h.cutAt = G.t;
      } else {
        G.stats.saved++;
        toast('Kabel kaputt, aber alle bleiben online. Zweiter Weg!', 'good');
        fx('saved', e);
      }
    }
    for (const e of G.edges)
      if (e.brokenUntil && e.brokenUntil <= G.t) {
        e.brokenUntil = 0;
        fx('flash', e);
      }
    G.routeT -= dt;
    if (G.routeT <= 0) {
      G.routeT = 0.2;
      const before = new Map(G.nodes.filter(isHouse).map((h) => [h, h.state]));
      route();
      for (const [h, s] of before) if (s !== 'ok' && h.state === 'ok' && h.ever) fx('lit', h);
      newOnline();
    }
    // patience and score
    for (const h of G.nodes) {
      if (!isHouse(h)) continue;
      if (h === G.tutH && G.tut === 1) h.pat = 1;
      else if (h.state === 'ok') h.pat = Math.min(1, h.pat + PAT_FILL * dt);
      else if (h.state === 'off') h.pat -= PAT_OFF * dt;
      else h.pat -= PAT_JAM * dt * (1 - h.ok / h.demand) * 1.6;
      G.score += h.ok * dt;
      if (h.ok > 0 && G.t < 60) {
        h.plusT = (h.plusT || 0) - dt * h.ok;
        if (h.plusT <= 0) {
          h.plusT += 1;
          fx('plus', h);
        }
      }
      if (h.pat <= 0) {
        loseHouse(h);
        if (G.over) return;
      }
    }
  }
  function loseHouse(h: NNode) {
    const why = h.state === 'jam' ? 'Kabel zu voll' : h.ever ? 'nur ein Weg' : 'kein Kabel';
    h.type = 'gone';
    h.demand = 0;
    h.ok = 0;
    h.why = why;
    h.lostAt = G.t;
    G.lives--;
    G.stats.lost.push(why);
    fx('lost', h);
    drawLives();
    toast(why === 'nur ein Weg' ? 'Haus verloren! Es hatte nur einen Weg.' : why === 'kein Kabel' ? 'Haus verloren! Es bekam kein Kabel.' : 'Haus verloren! Das Kabel war zu voll.', 'bad');
    if (G.lives <= 0) gameOver();
    else route();
  }
  let endTimer = 0;
  function gameOver() {
    G.over = true;
    G.sel = null;
    G.selE = null;
    G.dig = null;
    G.toast = null;
    G.placing = false;
    for (const n of G.nodes) n.risk = false;
    showTray();
    showChip();
    const sc = Math.floor(G.score);
    let best = 0;
    try {
      best = +(localStorage.getItem(BEST_KEY) ?? 0) || 0;
      if (sc > best) localStorage.setItem(BEST_KEY, String(sc));
    } catch {
      /* no storage: no record */
    }
    const c: Record<string, number> = {};
    for (const w of G.stats.lost) c[w] = (c[w] || 0) + 1;
    const top = Object.keys(c).sort((a, b) => c[b] - c[a])[0];
    $('.nb-endT').textContent = sc + ' Daten' + (sc > best && best ? ' · Rekord!' : '');
    $('.nb-endWhy').textContent =
      top === 'nur ein Weg'
        ? 'Häuser mit nur einem Weg gingen offline, als der Bagger kam.'
        : top === 'kein Kabel'
          ? 'Neue Häuser bekamen kein Kabel. Tipp: Alte Kabel abbauen gibt Kabel zurück.'
          : 'Zu viele Daten auf einem Kabel. Ein zweiter Weg teilt die Last.';
    $('.nb-endStats').textContent = fmt(G.t) + ' · ' + G.stats.houses + ' Häuser · ' + G.stats.saved + ' von ' + G.stats.digs + ' Baggern ohne Ausfall' + (best && sc <= best ? ' · Rekord: ' + best : '');
    clearTimeout(endTimer);
    endTimer = window.setTimeout(
      () => {
        $('.nb-end').classList.remove('hidden');
        stage.finish(); // the door may go on (a second game over does nothing more)
      },
      RM ? 0 : 900,
    );
    updateHud();
  }
  const fmt = (t: number) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');

  // ---------- HUD ----------
  let shownScore = -1,
    bumpTimer = 0;
  function updateHud() {
    const sc = Math.floor(G.score);
    if (sc !== shownScore) {
      const el = $('.nb-score');
      el.textContent = String(sc);
      if (!RM && sc > shownScore && shownScore >= 0 && (sc % 5 === 0 || G.t < 60)) {
        el.classList.add('bump');
        clearTimeout(bumpTimer);
        bumpTimer = window.setTimeout(() => el.classList.remove('bump'), 150);
      }
      shownScore = sc;
    }
    $('.nb-cables').textContent = String(G.cables);
    $('.nb-dbar').style.width = (G.offer ? 100 : G.started ? 100 * Math.max(0, 1 - (G.nextDeliv - G.t) / G.delivLen) : 0) + '%';
    ($('.nb-dbar').parentNode as HTMLElement).classList.toggle('ready', !!G.offer);
    const hs = G.nodes.filter(isHouse);
    let h = '';
    if (G.over) h = '';
    else if (!G.started) h = G.sel === G.nodes[0] ? 'Jetzt das Haus antippen.' : G.sel ? 'Jetzt das Rechenzentrum antippen.' : 'Tippe das Haus an.';
    else if (G.tut === 1 && !G.tutH) h = '<b class="g">Online!</b> Das Haus bekommt jetzt Daten.';
    else if (G.tut === 1) h = G.sel === G.tutH ? 'Das Rechenzentrum ist zu weit. Tippe das <b class="g">erste Haus</b> an.' : G.sel === G.nodes[1] ? 'Jetzt das neue Haus antippen.' : G.sel ? 'Tippe das neue Haus an.' : 'Neues Haus! Tippe es an.';
    else if (G.vtut === 1) h = '<b class="v">Neu: Verteiler!</b> Das Spiel wartet. Tippe auf den blinkenden Platz.';
    else if (G.vtut === 2) h = G.sel === G.vnode ? 'Tippe ein Ziel im <b class="v">großen Kreis</b> an.' : 'Tippe den <b class="v">Verteiler</b> an. Er hat ' + G.vnode!.free + ' eigene Kabel: gratis, weit und dick.';
    else if (G.vtut === 3) h = G.sel === G.vnode ? 'Jetzt ein Haus im großen Kreis antippen.' : G.sel ? 'Jetzt den Verteiler antippen.' : 'Gut! Jetzt noch ein Haus an den Verteiler.';
    else if (G.offer) h = G.dtut === 1 ? '<b class="v">Lieferung!</b> Das Spiel wartet, bis du eins wählst.' : '<b class="v">Pause.</b> Wähle eine Lieferung, dann geht es weiter.';
    else if (G.placing) h = '<b class="v">Pause.</b> Tippe eine freie Stelle für ' + (G.pk === 'cache' ? 'das' : 'den') + ' <b class="v">' + BUILD_NAME[G.pk] + '</b>.';
    else if (G.sel && (G.sel.type === 'radio' || G.sel.type === 'cache') && !G.sel.ever)
      h = '<b class="v">' + BUILD_NAME[G.sel.type] + ':</b> Tippe ein Haus im Kreis, das online ist. Das Kabel bringt ihm die Daten.';
    else if (G.selE) h = 'Kabel abbauen? Tippe auf das Kreuz. Du bekommst es zurück.';
    else if (G.dig) h = '<b class="w">Bagger!</b> Häuser mit <b class="w">!</b> sind gleich offline. Bau ihnen einen zweiten Weg.';
    else if (hs.some((n) => n.state === 'off' && n.cutAt)) h = '<b>Offline!</b> Bau einen anderen Weg, bevor der Ring leer ist.';
    else if (G.sel)
      h =
        G.sel.type === 'sw'
          ? G.sel.free > 0
            ? 'Verteiler: noch <b class="v">' + G.sel.free + ' Gratis-Kabel</b>. Tippe ein Ziel im großen Kreis.'
            : 'Verteiler: Kabel aus deinem Vorrat, weit und extra dick. Tippe ein Ziel.'
          : 'Tippe ein Ziel im Kreis an. Haus oder Rechenzentrum.';
    else if (G.air.some((e) => e.over > 0))
      h = '<b>Funk voll!</b> Alle im Funk-Kreis teilen sich ' + AIR_CAP + ' Daten. Gib großen Häusern ein Kabel.';
    else if (G.cables === 0 && !G.seen.nocab && G.edges.length > 3) {
      h = 'Keine Kabel? Tipp ein Kabel an, um es abzubauen.';
    } else if (G.edges.some((e) => e.over > 0) && !G.seen.upg) h = '<b>Rot</b> = Kabel zu voll. Tippe beide Enden noch mal: dickes Kabel. Oder bau einen zweiten Weg.';
    else if (hs.some((n) => n.state === 'off' && !n.ever) && G.t < 40) h = 'Neues Haus! Verbinde es, bevor sein Ring leer ist.';
    if (G.edges.some((e) => e.cost > 1)) G.seen.upg = true;
    if (G.cables > 0 && G.edges.length > 3 && G.t > 60) G.seen.nocab = true;
    if (h !== G.hint) {
      G.hint = h;
      $('.nb-hint').innerHTML = h;
    }
  }
  function houseSvg(col: string) {
    return '<svg viewBox="0 0 24 24"><path d="M4 21V10.5L12 3l8 7.5V21z" fill="' + col + '"/><rect x="10" y="14" width="4" height="7" fill="' + C.bg + '"/></svg>';
  }
  function drawLives() {
    if (!started) return;
    let s = '';
    for (let i = 0; i < LIVES; i++) s += houseSvg(i < G.lives ? C.fg : C.panel2);
    $('.nb-lives').innerHTML = s;
  }

  // ---------- drawing ----------
  function draw() {
    const now = performance.now();
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(cam.s, cam.s);
    ctx.translate(-cam.x, -cam.y);
    const pulse = RM ? 0.5 : (Math.sin(now / 220) + 1) / 2;
    const blink = RM ? 1 : Math.sin(now / 130) > 0 ? 1 : 0;
    // range circle of selected node
    if (G.sel) {
      ctx.save();
      ctx.setLineDash([5, 6]);
      ctx.strokeStyle = C.dc;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = G.sel.type === 'sw' ? C.sw : C.dc;
      ctx.beginPath();
      ctx.arc(G.sel.x, G.sel.y, reachOf(G.sel), 0, 7);
      ctx.stroke();
      ctx.globalAlpha = 0.06;
      ctx.fillStyle = C.dc;
      ctx.fill();
      ctx.restore();
    }
    // first-move guide: a dashed line from the house to the data centre
    const guide = !G.started ? [G.nodes[1], G.nodes[0]] : G.tut === 1 && G.tutH ? [G.tutH, G.nodes[1]] : null;
    if (guide) {
      const [h, dc] = guide;
      ctx.save();
      ctx.setLineDash([2, 9]);
      ctx.lineCap = 'round';
      ctx.lineDashOffset = RM ? 0 : now / 40;
      ctx.strokeStyle = C.dc;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(h.x, h.y);
      ctx.lineTo(dc.x, dc.y);
      ctx.stroke();
      ctx.restore();
      const tgt = G.sel === h ? dc : h;
      ctx.save();
      ctx.strokeStyle = C.dc;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 1 - pulse * 0.7;
      ctx.beginPath();
      ctx.arc(tgt.x, tgt.y, 30 + pulse * 14, 0, 7);
      ctx.stroke();
      ctx.restore();
    }
    // Verteiler guide: the suggested place, then the Verteiler itself
    if (G.placing && G.ghost) {
      const g = G.ghost;
      ctx.save();
      ctx.globalAlpha = 0.07;
      ctx.fillStyle = C.sw;
      ctx.beginPath();
      ctx.arc(g.x, g.y, VRANGE, 0, 7);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(Math.PI / 4);
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = C.sw;
      ctx.lineWidth = 2.5;
      roundRect(-12, -12, 24, 24, 5);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = C.sw;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 1 - pulse * 0.7;
      ctx.beginPath();
      ctx.arc(g.x, g.y, 26 + pulse * 14, 0, 7);
      ctx.stroke();
      ctx.restore();
    }
    if ((G.vtut === 2 || G.vtut === 3) && G.vnode && G.sel !== G.vnode && !G.sel) {
      const g = G.vnode;
      ctx.save();
      ctx.strokeStyle = C.sw;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 1 - pulse * 0.7;
      ctx.beginPath();
      ctx.arc(g.x, g.y, 28 + pulse * 14, 0, 7);
      ctx.stroke();
      ctx.restore();
    }
    // Funkmast circles and the radio links that carry data
    for (const r of G.nodes) {
      if (r.type !== 'radio') continue;
      ctx.save();
      ctx.globalAlpha = r.ever ? 0.08 : 0.04;
      ctx.fillStyle = C.air;
      ctx.beginPath();
      ctx.arc(r.x, r.y, AIR_R, 0, 7);
      ctx.fill();
      ctx.globalAlpha = r.ever ? 0.5 : 0.3;
      ctx.setLineDash([3, 6]);
      ctx.strokeStyle = C.air;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
    for (const e of G.air) {
      const n = e.used + e.over;
      if (!n) continue;
      const [s, t] = e.dir > 0 ? [e.a, e.b] : [e.b, e.a];
      ctx.save();
      ctx.setLineDash([2, 5]);
      ctx.lineCap = 'round';
      ctx.strokeStyle = e.over > 0 ? C.bad : C.air;
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(t.x, t.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      for (let i = 0; i < e.used; i++) {
        const fr = RM ? (i + 0.5) / n : ((WT / 1000) * (90 / e.len) + i / n) % 1;
        ctx.fillStyle = C.air;
        ctx.beginPath();
        ctx.arc(s.x + (t.x - s.x) * fr, s.y + (t.y - s.y) * fr, 3, 0, 7);
        ctx.fill();
      }
      ctx.restore();
    }
    // edges
    for (const e of G.edges) {
      const { a, b } = e;
      const w = e.level > 2 ? 12 : e.level > 1 ? 9 : 4;
      ctx.save();
      ctx.lineCap = 'round';
      if (broken(e)) {
        const m = mid(e);
        ctx.setLineDash([3, 7]);
        ctx.globalAlpha = 0.6;
        ctx.strokeStyle = C.bad;
        ctx.lineWidth = w * 0.7;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        const left = (e.brokenUntil - G.t) / REPAIR;
        ctx.fillStyle = C.panel;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 12, 0, 7);
        ctx.fill();
        ctx.strokeStyle = C.muted;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
        ctx.stroke();
        ctx.strokeStyle = C.bad;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(m.x - 4, m.y - 4);
        ctx.lineTo(m.x + 4, m.y + 4);
        ctx.moveTo(m.x + 4, m.y - 4);
        ctx.lineTo(m.x - 4, m.y + 4);
        ctx.stroke();
        ctx.restore();
        continue;
      }
      const col = e.over > 0 ? C.bad : e.used > 0 ? C.ok : C.line;
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      if (e.level > 2) {
        ctx.strokeStyle = C.sw;
        ctx.lineWidth = 4;
        ctx.stroke();
      } else if (e.level > 1) {
        ctx.strokeStyle = C.bg;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      if (G.selE === e) {
        ctx.strokeStyle = C.fg;
        ctx.globalAlpha = 0.25;
        ctx.lineWidth = w + 10;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // data packets flowing away from the data centre
      const n = e.used + e.over;
      if (n > 0) {
        const [s, t] = e.dir > 0 ? [a, b] : [b, a];
        for (let i = 0; i < n; i++) {
          const stuck = i >= e.used;
          let fr = RM ? (i + 0.5) / n : ((WT / 1000) * (70 / e.len) + i / n) % 1;
          if (stuck) fr = 0.12 + (i - e.used) * 0.06;
          const x = s.x + (t.x - s.x) * fr,
            y = s.y + (t.y - s.y) * fr;
          ctx.fillStyle = stuck ? C.bad : C.panel;
          ctx.beginPath();
          ctx.arc(x, y, stuck ? 4 : 2.6, 0, 7);
          ctx.fill();
          if (stuck) {
            ctx.strokeStyle = C.bg;
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
        }
      }
      if (e.over > 0 && !(G.dig && G.dig.e === e)) {
        const m = mid(e),
          txt = e.used + e.over + '/' + e.cap;
        ctx.font = '800 12px system-ui,sans-serif';
        const tw = ctx.measureText(txt).width + 12;
        ctx.fillStyle = C.bad;
        roundRect(m.x - tw / 2, m.y - 10, tw, 20, 10);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, m.x, m.y + 0.5);
      }
      if (G.dig && G.dig.e === e) {
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = RM ? 0 : -WT / 40;
        ctx.strokeStyle = blink ? C.warn : C.fg;
        ctx.lineWidth = w + 5;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        const m = mid(e);
        drawDigger(m.x, m.y, (G.dig.at - G.t) / DIG_WARN);
      }
      ctx.restore();
    }
    // remove bubble
    if (G.selE) {
      const m = mid(G.selE);
      ctx.fillStyle = C.bad;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 15, 0, 7);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(m.x - 5, m.y - 5);
      ctx.lineTo(m.x + 5, m.y + 5);
      ctx.moveTo(m.x + 5, m.y - 5);
      ctx.lineTo(m.x - 5, m.y + 5);
      ctx.stroke();
    }
    // nodes
    for (const n of G.nodes) {
      const sel = G.sel === n,
        big = n.type === 'dc' ? 32 : 24;
      if (G.sel && !sel && dist(G.sel, n) <= reachAB(G.sel, n) && n.type !== 'gone') {
        ctx.strokeStyle = n.type === 'sw' || G.sel.type === 'sw' ? C.sw : C.dc;
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.35 + 0.4 * pulse;
        ctx.beginPath();
        ctx.arc(n.x, n.y, big, 0, 7);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (!sel && !G.sel && G.tut >= 2 && isHouse(n) && n.state === 'off' && !n.ever && G.t < 120) {
        ctx.save();
        ctx.strokeStyle = C.dc;
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = (1 - pulse) * 0.6;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 26 + pulse * 10, 0, 7);
        ctx.stroke();
        ctx.restore();
      }
      if (sel) {
        ctx.strokeStyle = C.dc;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(n.x, n.y, big + 2, 0, 7);
        ctx.stroke();
      }
      if (n.type === 'dc') {
        drawDC(n);
        continue;
      }
      if (n.type === 'sw') {
        drawSw(n);
        continue;
      }
      if (n.type === 'radio') {
        drawRadio(n);
        continue;
      }
      if (n.type === 'cache') {
        drawCache(n);
        continue;
      }
      const age = G.t - n.born,
        pop = RM || !G.started ? 1 : Math.min(1, age / 0.35);
      // patience ring (behind)
      if (isHouse(n) && n.pat < 0.999) {
        const col = n.pat < 0.35 ? C.bad : C.warn;
        ctx.strokeStyle = C.panel2;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 20, 0, 7);
        ctx.stroke();
        ctx.strokeStyle = col;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, n.pat));
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.scale(pop, pop);
      if (n.type === 'gone') {
        drawHouse(0, 0, 20, C.panel2, 0, C.muted);
      } else {
        const lit = n.state === 'ok' ? 1 : n.state === 'jam' ? 0.5 : 0;
        if (n.type === 'town') {
          drawHouse(-8, 4, 15, C.fg, lit);
          drawHouse(8, 4, 15, C.fg, lit);
          drawHouse(0, -6, 17, C.fg, lit);
        } else drawHouse(0, 0, 22, C.fg, lit);
      }
      ctx.restore();
      if (!isHouse(n)) continue;
      // demand pips
      const tot = n.demand,
        pw = 8,
        y = n.y - (n.type === 'town' ? 28 : 27);
      for (let i = 0; i < tot; i++) {
        const x = n.x - ((tot - 1) * pw) / 2 + i * pw;
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, 7);
        ctx.fillStyle = i < n.ok ? C.ok : n.state === 'off' ? C.muted : C.bad;
        ctx.fill();
      }
      if (n.risk || (n.state === 'off' && n.cutAt)) {
        const bx = n.x + 15,
          by = n.y + 12,
          r = 8 + (n.risk ? pulse * 2 : 0);
        ctx.fillStyle = n.risk ? C.warn : C.bad;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, 7);
        ctx.fill();
        ctx.fillStyle = n.risk ? '#1d1d1f' : '#fff';
        ctx.font = '900 12px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', bx, by + 0.5);
      }
    }
    // lost house labels (always at the end, briefly during play)
    for (const n of G.nodes) {
      if (n.type !== 'gone') continue;
      if (!G.over && G.t - n.lostAt > 4) continue;
      label(n.x, n.y + 32, n.why!, C.bad);
    }
    // effects
    G.fx = G.fx.filter((f) => now - f.t < 900);
    if (!RM)
      for (const f of G.fx) {
        const k = (now - f.t) / 900;
        if (f.kind === 'flash' && k < 0.6) {
          const e = f.o as Seg,
            kk = k / 0.6;
          ctx.save();
          ctx.globalAlpha = 1 - kk;
          ctx.strokeStyle = C.dc;
          ctx.lineCap = 'round';
          ctx.lineWidth = 6 + 10 * (1 - kk);
          ctx.beginPath();
          ctx.moveTo(e.a.x, e.a.y);
          ctx.lineTo(e.b.x, e.b.y);
          ctx.stroke();
          ctx.restore();
        }
        if (f.kind === 'lit') {
          const n = f.o as NNode;
          ctx.save();
          ctx.globalAlpha = 1 - k;
          ctx.strokeStyle = C.lit;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(n.x, n.y, 18 + k * 30, 0, 7);
          ctx.stroke();
          ctx.fillStyle = C.ok;
          ctx.font = '800 15px system-ui';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.globalAlpha = 1 - k * k;
          ctx.strokeStyle = C.bg;
          ctx.lineWidth = 5;
          ctx.lineJoin = 'round';
          ctx.strokeText('online', n.x, n.y - 38 - k * 14);
          ctx.fillText('online', n.x, n.y - 38 - k * 14);
          ctx.restore();
        }
        if (f.kind === 'plus') {
          const n = f.o as NNode;
          ctx.save();
          ctx.globalAlpha = k < 0.2 ? k * 5 : 1 - (k - 0.2) / 0.8;
          ctx.fillStyle = C.ok;
          ctx.font = '800 14px system-ui';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.strokeStyle = C.bg;
          ctx.lineWidth = 4;
          ctx.lineJoin = 'round';
          ctx.strokeText('+1', n.x, n.y - 36 - k * 22);
          ctx.fillText('+1', n.x, n.y - 36 - k * 22);
          ctx.restore();
        }
        if (f.kind === 'gratis') {
          const m = mid(f.o as Seg);
          ctx.save();
          ctx.globalAlpha = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
          ctx.fillStyle = C.sw;
          ctx.font = '800 14px system-ui';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.strokeStyle = C.bg;
          ctx.lineWidth = 4;
          ctx.lineJoin = 'round';
          ctx.strokeText('gratis', m.x, m.y - 16 - k * 18);
          ctx.fillText('gratis', m.x, m.y - 16 - k * 18);
          ctx.restore();
        }
        if (f.kind === 'saved') {
          const m = mid(f.o as Seg);
          ctx.save();
          ctx.globalAlpha = 1 - k;
          ctx.strokeStyle = C.ok;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(m.x, m.y, 14 + k * 50, 0, 7);
          ctx.stroke();
          ctx.restore();
        }
        if (f.kind === 'lost') {
          const n = f.o as NNode;
          ctx.save();
          ctx.globalAlpha = 1 - k;
          ctx.strokeStyle = C.bad;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(n.x, n.y, 20 + k * 40, 0, 7);
          ctx.stroke();
          ctx.restore();
        }
      }
    ctx.restore();
    if (G.offer && !G.over) {
      // paused: the map is dimmed and says so
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      const cy = (H - inset()) / 2;
      ctx.font = '800 20px system-ui,sans-serif';
      const tw = ctx.measureText('Pause').width + 52;
      ctx.fillStyle = C.sw;
      roundRect(W / 2 - tw / 2, cy - 20, tw, 40, 20);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // two bars
      ctx.fillText('Pause', W / 2 + 11, cy + 1);
      ctx.fillRect(W / 2 - tw / 2 + 17, cy - 8, 4, 16);
      ctx.fillRect(W / 2 - tw / 2 + 24, cy - 8, 4, 16);
      ctx.font = '700 15px system-ui,sans-serif';
      ctx.fillStyle = C.fg;
      ctx.fillText('Wähle unten eine Lieferung.', W / 2, cy + 38);
      ctx.restore();
    }
    // toast
    if (G.toast && now < G.toast.until) {
      const t = G.toast;
      ctx.font = '700 15px system-ui,sans-serif';
      const lines = wrap(t.msg, W - 64),
        h = lines.length * 20 + 18;
      ctx.globalAlpha = RM ? 1 : Math.min(1, (t.until - now) / 300);
      ctx.fillStyle = t.kind === 'bad' ? C.bad : t.kind === 'good' ? C.ok : C.panel;
      const by = H - h - 14 - inset();
      roundRect(16, by, W - 32, h, 14);
      ctx.fill();
      ctx.fillStyle = t.kind ? '#fff' : C.fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((l, i) => ctx.fillText(l, W / 2, by + 9 + 10 + i * 20));
      ctx.globalAlpha = 1;
    }
  }
  function label(x: number, y: number, txt: string, col: string) {
    ctx.font = '800 12px system-ui,sans-serif';
    const tw = ctx.measureText(txt).width + 14;
    ctx.fillStyle = col;
    roundRect(x - tw / 2, y - 11, tw, 22, 11);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, x, y + 0.5);
  }
  function wrap(s: string, maxW: number) {
    const w = s.split(' '),
      out: string[] = [];
    let cur = '';
    for (const x of w) {
      const t = cur ? cur + ' ' + x : x;
      if (ctx.measureText(t).width > maxW && cur) {
        out.push(cur);
        cur = x;
      } else cur = t;
    }
    out.push(cur);
    return out;
  }
  function roundRect(x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function drawHouse(x: number, y: number, s: number, col: string, lit: number, winCol?: string) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x - s / 2, y + s / 2);
    ctx.lineTo(x - s / 2, y - s * 0.05);
    ctx.lineTo(x, y - s / 2);
    ctx.lineTo(x + s / 2, y - s * 0.05);
    ctx.lineTo(x + s / 2, y + s / 2);
    ctx.closePath();
    ctx.fill();
    const ww = s * 0.26;
    ctx.fillStyle = winCol || (lit >= 1 ? C.lit : lit > 0 ? C.warn : C.dark);
    if (lit > 0 && lit < 1 && !RM && Math.sin(performance.now() / 90) > 0) ctx.fillStyle = C.dark;
    ctx.fillRect(x - ww / 2, y + s * 0.05, ww, ww);
  }
  function drawDC(n: NNode) {
    ctx.fillStyle = C.dc;
    roundRect(n.x - 19, n.y - 23, 38, 46, 7);
    ctx.fill();
    ctx.fillStyle = C.bg;
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(n.x - 12, n.y - 15 + i * 11, 24, 3.5);
      ctx.beginPath();
      ctx.arc(n.x + 9, n.y - 13 + i * 11 + 6, 1.8, 0, 7);
      ctx.fill();
    }
  }
  function drawSw(n: NNode) {
    const age = G.t - n.born,
      pop = RM ? 1 : Math.min(1, age / 0.35 + 0.2);
    ctx.save();
    ctx.translate(n.x, n.y);
    ctx.scale(pop, pop);
    ctx.save();
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = C.sw;
    roundRect(-12, -12, 24, 24, 5);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = C.bg;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(-1, 0);
    ctx.lineTo(6, -5);
    ctx.moveTo(-1, 0);
    ctx.lineTo(6, 0);
    ctx.moveTo(-1, 0);
    ctx.lineTo(6, 5);
    ctx.stroke();
    ctx.restore();
    // own cables still in the Verteiler: one dot each
    for (let i = 0; i < n.free; i++) {
      const x = n.x - (n.free - 1) * 4.5 + i * 9,
        y = n.y - 26;
      ctx.beginPath();
      ctx.arc(x, y, 3.6, 0, 7);
      ctx.fillStyle = C.sw;
      ctx.fill();
      ctx.strokeStyle = C.bg;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  function pips(n: NNode, used: number, cap: number, col: string, overCol: string | null) {
    // one dot per data the building can hand out; filled = in use
    const pw = 7,
      y = n.y - 27;
    for (let i = 0; i < cap; i++) {
      const x = n.x - ((cap - 1) * pw) / 2 + i * pw;
      ctx.beginPath();
      ctx.arc(x, y, 2.8, 0, 7);
      ctx.fillStyle = i < used ? overCol || col : C.panel2;
      ctx.fill();
    }
  }
  function popIn(n: NNode) {
    const age = G.t - n.born;
    return RM ? 1 : Math.min(1, age / 0.35 + 0.2);
  }
  function drawRadio(n: NNode) {
    const p = popIn(n);
    ctx.save();
    ctx.translate(n.x, n.y);
    ctx.scale(p, p);
    ctx.strokeStyle = n.ever ? C.air : C.muted;
    ctx.fillStyle = n.ever ? C.air : C.muted;
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(-8, 16);
    ctx.moveTo(0, -6);
    ctx.lineTo(8, 16);
    ctx.moveTo(-5, 8);
    ctx.lineTo(5, 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -8, 4, 0, 7);
    ctx.fill();
    ctx.lineWidth = 2.4;
    for (const r of [8, 14]) {
      ctx.beginPath();
      ctx.arc(0, -8, r, -Math.PI * 0.8, -Math.PI * 0.2);
      ctx.stroke();
    }
    ctx.restore();
    if (n.ever) pips(n, Math.min(n.air, AIR_CAP), AIR_CAP, C.air, G.air.some((e) => e.a === n && e.over > 0) ? C.bad : null);
  }
  function drawCache(n: NNode) {
    const p = popIn(n);
    ctx.save();
    ctx.translate(n.x, n.y);
    ctx.scale(p, p);
    ctx.fillStyle = n.fill > 0 ? C.cache : C.muted;
    ctx.beginPath();
    ctx.moveTo(-15, 15);
    ctx.lineTo(-15, -5);
    ctx.lineTo(0, -15);
    ctx.lineTo(15, -5);
    ctx.lineTo(15, 15);
    ctx.closePath();
    ctx.fill();
    // shelves: as full as its copies are
    ctx.fillStyle = C.bg;
    ctx.fillRect(-10, -2, 20, 5);
    ctx.fillRect(-10, 6, 20, 5);
    ctx.fillStyle = C.lit;
    const f = Math.max(0, n.fill);
    if (f > 0) {
      ctx.fillRect(-10, 6, 20 * Math.min(1, f * 2), 5);
      if (f > 0.5) ctx.fillRect(-10, -2, 20 * Math.min(1, (f - 0.5) * 2), 5);
    }
    ctx.restore();
    if (n.fill > 0) pips(n, n.served, CACHE_CAP, C.cache, null);
  }
  function drawDigger(x: number, y: number, left: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = C.warn;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, 7);
    ctx.fill();
    ctx.strokeStyle = C.fg;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, left));
    ctx.stroke();
    ctx.fillStyle = '#1d1d1f';
    ctx.fillRect(-10, 1, 11, 5);
    ctx.fillRect(-8, -4, 6, 5);
    ctx.strokeStyle = '#1d1d1f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(7, -8);
    ctx.lineTo(10, 2);
    ctx.stroke();
    ctx.fillRect(7, 1, 5, 3);
    ctx.restore();
  }

  function inset() {
    // canvas pixels covered at the bottom by the tray or the chip
    const t = $('.nb-tray'),
      c = $('.nb-chip');
    if (!t.classList.contains('hidden')) return t.offsetHeight + 4;
    if (!c.classList.contains('hidden')) return c.offsetHeight + 10;
    return 0;
  }
  function toWorld(x: number, y: number) {
    return { x: (x - W / 2) / cam.s + cam.x, y: (y - H / 2) / cam.s + cam.y };
  }
  function camTarget(snap: boolean, dt?: number) {
    // fit all nodes, zoomed in while the network is small
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1e9,
      y1 = -1e9;
    for (const n of G.ghost ? [...G.nodes, G.ghost] : G.nodes) {
      x0 = Math.min(x0, n.x);
      y0 = Math.min(y0, n.y);
      x1 = Math.max(x1, n.x);
      y1 = Math.max(y1, n.y);
    }
    const pad = 62;
    const ins = inset(),
      HV = H - ins;
    let s = Math.min(1.9, W / (x1 - x0 + pad * 2), HV / (y1 - y0 + pad * 2.4));
    s = Math.max(1, s);
    let cx = (x0 + x1) / 2,
      cy = (y0 + y1) / 2;
    const hw = W / 2 / s,
      hh = HV / 2 / s;
    cx = Math.max(hw, Math.min(WW - hw, cx));
    cy = Math.max(hh, Math.min(WH - hh, cy));
    cy += ins / 2 / s;
    if ((G.sel || (G.placing && !G.ghost)) && !snap) return; // hold still while the player aims
    if (snap || !dt) {
      cam.s = s;
      cam.x = cx;
      cam.y = cy;
      return;
    }
    const k = 1 - Math.exp(-dt * 2.2);
    cam.s += (s - cam.s) * k;
    cam.x += (cx - cam.x) * k;
    cam.y += (cy - cam.y) * k;
  }
  let raf = 0;
  function frame(ts: number) {
    raf = 0;
    if (!started) {
      // The stage is laid out only after mount: the game starts in the first frame the canvas has a size.
      if (!cv.getBoundingClientRect().width) {
        last = ts;
        raf = requestAnimationFrame(frame);
        return;
      }
      newGame();
      started = true;
      running = true;
      drawLives();
      updateHud();
      last = ts;
    }
    const raw = Math.min(0.1, (ts - last) / 1000),
      dt = raw * SPEED;
    last = ts;
    if (running) {
      step(dt);
      updateHud();
      camTarget(RM, raw);
      if (!G.paused && !G.over) WT += raw * 1000 * (G.slow ? SLOW : 1);
    }
    draw();
    raf = requestAnimationFrame(frame);
  }
  $('.nb-again').onclick = () => {
    $('.nb-end').classList.add('hidden');
    shownScore = -1;
    newGame();
    updateHud();
  };
  raf = requestAnimationFrame((t) => {
    last = t;
    frame(t);
  });

  // Test hook, as in the prototype.
  const W_ = window as unknown as Record<string, unknown>;
  W_.__net = {
    cam, pick, placeSw, suggestSpot, AIR_R, AIR_CAP, CACHE_CAP, ringSpot, reachOf, reachAB, ports, VRANGE, VPORTS, connect, removeEdge, tap, dist, RANGE, broken, cutVictims, reachable, route,
    toScreen: (n: Pt) => ({ x: (n.x - cam.x) * cam.s + W / 2, y: (n.y - cam.y) * cam.s + H / 2 }),
    get G() {
      return G;
    },
    step: (s: number) => {
      for (let i = 0; i < s * 20; i++) step(0.05);
      updateHud();
    },
    pause: () => {
      running = false;
    },
    resume: () => {
      running = true;
    },
    newGame: () => {
      newGame();
      updateHud();
    },
  };

  let pausedAt = 0;
  return {
    pause() {
      // The stage was closed: the world clock and the loop stop.
      if (!raf) return;
      cancelAnimationFrame(raf);
      raf = 0;
      pausedAt = performance.now();
    },
    resume() {
      if (raf) return;
      // Toasts and effects run on the real clock: shift them by the closed time so nothing is lost meanwhile.
      const gap = performance.now() - pausedAt;
      if (started) {
        if (G.toast) G.toast.until += gap;
        for (const f of G.fx) f.t += gap;
      }
      resize();
      raf = requestAnimationFrame((t) => {
        last = t;
        frame(t);
      });
    },
    dispose() {
      cancelAnimationFrame(raf);
      raf = 0;
      clearTimeout(endTimer);
      clearTimeout(bumpTimer);
      removeEventListener('resize', resize);
      darkMQ.removeEventListener('change', onScheme);
      if (W_.__net) delete W_.__net;
    },
  };
}
