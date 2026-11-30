import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 1 });
await p.goto('file://' + new URL('./index.html', import.meta.url).pathname);
const steps = (process.env.STEPS || '').split(',').filter(Boolean);
for (const s of steps) {
  const [k, v] = s.split(':');
  if (k === 't') await p.click(`[data-trace="${v}"]`);
  if (k === 'c') await p.click(`[data-chip="${v}"]`);
  if (k === 'a') await p.click(`[data-act="${v}"]`);
}
if (process.env.Y) await p.evaluate(y => window.scrollTo(0, +y), process.env.Y);
await p.screenshot({ path: process.env.OUT || 'look.png' });
console.log(await p.evaluate(() => ({ h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth, book: document.getElementById('book').offsetHeight })));
await b.close();
