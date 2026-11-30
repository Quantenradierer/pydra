import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
const BAD = !!process.env.BAD, SHOT = process.env.SHOT; // SHOT=dir for screenshots
const dir = new URL('.', import.meta.url).pathname;
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 360, height: 740 }, hasTouch: true, deviceScaleFactor: 1 });
const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
const st = () => pg.evaluate(() => ({ ph: __proto.phase, lvl: __proto.lvl, ip: __proto.ip, si: __proto.si, ex: __proto.expected?.(), regs: { ...__proto.regs } }));
let lines = 0, badDone = new Set(), badOk = 0, badN = 0, overW = 0, overH = [], helpOk = false, shots = 0, teil2 = false;
const shot = async n => { if (SHOT && shots < 5) { await pg.screenshot({ path: `${SHOT}/${n}.png` }); shots++; } };
// part 2: which kind of wrong action to try per level (index 6..14)
const BADKIND = { 6: 'val', 7: 'flags', 8: 'jump', 9: 'jump', 10: 'jump', 11: 'jump', 12: 'val', 13: 'jump', 14: 'flags' };
const want = new Set(['l8-cmp', 'l10-jump', 'l14-stack']);
async function play(stopPhase) {
  for (let g = 0; g < 800; g++) {
    const s = await st();
    if (s.ph === stopPhase) return true;
    if (s.ph === 'finishing') { await pg.waitForTimeout(150); continue; }
    if (s.ph === 'end') { await pg.tap('#go2'); continue; }
    if (['intro', 'intro2', 'lvl', 'done'].includes(s.ph)) {
      if (s.ph === 'intro2') { teil2 = s.lvl === 0 || true; await shot('intro2'); }
      if (s.ph === 'done' && s.lvl === 14) await shot('final2-done');
      await pg.tap('#go'); continue;
    }
    if (!helpOk) { await pg.tap('#prog .ln.cur .op'); helpOk = await pg.isVisible('#modal.on .nm'); await pg.tap('#mclose'); }
    const m = await pg.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
    if (m[0] > 360) overW++; if (m[1] > 740 && !overH.some(x => x[0] === s.lvl + 1)) overH.push([s.lvl + 1, m[1]]);
    const e = s.ex;
    if (s.lvl === 7 && s.ip === 2 && want.delete('l8-cmp')) await shot('l8-cmp');
    if (s.lvl === 9 && e.k === 'jump' && s.ip === 3 && want.delete('l10-jump')) await shot('l10-jump');
    if (s.lvl === 13 && s.ip === 1 && s.si === 2 && want.delete('l14-stack')) await shot('l14-stack');
    const isBadL = BAD && (s.lvl < 6 ? s.ip === 2 : BADKIND[s.lvl] === e.k && s.ip >= ({ 12: 2, 13: 5 }[s.lvl] || 1));
    if (isBadL && !badDone.has(s.lvl)) {
      badDone.add(s.lvl); badN++;
      if (s.lvl === 12) await pg.tap('#r-m56'); // push: memory cell before rsp
      else if (e.k === 'val') {
        if (s.lvl % 2 === 0) { await pg.tap('#r-' + e.dst); for (const d of String(e.val + 1)) await pg.tap('#k' + d); await pg.tap('#ok'); }
        else { const other = ['rax', 'rbx', 'rcx', 'rdx'].find(r => r !== e.dst); await pg.tap('#r-' + other); }
      } else if (e.k === 'flags') { // toggle a flag that should stay, then OK
        if (s.regs.ZF === e.ZF) await pg.tap('#r-ZF'); if (s.regs.SF !== e.SF) await pg.tap('#r-SF'); await pg.tap('#ok');
      } else if (e.k === 'jump') {
        const n = await pg.locator('#prog .ln').count(); await pg.tap('#ln-' + ((e.to + 1) % n));
      }
      const t = await pg.textContent('#fb');
      const ok = (await pg.isVisible('#fb.on')) && t.length > 20;
      if (ok) badOk++;
      console.log(`L${s.lvl + 1} bad ${e.k}: ${ok ? 'OK' : 'MISSING'} | ${t}`);
      continue;
    }
    if (e.k === 'val') { await pg.tap('#r-' + e.dst); for (const d of String(e.val)) await pg.tap('#k' + d); await pg.tap('#ok'); }
    else if (e.k === 'flags') { if (s.regs.ZF !== e.ZF) await pg.tap('#r-ZF'); if (s.regs.SF !== e.SF) await pg.tap('#r-SF'); await pg.tap('#ok'); }
    else if (e.k === 'jump') { if (process.env.DBG) console.log('jump', s.lvl, s.ip, e.to, s.ph); await pg.tap('#ln-' + e.to); }
    else if (e.k === 'halt') await pg.tap('#ok');
    lines++;
  }
  return false;
}
// run 1: from the start through part 1 (end screen), then on into part 2 via the button? no: stop at end
await pg.goto('file://' + dir + 'index.html');
const p1 = await play('end');
// run 2: direct entry #teil2, play part 2
await pg.goto('about:blank'); await pg.goto('file://' + dir + 'index.html#teil2');
const first = await pg.evaluate(() => __proto.phase);
const p2 = await play('end2');
const r = await pg.evaluate(() => ({ ...__proto.regs }));
console.log(`part1=${p1} teil2-entry=${first === 'intro2'} part2=${p2} final rcx=${r.rcx} [8]=${r.m8} actions=${lines} help=${helpOk} overflowW=${overW} overflowH=${overH.map(x => x.join(':')).join(',') || 0}` + (BAD ? ` bad=${badOk}/${badN}` : '') + ` errors=${errs.length ? errs.join('; ') : 0}`);
await b.close();
