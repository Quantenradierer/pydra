import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
const BAD = !!process.env.BAD, SHOT = process.env.SHOT;
const b = await chromium.launch();
const pg = await b.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:1});
const errs=[]; pg.on('pageerror',e=>errs.push(e.message)); pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await pg.goto('file://'+process.cwd()+'/index.html');
let overflow=0, wrongs=0, shot=false; const msgs=[]; const wrongDone=new Set();
for(let guard=0; guard<200; guard++){
  const ph = await pg.evaluate(()=>__proto.phase);
  if(ph==='end') break;
  if(ph==='intro'){ await pg.tap('#go'); continue; }
  if(ph==='demo'){
    if(await pg.$('#dn')) { await pg.tap('#dn'); continue; }
    await pg.tap('.port.hl'); msgs.push((await pg.innerText('.msg')).slice(0,40)); continue;
  }
  if(ph==='play'){
    if(await pg.$('#nx')){ const ok=await pg.evaluate(()=>__proto.result.ok); if(!ok) wrongs++; await pg.tap('#nx'); continue; }
    // fire 3 probes on free ports
    for(let i=0;i<3;i++){ const p=await pg.$('.port:not(:disabled)'); if(p) { await p.tap(); } }
    msgs.push((await pg.innerText('.msg')).replace(/\n/g,' ').slice(0,70));
    await pg.tap('#md');
    const lv = await pg.evaluate(()=>__proto.lv);
    const makeWrong = BAD && !wrongDone.has(lv); wrongDone.add(lv);
    const targets = await pg.evaluate((wrong)=>{ const S=__proto, n=[4,5,5,6][S.lv];
      if(!wrong) return S.bugs;
      const out=[]; for(let r=0;r<n&&out.length<S.bugs.length;r++) for(let c=0;c<n&&out.length<S.bugs.length;c++) if(!S.bugs.some(b=>b[0]===r&&b[1]===c)) out.push([r,c]); return out; }, makeWrong);
    for(const [r,c] of targets) await pg.tap(`.cell[data-r="${r}"][data-c="${c}"]`);
    if(SHOT && !shot && lv===2){ await pg.tap('#ck'); await pg.screenshot({path:SHOT}); shot=true; continue; }
    await pg.tap('#ck');
    const w=await pg.evaluate(()=>document.documentElement.scrollWidth); if(w>390) overflow++;
  }
}
console.log(msgs.join('\n'));
console.log({phase:await pg.evaluate(()=>__proto.phase), tests:await pg.evaluate(()=>__proto.totalTests), wrongGuesses:wrongs, overflow, errs});
await b.close();
