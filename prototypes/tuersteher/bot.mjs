import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
const BAD = !!process.env.BAD, SHOT = process.env.SHOT;
const b = await chromium.launch();
const pg = await b.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:1});
const errs=[]; pg.on('pageerror',e=>errs.push(e.message)); pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await pg.goto('file://'+process.cwd()+'/index.html');
let n=0, overflow=0, leaks=0, fails=0, shot=false, badDone=false;
for(let guard=0;guard<400;guard++){
  const ph = await pg.evaluate(()=>__proto.phase);
  if(ph==='end') break;
  if(ph==='nightEnd'){ const e=await pg.evaluate(()=>__proto.errors); if(e>2){fails++; badDone=true;} await pg.tap('#go'); continue; }
  if(ph==='intro'||ph==='nightIntro'){ await pg.tap('#go'); continue; }
  if(ph==='fb'){
    if(await pg.$('#nx')){ const h=await pg.innerText('.fb .h'); if(h.startsWith('Panne')) leaks++; if(process.env.TRACE) console.log(h); await pg.tap('#nx'); }
    else await pg.waitForTimeout(120);
    continue;
  }
  if(ph==='door'){
    const e = await pg.evaluate(()=>__proto.expect());
    if(SHOT && !shot && await pg.evaluate(()=>__proto.night===3&&__proto.idx===0)){ await pg.waitForTimeout(400); await pg.screenshot({path:SHOT}); shot=true; }
    if(BAD && !badDone){ await pg.tap('#yes'); n++; continue; }
    for(const k of (e.strike||[])) await pg.tap(`.chip[data-k="${k}"]`);
    await pg.tap(e.act==='in'?'#yes':'#no'); n++;
    const w=await pg.evaluate(()=>document.documentElement.scrollWidth); if(w>390) overflow++;
  }
}
console.log({phase:await pg.evaluate(()=>__proto.phase), decisions:n, leaks, failedNights:fails, overflow, errs});
await b.close();
