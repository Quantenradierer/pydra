/**
 * Uptime: the screen (see docs/advent-uptime.md, "Screen"). A calm list, phone first, one view at a time:
 * - on top one row of numbers (Konto, Kunden, Tag), a thin load line under it and one message line;
 * - „Übersicht“: the internet, „Draußen“ (SaaS), the places with their servers as plain tiles (full-width rows while
 *   there are few, two columns of small tiles when there are many), „Server mieten“ and the last messages. A tile
 *   with trouble says what is wrong and carries its fix as a button: one tap;
 * - a tap on a tile opens its page: „Jetzt“, the areas as text buttons, the jobs of the open area;
 * - plain lines in the gutters connect the tiles (see „the connections“): traffic on the left, database, cache,
 *   backup and an attacker on the right;
 * - the dock at the bottom: a first-time lesson, the worst trouble you cannot see (with its fix), „Du“ with the job
 *   and the queue.
 * On a wide screen the overview and the page stand side by side.
 *
 * Saving: the game is written to localStorage every few seconds and when the stage is closed; the start screen
 * offers to go on with it.
 */
import type { Stage, StageGame } from '../stage.ts';
import { DAY, LOC_ORDER, LOCS, ORCH, PRODS, SAAS, STAGES, T } from './catalog.ts';
import { type Card, type Sel, findCard, firstHot, panelHead, queued, start, startOrQueue, statusLine, tabsOf } from './cards.ts';
import { type What, WHAT } from './glossary.ts';
import {
  G, type Game, type Route, type Server, LESSONS, QMAX, alive, availability, breakNow, byName, cacheSrv, capacity, cfOut, chipList, dbSrv, dbUp, dcDown,
  finishJob, geoOn, has, kind, latMs, loadGame, metrics, newGame, num, poolSrv, promHost, queueFront, r0, replicaSrvs, route, saasOn, say, sees, shopN, step, svcUp,
  unlocked, unqueue,
} from './sim.ts';
import { type Tap, clockRuns, lessonGo, lessonSel, lessonTick, lessonView } from './lessons.ts';

const SAVE_KEY = 'pydra.advent.uptime.save';
/** Small helpers on every server: on a crowded overview a tile names only the main services and counts these. */
const AGENTS = ['nodeexp', 'netdata', 'dd', 'promtail', 'vector', 'logrotate', 'unatt', 'fail2ban', 'crowdsec', 'puppet', 'docker', 'sysd', 'pgdump', 'restic', 'borg', 'bkt', 'patroni'];
/** More servers than this: two columns of small tiles instead of full-width rows. */
const CROWD = 8;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

// ---------- a few line icons (24 × 24, stroke) ----------
const IC: Record<string, string> = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  check: '<path d="M4 12.5l5 5L20 6.5"/>',
  more: '<path d="M6 9l6 6 6-6"/>',
};
const icon = (k: string) => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + (IC[k] ?? '') + '</svg>';
/** A place's name in plain words. */
const placeName = (l: (typeof LOC_ORDER)[number]) =>
  l === 'home' ? 'Keller · dein Internetanschluss' : (l === 'gcp' ? 'Google Cloud ' : 'Hetzner ') + LOCS[l].n + (LOCS[l].region === 'us' ? ' (USA)' : '');

export function readSave(): Game | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? (JSON.parse(raw) as Game) : null;
  } catch {
    return null;
  }
}
function writeSave() {
  try {
    if (!G || G.over) localStorage.removeItem(SAVE_KEY);
    else localStorage.setItem(SAVE_KEY, JSON.stringify(G));
  } catch {
    /* storage full or blocked: the game goes on without saving */
  }
}

export function startUptime(stage: Stage): StageGame {
  const host = stage.host;
  host.innerHTML = `
<div class="up-app">
  <header class="up-top" data-testid="up-hud">
    <div class="st"><b class="up-money" data-testid="up-money">0 €</b><span class="up-rate">+0 €/min</span></div>
    <div class="st"><b><span class="up-cust" data-testid="up-cust">100</span><small> Kunden</small></b><span class="up-capL">Platz für ≈ 0</span></div>
    <div class="st"><b class="up-day">Tag 1</b><span class="up-stage">Keller</span></div>
    <div class="up-load" aria-hidden="true"><i></i></div>
  </header>
  <div class="up-mrow"><div class="up-hint" data-testid="up-hint" aria-live="polite"></div></div>
  <main class="up-body">
    <section class="up-map" data-testid="up-map"></section>
    <section class="up-page hidden" data-testid="up-drawer">
      <button type="button" class="up-back" data-testid="up-back">${icon('back')}Übersicht</button>
      <h2 class="up-pt" data-testid="up-title"></h2>
      <p class="up-ps"></p>
      <p class="up-pc"></p>
      <div class="up-acts" data-testid="up-acts"></div>
    </section>
  </main>
  <footer class="up-dock">
    <div class="up-tut hidden" data-testid="up-tut" aria-live="polite"></div>
    <div class="up-inc hidden" data-testid="up-inc"></div>
    <div class="up-du"><i class="pg"></i><span class="up-busyL" data-testid="up-busy">Du: frei</span><span class="up-left"></span></div>
    <div class="up-q hidden" data-testid="up-q"></div>
  </footer>
  <div class="up-pick" data-testid="up-pick"><div class="hero"><small>Türchen 24 · Uptime</small><h2>Was verkauft dein Shop?</h2><p>Ein Server im Keller, ein Shop, eine Datenbank. So haben die Großen auch angefangen.</p></div></div>
  <div class="up-end hidden" data-testid="up-end"><div class="card"><h2 class="up-endT"></h2><p class="up-endWhy"></p><div class="up-stats up-endStats"></div><div class="up-endB"><button type="button" class="up-again" data-testid="up-again">Nochmal</button></div></div></div>
</div>`;
  const $ = <E extends HTMLElement = HTMLElement>(sel: string) => host.querySelector(sel) as E;
  $('.up-top').append(stage.exitButton);
  // first-time lessons (lessons.ts) only in the game the player sees
  LESSONS.on = true;
  // ✕ always goes straight back to the calendar (stage.ts); the shop is saved first so "Weiterspielen" can go on.
  stage.exitButton.addEventListener('click', () => { if (!G.over) writeSave(); }, { capture: true });
  const body = $('.up-body'), mapEl = $('.up-map'), page = $('.up-page'), acts = $('.up-acts');
  const RM = stage.reducedMotion;
  const Q = new URLSearchParams(location.search);
  let speed = +(Q.get('speed') || 1) || 1;
  /** Wide screen: the overview and the page side by side, each scrolls by itself (CSS). */
  const wideMQ = matchMedia('(min-width: 860px)');
  const wide = () => wideMQ.matches;

  let running = false, started = false, last = 0, raf = 0, lastPanel = 0, lastSave = 0, finished = false;
  /** What is tapped; its page is open. */
  let sel: Sel = null, pageKey = '', endShown = false, ipoShown = false;
  /** The open area per kind of selection (servers share one: the area stays when you open the next server). */
  const areaOf: Record<string, string> = {};
  const kindOf = (k: Sel) => (k === 'net' || k === 'saas' || k === 'add' ? k : 'srv');
  let cur: Card[] = [];
  /** How many of `cur` are „Jetzt“ cards (they come first). */
  let nowN = 0;
  /** A lesson's last step: the page it scrolled for, and the card its text names. */
  let lesShown = '', lesNamed = '';
  /** The card a lesson's fix points at (lessons.ts), or null. */
  let lesTap: Tap | null = null;
  /** Open "Was ist das?" explanations (by glossary key); not saved. */
  const whatOpen = new Set<string>();
  let msgCur: { m: string; cls: string } | null = null, msgAt = 0;
  /** Where the overview was scrolled to before a page opened (phone). */
  let mapTop = 0, lastSel: Sel = null;

  /** The overview's scroll box and the page's (the same on a phone). */
  const mapBox = () => (wide() ? mapEl : body);
  const pageBox = () => (wide() ? page : body);
  /** A tap on a tile (or the top bar, the incident strip): its page opens, with area `t` if given. */
  function choose(k: Sel, t: string | null = null) {
    if (!sel && !wide()) mapTop = body.scrollTop;
    const was = sel;
    sel = k;
    if (k) lastSel = k;
    if (k && t) areaOf[kindOf(k)] = t;
    pageKey = '';
    mapKey = '';
    computeFixes();
    renderMap();
    renderPage();
    if (k !== was) pageBox().scrollTop = 0;
  }
  /** Back to the overview (phone): where it was, with the last tile in view. */
  function close() {
    sel = null;
    pageKey = '';
    mapKey = '';
    renderMap();
    renderPage();
    if (wide()) return;
    body.scrollTop = mapTop;
    const el = lastSel ? (mapEl.querySelector('[data-s="' + lastSel + '"]') as HTMLElement | null) : null;
    if (el) {
      const r = el.getBoundingClientRect(), b = body.getBoundingClientRect();
      if (r.top < b.top || r.bottom > b.bottom) body.scrollTop += r.top - b.top - 40;
    }
  }

  // ---------- the message line ----------
  /** The line is opened to read a long message in full: it holds that message until it is tapped again. */
  let hintOpen = false;
  function msgTick(now: number) {
    // the next message comes after 2.6 s, after 1.6 s when more wait: the line must not lag behind the tiles
    // („fsn-3 down“ after fsn-3 is back up); all of them stay under „Zuletzt“
    if (!G.msgQ.length || hintOpen) return;
    if (msgCur && now - msgAt < (G.msgQ.length > 1 ? 1600 : 2600)) return;
    msgCur = G.msgQ.shift()!;
    msgAt = now;
    const el = $('.up-hint');
    const c = msgCur.cls;
    el.className = 'up-hint ' + (c === 'g' ? 'g' : c === 'w' ? 'w' : c ? 'bad' : '');
    el.innerHTML = '<span class="tx">' + msgCur.m + '</span>';
    const tx = el.querySelector('.tx') as HTMLElement;
    // cut off after two lines: a tap shows all of it
    const more = tx.scrollHeight > tx.clientHeight + 2;
    el.classList.toggle('more', more);
    if (more) el.insertAdjacentHTML('beforeend', '<span class="mo" aria-hidden="true">' + icon('more') + '</span>');
  }
  $('.up-hint').addEventListener('click', () => {
    const el = $('.up-hint');
    if (!hintOpen && !el.classList.contains('more')) return;
    hintOpen = !hintOpen;
    el.classList.toggle('open', hintOpen);
    // after reading, the messages that waited come one by one again
    if (!hintOpen) msgAt = performance.now() - 1600;
  });

  // ---------- fixes: the burning jobs, right on the tiles ----------
  /** Per selection ('net' for the jobs for everything) its burning jobs; rebuilt a few times a second. */
  let fixes = new Map<string, Card[]>();
  /** This fix is the job the admin is doing right now (a second tap would only queue it twice). */
  const runs = (a: Card) => !!G.busy && !!a.act && G.busy.act.id === a.act.id && G.busy.act.s === a.act.s && G.busy.act.x === a.act.x;
  const isTut = (k: Sel, a: Card) => !!lesTap && k === lesTap.sel && a.label === lesTap.label && !!a.act && !runs(a);
  function computeFixes() {
    const m = new Map<string, Card[]>();
    const netNow = tabsOf('net').Jetzt ?? [];
    const glob = new Set(netNow.filter((a) => a.act).map((a) => a.label));
    const g = netNow.filter((a) => a.act && (a.hot || isTut('net', a)));
    if (g.length) m.set('net', g);
    for (const s of G.servers) {
      const now = tabsOf(s.name).Jetzt ?? [];
      const f = now.filter((a) => a.act && ((a.hot && !glob.has(a.label)) || isTut(s.name, a)));
      if (f.length) m.set(s.name, f);
    }
    fixes = m;
  }
  const busyNow = () => !!G.busy || G.q.length > 0;
  function fixBtn(k: string, a: Card, warn = false): string {
    const busy = busyNow();
    const run = runs(a);
    const waits = busy && (run || queued(a));
    const off = !!a.dis || waits || (busy && G.q.length >= QMAX);
    const tail = a.dis ? a.dis : run ? 'läuft' : waits ? 'wartet' : (busy ? 'danach · ' : '') + (a.secs ? a.secs + ' s' : 'los') + (a.cost ? ' · ' + a.cost : '');
    return '<button type="button" class="fix' + (warn ? ' w' : '') + (isTut(k, a) ? ' tut' : '') + (waits ? ' qd' : '') + '" data-k="' + esc(k) + '" data-l="' + esc(a.label ?? '') + '"' + (off ? ' disabled' : '') + '>' +
      '<span class="fl">' + a.label + '</span><span class="fs">' + tail + '</span></button>';
  }
  const fixKey = () => [...fixes].map(([k, f]) => k + ':' + f.map((a) => [a.label, a.dis, a.secs, queued(a), isTut(k, a), runs(a)].join()).join('/')).join() + busyNow() + (G.q.length >= QMAX);
  /** The player's tap on a job (a fix on a tile, a job on a page). `now`: the card stands in „Jetzt“. */
  function runCard(a: Card, k: Sel, now: boolean) {
    if (!a.act) return;
    if (a.act.id === 'speed') {
      speed = a.act.n ?? 1;
    } else {
      const r = startOrQueue(a, k, now && isTut(k, a));
      if (r === '') {
        shake();
        if (G.q.length >= QMAX) say('Die Warteschlange ist voll: ' + QMAX + ' Aufgaben warten schon.', 'w');
      }
    }
    pageKey = '';
    mapKey = '';
    computeFixes();
    renderPage();
    renderMap();
  }
  function tapFix(b: HTMLButtonElement) {
    const k = b.dataset.k!, l = b.dataset.l!;
    const a = (tabsOf(k).Jetzt ?? []).find((c) => c.label === l && !!c.act);
    if (a) runCard(a, k, true);
  }

  // ---------- the page of a tile ----------
  function cardHTML(a: Card, i: number, busy: boolean, now: boolean): string {
    if (a.grp) {
      if (!a.what || !WHAT[a.what]) return '<div class="grp"><span>' + a.grp + '</span></div>';
      const open = whatOpen.has(a.what);
      return '<div class="grp"><span>' + a.grp + '</span><button type="button" class="up-what' + (open ? ' on' : '') + '" data-w="' + a.what + '" aria-expanded="' + open + '">' + (open ? 'Schließen' : 'Was ist das?') + '</button></div>' + (open ? whatHTML(WHAT[a.what]!) : '');
    }
    if (a.html) return '<div class="htm">' + a.html + '</div>';
    if (a.info && !a.act) return '<div class="note"><b>' + a.label + '</b>' + (a.sub ? '<span>' + a.sub + '</span>' : '') + '</div>';
    const pm = [...(a.plus ?? []).map((x) => '<li class="p">' + x + '</li>'), ...(a.minus ?? []).map((x) => '<li class="m">' + x + '</li>')];
    // while the admin is busy a tap puts the job in the queue; a job that already waits says so
    const run = now && runs(a);
    const waits = busy && (run || queued(a));
    const go = run ? '<span class="go st">läuft</span>' : a.dis
      ? (a.on || a.dis === 'aktiv' ? '<span class="go st on">' + icon('check') + a.dis + '</span>' : '<span class="go st">' + a.dis + '</span>')
      : waits ? '<span class="go st">wartet</span>'
      : '<span class="go"><b>' + (busy ? 'Danach' : a.secs ? a.secs + ' s' : 'Los') + '</b>' + (busy && a.secs ? '<small>' + a.secs + ' s</small>' : '') + (a.cost ? '<small>' + a.cost + '</small>' : '') + '</span>';
    const off = !!a.dis || !a.act || waits || (busy && G.q.length >= QMAX && a.act.id !== 'speed');
    const tut = now && isTut(sel, a);
    return '<button type="button" class="act' + (a.hot ? ' hot' : '') + (!now && lesNamed && a.label === lesNamed ? ' named' : '') + (a.on ? ' on' : '') + (waits ? ' qd' : '') + (tut ? ' tut' : '') + '" data-a="' + i + '"' + (off ? ' disabled' : '') + '>' +
      '<span class="tx"><span class="h">' + a.label + (a.where ? ' <em>' + a.where + '</em>' : '') + '</span>' +
      (a.sub ? '<span class="sub">' + a.sub + '</span>' : '') + (pm.length ? '<ul class="pm">' + pm.join('') + '</ul>' : '') + '</span>' + go + '</button>';
  }
  function whatHTML(w: What): string {
    return '<div class="up-whatbox" data-testid="up-what">' + w.p.map((x) => '<p>' + x + '</p>').join('') + (w.t ? '<dl>' + w.t.map(([a, b]) => '<div><dt>' + a + '</dt><dd>' + b + '</dd></div>').join('') + '</dl>' : '') + '</div>';
  }
  function speedCards(): Card[] {
    return [
      { grp: 'Tempo' },
      ...[1, 2, 3].map((n): Card => ({ label: n + '× Tempo', sub: n === 1 ? 'Wie gedacht: Zeit zum Lesen.' : 'Alles läuft ' + n + '-mal so schnell, auch die Ausfälle.', on: speed === n, dis: speed === n ? 'aktiv' : undefined, act: { id: 'speed', n } })),
    ];
  }
  /** The count on an area's button: jobs you can start now. */
  function areaCount(cs: Card[]): string {
    const n = cs.filter((a) => a.act && !a.html && !a.dis).length;
    return n ? String(n) : '';
  }
  /** Which view shows: on a phone the overview or a page; on a wide screen both. */
  function placeViews() {
    const w = wide();
    if (w && !sel && started) {
      choose(lastSel && (lastSel === 'net' || lastSel === 'saas' || lastSel === 'add' || byName(lastSel)) ? lastSel : 'net');
      return;
    }
    mapEl.classList.toggle('hidden', !w && !!sel);
    page.classList.toggle('hidden', !sel);
  }
  function renderPage() {
    const head = sel ? panelHead(sel) : null;
    if (!head) {
      sel = null;
      pageKey = 'none';
      placeViews();
      return;
    }
    const A = tabsOf(sel);
    if (sel === 'net') A.Geschäft = [...(A.Geschäft ?? []), ...speedCards()];
    const real = (k: string) => A[k]!.some((a) => !a.grp);
    // a lesson about this place: its box says what is going on (no „Was ist los?“ twice); while it explains and
    // guides the fix the page shows only „Jetzt“, its last step opens the area it names
    const les = G.les?.b && lessonSel() === sel ? G.les : null;
    const now = (A.Jetzt && real('Jetzt') ? A.Jetzt : []).filter((a) => !(les && a.info && a.label === 'Was ist los?'));
    const names = les && les.n < 2 && now.length ? [] : Object.keys(A).filter((k) => k !== 'Jetzt' && real(k));
    const lesArea = les && les.n === 2 ? lesAreaOf(names) : null;
    if (lesArea) areaOf[kindOf(sel)] = lesArea;
    lesNamed = lesArea ? /→ „([^“]+)“/.exec(lessonView()?.text ?? '')?.[1] ?? '' : '';
    const want = areaOf[kindOf(sel)];
    const tab = want && names.includes(want) ? want : names.find((n) => !G.fresh.includes(n)) ?? names[0] ?? null;
    // an area that just opened (soft start) says „neu“ until the player looks at it
    if (tab && G.fresh.includes(tab)) G.fresh = G.fresh.filter((n) => n !== tab);
    const area = tab ? A[tab]! : [];
    const busy = busyNow();
    const k = [sel, head.title, head.sub, tab, busy, les ? les.k + les.n : '', G.busy?.label ?? '', G.q.length, G.q.map((j) => j.label + j.act.s).join(), names.map((n) => n + areaCount(A[n]!)).join(), [...whatOpen].join(), G.fresh.join(), lesTap ? lesTap.sel + lesTap.label : '',
      [...now, ...area].map((a) => (a.grp ?? a.html ?? '') + a.label + a.sub + a.secs + a.dis + a.on + a.hot + a.cost + (a.minus ?? []).join() + (a.plus ?? []).join()).join()].join('|');
    placeViews();
    if (k === pageKey) return;
    pageKey = k;
    cur = [...now, ...area];
    nowN = now.length;
    setT($('.up-pt'), head.title);
    const ps = $('.up-ps');
    setT(ps, head.sub);
    ps.classList.toggle('bad', /^down|^irgendwas/.test(head.sub));
    const hot = now.some((a) => a.hot);
    const tabs = !names.length ? '' : names.length > 1
      ? '<div class="up-tabs' + (names.length > 4 ? ' grid' : '') + '" data-testid="up-tabs" role="tablist">' + names.map((n) => {
        const c = areaCount(A[n]!), nw = G.fresh.includes(n);
        return '<button type="button" role="tab" aria-selected="' + (n === tab) + '" data-t="' + esc(n) + '" class="' + (n === tab ? 'on' : '') + (nw ? ' new' : '') + '">' + n + (nw ? '<span class="nw">neu</span>' : c ? '<span class="ct">' + c + '</span>' : '') + '</button>';
      }).join('') + '</div>'
      : '<div class="up-tabs one" data-testid="up-tabs">' + (tab ? '<span class="solo">' + tab + '</span>' : '') + '</div>';
    acts.innerHTML =
      (now.length ? '<div class="nowb' + (hot ? ' hot' : '') + '"><h3 class="nowh">' + (hot ? 'Jetzt' : 'Jetzt möglich') + '</h3>' + now.map((a, i) => cardHTML(a, i, busy, true)).join('') + '</div>' : '') +
      tabs + (names.length ? '<div class="area">' + area.map((a, i) => cardHTML(a, i + nowN, busy, false)).join('') + (tab && !area.length ? '<div class="note">Hier gibt es gerade nichts zu tun.</div>' : '') + '</div>' : '');
    // the lesson's last step: the area it names comes into view, its card outlined
    if (lesArea && lesShown !== les!.k + sel) {
      lesShown = les!.k + sel;
      requestAnimationFrame(() => {
        const card = acts.querySelector('.area .act.named') as HTMLElement | null;
        const row = card ?? (acts.querySelector('.up-tabs') as HTMLElement | null);
        if (!row) return;
        const box = pageBox();
        const top = box.scrollTop + row.getBoundingClientRect().top - box.getBoundingClientRect().top - (card ? 60 : 8);
        box.scrollTo({ top, behavior: RM ? 'auto' : 'smooth' });
      });
    }
  }
  /** The first area a lesson's text names („Bereich „Logs““) that this page has. */
  function lesAreaOf(names: string[]): string | null {
    const v = lessonView();
    if (!v) return null;
    for (const m of v.text.matchAll(/Bereich[e]? „([^“]+)“/g)) if (names.includes(m[1]!)) return m[1]!;
    return null;
  }
  acts.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const tb = t.closest('.up-tabs button') as HTMLButtonElement | null;
    if (tb) {
      areaOf[kindOf(sel)] = tb.dataset.t!;
      pageKey = '';
      renderPage();
      // the open area's first job comes into view under the row of areas
      const row = acts.querySelector('.up-tabs') as HTMLElement | null;
      const box = pageBox();
      if (row) {
        const r = row.getBoundingClientRect(), b = box.getBoundingClientRect();
        if (r.top < b.top) box.scrollTop += r.top - b.top - 8;
      }
      return;
    }
    const w = t.closest('.up-what') as HTMLButtonElement | null;
    if (w) {
      const key = w.dataset.w!;
      if (whatOpen.has(key)) whatOpen.delete(key);
      else whatOpen.add(key);
      pageKey = '';
      renderPage();
      return;
    }
    const b = t.closest('.act') as HTMLButtonElement | null;
    if (!b || b.disabled) return;
    const i = +b.dataset.a!;
    const a = cur[i];
    if (a) runCard(a, sel, i < nowN);
  });
  $('.up-back').addEventListener('click', close);

  // ---------- the dock: lesson, trouble out of sight, what you do now and next ----------
  let qKey = '';
  /** A job's label with its server („Neustarten · ash-3“): „Du“ and „Danach“ say where, not only what. */
  const jobName = (label: string, a: { s?: string }) => label + (a.s && byName(a.s) && !label.includes(a.s) ? ' · ' + a.s : '');
  function queueBox() {
    const key = G.q.map((j) => j.jl + (j.les ? '!' : '') + (j.hot ? '*' : '')).join('|');
    if (key === qKey) return;
    qKey = key;
    const el = $('.up-q');
    el.classList.toggle('hidden', !G.q.length);
    el.innerHTML = G.q.length
      ? '<div class="qh">Danach</div>' + G.q.map((j, i) => '<div class="qj' + (j.hot ? ' hot' : '') + '" data-testid="up-qj"><span class="qn">' + (i + 1) + '. ' + jobName(j.jl, j.act) + '</span>' + (i > 0 && !j.les ? '<button type="button" class="qf" data-i="' + i + '" aria-label="„' + j.jl + '“ nach vorn">' + icon('up') + '</button>' : '') + (j.les ? '' : '<button type="button" class="qx" data-i="' + i + '" aria-label="„' + j.jl + '“ streichen">' + icon('close') + '</button>') + '</div>').join('')
      : '';
  }
  $('.up-q').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
    if (!b) return;
    const i = +b.dataset.i!;
    if (b.classList.contains('qx')) unqueue(i);
    else queueFront(i);
    queueBox();
    pageKey = '';
    mapKey = '';
    computeFixes();
  });
  function shake() {
    const el = $('.up-du');
    el.classList.remove('shake');
    void el.offsetWidth;
    if (!RM) el.classList.add('shake');
  }

  /** The incident strip: the worst trouble whose fix is not on screen, with its fix right there. */
  let incKey = '';
  const onScreen = (el: Element | null, box: HTMLElement) => {
    if (!el) return false;
    const r = el.getBoundingClientRect(), b = box.getBoundingClientRect();
    return r.height > 0 && r.bottom > b.top + 8 && r.top < b.bottom - 8;
  };
  function incident() {
    let pick: { k: string; bad: boolean; dir: string } | null = null, more = 0;
    if (!G.les) {
      for (const [k, f] of fixes) {
        // a trouble whose fix the admin is doing already needs nothing more from you
        if (!f.some((a) => !runs(a))) continue;
        const el = mapEl.querySelector('[data-s="' + k + '"] .fix');
        const seen = (wide() || !sel) && onScreen(el, mapBox());
        const inPage = sel === k && onScreen(acts.querySelector('.nowb'), pageBox());
        if (seen || inPage) continue;
        const s = byName(k);
        const bad = k === 'net' || !!s?.fail || !!s?.rebuild || !!s?.minerKnown;
        const r = el?.getBoundingClientRect();
        const dir = !sel || wide() ? (r && r.top < mapBox().getBoundingClientRect().top ? 'up' : 'down') : '';
        if (!pick || (bad && !pick.bad)) {
          if (pick) more++;
          pick = { k, bad, dir };
        } else more++;
      }
    }
    const el = $('.up-inc');
    const f = pick ? fixes.get(pick.k)!.find((a) => !runs(a))! : null;
    const s = pick ? byName(pick.k) : null;
    const what = !pick || !f ? '' : s ? troubleOf(s) : (f.sub?.split(/[.:] /)[0] ?? 'betrifft alle Server');
    const key = pick && f ? pick.k + pick.dir + more + what + fixBtn(pick.k, f, !pick.bad) : '';
    if (key === incKey) return;
    incKey = key;
    el.classList.toggle('hidden', !pick);
    if (!pick || !f) {
      el.innerHTML = '';
      return;
    }
    el.className = 'up-inc' + (pick.bad ? ' bad' : ' w');
    el.innerHTML = '<button type="button" class="ig" data-go="' + esc(pick.k) + '">' + (pick.dir ? icon(pick.dir) : '') + '<span class="iw"><b>' + (s ? s.name : 'Internet') + (more ? ' <small>+' + more + ' weitere</small>' : '') + '</b><span>' + what + '</span></span></button>' + fixBtn(pick.k, f, !pick.bad);
  }
  /** What is wrong with `s`, in words (the tile and the incident strip say the trouble, not the meters). */
  function troubleOf(s: Server): string {
    if (s.rebuild) return 'wird neu aufgesetzt';
    if (s.fail && s.aware) return statusLine(s);
    if (s.minerKnown) return 'Einbruch: ein fremdes Programm läuft';
    if (G.hacker?.s === s.name) return 'Angreifer rät SSH-Passwörter';
    if (s.cve && !s.cve.patched) return 'Sicherheitslücke in ' + s.cve.n;
    if (s.warn.disk) return 'Disk ' + r0(s.disk) + ' %: fast voll';
    if (s.warn.ram) return 'RAM ' + r0(s.ram) + ' %: fast voll';
    if (s.suspect) return 'irgendwas stimmt nicht';
    return statusLine(s);
  }
  $('.up-inc').addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const fx = t.closest('.fix') as HTMLButtonElement | null;
    if (fx) {
      if (!fx.disabled) tapFix(fx);
      return;
    }
    const g = t.closest('.ig') as HTMLElement | null;
    if (g) choose(g.dataset.go!);
  });

  // ---------- first-time lessons (lessons.ts): a card in the dock ----------
  let boxKey = '', scrolledTo = '', lesStep = '';
  function lessonBox() {
    // a first-time lesson (lessons.ts): when it begins, its place's page opens
    if (lessonTick()) {
      choose(lessonSel());
      scrolledTo = '';
    }
    let head = '', text = '', btn = '', id = '', guiding = false;
    lesTap = null;
    const v = lessonView();
    if (v) {
      lesTap = v.go ? null : v.tap;
      guiding = !v.go;
      head = '<span class="k">Zum ersten Mal: </span><b>' + v.title + '</b><span class="n"> · ' + v.n + ' von ' + v.of + '</span>';
      text = v.go ? v.text : guide(v.tap);
      btn = v.go ?? '';
      id = v.k + v.n;
    }
    const frozen = !!head && !clockRuns();
    const key = head + text + btn + frozen + guiding;
    if (key === boxKey) return;
    // the last step names where it is prevented („Bereich „Logs“ → „logrotate““): that page opens on it
    if (v && v.go && v.n === v.of && v.n > 1 && id !== lesStep) {
      lesStep = id;
      const ls = lessonSel();
      const A = ls ? tabsOf(ls) : {};
      if (ls && sel !== ls && [...v.text.matchAll(/Bereich[e]? „([^“]+)“/g)].some((m) => !!A[m[1]!]?.some((a) => !a.grp))) choose(ls);
    }
    boxKey = key;
    pageKey = '';
    mapKey = '';
    const el = $('.up-tut');
    if (!head) {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }
    el.classList.remove('hidden');
    el.classList.toggle('guide', guiding);
    el.dataset.step = id;
    // while it guides a fix, the full text is folded away: the card only says the next tap
    const frz = frozen ? '<span class="frz">Zeit steht</span>' : '';
    el.innerHTML =
      '<div class="th">' + head + '</div>' +
      '<p class="tx">' + text + '</p>' +
      (guiding && v ? '<details><summary><span>Was passiert ist</span>' + frz + '</summary><p>' + v.text + '</p></details>' : '') +
      (btn ? '<div class="gr">' + frz + '<button type="button" class="go" data-testid="up-tut-go">' + btn + '</button></div>' : '');
  }
  /** The next tap of a lesson's fix, in words (the marked buttons show it too). */
  function guide(t: Tap | null): string {
    if (G.busy) {
      const nx = G.q.find((j) => j.les);
      return 'Läuft: „' + G.busy.label + '“, noch ' + Math.ceil(G.busy.left) + ' s.' + (nx ? ' Danach: „' + nx.jl + '“.' : t && G.busy.act.id !== t.act ? ' <b>Tippe „' + t.label + '“: es kommt als Nächstes dran.</b>' : '');
    }
    if (!t) return '';
    if (sel === t.sel) return '<b>Tippe „' + t.label + '“.</b> Der Knopf ist markiert.';
    return '<b>Tippe „' + t.label + '“ ' + (t.sel === 'net' ? 'beim Internet' : 'bei ' + t.sel) + '.</b> Der Knopf ist markiert.';
  }
  $('.up-tut').addEventListener('click', (e) => {
    if (!(e.target as HTMLElement).closest('button')) return;
    lessonGo();
    boxKey = '';
    lessonBox();
  });
  /** A lesson's next tap comes into view. */
  function lessonScroll() {
    if (!lesTap || G.busy) return;
    const inPage = sel ? (acts.querySelector('.act.tut') as HTMLElement | null) : null;
    const target = inPage ?? (!sel || wide() ? (mapEl.querySelector('.fix.tut') as HTMLElement | null) : null);
    const key = target ? (target.dataset.l ?? target.textContent ?? '') + sel : '';
    if (!target || key === scrolledTo) return;
    scrolledTo = key;
    if (onScreen(target, inPage ? pageBox() : mapBox())) return;
    target.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' });
  }

  // ---------- the overview ----------
  let mapKey = '';
  const srvEls = new Map<string, HTMLElement>();
  const crowded = () => G.servers.length > CROWD;
  const needs = (s: Server): '' | 'bad' | 'warn' =>
    s.rebuild || (!!s.fail && s.aware) || s.minerKnown ? 'bad' : s.suspect || (s.cve && !s.cve.patched) || G.hacker?.s === s.name || s.warn.disk || s.warn.ram ? 'warn' : '';
  const modName = (t: string) => (t === 'cp' ? 'Control Plane' : T[t]?.n ?? t);
  const barsOn = (s: Server) => !s.readyAt && (unlocked('mon') || sees(s));
  function srvHTML(s: Server, many: boolean, hub = false): string {
    const need = needs(s);
    const fx = fixes.get(s.name) ?? [];
    const cls = (need ? ' ' + need : '') + (lastSel === s.name && wide() && sel === s.name ? ' sel' : '') + (fx.length || hub ? ' wide' : '') + (lesTap?.sel === s.name || (G.les?.b && G.les.s === s.name) ? ' les' : '');
    const fixH = fx.length ? '<span class="fixes">' + fx.slice(0, 2).map((a) => fixBtn(s.name, a, need !== 'bad')).join('') + '</span>' : '';
    return '<div class="srv' + (many ? ' tile' : ' row') + cls + '" data-s="' + s.name + '"><button type="button" class="uh" data-testid="up-srv-' + s.name + '">' +
      '<span class="r1"><b class="hn">' + s.name + '</b><span class="kd">' + kind(s).n + '</span></span>' +
      '<span class="r3" data-v="vals"></span><span class="r2" data-v="roles"></span></button>' + fixH + '</div>';
  }
  /** Why a running server's tile shows „?“: nothing measures it, or the Prometheus that would is not answering.
   *  A server that is down says nothing here (you do not know it yet). */
  function noVals(s: Server): string {
    if (!alive(s) || s.peek > G.t) return '';
    const h = has(s, 'prom') ? s : has(s, 'nodeexp') ? promHost() : null;
    if (h && !svcUp(h)) return 'Prometheus' + (h !== s ? ' (' + h.name + ')' : '') + ' antwortet nicht';
    if (has(s, 'nodeexp') && !h) return 'kein Prometheus holt sie ab';
    return metrics(s) ? '' : 'hier misst nichts';
  }
  const bandOn = () => unlocked('mon') || SAAS.some(([k]) => saasOn(k));
  const saasBad = (k: string) => (k === 'cf' && cfOut()) || (k === 'hlb' && dcDown('fsn')) || (k === 'mpg' && G.maint > G.t) || (k === 'ts' && G.tsDown > G.t) || (k === 'gke' && dcDown('gcp'));
  function renderMap() {
    const many = crowded();
    const netB = (G.spike ? '<span class="w">Ansturm ×' + G.spike.m + '</span>' : G.ddos ? '<span class="bad">DDoS-Angriff</span>' : '') + (G.complained && G.served < 0.25 ? '<span class="bad">Kunden beschweren sich</span>' : '');
    const sc = SAAS.filter(([k]) => saasOn(k));
    const add = G.servers.length < STAGES[G.stage]!.maxS && unlocked('rent');
    const hb = many ? hubs(route()) : new Set<string>();
    const key = [
      [...hb].join(),
      many, sel, wide(), netB, bandOn(), sc.map(([k]) => k + saasBad(k)).join(), add, G.servers.length, G.prod, fixKey(), lesTap?.sel, G.les?.b && G.les.s,
      LOC_ORDER.map((l) => l + dcDown(l)).join(), G.log.join('|'),
      G.servers.map((s) => [s.name, s.loc, s.kind, needs(s)].join(':')).join(),
    ].join('|');
    if (key === mapKey) return;
    mapKey = key;
    const nf = fixes.get('net') ?? [];
    let h = '<svg class="up-wires" aria-hidden="true"></svg><div class="srv row net' + (nf.length ? ' wide bad' : netB.includes('bad') ? ' bad' : netB ? ' warn' : '') + (wide() && sel === 'net' ? ' sel' : '') + '" data-s="net"><button type="button" class="uh" data-testid="up-net"><span class="r1"><b class="hn">Internet</b><span class="kd">' + PRODS[G.prod]!.i + ' ' + PRODS[G.prod]!.n + '</span></span>' +
      '<span class="r3">' + (netB || '<span data-v="dns"></span>') + '</span>' + (netB ? '<span class="r2" data-v="dns"></span>' : '') + '</button>' +
      (nf.length ? '<span class="fixes">' + nf.slice(0, 3).map((a) => fixBtn('net', a)).join('') + '</span>' : '') + '</div>';
    if (bandOn()) {
      h += '<div class="srv row saas' + (sc.some(([k]) => saasBad(k)) ? ' bad' : '') + (wide() && sel === 'saas' ? ' sel' : '') + '" data-s="saas"><button type="button" class="uh"><span class="r1"><b class="hn">Draußen</b><span class="kd">Dienste, die woanders laufen</span></span><span class="r4">' +
        (sc.length ? sc.map(([k, n]) => (saasBad(k) ? '<span class="bad">' + n + ' gestört</span>' : n)).join(', ') : 'noch keine: tippen, um eins zu buchen') + '</span></button></div>';
    }
    // the legend of the lines stands on top, where the lines start (under the overview nobody saw it)
    h += '<div class="up-leg" aria-label="Linien"></div>';
    for (const loc of LOC_ORDER) {
      // a crowded place shows its hubs first, full width: the lines reach them
      const ss = G.servers.filter((s) => s.loc === loc).sort((a, b) => +hb.has(b.name) - +hb.has(a.name));
      if (!ss.length) continue;
      const out = dcDown(loc);
      h += '<h3 class="plh' + (out ? ' bad' : '') + '" data-loc="' + loc + '"><span>' + placeName(loc) + (out ? ' · Stromausfall' : '') + '</span><span class="n">' + ss.length + '</span></h3><div class="plc' + (many ? ' many' : '') + '">' + ss.map((s) => srvHTML(s, many, hb.has(s.name))).join('') + '</div>';
    }
    if (add) h += '<div class="srv add' + (wide() && sel === 'add' ? ' sel' : '') + '" data-s="add"><button type="button" class="uh"><span class="r1"><b class="hn">+ Server mieten</b><span class="kd">' + G.servers.length + ' von ' + STAGES[G.stage]!.maxS + '</span></span></button></div>';
    if (G.log.length) h += '<div class="up-log"><h3>Zuletzt</h3>' + G.log.map((m) => '<p>' + m + '</p>').join('') + '</div>';
    mapEl.innerHTML = h;
    wireKey = '';
    wireCount = '';
    srvEls.clear();
    valKey.clear();
    for (const el of mapEl.querySelectorAll<HTMLElement>('.srv[data-s]')) if (byName(el.dataset.s)) srvEls.set(el.dataset.s!, el);
  }
  mapEl.addEventListener('click', (e) => {
    if (!started || G.over) return;
    const t = e.target as HTMLElement;
    const fx = t.closest('.fix') as HTMLButtonElement | null;
    if (fx) {
      if (!fx.disabled) tapFix(fx);
      return;
    }
    const u = t.closest('.uh') as HTMLElement | null;
    const b = u?.closest('[data-s]') as HTMLElement | null;
    if (b) choose(b.dataset.s!);
  });
  const setT = (el: Element | null, t: string) => {
    if (el && el.textContent !== t) el.textContent = t;
  };
  const valKey = new Map<Element, string>();
  const setH = (el: Element | null, h: string) => {
    if (!el || valKey.get(el) === h) return;
    valKey.set(el, h);
    el.innerHTML = h;
  };
  const vc = (v: number) => (v >= 100 ? 'bad' : v >= 85 ? 'w' : '');
  /** The numbers on the tiles, every frame (the tiles themselves are rebuilt only when something else changed). */
  function mapValues(R: Route, W: Wiring) {
    const inst = R.targets.concat(R.usTargets).reduce((a, x) => a + shopN(x), 0);
    const per = inst ? G.cust / inst : 0;
    const many = crowded();
    for (const [n, el] of srvEls) {
      const s = byName(n);
      if (!s) continue;
      const vEl = el.querySelector('[data-v=vals]'), rEl = el.querySelector('[data-v=roles]');
      if (s.readyAt) {
        setH(vEl, 'wird geliefert … ' + Math.max(0, Math.ceil(s.readyAt - G.t)) + ' s');
        setH(rEl, '');
        continue;
      }
      const k = sees(s), down = !!s.fail || s.rebuild;
      const fx = G.fx.find((f) => f.s === n && G.t - f.t0 < 2.5);
      const need = needs(s);
      let v: string;
      if (need || fixes.has(n) || fx) v = '<span class="' + (need === 'bad' || fx || s.fail ? 'bad' : 'w') + '">' + (fx ? '✕ ' + fx.txt : troubleOf(s)) + '</span>';
      else if (!barsOn(s)) v = statusLine(s);
      else if (!k && noVals(s)) v = '<span class="nv">Werte ?: ' + noVals(s) + '</span>';
      else {
        const items: [string, number, boolean][] = [['CPU', s.cpu, k && !down], ['RAM', s.ram, k && !down], ['Disk', s.disk, k && !(s.fail && s.fail.whole)]];
        const shown = many ? [items.filter((x) => x[2]).reduce<[string, number, boolean] | null>((a, b) => (!a || b[1] > a[1] ? b : a), null) ?? ['Werte', 0, false]] : items;
        // the value and a thin meter under it (grey; amber and red only when it gets full)
        v = shown.map(([l, x, kn]) => '<span class="mv ' + (kn ? vc(x) : '') + '">' + l + ' ' + (kn ? r0(x) + ' %' : '?') + '<i><b style="width:' + (kn ? Math.min(100, Math.round(x)) : 0) + '%"></b></i></span>').join('');
        const ms = shopN(s) ? latMs(s) : 0;
        if (ms >= 3 && !many) v += '<span>DB-Weg +' + ms + ' ms</span>';
      }
      setH(vEl, v);
      const on = R.targets.includes(s) || R.usTargets.includes(s);
      const list = chipList(s);
      const main = list.filter((t) => (!many && list.length <= 5) || !AGENTS.includes(t));
      const helpers = list.length - main.length;
      const roles = main.map((t) =>
        t === 'shop' ? 'Shop · ' + (on ? num(per) + ' Kunden' : 'keine Kunden')
        : t === 'node' ? (G.orch ? ORCH[G.orch.kind].node.n : 'Node') + ' · ' + s.pods + ' Pods' + (s.pods && on ? ' · ' + num(per * s.pods) + ' Kunden' : '')
        : modName(t)).concat(helpers ? ['+ ' + helpers + ' Helfer'] : []);
      // the services as plain chips: what runs where, at a glance
      setH(rEl, roles.map((r) => '<span class="chip">' + esc(r) + '</span>').join(''));
      el.classList.toggle('dead', !!(down && s.aware));
    }
    // the internet tile names the way in, step by step; the step where it stops is red
    for (const d of mapEl.querySelectorAll('[data-v=dns]')) setH(d, W.chain);
  }
  // ---------- the connections: plain lines behind the overview (an SVG under the tiles) ----------
  // Left of the tiles runs the traffic: from the internet, through „Draußen“ (CDN, Hetzner LB, Geo-Routing) or a load
  // balancer on a server, to the servers with a shop. Right of the tiles: who asks the database, the cache, where the
  // backup goes, and an attacker who comes in by SSH past all of it. Grey while it works, red where it stops; moving
  // dots show the traffic (they stand still with reduced motion). With many servers a place's tiles share one line,
  // into the place's heading; only the hubs (LB, DB, pooler, cache, backup) and tiles with trouble get their own.
  type WS = 'ok' | 'off' | 'bad' | 'w';
  interface Link { a: string; b: string; k: 't' | 'db' | 'c' | 'bak' | 'att'; st: WS; lane: number }
  interface Wiring { L: Link[]; chain: string; cdn: string }
  const LANE_L = [6, 13, 20], EDGE_L = 26, LANE_R = [17, 12, 7, 3], EDGE_R = 22;
  /** The servers every other server talks to: on a crowded overview they stand first in their place, full width. */
  function hubs(R: Route): Set<string> {
    const h = new Set<string>();
    for (const s of [R.lb, dbSrv(), poolSrv(), cacheSrv(), ...replicaSrvs(), G.bak && !G.dbManaged ? byName(G.bak.target) : null]) if (s) h.add(s.name);
    return h;
  }
  const lbN = (R: Route) => (R.kind === 'haproxy' ? 'HAProxy' : 'nginx');
  function wiring(R: Route): Wiring {
    const L: Link[] = [];
    const band = bandOn();
    const cdn = G.saas.cf ? 'Cloudflare' : G.saas.bunny ? 'Bunny CDN' : '';
    const geo = geoOn();
    const nodes: [string, boolean][] = [];
    // the way in: internet → Draußen → load balancer → the shops
    let st: WS = G.ddos ? 'bad' : G.spike ? 'w' : 'ok';
    let cur = 'net', lane = 0;
    if (cdn) nodes.push([cdn, cfOut()]);
    if (band && (cdn || R.kind === 'hlb' || geo)) {
      L.push({ a: 'net', b: 'saas', k: 't', st, lane: 0 });
      cur = 'saas';
      lane = 1;
      if (cfOut() && G.saas.geo !== 'r53') st = 'bad';
    }
    const usSt = st;
    if (geo) nodes.push(['Geo-Routing', false]);
    if (R.kind === 'hlb') {
      nodes.push(['Hetzner LB', dcDown('fsn')]);
      if (dcDown('fsn')) st = 'bad';
    } else if (R.lb) {
      nodes.push([lbN(R) + ' auf ' + R.lb.name, !svcUp(R.lb)]);
      L.push({ a: cur, b: R.lb.name, k: 't', st, lane });
      if (!svcUp(R.lb)) st = 'bad';
      cur = R.lb.name;
      lane++;
    } else nodes.push(['DNS', false]);
    const us = (s: Server) => geo && LOCS[s.loc].region === 'us';
    for (const s of R.shops) {
      if (s === R.lb) continue;
      const u = us(s);
      const would = u || R.kind !== 'dns' || s.name === G.dns;
      const on = R.targets.includes(s) || R.usTargets.includes(s);
      const base = u ? usSt : st;
      const x: WS = !would ? 'off' : base === 'bad' || !on || !R.up(s) ? 'bad' : base;
      L.push(u && cur !== 'saas' && band ? { a: 'saas', b: s.name, k: 't', st: x, lane: 1 } : { a: cur, b: s.name, k: 't', st: x, lane });
    }
    const n = R.targets.length + R.usTargets.length;
    if (R.kind === 'dns') {
      const d = byName(G.dns);
      nodes.push([d ? d.name : 'kein Server', !d || !n]);
    } else nodes.push([n ? n + ' Server' : 'kein Server', !n]);
    const chain = '<span' + (st === 'bad' || usSt === 'bad' ? ' class="bad"' : '') + '>' + num(G.cust) + ' Kunden</span>' +
      nodes.map(([t, bad]) => ' → <span' + (bad ? ' class="bad"' : '') + '>' + esc(t) + (bad ? ' ✕' : '') + '</span>').join('');
    // the data: shops → pooler / database, shops → cache, database → backup
    const d = dbSrv(), pool = poolSrv(), dOk = dbUp();
    const dbT = G.dbManaged ? (band ? 'saas' : null) : pool && (G.pooler === 'pgbouncer' || G.pooler === 'pgpool') ? pool.name : d?.name ?? null;
    if (dbT) for (const s of R.shops) if (s.name !== dbT) L.push({ a: s.name, b: dbT, k: 'db', st: dOk ? 'ok' : 'bad', lane: 0 });
    if (pool && d && dbT === pool.name && pool !== d) L.push({ a: pool.name, b: d.name, k: 'db', st: dOk ? 'ok' : 'bad', lane: 0 });
    if (d && !G.dbManaged) for (const rep of replicaSrvs()) if (rep !== d) L.push({ a: d.name, b: rep.name, k: 'db', st: svcUp(rep) ? 'ok' : 'bad', lane: 0 });
    const cs = cacheSrv();
    if (cs) for (const s of R.shops) if (s !== cs) L.push({ a: s.name, b: cs.name, k: 'c', st: svcUp(cs) ? 'ok' : 'bad', lane: 1 });
    if (G.bak && d && !G.dbManaged) {
      const t = G.bak.target === 'b2' ? (band ? 'saas' : null) : byName(G.bak.target)?.name ?? null;
      if (t && t !== d.name) L.push({ a: d.name, b: t, k: 'bak', st: 'ok', lane: 2 });
    }
    if (G.hacker && byName(G.hacker.s)) L.push({ a: 'net', b: G.hacker.s, k: 'att', st: 'bad', lane: 3 });
    return { L, chain, cdn };
  }
  /** Where a line meets a tile (or, for a small tile on a crowded overview, its place's heading). */
  function anchor(key: string, right: boolean, many: boolean, mr: DOMRect, top: number): { x: number; y: number; el: Element } | null {
    let el: Element | null = key === 'net' || key === 'saas' ? mapEl.querySelector('[data-s="' + key + '"]') : srvEls.get(key) ?? null;
    if (!el) return null;
    if (many && el.closest('.plc.many') && !el.classList.contains('wide')) el = mapEl.querySelector('.plh[data-loc="' + byName(key)?.loc + '"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.height) return null;
    const y = r.top - mr.top + top + (el.tagName === 'H3' ? r.height / 2 : Math.min(25, r.height / 2));
    return { x: right ? r.right - mr.left : r.left - mr.left + (el.tagName === 'H3' ? 2 : 0), y: Math.round(y), el };
  }
  let wireKey = '', wireCount = '';
  function drawWires(W: Wiring) {
    const svg = mapEl.querySelector('.up-wires') as SVGSVGElement | null;
    if (!svg || mapEl.classList.contains('hidden')) return;
    const many = crowded();
    const mr = mapEl.getBoundingClientRect(), top = mapEl.scrollTop, Wd = mapEl.clientWidth, H = mapEl.scrollHeight;
    const dimSel = wide() && sel && byName(sel) ? sel : '';
    // one stub per pair of anchors: tiles that share a heading share its line
    const seen = new Map<string, { d: string; k: Link['k']; st: WS; tip: string; dim: boolean; p: { x: number; y: number }[] }>();
    const rank: Record<WS, number> = { ok: 3, w: 2, bad: 1, off: 0 };
    for (const l of W.L) {
      const right = l.k !== 't';
      const a = anchor(l.a, right, many, mr, top), b = anchor(l.b, right, many, mr, top);
      if (!a || !b || a.el === b.el) continue;
      const x = right ? Wd - LANE_R[l.lane]! : LANE_L[l.lane]!;
      const key = [a.x, a.y, b.x, b.y, l.k, l.lane].join();
      const dim = !!dimSel && l.a !== dimSel && l.b !== dimSel;
      const old = seen.get(key);
      // a shared line shows the best of its servers (the tiles say which one is down)
      if (old && rank[old.st] >= rank[l.st]) continue;
      const ex = b.x + (right ? 5 : -5);
      const tip = l.st === 'off' ? '' : right ? 'M' + b.x + ' ' + b.y + 'l6 -4.5v9z' : 'M' + b.x + ' ' + b.y + 'l-6 -4.5v9z';
      seen.set(key, { d: 'M' + a.x + ' ' + a.y + 'H' + x + 'V' + b.y + 'H' + ex, k: l.k, st: l.st, tip, dim: old ? old.dim && dim : dim, p: [a, { x, y: a.y }, { x, y: b.y }, { x: ex, y: b.y }] });
    }
    // draw: one path per kind and state, the arrow tips, the moving dots on working lines
    const groups = new Map<string, { d: string[]; tips: string[] }>();
    let flow = '', att = '';
    for (const w of seen.values()) {
      const g = 'k-' + w.k + ' s-' + w.st + (w.dim ? ' dim' : '');
      const e = groups.get(g) ?? { d: [], tips: [] };
      e.d.push(w.d);
      if (w.tip) e.tips.push(w.tip);
      groups.set(g, e);
      if ((w.st === 'ok' || w.st === 'w') && (w.k === 't' || w.k === 'db') && !w.dim) flow += w.d;
      if (w.k === 'att' && G.hacker) {
        // the attacker's probe: a dot on his line, as far as he got
        const P = w.p, len = P.slice(1).map((q, i) => Math.abs(q.x - P[i]!.x) + Math.abs(q.y - P[i]!.y));
        let left = Math.min(1, G.hacker.k) * len.reduce((s, v) => s + v, 0), i = 0;
        while (i < len.length - 1 && left > len[i]!) left -= len[i++]!;
        const f = len[i] ? left / len[i]! : 0, A = P[i]!, B = P[i + 1]!;
        att = '<circle class="att" cx="' + (A.x + (B.x - A.x) * f).toFixed(1) + '" cy="' + (A.y + (B.y - A.y) * f).toFixed(1) + '" r="4.5"/>';
      }
    }
    let h = '';
    // broken lines first: a working line on the same run paints over them, so red shows only where traffic stops
    const order = (g: string) => (g.includes('s-ok') ? 3 : g.includes('s-w') ? 2 : g.includes('s-bad') ? 1 : 0) - (g.includes('dim') ? 4 : 0);
    for (const [g, e] of [...groups].sort((x, y) => order(x[0]) - order(y[0]))) h += '<path class="ln ' + g + '" d="' + e.d.join('') + '"/>' + (e.tips.length ? '<path class="tip ' + g + '" d="' + e.tips.join('') + '"/>' : '');
    if (flow && !RM) h += '<path class="fl" d="' + flow + '"/>';
    h += att;
    const key = Wd + 'x' + H + h;
    if (key === wireKey) return;
    wireKey = key;
    svg.setAttribute('width', String(Wd));
    svg.setAttribute('height', String(H));
    svg.setAttribute('viewBox', '0 0 ' + Wd + ' ' + H);
    svg.innerHTML = h;
    // the legend under the overview names the kinds of line on screen
    const kinds = [...new Set([...seen.values()].map((w) => w.k))];
    const kk = kinds.join();
    if (kk !== wireCount) {
      wireCount = kk;
      const N: [Link['k'], string][] = [['t', 'Kunden (links)'], ['db', 'Datenbank (rechts)'], ['c', 'Cache'], ['bak', 'Backup'], ['att', 'Angreifer']];
      const lg = mapEl.querySelector('.up-leg');
      if (lg) lg.innerHTML = N.filter(([k]) => kinds.includes(k)).map(([k, t]) => '<span><svg viewBox="0 0 24 8" aria-hidden="true"><path class="ln k-' + k + ' s-' + (k === 'att' ? 'bad' : 'ok') + '" d="M1 4H23"/></svg>' + t + '</span>').join('');
    }
  }
  /** A tile's page says what it is connected with, in words. */
  function pageLinks(W: Wiring): string {
    const s = sel ? byName(sel) : null;
    if (!s) return '';
    const R = route();
    const nm = (k: string, lk: Link['k']) => (k === 'saas' ? (lk === 't' ? [W.cdn, R.kind === 'hlb' ? 'Hetzner LB' : '', geoOn() ? 'Geo-Routing' : ''].filter(Boolean).join(' und ') : lk === 'db' ? 'Managed PG' : 'Backblaze B2') : k === 'net' ? 'das Internet' : k);
    const out: string[] = [];
    for (const l of W.L) {
      const bad = l.st === 'bad';
      let t = '';
      if (l.b === s.name) {
        if (l.k === 't') t = l.st === 'off' ? 'bekommt keine Kunden: DNS zeigt auf ' + (G.dns ?? '?') : bad ? 'Kunden kommen hier nicht an' : 'Kunden kommen über ' + nm(l.a, 't');
        else if (l.k === 'att') t = 'Angreifer kommt per SSH aus dem Internet';
        else if (l.k === 'bak' && !out.some((o) => o.includes('Backup'))) t = 'Backup kommt von ' + l.a;
      } else if (l.a === s.name) {
        if (l.k === 't') t = 'verteilt die Kunden';
        else if (l.k === 'db') t = 'fragt die Datenbank auf ' + nm(l.b, 'db');
        else if (l.k === 'c') t = 'Cache auf ' + l.b;
        else if (l.k === 'bak') t = 'Backup nach ' + nm(l.b, 'bak');
      }
      if (t && !out.some((o) => o.endsWith(t + '</span>') || o === t)) out.push(bad ? '<span class="bad">' + t + '</span>' : t);
    }
    const asked = new Set(W.L.filter((l) => l.b === s.name && l.k === 'db').map((l) => l.a)).size;
    if (asked) out.push(asked + (asked === 1 ? ' Server fragt' : ' Server fragen') + ' hier die Datenbank');
    const cached = new Set(W.L.filter((l) => l.b === s.name && l.k === 'c').map((l) => l.a)).size;
    if (cached) out.push(cached + ' Server ' + (cached === 1 ? 'nutzt' : 'nutzen') + ' hier den Cache');
    return [...new Set(out)].join(' · ');
  }

  function updateHud() {
    const m = Math.round(G.money);
    const money = $('.up-money');
    setT(money, num(m) + ' €');
    money.classList.toggle('neg', m < 0);
    const r = Math.round((G.income - G.cost) * 60);
    const rate = $('.up-rate');
    setT(rate, (r >= 0 ? '+' : '') + num(r) + ' €/min' + (speed > 1 ? ' · ' + speed + '×' : ''));
    rate.classList.toggle('neg', r < 0);
    setT($('.up-cust'), num(G.cust));
    const cap = capacity();
    const e = $('.up-capL');
    setT(e, 'Platz für ≈ ' + (cap >= 10000 ? String((cap / 1000).toFixed(1)).replace('.', ',') + ' Tsd.' : num(cap)));
    const load = (G.cust * (G.spike ? G.spike.m : 1)) / Math.max(1, cap);
    const g = $('.up-load');
    g.className = 'up-load' + (load > 1 ? ' bad' : load > 0.85 ? ' w' : '');
    const gw = Math.min(100, Math.round(load * 100)) + '%';
    const gi = g.firstElementChild as HTMLElement;
    if (gi.style.width !== gw) gi.style.width = gw;
    e.classList.toggle('bad', load > 1);
    setT($('.up-day'), 'Tag ' + (Math.floor(G.t / DAY) + 1));
    setT($('.up-stage'), STAGES[G.stage]!.n);
    setT($('.up-busyL'), G.busy ? 'Du: ' + jobName(G.busy.label, G.busy.act) : 'Du: frei');
    setT($('.up-left'), G.busy ? 'noch ' + Math.ceil(G.busy.left) + ' s' : '');
    $('.up-du').classList.toggle('busy', !!G.busy);
    const pw = (G.busy ? 100 * (1 - G.busy.left / G.busy.total) : 0).toFixed(1) + '%';
    const pg = $('.up-du .pg');
    if (pg.style.width !== pw) pg.style.width = pw;
  }
  // tapping the top bar explains the numbers
  $('.up-top').addEventListener('click', (e) => {
    if (!started || G.over || (e.target as HTMLElement).closest('.advent-stage-exit')) return;
    choose('net', 'Geschäft');
  });

  /** The end's text: why it ended and the numbers; on the final page as plain paragraphs. */
  function endWhy(win: boolean): string {
    return win
      ? 'Dein Shop ist an der Börse. ' + num(G.cust) + ' Kunden, ' + String((availability() * 100).toFixed(1)).replace('.', ',') + ' % verfügbar.'
      : 'Die Rechnungen sind höher als der Umsatz, und das Konto ist leer.' + (finished ? '' : ' Das Türchen geht weiter, sobald dein Shop die Phase Startup erreicht (' + num(STAGES[1]!.at) + ' Kunden). Versuch es noch mal.');
  }
  function endStats(): [string, string][] {
    return [['Tag ' + (Math.floor(G.t / DAY) + 1), 'erreicht'], [STAGES[G.stage]!.n, 'Phase'], [num(G.custMax), 'Kunden (höchstens)'], [String(G.stats.incidents), 'Ausfälle']];
  }
  function endBody(why: boolean, win = false): string {
    return (why ? '<p>' + endWhy(win) + '</p>' : '') + '<p class="m">' + endStats().map(([a, b]) => a + ' ' + b).join(' · ') + '</p>' + (G.over ? '' : '<p>Mit „Noch mal“ und „Weiterspielen“ geht dein Shop weiter.</p>');
  }
  function showEnd(win: boolean) {
    // the game's real goal was reached (Startup or the IPO): the end goes on the door's final page
    if (finished || win) {
      if (!G.over) writeSave();
      stage.end({ title: win ? 'Börsengang!' : 'Pleite', body: endBody(true, win) });
      return;
    }
    // a bankruptcy before Startup: the game's own card, try again
    $('.up-endT').textContent = 'Pleite';
    $('.up-endWhy').textContent = endWhy(false);
    $('.up-endStats').innerHTML = endStats().map(([a, b]) => '<div><b>' + a + '</b><small>' + b + '</small></div>').join('');
    $('.up-end').classList.add('lose');
    $('.up-end').classList.remove('hidden');
  }
  $('.up-again').addEventListener('click', () => {
    $('.up-end').classList.add('hidden');
    // after a bankruptcy: a new game with the same shop
    if (G.over) {
      // the lessons this player has seen stay seen
      const seen = G.seen;
      newGame(G.prod);
      G.seen = [...seen];
      begin();
    }
  });

  let wasWide = wide();
  function frame(ts: number) {
    const raw = Math.min(0.1, (ts - last) / 1000);
    last = ts;
    if (running && started && !G.over) {
      const dt = raw * speed;
      const n = Math.ceil(dt / 0.05);
      // the lessons hold the time while the player reads (clockRuns)
      for (let i = 0; i < n && clockRuns(); i++) step(dt / n);
    }
    if (started) {
      if (wasWide !== wide()) {
        wasWide = wide();
        mapKey = '';
        placeViews();
      }
      msgTick(ts);
      lessonBox();
      queueBox();
      updateHud();
      const tick = ts - lastPanel > 250;
      if (tick || !pageKey) {
        lastPanel = ts;
        computeFixes();
        renderPage();
      }
      if (tick || !mapKey) renderMap();
      const R = route(), Wr = wiring(R);
      mapValues(R, Wr);
      drawWires(Wr);
      setH($('.up-pc'), pageLinks(Wr));
      lessonScroll();
      if (tick) incident();
      // the door's goal: from here on, leaving or the end goes to the door's final page
      if (!finished && (G.stage >= 1 || G.ipo)) finished = true;
      if (G.over && !endShown) {
        endShown = true;
        writeSave();
        showEnd(false);
      }
      if (G.ipo && !ipoShown) {
        ipoShown = true;
        showEnd(true);
      }
      if (ts - lastSave > 5000) {
        lastSave = ts;
        writeSave();
      }
    }
    raf = requestAnimationFrame(frame);
  }

  function begin() {
    $('.up-pick').classList.add('hidden');
    $('.up-top').append(stage.exitButton);
    started = true;
    running = true;
    endShown = G.over;
    ipoShown = G.ipo;
    body.scrollTop = 0;
    mapTop = 0;
    whatOpen.clear();
    boxKey = '';
    incKey = '';
    msgCur = null;
    hintOpen = false;
    $('.up-hint').innerHTML = '';
    $('.up-hint').className = 'up-hint';
    // a new game opens with the first server's page: its jobs are right there
    computeFixes();
    lastSel = null;
    if (G.servers.length === 1) choose(G.servers[0]!.name);
    else close();
    writeSave();
  }
  function showPick() {
    const pick = $('.up-pick');
    pick.classList.remove('hidden');
    pick.prepend(stage.exitButton);
    for (const b of pick.querySelectorAll('[data-p]')) b.remove();
    const saved = readSave();
    if (saved && !saved.over) {
      const s = saved;
      pick.insertAdjacentHTML('beforeend', '<button type="button" class="resume" data-testid="up-resume" data-p="r"><div>Weiterspielen<small>' + PRODS[s.prod]!.n + ' · Tag ' + (Math.floor(s.t / DAY) + 1) + ' · ' + num(s.cust) + ' Kunden · ' + STAGES[s.stage]!.n + '</small></div></button>');
    }
    pick.insertAdjacentHTML('beforeend', (saved && !saved.over ? '<div class="sec" data-p="h">Neues Spiel</div>' : '') + PRODS.map((p, i) => '<button type="button" data-testid="up-prod-' + i + '" data-p="' + i + '"><span class="ic0">' + p.i + '</span><div>' + p.n + '<small>So fing ' + p.c + ' an.</small></div></button>').join(''));
  }
  $('.up-pick').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
    if (!b?.dataset.p) return;
    if (b.dataset.p === 'r') {
      if (!loadGame(readSave())) return;
    } else newGame(+b.dataset.p);
    begin();
  });
  showPick();
  raf = requestAnimationFrame((t) => {
    last = t;
    frame(t);
  });

  // test hooks
  const W_ = window as unknown as Record<string, unknown>;
  W_.__up = {
    get G() {
      return G;
    },
    pick: (i: number) => {
      newGame(i);
      begin();
    },
    resume: () => {
      if (loadGame(readSave())) begin();
    },
    tabsOf,
    run: (k: Sel, prefix: string, tb?: string) => {
      const c = findCard(k, prefix, tb);
      return c ? start(c) : false;
    },
    hot: () => {
      const h = firstHot();
      return h ? { k: h.sel, label: h.card.label } : null;
    },
    step: (secs: number) => {
      for (let i = 0; i < secs * 20; i++) step(0.05);
    },
    finishJob,
    /** One incident now (sim.ts breakNow), e.g. to see its first-time lesson. */
    breakNow,
    pause: () => (running = false),
    play: () => (running = true),
    /** Opens the page of `x` (with area `t`), or goes back to the overview (null). */
    sel: (x: Sel, t?: string) => (x ? choose(x, t ?? null) : close()),
    save: writeSave,
    /** A server's tile on the overview (relative to the overview), or null when it is not shown. */
    boxOf: (n: string) => {
      const el = srvEls.get(n);
      if (!el || !el.offsetParent) return null;
      const r = el.getBoundingClientRect(), b = mapEl.getBoundingClientRect();
      return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height };
    },
  };

  let pausedAt = 0;
  return {
    pause() {
      if (!raf) return;
      cancelAnimationFrame(raf);
      raf = 0;
      pausedAt = performance.now();
      if (started) writeSave();
    },
    resume() {
      if (raf) return;
      msgAt += performance.now() - pausedAt;
      raf = requestAnimationFrame((t) => {
        last = t;
        frame(t);
      });
    },
    dispose() {
      if (started) writeSave();
      cancelAnimationFrame(raf);
      raf = 0;
      LESSONS.on = false;
      if (W_.__up) delete W_.__up;
    },
  };
}
