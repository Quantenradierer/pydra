/**
 * The engine of the Geschichten ("man in the middle" stories), ported near line by line from the first <script> of
 * prototypes/mitm/geschichten.html. Seven stories share it; each Advent door starts one of them as `?s=<id>` did.
 *
 * The prototype's globals live on here as module state: one game is mounted at a time (the stage is full screen), and
 * `mountGeschichte` resets all of it on mount; `dispose` bumps RUN, clears every timer and interval and removes the
 * listener. Changes forced by the app: the DOM sits in the stage host (ids prefixed `gs-`), the top bar holds
 * `stage.exitButton` instead of the "Geschichten" picker button, and the last card ("Fall gelöst!") calls
 * `stage.finish()` and has "Weiter" (→ `stage.next()`) instead of "Andere Geschichte".
 */
import type { Stage, StageGame } from '../stage.ts';

// ================= engine =================
export const esc = (s: unknown): string => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c as '&']);
export const norm = (s: string): string => s.toUpperCase().replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/ß/g, 'SS').replace(/[^A-Z0-9]/g, '');
export const mul = (a: number) => (): number => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const hash = (s: string): number => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const junk = (n: number, seed: number, set = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'): string => { const r = mul(seed); let s = ''; for (let i = 0; i < n; i++) s += set[Math.floor(r() * set.length)]; return s; };

export interface NodeInfo { n: string; i: string }
export interface Nodes { L: NodeInfo; R: NodeInfo; D: string }
export interface StoryStage<V> {
  t: string;
  goal: string;
  lesson: string;
  talk?: [string, string][];
  nodes?: Partial<Nodes>;
  run(V: V): Promise<string | undefined>;
}
export interface Story<V> {
  title: string;
  short: string;
  blurb: string;
  intro: string;
  nodes: Nodes;
  init(si: number): V;
  strip?(V: V): string;
  stages: StoryStage<V>[];
}
export interface Opt { k: string; h: string; c?: string }
export interface Bubble {
  el: HTMLDivElement;
  from: string;
  to: string;
  tx: HTMLDivElement;
  set(h: string): void;
  tag(t: string, c?: string): void;
  flash(): void;
}
export interface MsgOpts { to?: string; cls?: string; who?: string; hold?: boolean | number; fast?: boolean | number; read?: number }

const STORIES: Record<string, Story<unknown>> = {};
export class Abort extends Error {}
export class Fail extends Error {
  constructor(public t: string, public x: string) { super(t); }
}
export const fail = (t: string, x: string): never => { throw new Fail(t, x); };

interface GState { act: number; sid: string; S: Story<unknown>; si: number; V: unknown; nodes: Partial<Record<string, NodeInfo | string>> }
export const G = { act: 0 } as GState;
let RUN = 0, waitRes: ((k: string) => void) | null = null, waitF: ((k: string) => boolean | undefined) | null = null, cardRes: ((k: string) => void) | null = null;
export let RM = false;
let SPEED = 1;
let STAGE: Stage;
let host: HTMLElement;
export let app: HTMLElement, logEl: HTMLElement, plabel: HTMLElement, chips: HTMLElement, ov: HTMLElement, env: HTMLElement, hintEl: HTMLElement;
export const $ = (s: string): HTMLElement | null => host.querySelector<HTMLElement>(s);
export const $$ = (s: string): HTMLElement[] => [...host.querySelectorAll<HTMLElement>(s)];

// every timeout goes through here: dispose clears them all; while the stage is closed (paused) they hold still
const timers = new Set<number>();
let PAUSED = false;
let held: (() => void)[] = [];
function timer(fn: () => void, ms: number): number {
  const id = window.setTimeout(() => { timers.delete(id); if (PAUSED) held.push(fn); else fn(); }, ms);
  timers.add(id);
  return id;
}
export const sleep = (ms: number): Promise<void> => { const t = RUN; return new Promise((res, rej) => timer(() => t === RUN ? res() : rej(new Abort()), ms / SPEED)); };
export const later = (fn: () => void, ms: number): void => { const t = RUN; timer(() => { if (t === RUN) fn(); }, ms / SPEED); };
export const ICON = {
  env: '<svg viewBox="0 0 40 28"><rect class="bg st" x="2" y="2" width="36" height="24" rx="4" stroke-width="3"/><path class="st" d="M3 4l17 12L37 4" fill="none" stroke-width="3"/></svg>',
  lock: '<svg class="ico" viewBox="0 0 24 24"><path d="M8 11V7.5a4 4 0 0 1 8 0V11" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="4.5" y="10.5" width="15" height="11" rx="2.5" fill="currentColor"/></svg>',
  open: '<svg class="ico" viewBox="0 0 24 24"><path d="M4 9V5.5a4 4 0 0 1 8 0V6" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="4.5" y="10.5" width="15" height="11" rx="2.5" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>',
  key: '<svg class="ico" viewBox="0 0 24 24"><circle cx="7" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M11 12h10M17.5 12v4M21 12v3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
};

// ---- input: everything tappable carries data-k; one waiter at a time ----
function onClick(e: MouseEvent): void {
  const target = e.target as Element;
  const m = target.closest<HTMLElement>('[data-m]'); if (m) { menuTap(m.dataset.m!); return; }
  const b = target.closest<HTMLElement>('[data-k]'); if (!b || !waitRes || b.classList.contains('dis')) return;
  const k = b.dataset.k!; if (waitF && !waitF(k)) return;
  const r = waitRes; waitRes = null; waitF = null; G.act = performance.now(); app.classList.remove('idle'); r(k);
}
export function waitK(f?: (k: string) => boolean | undefined): Promise<string> {
  const t = RUN; G.act = performance.now(); return new Promise((res) => {
    let done = 0; waitF = f || null; waitRes = (k) => { if (done || t !== RUN) return; done = 1; res(k); };
  });
}

// ---- panel, hint, toast ----
export function say(label?: string): void { plabel.innerHTML = label || ''; chips.className = ''; chips.innerHTML = ''; }
export function opts(label: string, os: Opt[], o: { cls?: string; col?: boolean | number } = {}): void { plabel.innerHTML = label; chips.className = o.cls || (o.col ? 'col' : ''); chips.innerHTML = os.map((x) => `<button class="opt ${x.c || ''}" data-k="${x.k}">${x.h}</button>`).join(''); }
export async function pick(label: string, os: Opt[], o: { cls?: string; col?: boolean | number; also?: (k: string) => boolean } = {}): Promise<string> { opts(label, os, o); return waitK((k) => os.some((x) => x.k === k) || (o.also && o.also(k))); }
export function shake(el: Element | null | undefined): void { if (!el) return; el.classList.remove('no'); void (el as HTMLElement).offsetWidth; el.classList.add('no'); }
export function shakeK(k: string): void { shake(chips.querySelector(`[data-k="${k}"]`)); }
export function setHint(t?: string): void { hintEl.innerHTML = t || ''; hintEl.classList.remove('flash'); void hintEl.offsetWidth; if (t) hintEl.classList.add('flash'); }
let toastT = 0;
export function toast(t: string): void { const e = $('#gs-toast')!; e.textContent = t; e.classList.add('on'); clearTimeout(toastT); timers.delete(toastT); toastT = timer(() => e.classList.remove('on'), 1900 / Math.min(SPEED, 2)); }

// ---- scene ----
export const NM = (w: string): string => { const n = G.nodes[w]; return typeof n === 'object' ? n.n : w; };
function renderNodes(): void { for (const w of ['L', 'R'] as const) { const n = G.nodes[w] as NodeInfo; $(`.node.${w} i`)!.textContent = n.i; $(`.node.${w} small`)!.textContent = n.n; } $('.node.D small')!.textContent = (G.nodes.D as string) || ''; }
function npos(w: string): { x: number; y: number } { const W = $('#gs-scene')!.clientWidth; return w === 'X' ? { x: W * 0.5, y: -24 } : { x: W * ({ L: 0.13, D: 0.5, R: 0.87 } as Record<string, number>)[w]!, y: 43 }; }
export function envAt(w: string): void { const p = npos(w); env.style.transition = 'none'; env.style.transform = `translate(${p.x - 20}px,${p.y - 14}px)`; void env.offsetWidth; }
export async function envTo(w: string, ms: number): Promise<void> { const p = npos(w); env.style.transition = RM ? 'none' : `transform ${ms / SPEED}ms ease-in-out`; env.style.transform = `translate(${p.x - 20}px,${p.y - 14}px)`; await sleep(RM ? 40 : ms + 40); }
export function blink(w: string): void { const n = $('.node.' + w); if (!n) return; n.classList.remove('got'); void n.offsetWidth; n.classList.add('got'); }
export function scrollEnd(): void { later(() => { logEl.scrollTop = logEl.scrollHeight; }, 30); }

// ---- bubbles ----
export function bubble(from: string, html: string, o: MsgOpts = {}): Bubble {
  const to = o.to || (from === 'L' ? 'R' : 'L');
  const el = document.createElement('div'); el.className = `b ${from} ${o.cls || ''}`;
  el.innerHTML = `<div class="who">${o.who || `${esc(NM(from))} → ${esc(NM(to))}`}</div><div class="tx">${html}</div>`;
  logEl.appendChild(el); scrollEnd();
  return {
    el, from, to, tx: el.querySelector<HTMLDivElement>('.tx')!, set(h) { this.tx.innerHTML = h; },
    tag(t, c) { let e = el.querySelector(':scope>.tag'); if (!e) { e = document.createElement('div'); el.appendChild(e); } e.className = 'tag ' + (c || ''); e.innerHTML = t; scrollEnd(); },
    flash() { el.classList.remove('okflash'); void el.offsetWidth; el.classList.add('okflash'); },
  };
}
export function rec(from: string, html: string, o: MsgOpts = {}): Bubble { const b = bubble(from, html, { ...o, cls: ((o.cls || '') + ' past').trim() }); return b; }
export function sys(html: string, o: { ev?: boolean | number; who?: string } = {}): HTMLDivElement { const el = document.createElement('div'); el.className = 'b Z' + (o.ev ? ' ev' : ''); el.innerHTML = `<div class="who">${o.who || ''}</div><div class="tx">${html}</div>`; if (!o.who) el.querySelector('.who')!.remove(); logEl.appendChild(el); scrollEnd(); return el; }
export const readT = (b: Bubble): number => 650 + 20 * (b.tx.textContent || '').length;
// a message flies from the sender to you; o.hold keeps it with you until deliver()
export async function msg(from: string, html: string, o: MsgOpts = {}): Promise<Bubble> {
  const to = o.to || (from === 'L' ? 'R' : 'L');
  env.innerHTML = ICON.env; env.className = 'show ' + from;
  envAt(from); blink(from); await envTo('D', o.fast ? 320 : 560);
  const b = bubble(from, html, { ...o, to });
  if (o.hold) { env.classList.add('wait'); b.el.classList.add('cur'); return b; }
  await deliver(b, o.read); return b;
}
export async function deliver(b: Bubble, read?: number): Promise<void> {
  b.el.classList.remove('cur'); env.classList.remove('wait');
  if (b.to !== 'D') { env.className = 'show ' + b.from; await envTo(b.to, 440); blink(b.to); }
  env.className = '';
  const r = read === undefined ? readT(b) : read; if (r) await sleep(r);
}
export async function pause(ms: number): Promise<void> { await sleep(ms); }
export const wordsHTML = (s: string): string => s.split(/(\s+)/).map((t) => /^\s*$/.test(t) ? t : `<span class="w" data-n="${norm(t)}">${esc(t)}</span>`).join('');
// tap the yellow word: the player reads the clue himself
export async function clue(q: string, cands: string[], ans: string | string[], no: Record<string, string> = {}): Promise<void> {
  const A = ([] as string[]).concat(ans);
  for (const w of $$('#gs-log .w')) if (cands.includes(w.dataset.n!)) { w.classList.add('cand'); w.dataset.k = 'w:' + w.dataset.n; }
  setHint(q); say('Tippe das gelbe Wort an.');
  for (;;) {
    const k = await waitK((k) => k.startsWith('w:')); const n = k.slice(2);
    if (A.includes(n)) break;
    $$(`#gs-log .w[data-n="${n}"]`).forEach(shake); setHint(no[n] || 'Lies genau.');
  }
  for (const w of $$('#gs-log .w.cand')) { w.classList.remove('cand'); delete w.dataset.k; }
  for (const w of $$('#gs-log .w')) if (A.includes(w.dataset.n!)) w.classList.add('hit');
  setHint(''); say('');
}
export function redraw(): void { $('#gs-strip')!.innerHTML = G.S.strip ? G.S.strip(G.V) : ''; }
export function setSlot(k: string, v: unknown): void { (G.V as Record<string, unknown>)[k] = v; redraw(); const s = $(`.slot[data-s="${k}"]`); if (s) { s.classList.add('pop'); } }

// ---- flow: story intro, stages, cards ----
function card(html: string, btns: [string, string][] = [['go', 'Weiter']]): Promise<string> {
  ov.innerHTML = `<div class="card">${html}<div class="btns">${btns.map(([k, t], i) => `<button class="${i ? 'go2' : 'go'}" data-m="c:${k}"${k === 'next' ? ' data-testid="stage-next"' : ''}>${t}</button>`).join('')}</div></div>`;
  ov.classList.remove('hidden'); ov.scrollTop = 0; return new Promise((r) => { cardRes = (k) => { ov.classList.add('hidden'); cardRes = null; r(k); }; });
}
function menuTap(m: string): void {
  if (m.startsWith('c:')) { if (cardRes) cardRes(m.slice(2)); return; }
}
function talkHTML(S: Story<unknown>, talk: [string, string][]): string { return `<div class="talk">${talk.map(([w, t]) => { const n = (S.nodes as unknown as Record<string, NodeInfo | undefined>)[w]; return `<div><b class="${n ? w : 'X'}">${esc(n ? n.n : w)}:</b> ${esc(t)}</div>`; }).join('')}</div>`; }
async function startStory(id: string, si: number): Promise<void> {
  RUN++; const t = RUN; G.sid = id; G.S = STORIES[id]!; G.nodes = G.S.nodes as unknown as GState['nodes'];
  if (!si) { await card(`<h2>${G.S.title}</h2>${G.S.intro}`, [['go', 'Los geht’s']]); if (t !== RUN) return; }
  void runStage(si || 0);
}
async function runStage(si: number): Promise<void> {
  RUN++; const t = RUN, S = G.S, ST = S.stages[si]!; G.si = si; G.V = S.init(si); G.nodes = Object.assign({}, S.nodes, ST.nodes || {}) as unknown as GState['nodes'];
  waitRes = null; logEl.innerHTML = ''; env.className = ''; say(''); setHint('');
  $('#gs-stg')!.textContent = `${S.short} · ${si + 1}/${S.stages.length} · ${ST.t}`;
  $('#gs-task')!.innerHTML = ST.goal; renderNodes(); redraw();
  let out: string | undefined;
  try { await sleep(350); out = await ST.run(G.V); await sleep(700); }
  catch (e) {
    if (e instanceof Abort || t !== RUN) return;
    if (e instanceof Fail) { await card(`<h2>${esc(e.t)}</h2><p>${e.x}</p>`, [['go', 'Nochmal']]); if (t === RUN) void runStage(si); return; }
    console.error(e); throw e;
  }
  if (t !== RUN) return;
  const last = si === S.stages.length - 1;
  // the app: the door may go on once the case is solved; "Weiter" leaves the game (was "Andere Geschichte")
  if (last) STAGE.finish();
  const k = await card(`<h2>${last ? 'Fall gelöst!' : `Stufe ${si + 1} geschafft`}</h2>${out ? `<p>${out}</p>` : ''}<p class="m">${ST.lesson}</p>${ST.talk ? talkHTML(S, ST.talk) : ''}`,
    last ? [['next', 'Weiter'], ['again', 'Nochmal spielen']] : [['go', `Weiter: ${S.stages[si + 1]!.t}`]]);
  if (t !== RUN) return;
  if (!last) void runStage(si + 1); else if (k === 'again') void startStory(G.sid, 0); else STAGE.next();
}

const SKELETON = `<div id="gs-app">
  <div id="gs-top"><span id="gs-stg"></span></div>
  <div id="gs-scene">
    <div class="wire"></div>
    <div class="node L"><i></i><small></small></div>
    <div class="node D"><i>DU</i><small></small></div>
    <div class="node R"><i></i><small></small></div>
    <div id="gs-env"></div>
  </div>
  <div id="gs-strip"></div>
  <div id="gs-task"></div>
  <div id="gs-log"></div>
  <div id="gs-hint"></div>
  <div id="gs-panel"><div id="gs-plabel"></div><div id="gs-chips"></div></div>
  <div id="gs-toast"></div>
  <div id="gs-ov" class="hidden"></div>
</div>`;

interface TestWindow { __g?: unknown }

/** Mounts the game in the stage and starts story `id` as `?s=<id>` did: its intro card ("Los geht’s"), then stage 1. */
export function mountGeschichte(stage: Stage, id: string, story: Story<unknown>): StageGame {
  // reset all module state: a fresh game per mount
  RUN++; waitRes = null; waitF = null; cardRes = null; PAUSED = false; held = [];
  for (const t of timers) clearTimeout(t);
  timers.clear();
  for (const k of Object.keys(G)) delete (G as unknown as Record<string, unknown>)[k];
  G.act = 0;
  STAGE = stage;
  host = stage.host;
  RM = stage.reducedMotion;
  SPEED = +(new URLSearchParams(location.search).get('speed') || 1);
  STORIES[id] = story;
  host.innerHTML = SKELETON;
  app = $('#gs-app')!; logEl = $('#gs-log')!; plabel = $('#gs-plabel')!; chips = $('#gs-chips')!; ov = $('#gs-ov')!; env = $('#gs-env')!; hintEl = $('#gs-hint')!;
  $('#gs-top')!.appendChild(stage.exitButton);
  host.addEventListener('click', onClick);
  const idle = window.setInterval(() => app.classList.toggle('idle', !!waitRes && performance.now() - G.act > 7000 / Math.min(SPEED, 4)), 400);
  (window as TestWindow).__g = {
    get st() {
      return {
        sid: G.sid, si: G.si, wait: !!waitRes, ov: !ov.classList.contains('hidden'), ovT: ov.querySelector('h2')?.textContent || '', ovP: [...ov.querySelectorAll('p')].map((p) => p.textContent).join(' / '),
        label: plabel.textContent, cur: $('.b.cur')?.textContent || '', last: $$('#gs-log .b').pop()?.textContent || '', hint: hintEl.textContent, keys: $$('#gs-app [data-k]').map((e) => e.dataset.k), V: G.V,
      };
    },
  };
  void startStory(id, 0);
  return {
    dispose() {
      RUN++; waitRes = null; waitF = null; cardRes = null; held = [];
      for (const t of timers) clearTimeout(t);
      timers.clear();
      clearInterval(idle);
      host.removeEventListener('click', onClick);
      delete (window as TestWindow).__g;
    },
    pause() { PAUSED = true; },
    resume() {
      PAUSED = false;
      const h = held; held = [];
      for (const fn of h) fn();
    },
  };
}
