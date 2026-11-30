import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
const BAD = !!process.env.BAD, SHOT = process.env.SHOT;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 1 });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto('file://' + new URL('./index.html', import.meta.url).pathname);
const plans = BAD
  ? [['tuer', 'reise', 'zugang', 'pclog'], ['cam', 'mail', 'sleep'], ['usblog', 'router', 'op', 'fotos']]
  : [['pclog', 'tuer', 'reise', 'zugang'], ['login', 'zettel', 'whois'], ['srv', 'post', 'isp', 'op']];
for (let ci = 0; ci < 3; ci++) {
  for (const t of plans[ci]) {
    await p.click(`[data-trace="${t}"]`);
    if (SHOT && ci === +SHOT && t === plans[ci][1]) await p.screenshot({ path: `shot${ci}.png` });
    // try every chip repeatedly; good bot only taps provable ones, bad bot taps blindly
    for (let pass = 0; pass < 3; pass++) {
      const ids = await p.evaluate(() => [...document.querySelectorAll('.chip:not(.x)')].map(e => e.dataset.chip));
      for (const id of ids) {
        const ok = await p.evaluate(id => __proto.proof(id), id);
        if (ok || (BAD && pass === 0 && Math.random() < 0.3)) await p.click(`[data-chip="${id}"]`);
      }
    }
  }
  await p.click('[data-act="start"]');
  // pick the first remaining in each column
  for (let i = 0; i < 3; i++) await p.locator('.row').nth(i).locator('.chip:not(.x)').first().click();
  await p.click('[data-act="accuse"]');
  const r = await p.evaluate(() => __proto.state.results.at(-1));
  console.log('case', ci + 1, JSON.stringify(r));
  await p.click('[data-act="next"]');
}
console.log('end:', (await p.textContent('.big')), 'errors:', errs);
await p.click('[data-act="again"]');
console.log('restart phase', await p.evaluate(() => __proto.state.phase + ' ' + __proto.state.ci));
await b.close();
