import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
const BAD = !!process.env.BAD, SHOT = process.env.SHOT, TRACE = !!process.env.TRACE;
const dir = new URL('.', import.meta.url).pathname;
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 360, height: 740 }, hasTouch: true, deviceScaleFactor: 1 });
const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
await pg.goto('file://' + dir + 'index.html?fast');
const P = () => pg.evaluate(() => ({ ph: __proto.phase, lvl: __proto.lvl, res: __proto.result, saved: __proto.saved, lost: __proto.lost, planks: __proto.planks, prog: __proto.prog, msg: __proto.msg, n: __proto.n, need: __proto.need }));
const R = (c, a) => ({ c, a });
const GOOD = [[R('wand','umdrehen')], [R('wand','umdrehen'), R('loch','springen')], [R('wand','umdrehen'), R('loch','bruecke')],
  [R('wand','klettern'), R('loch','bruecke')], [R('hoch','umdrehen'), R('wand','klettern'), R('loch','springen')],
  [R('breit','bruecke'), R('wand','klettern'), R('loch','springen')],
  [R('tor','warten'), R('breit','bruecke'), R('wand','klettern'), R('loch','springen')],
  [R('tor','warten'), R('breit','bruecke'), R('wand','klettern'), R('loch','bruecke')],
  [R('tor','warten'), R('breit','bruecke'), R('wand','klettern'), R('loch','springen')],
  [R('stufe','weiter'), R('tor','warten'), R('breit','bruecke'), R('wand','klettern'), R('loch','springen')],
  [R('stufe','weiter'), R('tor','umdrehen'), R('breit','bruecke'), R('wand','klettern'), R('loch','bruecke')],
  [R('stufe','weiter'), R('tor','umdrehen'), R('breit','weit'), R('wand','klettern'), R('loch','bruecke')],
  [R('stufe','weiter'), R('tor','umdrehen'), R('breit','bruecke'), R('wand','klettern'), R('loch','springen')],
  [R('hoch','umdrehen'), R('tor','umdrehen'), R('breit','bruecke'), R('wand','klettern'), R('loch','springen')]];
const WRONG = [[R('wand','springen')], [R('wand','umdrehen')], [R('wand','umdrehen'), R('loch','springen')], [R('wand','umdrehen'), R('loch','bruecke')],
  [R('wand','klettern'), R('hoch','umdrehen'), R('loch','springen')], [R('wand','klettern'), R('loch','bruecke'), R('breit','bruecke')],
  // from level 7 on: the winning program of the level before, carried over unchanged
  ...GOOD.slice(5, -1)];
let taps = 0, overflow = 0, shots = 0, badOk = 0;
const tap = async s => { await pg.tap(s); taps++; };
const shot = async n => { if (SHOT && shots < 3) { await pg.screenshot({ path: `${SHOT}/${n}.png` }); shots++; } };
const pick = async v => { await pg.waitForSelector('#sheet.on'); await tap(`#opts .opt[data-v="${v}"]`); };
async function setProg(t) {
  let p = (await P()).prog;
  while (p.length > t.length) { await tap(`#r${p.length - 1}x`); p = (await P()).prog; }
  for (let i = 0; i < t.length; i++) {
    p = (await P()).prog;
    if (i >= p.length) { await tap('#add'); await pick(t[i].c); await pick(t[i].a); continue; }
    if (p[i].c !== t[i].c) { await tap(`#r${i}c`); await pick(t[i].c); if (!p[i].a) { await pick(t[i].a); continue; } }
    if ((await P()).prog[i].a !== t[i].a) { await tap(`#r${i}a`); await pick(t[i].a); }
  }
}
async function runWith(t, reorder) {
  await tap('#pause');
  if (reorder) await tap('#r1up'); else await setProg(t);
  const w = await pg.evaluate(() => document.documentElement.scrollWidth); if (w > 360) overflow++;
  await tap('#pause');
  let s; while ((s = await P()).ph === 'play') await pg.waitForTimeout(60);
  return s;
}
const out = [];
const NL = await pg.evaluate(() => __proto.levels);
for (let lvl = 0; lvl < NL; lvl++) {
  let s = await P(); if (s.ph !== 'intro' || s.lvl !== lvl) { out.push(`L${lvl + 1} wrong phase ${s.ph}/${s.lvl}`); break; }
  if (lvl === 0) await shot('intro');
  await tap('#go');
  if (BAD) {
    const r = await runWith(WRONG[lvl]);
    const ok = r.res === 'fail' && /Bot \d/.test(r.msg) && await pg.isVisible('#ov.on');
    if (ok) badOk++;
    out.push(`L${lvl + 1} bad: ${ok ? 'OK' : 'MISSING'} ${r.saved}/${r.n} | ${r.msg}`);
    await tap('#go'); // Nochmal
  }
  if (lvl === 4) await pg.waitForTimeout(400), await shot('lvl5');
  const r = await runWith(GOOD[lvl], BAD && lvl === 4);
  out.push(`L${lvl + 1} ${r.res} saved=${r.saved}/${r.n} need=${r.need} lost=${r.lost} planks=${r.planks}` + (TRACE ? ' | ' + (await pg.evaluate(() => __proto.log.slice(-6).join(' / '))) : ''));
  if (r.res !== 'win') break;
  await tap('#go');
}
const e = await P();
console.log(out.join('\n'));
if (e.ph === 'end') await shot('end');
console.log(`end=${e.ph === 'end'} taps=${taps} overflow=${overflow}` + (BAD ? ` bad=${badOk}/${NL}` : '') + ` errors=${errs.length ? errs.join('; ') : 0}`);
await b.close();
