/**
 * What "Die Goldmaske" and "Die Übergabe" share (keys, seals, editing a held message), ported from
 * prototypes/mitm/geschichten.html (the top of the script "Geschichte 5 und 6").
 */
import { $, $$, G, ICON, RM, deliver, esc, hash, junk, msg, norm, opts, pick, rec, redraw, say, scrollEnd, setHint, shake, shakeK, sleep, toast, waitK, wordsHTML, type Bubble, type Opt } from './engine.ts';
import { roll } from './roll.ts';

export const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const sh = (s: string, k: number) => s.replace(/[A-Z]/g, (c) => AZ[((c.charCodeAt(0) - 65 + k) % 26 + 26) % 26]!);
export const mono = (s: string) => `<span class="mono">${esc(s)}</span>`;
// three old tricks: d = how you read it, e = how they write it
export const TR: Record<string, { n: string; d: (s: string) => string }> = { rev: { n: 'rückwärts lesen', d: (s) => [...s].reverse().join('') }, atb: { n: 'A und Z tauschen, B und Y …', d: (s) => s.replace(/[A-Z]/g, (c) => AZ[90 - c.charCodeAt(0)]!) }, p1: { n: 'jeden Buchstaben eins zurück', d: (s) => sh(s, -1) } };
export const TE: Record<string, (s: string) => string> = { rev: TR.rev!.d, atb: TR.atb!.d, p1: (s) => sh(s, 1) };
export const sealOf = (s: string, k: number) => hash(k + '|' + norm(s)) % 90 + 10;
export const pwKey = (w: string) => hash('pw' + w) % 25 + 1;
const NUMW: Record<string, number> = { DREI: 3, ELF: 11, VIER: 4 };

/** A message with key k (number), or k=null: nobody can read it but them (no key for you). */
export interface KM { plain: string; k: number | null; seal: boolean; open: boolean; sv?: number; edited?: number; b: Bubble; opening?: Promise<void> }
/** The state both stories keep (plus their own slots). kw: a key offered but not yet taken and used (offerKey). */
export interface KeyV { keys: number[]; ms: KM[]; pw?: number; kw?: Promise<void> | null; [slot: string]: unknown }

const cipherOf = (m: Omit<KM, 'b'>) => m.k ? sh(m.plain, m.k) : junk(m.plain.replace(/[^A-Z]/g, '').length, hash(m.plain));
function sealH(m: Omit<KM, 'b'>): string {
  if (!m.seal) return '';
  const ok = m.k && sealOf(m.plain, m.k) === m.sv || !m.k && !m.edited;
  return `<div class="sl ${ok ? 'ok' : 'bad'}">Siegel ${m.sv} ${ok ? '✓ passt' : '✗ passt nicht zum Text'}</div>`;
}
export function mbody(m: Omit<KM, 'b'>): string { return (m.open ? wordsHTML(m.plain) : mono(cipherOf(m))) + sealH(m); }
export function rend(m: KM): void { m.b.set(mbody(m)); }
// a held key opens m: its letters count back by the key (roll()), then the tag comes. A second call waits for the first.
export function openMsg(m: KM, tag: string, cls: string, flash?: boolean): Promise<void> {
  if (m.open) return Promise.resolve();
  if (!m.opening) m.opening = (async () => {
    m.b.tag(''); await roll(m.b, sh(m.plain, m.k!), m.plain, 'back', { post: sealH(m) });
    m.open = true; m.opening = undefined; rend(m); m.b.tag(tag, cls); if (flash) m.b.flash();
  })();
  return m.opening;
}
// a message you changed is locked again: its letters count forward by the key
async function lock(m: KM, tag: string): Promise<void> {
  m.open = false; await roll(m.b, m.plain, sh(m.plain, m.k!), 'fwd', { post: sealH(m) }); rend(m); m.b.tag(tag, 'd');
}
const SLOW = 4000; // while an offered key waits untapped, each next message comes this much later
export async function km(from: string, plain: string, k: number | null, o: { seal?: number; past?: number; hold?: number; fast?: number; who?: string; to?: string; read?: number } = {}): Promise<KM> {
  const V = G.V as KeyV, m = { plain, k, seal: !!o.seal, open: false } as KM; if (m.seal) m.sv = sealOf(plain, k!);
  const locked = () => { if (k) m.b.tag(`${ICON.lock} verschlüsselt, Schlüssel ?`); };
  if (o.past) {
    m.b = rec(from, mbody(m), { who: o.who, to: o.to }); (V.ms = V.ms || []).push(m);
    if (k && V.keys.includes(k)) await openMsg(m, `${ICON.key} mit Schlüssel ${k} gelesen`, 'd'); else locked();
    return m;
  }
  if (V.kw) await Promise.race([V.kw, sleep(SLOW)]);
  m.b = await msg(from, mbody(m), { hold: 1, fast: o.fast, who: o.who, to: o.to });
  (V.ms = V.ms || []).push(m);
  if (k && V.keys.includes(k)) await openMsg(m, `${ICON.key} mit Schlüssel ${k} gelesen`, 'd'); else locked();
  if (!o.hold) await deliver(m.b, o.read ?? (m.open ? 650 + 18 * plain.length : 450));
  return m;
}
// offer the purple number as a key. It does not stop the talk: while it waits untapped, the next messages still come
// (slower, see km) and stay locked. Tapped, the key goes on your ring and every message locked with it opens, one
// after another. The promise ends when all of them are open; untilKey() waits for it.
export function offerKey(word: string, q: string): Promise<void> {
  const V = G.V as KeyV, k = NUMW[word]!;
  for (const w of $$('#gs-log .w')) if (w.dataset.n === word) { w.classList.add('kcand'); w.dataset.k = 'key:' + word; }
  setHint(q); say(`Tippe den Schlüssel an.`);
  const p = (async () => {
    await waitK((x) => x.startsWith('key:'));
    for (const w of $$('#gs-log .w.kcand')) { w.classList.remove('kcand'); delete w.dataset.k; w.classList.add('khit'); }
    V.keys.push(k); redraw(); toast(`Schlüssel ${k}!`); say(''); setHint('');
    for (const m of V.ms) if (m.k === k && !m.open) {
      m.b.el.scrollIntoView({ block: 'nearest', behavior: RM ? 'auto' : 'smooth' });
      await openMsg(m, `${ICON.key} mit Schlüssel ${k} geöffnet`, 'ok', true);
    }
    scrollEnd(); await sleep(700);
  })();
  V.kw = p; p.then(() => { if (V.kw === p) V.kw = null; }, () => undefined);
  return p;
}
// stop here until the offered key is taken and used (before a question, or a key hidden in what it opens)
export async function untilKey(nudge: string): Promise<void> {
  const V = G.V as KeyV, p = V.kw; if (!p) return;
  const w = $('#gs-log .w.kcand');
  if (w) { setHint(nudge); w.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' }); }
  await p;
}
interface EditOpts {
  alts: Record<string, string[]>;
  no?: string;
  extra?: Opt[];
  send?: string;
  label?: string;
  auto?: number;
  check?: (p: string, m: KM) => string | null;
  on?: (k: string, m: KM) => Promise<string | undefined>;
}
// change words in a message you hold. alts: {WORD:[replacements]}. o.reseal: button to recompute the seal; o.auto: seal recomputed at once
export async function editMsg(m: KM, o: EditOpts): Promise<string> {
  let sel = -1; const ws = m.plain.split(' '); const core = (w: string) => norm(w);
  const slots: Record<number, string[]> = {}; ws.forEach((w, i) => { if (o.alts[core(w)]) slots[i] = [core(w), ...o.alts[core(w)]!]; });
  const draw = () => {
    let h = ws.map((w, i) => `<span class="w ed${slots[i] ? ' can' : ''}${sel === i ? ' sel' : ''}" data-k="e:${i}:${core(w)}">${esc(w)}</span>`).join(' ');
    m.plain = ws.join(' ');
    if (m.seal) { const ok = sealOf(m.plain, m.k!) === m.sv; h += `<div class="sl ${ok ? 'ok' : 'bad'}">Siegel ${m.sv} ${ok ? '✓ passt' : '✗ passt nicht zum Text'}</div>`; }
    m.b.set(h);
  };
  for (;;) {
    draw();
    let os: Opt[];
    if (sel >= 0) {
      os = slots[sel]!.filter((x) => x !== core(ws[sel]!)).map((x) => ({ k: 'a:' + x, h: x, c: 'soft' })).concat([{ k: 'back', h: 'doch nicht', c: 'soft' }]);
      opts(`Statt <b>${esc(ws[sel])}</b> schreibst du:`, os);
    } else {
      os = (o.extra || []).concat([{ k: 'send', h: o.send || 'Abschicken ▶', c: 'main' }]);
      opts(o.label || 'Tippe oben ein Wort an, um es zu ändern.', os);
    }
    const k = await waitK((k) => k.startsWith('e:') || os.some((x) => x.k === k));
    if (k.startsWith('e:')) {
      const i = +k.split(':')[1]!;
      if (!slots[i]) { shake($(`#gs-log [data-k="${k}"]`)); setHint(o.no || 'Dieses Wort hilft dir nicht.'); continue; }
      sel = i; continue;
    }
    if (k === 'back') { sel = -1; continue; }
    if (k.startsWith('a:')) {
      ws[sel] = ws[sel]!.replace(/[A-ZÄÖÜ0-9]+/, k.slice(2)); sel = -1; m.edited = 1;
      if (o.auto) { m.plain = ws.join(' '); m.sv = sealOf(m.plain, m.k!); if (m.seal) toast(`Siegel neu gerechnet: ${m.sv}`); } continue;
    }
    if (k === 'reseal') { m.plain = ws.join(' '); m.sv = sealOf(m.plain, m.k!); toast(`Neues Siegel: ${m.sv}`); setHint('Mit Schlüssel 4 hast du das Siegel neu gerechnet. Rabes Gerät kommt auf dieselbe Zahl.'); continue; }
    if (k === 'send') { m.plain = ws.join(' '); const h = o.check && o.check(m.plain, m); if (h) { shakeK('send'); setHint(h); continue; } break; }
    if (o.on) { const r = await o.on(k, m); if (r === 'done') break; }
  }
  say('');
  await lock(m, `${ICON.lock} neu verschlüsselt mit ${m.k === (G.V as KeyV).pw ? 'Passwort KRONE' : 'Schlüssel ' + m.k}`); await sleep(RM ? 100 : 300);
  return m.plain;
}
// you write a whole new message in someone's name
export async function rewrite(m: KM, lab: string, list: string[], right: number, no: Record<number, string>): Promise<void> {
  for (;;) {
    const k = await pick(lab, list.map((x, i) => ({ k: 'x:' + i, h: `»${x}«`, c: 'soft' })), { col: 1 });
    const i = +k.slice(2); if (i === right) { m.plain = list[i]!.toUpperCase().replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE'); break; }
    shakeK(k); setHint(no[i] || 'Das passt nicht.');
  }
  say(''); m.edited = 1; await lock(m, `von dir geschrieben, mit Schlüssel ${m.k} verschlüsselt`); m.b.flash(); await sleep(400);
}
export const sm = (s: [string, string][]) => `<div class="slots">${s.map(([key, l]) => { const v = (G.V as Record<string, unknown>)[key]; return `<div class="slot${v && v !== '?' ? ' ok' : ''}" data-s="${key}"><small>${l}</small><b>${v || '?'}</b></div>`; }).join('')}</div>`;
export const ringH = (V: KeyV) => V.keys && V.keys.length ? `<div class="kring">${ICON.key} Deine Schlüssel: ${V.keys.map((k) => `<b>${k === V.pw ? 'KRONE' : k}</b>`).join(' ')}</div>` : '';
