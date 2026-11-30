import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
const url='file://'+process.cwd()+'/index.html';
const b=await chromium.launch();const errs=[];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function page(scheme,rm){const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,colorScheme:scheme,hasTouch:true,reducedMotion:rm?'reduce':'no-preference'});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));await p.goto(url);return p;}
const hint=p=>p.$eval('#hint',e=>e.textContent);
const st=p=>p.evaluate(()=>{const G=__geheim.G;return{n:G.n,hearts:G.hearts,done:G.done,phase:G.phase,P:G.P,sel:G.sel,known:G.kn.filter(Boolean).length,total:G.cells.length,card:!document.querySelector('#card').classList.contains('hidden')}});
const shot=process.argv[2]==='shot';
const p=await page('light');
console.log('L1:',await hint(p));
if(shot)await p.screenshot({path:'shot-n1-start.png'});
await p.tap('.key[data-p=N]');console.log(' tap N ->',await hint(p),(await st(p)).hearts);
await wait(1400);await p.tap('.key[data-p=E]');await wait(1500);console.log(' tap E ->',JSON.stringify(await st(p)));
await p.tap('#cBtn');
// L2, L3: a sensible player: tallest unknown bar -> most frequent unused German letter not tried; fall back to truth when a word misses one sign (word knowledge)
for(const lv of [2,3]){
  console.log(`L${lv}:`,await hint(p));let taps=0;
  for(let k=0;k<60;k++){const s=await st(p);if(s.done)break;
    const mv=await p.evaluate(()=>{const G=__geheim.G;const DEK='ENISRATDHULCGMOBWFKZPVJYXQ';
      // word with one missing sign -> human reads the word
      for(const wd of G.words){const u=[...new Set(wd.cells.filter(i=>!G.kn[i]).map(i=>G.cells[i].c))];const kn=wd.cells.filter(i=>G.kn[i]).length;if(u.length&&kn>=2&&kn*2>=wd.cells.length){const i=wd.cells.find(i=>!G.kn[i]);return{c:u[0],p:G.cells[i].p,why:'word'};}}
      const k={};G.cells.forEach((x,i)=>{if(!G.kn[i])k[x.c]=(k[x.c]||0)+1});const c=Object.entries(k).sort((a,b)=>b[1]-a[1])[0][0];
      const tried=G.tried[c]||new Set();const p=[...DEK].find(l=>!G.kn.includes(l)&&!tried.has(l));return{c,p,why:'freq'};});
    await p.tap(`.bar[data-c=${mv.c}]`);await p.tap(`.key[data-p=${mv.p}]`);taps+=2;
    const s2=await st(p);console.log('  ',mv.why,mv.c,'->',mv.p,'|',await hint(p),'hearts',s2.hearts);
    await wait(80);
  }
  await wait(1500);console.log(` L${lv} end`,JSON.stringify(await st(p)),'taps',taps);
  if((await st(p)).card&&(await p.$eval('#cT',e=>e.textContent))!=='Geknackt!'){console.log('LOST');break;}
  if(shot&&lv===2)await p.screenshot({path:'shot-n2-l2win.png'});
  await p.tap('#cBtn');
}
// L4
console.log('L4:',await hint(p));
console.log(' bars',await p.$$eval('.bar',x=>x.slice(0,6).map(b=>b.dataset.c+b.querySelector('.n').textContent).join(' ')));
let top=await p.$eval('.bar',e=>e.dataset.c);await p.tap(`.bar[data-c=${top}]`);await p.tap('.key[data-p=E]');console.log(' tallest=E ->',await hint(p));
await wait(1400);top=await p.$$eval('.bar',x=>x[1].dataset.c);await p.tap(`.bar[data-c=${top}]`);await p.tap('.key[data-p=E]');console.log(' 2nd=E ->',await hint(p));
await wait(2000);console.log(' card:',await p.$eval('#cT',e=>e.textContent));
if(shot)await p.screenshot({path:'shot-n3-why.png'});
await p.tap('#cBtn');console.log(' ',await hint(p));
await p.tap('#per button[data-p="2"]');console.log(' P2:',await hint(p),await p.$$eval('.chart',cs=>cs.map(c=>[...c.querySelectorAll('.n')].slice(0,3).map(n=>n.textContent).join(',')).join(' | ')));
// try guessing in P2
let c0=await p.$eval('.chart.c0 .bar',e=>e.dataset.c);await p.tap(`.chart.c0 .bar[data-c=${c0}]`);await p.tap('.key[data-p=E]');console.log(' P2 guess:',await hint(p),'hearts',(await st(p)).hearts);
await wait(1400);
await p.tap('#per button[data-p="3"]');console.log(' P3:',await hint(p),await p.$$eval('.chart',cs=>cs.map(c=>[...c.querySelectorAll('.n')].slice(0,3).map(n=>n.textContent).join(',')).join(' | ')));
if(shot)await p.screenshot({path:'shot-n4-colours.png'});
for(const col of [0,1,2]){const c=await p.$eval(`.chart.c${col} .bar`,e=>e.dataset.c);await p.tap(`.chart.c${col} .bar[data-c=${c}]`);await p.tap('.key[data-p=E]');console.log('  col',col,await hint(p));await wait(300);}
await wait(1500);console.log(' L4 end',JSON.stringify(await st(p)));
await p.tap('#cBtn');
// L5
console.log('L5:',await hint(p));
if(shot)await p.screenshot({path:'shot-n5-final.png'});
for(const l of ['sub','roll','otp']){await p.tap(`.lock[data-lock=${l}]`);const seen=[];for(let k=0;k<40;k++){const h=await hint(p);if(seen[seen.length-1]!==h)seen.push(h);if(!(await p.evaluate(()=>__geheim.G.busy)))break;await wait(250);}
  console.log(' lock',l,':',seen.join(' / '));if(shot&&l==='roll')await p.screenshot({path:'shot-n6-cracked.png'});}
await wait(1700);console.log(' final card:',await p.$eval('#cT',e=>e.textContent),(await st(p)).card);
if(shot)await p.screenshot({path:'shot-n7-end.png'});
console.log('JS errors:',errs.length?errs:'none');
await b.close();
