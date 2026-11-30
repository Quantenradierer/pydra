// Plays the whole game like a player who only uses what the screen shows:
// the goal line, the belief pills under Fuchs/Rabe, highlighted words and buttons.
// usage: node play.mjs [light|dark] [reduce] [speed]   (speed 1 = normal, the default)
// env: STAGE=n STOP=n (ends after that stage)  THINK=ms (pause before every decision, default 1200)  SHOTS=4.1.held,end  OFFER=fwd (first try forwards Fuchs' lock)
//      NOFIX=1 (never fixes replies)  NOSEAL=1  SMART=1 (stage 14: guesses the password from the clue instead of trying the list in order)
import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
import path from 'node:path';
const dir = path.dirname(new URL(import.meta.url).pathname);
const scheme = process.argv[2] || 'light', reduce = process.argv[3] === 'reduce', speed = process.argv[4] || '1';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: scheme, reducedMotion: reduce ? 'reduce' : 'no-preference', hasTouch: true });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(e.message));
p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto(`file://${dir}/index.html?speed=${speed}${process.env.STAGE ? '&stage=' + process.env.STAGE : ''}`);
const wait = ms => new Promise(r => setTimeout(r, ms));
const st = () => p.evaluate(() => ({ n: __mitm.G.n, i: __mitm.G.i, mode: __mitm.G.mode, hint: document.querySelector('#hint').textContent,
  ov: !document.querySelector('#ov').classList.contains('hidden'), ovT: document.querySelector('#ov h2')?.textContent, ovP: [...document.querySelectorAll('#ov p')].map(x => x.textContent).join(' / ') }));
const shots = (process.env.SHOTS || '').split(',');
const think = +(process.env.THINK || 1200) / +speed;
let triedT = [], taps = 0, lastHint = '', offerFwd = process.env.OFFER === 'fwd', t0 = Date.now();
const log = [];
const tap = async sel => { await p.click(sel); taps++; await wait(150); };
const kind = l => l.startsWith('Halle') ? 'H' : l.endsWith('Uhr') ? 'Z' : l.startsWith('Schloss') ? 'S' : /abbrechen|weitermachen/.test(l) ? 'P' : 'O';
const LAB = { BAHNHOF: 'Bahnhof', HAFEN: 'Hafen', MUSEUM: 'Museum', MUEHLE: 'Mühle', WALD: 'Wald', ZWEI: '2 Uhr', DREI: '3 Uhr', VIER: '4 Uhr', SIEBEN: 'Halle 7', ACHT: 'Halle 8', NEUN: 'Halle 9',
  31: 'Schloss 31', 58: 'Schloss 58', ABBRECHEN: 'abbrechen', WEITERMACHEN: 'weitermachen' };
// a short old answer to a yes/no question: what it means for "Sollen wir abbrechen?"
const ANSWER = { weitermachen: '»Nein.«', abbrechen: '»Ja.«' };
// the Zentrale's wish, as the goal line says it: "<who> soll ... <value> ..."
const goalOf = task => { const a = task.split(' soll ')[1]; if (!a) return {}; return { who: /Rabe soll/.test(task) ? 'R' : 'F', val: Object.values(LAB).concat('3 Uhr').find(l => a.includes(l)) }; };
const screen = () => p.evaluate(() => { const cur = document.querySelector('.b.cur');
  return { task: document.querySelector('#task').textContent, to: cur && cur.classList.contains('F') ? 'R' : 'F', tag: cur?.querySelector('.tag')?.textContent || '',
    pills: { F: [...document.querySelectorAll('#belF span')].map(s => s.textContent), R: [...document.querySelectorAll('#belR span')].map(s => s.textContent) } }; });
for (let loop = 0; loop < 20000; loop++) {
  const s = await st();
  if (s.hint && s.hint !== lastHint) { log.push(`[${s.n + 1}.${s.i}] ${s.hint}`); lastHint = s.hint; }
  const key = `${s.n + 1}.${s.i}.${s.mode}`;
  if (shots.includes(key)) { await p.screenshot({ path: `${dir}/shot-${scheme}-${key}.png` }); shots.splice(shots.indexOf(key), 1); }
  if (s.ov) {
    log.push(`  CARD: ${s.ovT} | ${s.ovP}  (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
    if (process.env.STOP && s.ovT === `Stufe ${process.env.STOP} geschafft`) break;
    if (s.ovT === 'Fall gelöst!') { if (shots.includes('end')) await p.screenshot({ path: `${dir}/shot-${scheme}-end.png` }); break; }
    if (log.filter(l => l.includes('CARD')).length > 20 || log.filter(l => l.includes('Aufgeflogen') || l.includes('verpasst')).length > 2) break;
    await tap('#ov .go'); await wait(200); continue;
  }
  // stage 2: secret writing. Try the tricks on the panel one after the other until the text opens (skip the one already cracked)
  if (await p.$('#chips [data-t]') && await p.$('.b.locked')) {
    await wait(think);
    const ts = await p.$$eval('#chips [data-t]', bs => bs.map(b => ({ t: b.dataset.t, done: b.textContent.includes('geknackt') })));
    const t = ts.find(x => !x.done && !triedT.includes(x.t)) || ts.find(x => !triedT.includes(x.t));
    if (t) { triedT.push(t.t); log.push(`  try trick ${t.t}`); await tap(`#chips [data-t="${t.t}"]`); await wait(1500 / +speed); continue; }
  }
  if (triedT.length && !(await p.$('.b.locked'))) triedT = [];
  // reading stages: take a key the hint points at (purple number), answer the Zentrale with the latest yellow word
  if (/Tippe ihn an/.test(s.hint) && await p.$('.w.num')) { await wait(think); const ws = await p.$$('.w.num'); const w = ws[ws.length - 1]; log.push(`  tap key ${await w.textContent()}`); await w.click(); taps++; await wait(300); continue; }
  if (s.mode === 'gate' && await p.$('.w.cand')) { await wait(think); const ws = await p.$$('.w.cand'); const w = ws[ws.length - 1]; log.push(`  tap clue ${await w.textContent()}`); await w.click(); taps++; await wait(300); continue; }
  if (s.mode === 'rep') {
    await wait(think);
    const sc = await screen(), g = goalOf(sc.task);
    const meant = (sc.tag.match(/meint: (.+)\./) || [])[1];
    const recs = await p.$$eval('#chips .rec', bs => bs.map(b => ({ r: b.dataset.r, t: b.textContent, old: b.classList.contains('old') })));
    let target = null;
    if (meant) {
      const pill = sc.pills[sc.to].find(x => kind(x) === kind(meant));
      if (pill && pill !== meant) target = pill;                       // keep the recipient's world consistent
      else if (!pill && sc.to === g.who && g.val && g.val !== meant) target = g.val; // the Zentrale's wish
    } else if (!recs.some(r => r.old)) target = 'try';                   // stage 8: does the old trick still work?
    let r = target === 'try' ? recs[0] : recs.find(r => target && r.t.includes(target));
    // no recording names it: a short answer that means it, or (to keep a world consistent) one that names nothing
    if (!r && target && target !== 'try') r = ANSWER[target] && !sc.pills[sc.to].length ? recs.find(r => r.t.includes(ANSWER[target]))
      : recs.find(r => !Object.values(LAB).some(v => r.t.toLowerCase().includes(v.toLowerCase())) && !/»(Ja|Nein)\.«/.test(r.t));
    if (r) { log.push(`  replay ${r.t}`); await tap(`#chips .rec[data-r="${r.r}"]`); }
    else { log.push('  pass'); await tap('#chips [data-a="pass"]'); }
    await wait(300); continue;
  }
  if (s.mode === 'write') {
    await wait(think);
    const sc = await screen(), g = goalOf(sc.task);
    const tx = await p.$eval('.b.cur .tx', e => e.textContent.toUpperCase());
    const alts = await p.$$eval('#chips .opt[data-x]', bs => bs.map(b => ({ x: b.dataset.x, t: b.textContent })));
    const names = v => Object.entries(LAB).some(([k, l]) => l === v && tx.includes(k));
    let a = null;
    if (sc.to === g.who && !sc.pills[sc.to].some(x => kind(x) === kind(g.val))) a = alts.find(a => a.t.includes(g.val));        // the Zentrale's wish
    else if (Object.values(LAB).some(v => names(v) && !sc.pills[sc.to].includes(v))) a = alts.find(a => !Object.values(LAB).some(v => a.t.includes(v))); // he never heard of it
    if (a) { log.push(`  write ${a.t}`); await tap(`#chips .opt[data-x="${a.x}"]`); } else { log.push('  pass'); await tap('#chips [data-a="pass"]'); }
    await wait(300); continue;
  }
  if (s.mode === 'len') {
    await wait(think);
    const L = await p.evaluate(() => ({ ct: document.querySelector('.ruler .mono').textContent, opts: [...document.querySelectorAll('#chips .opt')].map(b => ({ c: b.dataset.c, t: (b.querySelector('.mono') || b).textContent })) }));
    const eq = L.opts.filter(o => o.c !== 'none' && o.t.length === L.ct.length);
    const o = eq.length === 1 ? eq[0] : L.opts.find(o => o.c === 'none');
    log.push(`  length ${L.ct.length}: ${o.t}`); await tap(`#chips .opt[data-c="${o.c}"]`); await wait(300); continue;
  }
  if (s.mode === 'guess') {
    await wait(think);
    const ws = await p.$$eval('#chips .opt:not(.old)', bs => bs.map(b => b.dataset.w));
    const w = process.env.SMART && ws.includes('KRONE') ? 'KRONE' : ws[0];
    log.push(`  guess ${w}`); await tap(`#chips .opt[data-w="${w}"]`); await wait(300); continue;
  }
  if (s.mode === 'offer') { await wait(think); await tap(offerFwd ? '#chips [data-a="fwd"]' : '#chips [data-a="swap"]'); offerFwd = false; continue; }
  if (s.mode === 'relock') { await wait(think); await tap('#chips [data-a="lockO"]'); continue; }
  if (s.mode === 'held') {
    await wait(think);
    const sc = { ...(await screen()), sws: await p.$$eval('.b.cur .w.sw', ss => ss.map(s => ({ ti: s.dataset.ti, t: s.textContent }))) };
    const { who: goalWho, val: goalVal } = goalOf(sc.task);
    for (const sw of sc.sws) {
      const cur = await p.evaluate(ti => { const o = document.querySelector('.b.cur .w.sw[data-ti="' + ti + '"]'); return o.textContent; }, sw.ti);
      const lab = LAB[cur]; // label as on the option buttons
      const pill = sc.pills[sc.to].find(x => kind(x) === kind(lab));
      let target = null;
      if (pill && pill !== lab && !process.env.NOFIX) target = pill;          // keep the recipient's world consistent
      else if (!pill && sc.to === goalWho && goalVal && kind(goalVal) === kind(lab) && lab !== goalVal) target = goalVal; // the Zentrale's wish
      if (!target) continue;
      await tap(`.b.cur .w.sw[data-ti="${sw.ti}"]`);
      let hit = false;
      for (const o of await p.$$('#chips .opt')) if ((await o.textContent()) === target) { await o.click(); taps++; hit = true; break; }
      if (!hit) { log.push('  !! option not found: ' + target); await tap('#chips [data-a="back"]'); }
      else log.push(`  forge ${lab} -> ${target}`);
      await wait(150);
    }
    if (!process.env.NOSEAL && await p.$('#chips [data-a="reseal"]')) { await wait(think / 2); log.push('  reseal'); await tap('#chips [data-a="reseal"]'); }
    if (await p.$('#chips [data-a="pass"]')) await tap('#chips [data-a="pass"]');
    continue;
  }
  await wait(80);
}
const fin = await st();
console.log(log.join('\n'));
console.log('final', JSON.stringify({ n: fin.n, i: fin.i, mode: fin.mode, ovT: fin.ovT }), 'taps', taps, 'time', ((Date.now() - t0) / 1000).toFixed(0) + 's');
console.log('errors', errs.length ? errs : 'none');
await b.close();
