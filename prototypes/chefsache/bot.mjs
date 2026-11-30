import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
const BAD = process.env.BAD === '1', RUNS = +(process.env.RUNS || 1), SHOT = process.env.SHOT;
const b = await chromium.launch();
const p = await b.newPage({ viewport:{width:390,height:844}, hasTouch:true, deviceScaleFactor:1, reducedMotion: RUNS>1?'reduce':'no-preference' });
const errs = []; p.on('console', m => m.type()==='error' && errs.push(m.text())); p.on('pageerror', e => errs.push(e.message));
await p.goto('file://' + process.cwd() + '/index.html');
const res = {};
for (let r = 0; r < RUNS; r++) {
  if (r) await p.evaluate(() => __proto.newGame());
  let n = 0;
  while (n++ < 200) {
    await p.waitForFunction(() => !__proto.busy);
    const s = await p.evaluate(() => { const s = __proto.state; return { over:s.over, card:s.card, bars:s.bars }; });
    if (s.over) break;
    const c = s.card; let side;
    const score = o => { let t = 0; for (const k in s.bars) { const v = s.bars[k] + ((o.fx||{})[k]||0); t += (v-10)**2 + (v<=1||v>=19 ? 1000 : 0); } return t; };
    if (c.one) side = 'l';
    else if (BAD) side = c.l.safe ? 'r' : c.r.safe ? 'l' : (Math.random()<.5?'l':'r');
    else {
      const safe = c.l.safe ? 'l' : c.r.safe ? 'r' : null;
      if (safe && score(c[safe]) < 1000) side = safe; else side = score(c.l) <= score(c.r) ? 'l' : 'r';
    }
    if (RUNS === 1) await p.click(`#btns button[data-side="${c.one?'l':side}"]`); else await p.evaluate(sd => __proto.choose(sd), side);
    if (RUNS === 1) await p.waitForTimeout(350);
  }
  const s = await p.evaluate(() => __proto.state);
  const key = s.ending.key; res[key] = (res[key]||0)+1;
  if (RUNS === 1) console.log('turn', s.turn, 'ending', key, JSON.stringify(s.bars), 'log', s.log.map(l=>l.sum).join(' | '));
}
if (RUNS > 1) console.log(JSON.stringify(res));
const ov = await p.evaluate(() => document.documentElement.scrollHeight > innerHeight || document.getElementById('end')?.getBoundingClientRect().bottom > innerHeight);
console.log('overflow', ov);
if (SHOT) await p.screenshot({ path: SHOT });
console.log('errors', errs);
await b.close();
