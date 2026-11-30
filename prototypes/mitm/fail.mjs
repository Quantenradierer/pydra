// Failure paths, one fresh page each. Prints the card the player ends up with.
import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
import path from 'node:path';
const dir = path.dirname(new URL(import.meta.url).pathname);
const b = await chromium.launch();
const errs = [];
const wait = ms => new Promise(r => setTimeout(r, ms));
async function page(stage, speed = 4) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(`file://${dir}/index.html?speed=${speed}&stage=${stage}`);
  return p;
}
const st = p => p.evaluate(() => ({ i: __mitm.G.i, mode: __mitm.G.mode, hint: document.querySelector('#hint').textContent, ov: document.querySelector('#ov').classList.contains('hidden') ? null : document.querySelector('#ov').innerText.replace(/\s+/g, ' ').slice(0, 170) }));
async function until(p, f, ms = 20000) { const t = Date.now(); while (Date.now() - t < ms) { const s = await st(p); if (f(s)) return s; await wait(60); } throw new Error('timeout ' + JSON.stringify(await st(p))); }
// plays on: lets every held message through unless act() handles it
async function run(p, act) { for (;;) { const s = await until(p, s => s.ov || ['held', 'offer', 'relock', 'rep', 'len', 'guess', 'write'].includes(s.mode)); if (s.ov) return s.ov; if (!(await act(s))) await p.click('#chips [data-a="pass"]'); await wait(150); } }
const pick = async (p, v) => { await p.click('.b.cur .w.sw'); await p.click(`#chips .opt[data-v="${v}"]`); };

let p = await page(1, 1);
await p.waitForSelector('.w.cand[data-n="KRONE"]'); await p.click('.w.cand[data-n="KRONE"]'); console.log('S1 Krone too early ->', (await st(p)).hint);
await p.waitForSelector('.w.cand[data-n="GOLDMASKE"]'); await p.click('.w.cand[data-n="KRONE"]'); console.log('S1 Krone after Rabe ->', (await st(p)).hint);
p = await page(2, 1);
await p.waitForSelector('.b.locked'); await p.click('.b.locked'); console.log('S2 tap locked ->', (await st(p)).hint);
await wait(700); console.log("S2 buttons pulse at once:", await p.$$eval("#chips .opt.go", x => x.length));
await p.click('#chips [data-t="zz"]'); console.log('S2 wrong trick ->', await p.textContent('.b.locked .tag'), '|', (await st(p)).hint);
await wait(1500); await p.click('#chips [data-t="rev"]'); await p.waitForSelector('.w.cand[data-n="KELLER"]');
await p.click('.w.cand[data-n="KELLER"]'); console.log('S2 Keller too early ->', (await st(p)).hint);
await p.waitForSelector('.w.cand[data-n="DACH"]'); await p.click('.w.cand[data-n="DACH"]');
await until(p, s => s.i >= 6 && !!s.hint.includes('Neue'), 30000); console.log('S2 round 2 ->', (await st(p)).hint);
await p.click('#chips [data-t="rev"]'); console.log('S2 old trick again ->', (await st(p)).hint);
console.log('S2 old messages not marked for the new question:', await p.$$eval('.w.cand', x => x.length));
p = await page(3, 1);
await p.waitForSelector('.b.locked'); await p.click('.b.locked'); console.log('S3 tap locked ->', (await st(p)).hint);
await p.waitForSelector('.w.num'); await p.click('.w.cand, .w.num'); await wait(1600);
console.log('S3 after key, still locked:', await p.$$eval('.b.locked', x => x.length), '| toast:', await p.textContent('#toast'));
p = await page(4, 1);
await p.waitForSelector('.w.num[data-n="ELF"]'); await p.click('.w.num[data-n="ELF"]');
await p.waitForSelector('.w.num[data-n="ZWEI"]', { timeout: 20000 }); await p.click('.w.num[data-n="ZWEI"]'); await p.waitForSelector(".b.locked .tag.bad", { timeout: 5000 });
console.log('S4 wrong key ZWEI ->', await p.$$eval('.b.locked .tag', x => x.map(t => t.textContent)));
{ const t = Date.now(); await p.waitForSelector('.w.go', { timeout: 15000 }); console.log('S4 idle -> pulse after', ((Date.now() - t) / 1000).toFixed(1), 's'); }
await wait(8000); console.log('S4 nobody answers -> waits:', JSON.stringify(await st(p)));

p = await page(5); console.log('S5 nothing changed ->', await run(p, async () => false));
p = await page(5); console.log('S5 forge, reply not fixed ->', await run(p, async s => { if (s.i === 1) { await pick(p, 'HAFEN'); } return false; }));
p = await page(7); console.log('S7 forge, no new seal ->', await run(p, async s => { if (s.i === 2) { await pick(p, 'DREI'); } return false; }));
p = await page(7, 3);
{ const s = await until(p, s => s.mode === 'held'); const t = Date.now(); await until(p, s => s.mode !== 'held' && s.mode !== 'pick');
  console.log('S7 fuse runs out after', ((Date.now() - t) / 1000).toFixed(1), 's at speed 3'); }
p = await page(8); console.log('S8 forward Fuchs lock ->', await run(p, async s => { if (s.mode === 'offer') { await p.click('[data-a="fwd"]'); return true; } return false; }));
p = await page(8); console.log('S8 relock with own lock ->', await run(p, async s => { if (s.mode === 'offer') { await p.click('[data-a="swap"]'); return true; } if (s.mode === 'relock') { await p.click('[data-a="lockD"]'); return true; } return false; }));

// stage 10: recordings
p = await page(10); console.log('S10 lets everything through ->', await run(p, async () => false));
const rec = async (p, t) => { for (const b of await p.$$('#chips .rec')) if ((await b.textContent()).includes(t)) { await b.click(); return true; } throw new Error('no rec ' + t); };
p = await page(10); console.log('S10 replays Hafen, reply not fixed ->', await run(p, async s => s.mode === 'rep' && s.i === 0 ? rec(p, 'Hafen') : false));
p = await page(10); console.log('S10 wrong recording on reply ->', await run(p, async s => s.mode === 'rep' && (s.i === 0 ? rec(p, 'Hafen') : s.i === 1 ? rec(p, 'Bahnhof') : false)));
p = await page(10, 3);
{ await until(p, s => s.mode === 'rep'); const t = Date.now(); await until(p, s => s.mode !== 'rep'); console.log('S10 fuse runs out after', ((Date.now() - t) / 1000).toFixed(1), 's at speed 3'); }
// stage 12: numbers, lengths
p = await page(12, 1);
await until(p, s => s.mode === 'rep'); await p.click('#chips .rec'); console.log('S12 old recording ->', (await st(p)).hint, '|', await p.textContent('.b.cur .tag'));
await p.click('#chips [data-a="pass"]');
await until(p, s => s.mode === 'len'); await p.click('#chips .opt[data-c="0"]'); console.log('S12 too short ->', (await st(p)).hint);
await p.click('#chips .opt[data-c="3"]'); console.log('S12 too long ->', (await st(p)).hint);
await p.click('#chips .opt[data-c="2"]');
await until(p, s => s.mode === 'len' && s.i === 3); await p.click('#chips .opt[data-c="1"]'); console.log('S12 NEIN ->', (await st(p)).hint); await p.click('#chips .opt[data-c="0"]');
await until(p, s => s.mode === 'len' && s.i === 5); await p.click('#chips .opt[data-c="0"]'); console.log('S12 guessing a time ->', (await st(p)).hint);
await p.click('#chips .opt[data-c="none"]');
console.log('S12 akte ->', await p.$$eval('.slot b', x => x.map(b => b.textContent).join(' / ')));
// stage 14: password
p = await page(14);
await until(p, s => s.mode === 'guess'); await p.click('#chips [data-w="GOLDMASKE"]'); console.log('S14 wrong guess ->', await p.textContent('.b.cur .tag'), '|', await p.textContent('#plabel'));
await p.click('#chips [data-w="GOLDMASKE"]'); console.log('S14 same again ->', (await st(p)).hint);
await p.click('#chips [data-w="KRONE"]');
console.log('S14 forge, no new seal ->', await run(p, async s => { if (s.i === 1 && s.mode === 'held') { await pick(p, 'MUEHLE'); } return false; }));
p = await page(14); console.log('S14 lets everything through ->', await run(p, async s => { if (s.mode === 'guess') { await p.click('#chips [data-w="KRONE"]'); return true; } return false; }));

// ---- in-between levels ----
const write = async (p, t) => { for (const b of await p.$$('#chips .opt[data-x]')) if ((await b.textContent()).includes(t)) { await b.click(); return true; } throw new Error('no alt ' + t); };
// 6 Erfinden: write a whole message as Fuchs
p = await page(6); console.log('S6 lets everything through ->', await run(p, async () => false));
p = await page(6); console.log('S6 writes Wald, lets Rabe\'s reply through ->', await run(p, async s => s.mode === 'write' && s.i === 1 ? write(p, 'Wald') : false));
p = await page(6); console.log('S6 writes Wald, answers "Bahnhof, gut" ->', await run(p, async s => s.mode === 'write' && (s.i === 1 ? write(p, 'Wald') : write(p, 'Bahnhof'))));
p = await page(6); console.log('S6 writes Mühle ->', await run(p, async s => s.mode === 'write' && (s.i === 1 ? write(p, 'Mühle') : write(p, 'warte'))));
// 9 Nummer prüfen: the lock number goes through your line
const forge = async (p, v) => { await p.click('.b.cur .w.sw'); await p.click(`#chips .opt[data-v="${v}"]`); };
p = await page(9); console.log('S9 forwards Rabe\'s lock ->', await run(p, async s => { if (s.mode === 'offer') { await p.click('[data-a="fwd"]'); return true; } return false; }));
p = await page(9); console.log('S9 relocks with own lock ->', await run(p, async s => { if (s.mode === 'offer') { await p.click('[data-a="swap"]'); return true; } if (s.mode === 'relock') { await p.click('[data-a="lockD"]'); return true; } return false; }));
p = await page(9); console.log('S9 number not changed ->', await run(p, async s => { if (s.mode === 'offer') { await p.click('[data-a="swap"]'); return true; } if (s.mode === 'relock') { await p.click('[data-a="lockO"]'); return true; } return false; }));
p = await page(9); console.log('S9 number changed, no new seal ->', await run(p, async s => { if (s.mode === 'offer') { await p.click('[data-a="swap"]'); return true; } if (s.mode === 'relock') { await p.click('[data-a="lockO"]'); return true; } if (s.mode === 'held' && s.i === 2) await forge(p, '58'); return false; }));
// 11 Alte Antworten: a short old answer fits a new question
p = await page(11); console.log('S11 lets everything through ->', await run(p, async () => false));
p = await page(11); console.log('S11 plays the old "Ja." ->', await run(p, async s => s.mode === 'rep' && s.i === 1 ? rec(p, 'Ja.') : false));
p = await page(11); console.log('S11 "Nein.", reply let through ->', await run(p, async s => s.mode === 'rep' && s.i === 1 ? rec(p, 'Nein.') : false));
p = await page(11); console.log('S11 "Nein.", then "Weitermachen!" ->', await run(p, async s => s.mode === 'rep' && (s.i === 1 ? rec(p, 'Nein.') : rec(p, 'Weitermachen'))));
// 13 Auffüllen: counting blocks of ten
p = await page(13, 1);
await until(p, s => s.mode === 'len'); await p.click('#chips .opt[data-c="2"]'); console.log('S13 Bahnhof (3 fit) ->', (await st(p)).hint);
await p.click('#chips .opt[data-c="3"]'); console.log('S13 Mühle ->', (await st(p)).hint);
await p.click('#chips .opt[data-c="none"]');
await until(p, s => s.mode === 'len' && s.i === 3); await p.click('#chips .opt[data-c="0"]'); console.log('S13 JA ->', (await st(p)).hint);
await p.click('#chips .opt[data-c="none"]'); console.log('S13 none ->', (await st(p)).hint); await p.click('#chips .opt[data-c="1"]');
await until(p, s => s.mode === 'len' && s.i === 5); await p.click('#chips .opt[data-c="1"]'); console.log('S13 long one ->', (await st(p)).hint); await p.click('#chips .opt[data-c="0"]');
await until(p, s => s.ov, 40000); console.log('S13 akte ->', await p.$$eval('.slot b', x => x.map(b => b.textContent).join(' / ')));
console.log('errors', errs.length ? errs : 'none');
await b.close();
