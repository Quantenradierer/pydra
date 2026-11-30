import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
const url='file://'+process.cwd()+'/index.html';
const b=await chromium.launch();
const errs=[];
async function page(scheme){const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,colorScheme:scheme,hasTouch:true});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));await p.goto(url);return p;}
const st=p=>p.evaluate(()=>{const G=__geheim.G;return{n:G.n,selC:G.selC,selS:G.selS,phase:G.phase,done:G.done,moves:G.moves,hint:document.querySelector('#hint').textContent,card:!document.querySelector('#card').classList.contains('hidden'),cardT:document.querySelector('#cT').textContent}});
const truth=(p,c,s)=>p.evaluate(([c,s])=>{const G=__geheim.G;return G.cells.find(x=>x.c===c&&(s==null||G.phase!=='B'||x.s===s)).p},[c,s]);
const tap=(p,sel)=>p.tap(sel);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const log=(...a)=>console.log(...a);

const p=await page('light');
// L1: naive rule, top bar -> E
let s=await st(p);log('L1 start',JSON.stringify(s));
await p.screenshot({path:'shot-1-start.png'});
// try a wrong guess first: N
await tap(p,'.key[data-p=N]');s=await st(p);log('L1 after N:',s.hint,'bad words:',await p.$$eval('.w.bad',x=>x.length));
await tap(p,'.key[data-p=E]');await wait(1200);s=await st(p);log('L1 after E: done',s.done,'card',s.cardT,'moves',s.moves);
await tap(p,'#cBtn');
// L2 / L3: human-like: answer the auto-selected letter with the truth, log hints
for(const lv of [2,3]){
  s=await st(p);log(`L${lv} start`,s.hint,'sel',s.selC);
  const hints=[];let taps=0;
  if(lv===2){ // a deliberate wrong answer to see red
    await tap(p,`.key[data-p=E]`);taps++; // first sel should be top letter -> E correct
    s=await st(p);hints.push(s.hint);
    const wrong=(await truth(p,s.selC))==='N'?'R':'N';await tap(p,`.key[data-p=${wrong}]`);taps++;
    s=await st(p);hints.push('(wrong) '+s.hint);
  }
  for(let k=0;k<40;k++){s=await st(p);if(s.done)break;
    // if there are red words, fix by tapping a cell in a red word whose letter is wrong
    const fix=await p.evaluate(()=>{const G=__geheim.G;const c=G.cells.find(c=>G.map[c.c]&&G.map[c.c]!==c.p);return c?c.c:null});
    if(fix&&(await p.$$eval('.w.bad',x=>x.length))){await tap(p,`.bar[data-c=${fix}]`);s=await st(p);}
    const c=s.selC;const t=await truth(p,c);await tap(p,`.key[data-p=${t}]`);taps++;
    s=await st(p);hints.push(s.hint);
    if(lv===2&&k===1)await p.screenshot({path:'shot-2-mid.png'});
  }
  await wait(1200);s=await st(p);log(`L${lv} solved`,s.done,'taps',taps,'card',s.card);
  log(' hints:',hints.slice(0,8).join(' | '));
  await tap(p,'#cBtn');
}
await p.close();
// L4 in dark mode, naive rule
const q=await page('dark');
await q.evaluate(()=>__geheim.load(3));
s=await st(q);log('L4 start',s.hint);
log(' bars:',await q.$$eval('.bar',x=>x.map(b=>b.dataset.c+b.querySelector('.n').textContent).join(' ')));
await tap(q,'.key[data-p=E]');s=await st(q);log(' after E:',s.hint,'sel',s.selC);
await tap(q,'.key[data-p=N]');await wait(1400);s=await st(q);log(' after N: card',s.card,s.cardT);
await q.screenshot({path:'shot-4-why-dark.png'});
await tap(q,'#cBtn');
for(let k=0;k<3;k++){s=await st(q);log(' stream',s.selS,'top',s.selC,'hint',s.hint);await tap(q,'.key[data-p=E]');}
if(!(await st(q)).done){await wait(100);}
await q.screenshot({path:'shot-5-streams-dark.png'});
await wait(1200);s=await st(q);log('L4 done',s.done,'card',s.cardT);
await q.screenshot({path:'shot-6-end-dark.png'});
log('JS errors:',errs.length?errs:'none');
await b.close();
