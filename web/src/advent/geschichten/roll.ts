/**
 * The cipher reveal of the story doors (same idea as Geheimbotschaft's reveal()): when a key or trick turns a message
 * readable (or readable text into cipher), the letters change in place, word by word, instead of flipping all at
 * once. 'back' counts every letter back through the alphabet to its plain letter (a shift of 4 shows 4 steps, a
 * key word shows each letter its own distance), 'fwd' counts forward (encrypting), 'flip' turns each letter in one
 * step (A↔Z), 'swap' reverses the text by swapping the outer letters first, working inwards. Reduced motion: no
 * per-letter frames, the words still turn one after another, so there is a visible before → after.
 * The promise resolves when the last letter has landed; the caller then sets the final text and the tag.
 */
import { RM, esc, later, sleep, type Bubble } from './engine.ts';

export type RollMode = 'back' | 'fwd' | 'flip' | 'swap';
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const FRAME = 70; // ms per letter step
const MAXF = 8; // a long shift is shown in at most 8 steps

// the letters one position shows on its way from c to `to` (the last one is `to`)
function path(c: string, to: string, mode: RollMode): string[] {
  if (c === to) return [];
  const a = AZ.indexOf(c), b = AZ.indexOf(to);
  if (a < 0 || b < 0 || mode === 'flip' || mode === 'swap') return [to];
  const dir = mode === 'fwd' ? 1 : -1, s = ((dir * (b - a)) % 26 + 26) % 26, n = Math.min(s, MAXF);
  return Array.from({ length: n }, (_, k) => AZ[((a + dir * Math.round((k + 1) * s / n)) % 26 + 26) % 26]!);
}

/** Turn the text shown in bubble b from `from` into `to` (same length), letter by letter. pre/post: html around it. */
export async function roll(b: Bubble, from: string, to: string, mode: RollMode, o: { pre?: string; post?: string } = {}): Promise<void> {
  const f = [...from], t = [...to];
  b.set(`${o.pre || ''}<span class="mono rl">${f.map((c) => `<span>${esc(c)}</span>`).join('')}</span>${o.post || ''}`);
  b.el.classList.add('rolling');
  const cs = [...b.tx.querySelectorAll<HTMLElement>('.rl>span')];
  const show = (i: number, c: string, cls: 'roll' | 'land') => { const e = cs[i]; if (!e) return; e.textContent = c; e.className = cls; };
  let end = 0;
  if (mode === 'swap') {
    const pairs: number[] = []; for (let i = 0; i < f.length - 1 - i; i++) pairs.push(i);
    const steps = RM ? Math.min(6, pairs.length) : pairs.length, step = RM ? 120 : Math.min(80, 1400 / Math.max(1, pairs.length));
    pairs.forEach((i, p) => {
      const j = f.length - 1 - i, at = Math.floor(p * steps / Math.max(1, pairs.length)) * step;
      later(() => { show(i, t[i]!, RM ? 'land' : 'roll'); show(j, t[j]!, RM ? 'land' : 'roll'); }, at);
      if (!RM) later(() => { show(i, t[i]!, 'land'); show(j, t[j]!, 'land'); }, at + 2 * FRAME);
      end = Math.max(end, at + (RM ? 0 : 2 * FRAME));
    });
  } else {
    // words = runs of non-spaces in the text shown now
    const words: number[][] = []; let cur: number[] = [];
    f.forEach((c, i) => { if (c === ' ') { if (cur.length) words.push(cur); cur = []; } else cur.push(i); }); if (cur.length) words.push(cur);
    const perWord = RM ? Math.min(120, 700 / Math.max(1, words.length)) : Math.min(200, 1200 / Math.max(1, words.length));
    words.forEach((w, k) => w.forEach((i, j) => {
      const fr = path(f[i]!, t[i]!, mode); if (!fr.length) return;
      if (RM) { later(() => show(i, t[i]!, 'land'), k * perWord); end = Math.max(end, k * perWord); return; }
      const t0 = k * perWord + j * 35;
      fr.forEach((c, m) => later(() => show(i, c, 'roll'), t0 + m * FRAME));
      later(() => show(i, t[i]!, 'land'), t0 + fr.length * FRAME);
      end = Math.max(end, t0 + fr.length * FRAME);
    }));
  }
  await sleep(end + (RM ? 250 : 200));
  b.el.classList.remove('rolling');
}
