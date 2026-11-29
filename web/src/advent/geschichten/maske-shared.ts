/**
 * What "Die Goldmaske" and "Die Übergabe" share (keys, seals, editing a held message), ported from
 * prototypes/mitm/geschichten.html (the top of the script "Geschichte 5 und 6").
 */
import { $, $$, G, ICON, RM, deliver, esc, hash, junk, msg, norm, opts, pick, rec, redraw, say, setHint, shake, shakeK, sleep, toast, waitK, wordsHTML, type Bubble, type Opt } from './engine.ts';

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
export interface KM { plain: string; k: number | null; seal: boolean; open: boolean; sv?: number; edited?: number; b: Bubble }
/** The state both stories keep (plus their own slots). */
export interface KeyV { keys: number[]; ms: KM[]; pw?: number; [slot: string]: unknown }

export function mbody(m: Omit<KM, 'b'>): string {
  const V = G.V as KeyV, can = m.k && V.keys.includes(m.k);  let h = m.open ? wordsHTML(m.plain) : mono(m.k ? sh(m.plain, m.k) : junk(m.plain.replace(/[^A-Z]/g, '').length, hash(m.plain)));
  if (m.seal) { const ok = m.k && sealOf(m.plain, m.k) === m.sv || !m.k && !m.edited; h += `<div class="sl ${ok ? 'ok' : 'bad'}">Siegel ${m.sv} ${ok ? '✓ passt' : '✗ passt nicht zum Text'}</div>`; }
  return h;
}
export function rend(m: KM): void { m.b.set(mbody(m)); }
export async function km(from: string, plain: string, k: number | null, o: { seal?: number; past?: number; hold?: number; fast?: number; who?: string; to?: string; read?: number } = {}): Promise<KM> {
  const V = G.V as KeyV, m = { plain, k, seal: !!o.seal, open: false } as KM; if (m.seal) m.sv = sealOf(plain, k!);
  if (o.past) {
    m.b = rec(from, mbody(m), { who: o.who, to: o.to }); (V.ms = V.ms || []).push(m);
    if (k && V.keys.includes(k)) { m.open = true; rend(m); m.b.tag(`${ICON.key} mit Schlüssel ${k} gelesen`, 'd'); } else if (k) m.b.tag(`${ICON.lock} verschlüsselt, Schlüssel ?`); return m;
  }
  m.b = await msg(from, mbody(m), { hold: 1, fast: o.fast, who: o.who, to: o.to });
  (V.ms = V.ms || []).push(m);
  if (k && V.keys.includes(k)) { await sleep(RM ? 60 : 350); m.open = true; rend(m); m.b.tag(`${ICON.key} mit Schlüssel ${k} gelesen`, 'd'); }
  else if (k) m.b.tag(`${ICON.lock} verschlüsselt, Schlüssel ?`);
  if (!o.hold) await deliver(m.b, o.read ?? (m.open ? 650 + 18 * plain.length : 450));
  return m;
}
// tap the purple number: the key goes on your ring, and every message locked with it opens
export async function takeKey(word: string, q: string): Promise<void> {
  const k = NUMW[word]!;
  for (const w of $$('#gs-log .w')) if (w.dataset.n === word) { w.classList.add('kcand'); w.dataset.k = 'key:' + word; }
  setHint(q); say(`Tippe den Schlüssel an.`);
  await waitK((x) => x.startsWith('key:'));
  for (const w of $$('#gs-log .w.kcand')) { w.classList.remove('kcand'); delete w.dataset.k; w.classList.add('khit'); }
  (G.V as KeyV).keys.push(k); redraw(); toast(`Schlüssel ${k}!`); say('');
  for (const m of (G.V as KeyV).ms) if (m.k === k && !m.open) { m.open = true; rend(m); m.b.tag(`${ICON.key} mit Schlüssel ${k} geöffnet`, 'ok'); m.b.flash(); }
  setHint(''); await sleep(900);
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
  m.open = false; rend(m); m.b.tag(`${ICON.lock} neu verschlüsselt mit ${m.k === (G.V as KeyV).pw ? 'Passwort KRONE' : 'Schlüssel ' + m.k}`, 'd'); await sleep(RM ? 100 : 450);
  return m.plain;
}
// you write a whole new message in someone's name
export async function rewrite(m: KM, lab: string, list: string[], right: number, no: Record<number, string>): Promise<void> {
  for (;;) {
    const k = await pick(lab, list.map((x, i) => ({ k: 'x:' + i, h: `»${x}«`, c: 'soft' })), { col: 1 });
    const i = +k.slice(2); if (i === right) { m.plain = list[i]!.toUpperCase().replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE'); break; }
    shakeK(k); setHint(no[i] || 'Das passt nicht.');
  }
  say(''); m.open = false; m.edited = 1; rend(m); m.b.tag(`von dir geschrieben, mit Schlüssel ${m.k} verschlüsselt`, 'd'); m.b.flash(); await sleep(500);
}
export const sm = (s: [string, string][]) => `<div class="slots">${s.map(([key, l]) => { const v = (G.V as Record<string, unknown>)[key]; return `<div class="slot${v && v !== '?' ? ' ok' : ''}" data-s="${key}"><small>${l}</small><b>${v || '?'}</b></div>`; }).join('')}</div>`;
export const ringH = (V: KeyV) => V.keys && V.keys.length ? `<div class="kring">${ICON.key} Deine Schlüssel: ${V.keys.map((k) => `<b>${k === V.pw ? 'KRONE' : k}</b>`).join(' ')}</div>` : '';
