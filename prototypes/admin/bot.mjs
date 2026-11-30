import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
const BAD = !!process.env.BAD, SHOT = process.env.SHOT;
const b = await chromium.launch();
const pg = await b.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:1});
const errs=[]; pg.on('pageerror',e=>errs.push(e.message)); pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await pg.goto('file://'+process.cwd()+'/index.html');
let n=0, overflow=0, deaths=[], shot=false;
for(let guard=0;guard<300;guard++){
  const ph = await pg.evaluate(()=>__proto.phase);
  if(ph==='end') break;
  if(ph==='anim'){ await pg.waitForTimeout(150); continue; }
  if(ph==='dead'){ deaths.push(await pg.evaluate(()=>__proto.dead.k+'@day'+__proto.day)); if(deaths.length>=2) break; await pg.tap('#go'); continue; }
  if(ph==='intro'||ph==='news'){ await pg.tap('#go'); continue; }
  if(ph==='card'){
    // greedy: keep meters near the middle; BAD on first week: the opposite
    const side = await pg.evaluate((bad)=>{
      const S=__proto, c=S.card, cost=o=>Object.entries(S.m).reduce((a,[k,v])=>{const w=v+(o.fx[k]||0);return a+(w-6)**2},0)+(o.later?30:0);
      const l=cost(c.l), r=cost(c.r); return (bad? l>r : l<=r) ? 'L':'R';
    }, BAD && deaths.length===0);
    if(SHOT && !shot && await pg.evaluate(()=>__proto.day===2&&__proto.idx===1)){ await pg.screenshot({path:SHOT}); shot=true; }
    if(process.env.TRACE) console.log(await pg.evaluate(()=>JSON.stringify(__proto.m)+" d"+__proto.day+" "+__proto.card.t.slice(0,40)), side);
    await pg.tap('#'+side); n++;
    const w=await pg.evaluate(()=>document.documentElement.scrollWidth); if(w>390) overflow++;
  }
}
console.log({phase:await pg.evaluate(()=>__proto.phase), decisions:n, deaths, meters:await pg.evaluate(()=>__proto.m), overflow, errs});
await b.close();
