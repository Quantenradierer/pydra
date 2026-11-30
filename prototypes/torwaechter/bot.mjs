import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
const BAD = !!process.env.BAD, SHOTS = process.env.SHOTS;
const b = await chromium.launch();
const pg = await b.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:1});
const errs=[]; pg.on('pageerror',e=>errs.push(e.message)); pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await pg.goto('file://'+process.cwd()+'/index.html');
let n=0, overflow=0, maxH=0;
for(let guard=0;guard<200;guard++){
  const ph = await pg.evaluate(()=>__proto.phase);
  if(ph==='end') break;
  if(ph==='intro'||ph==='dayEnd'){ await pg.tap('#go'); continue; }
  if(ph==='mail'){
    if(await pg.$('#nm')) await pg.tap('#nm');
    if(await pg.$('#lk')) await pg.tap('#lk');
    const ok = await pg.evaluate(()=>__proto.order[__proto.idx].ok);
    const pass = BAD ? !ok : !!ok;
    if(SHOTS && SHOTS.includes(`${await pg.evaluate(()=>__proto.day)}.${await pg.evaluate(()=>__proto.idx)}`)) await pg.screenshot({path:`shot-${n}.png`});
    await pg.tap(pass?'#yes':'#no'); n++;
    const d=await pg.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight}));
    if(d.w>390) overflow++; maxH=Math.max(maxH,d.h);
    await pg.tap('#nx'); continue;
  }
}
console.log(await pg.evaluate(()=>document.querySelector('.score').innerText.replace(/\n/g,' ')));
console.log({decisions:n, overflow, maxH, errs});
await b.close();
