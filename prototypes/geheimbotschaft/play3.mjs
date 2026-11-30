// Plays every level like a first-time player who only uses what the screen shows.
import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
const [scheme='light',rm='']=process.argv.slice(2);
const SH=process.env.SHOTS;
const b=await chromium.launch();const errs=[];
const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,colorScheme:scheme,hasTouch:true,reducedMotion:rm?'reduce':'no-preference'});
const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
await p.goto('file://'+process.cwd()+'/index.html');
const wait=ms=>p.waitForTimeout(ms);
const hint=()=>p.$eval('#hint',e=>e.textContent);
const cardOpen=()=>p.$eval('#card',e=>!e.classList.contains('hidden'));
const shot=async n=>{if(SH)await p.screenshot({path:SH+'/'+n+'.png'});};
// L1
console.log('L1 |',await hint());
const top=await p.$eval('.bar',e=>e.dataset.c);
await p.tap(`.bar[data-c=${top}]`);console.log(' tap top bar |',await hint());
await p.tap('.key[data-p=N]');console.log(' N |',await hint());
await shot('p1-wrong');
await p.tap('.key[data-p=E]');await wait(1600);
console.log(' E | card:',await cardOpen(),await p.$eval('#cB',e=>e.textContent.slice(-40)));
await p.tap('#cBtn');
// L2, L3
for(const lv of [2,3]){
  console.log(`L${lv} |`,await hint());
  const tried={},order=[],triedW={};let k=0;
  for(;k<80;k++){
    if(await cardOpen())break;
    const done=await p.evaluate(()=>__geheim.G.done);if(done){await wait(300);continue;}
    if(process.env.SUGG){ // use the word suggestions: tap a 3-letter word, try its chips in the order shown
      const tw=await p.evaluate(()=>{const g=__geheim,G=g.G;let b=null;G.words.forEach((wd,w)=>{const sg=g.suggestions(w);if(sg&&sg.length&&wd.cells.some(i=>!g.shown(i)||g.wordState(w)==='bad')&&(b==null||sg.length<b.n))b={w,n:sg.length,i:wd.cells[0]};});return b;});
      if(tw&&(triedW[tw.w]||[]).length<6){
        await p.tap(`.cell[data-i="${tw.i}"]`);
        const chips=await p.$$eval('#sugg button',x=>x.map(b=>b.dataset.w));
        const W=chips.find(W=>!(triedW[tw.w]||[]).includes(W));
        if(W){(triedW[tw.w]=triedW[tw.w]||[]).push(W);const h1=await hint();await p.tap(`#sugg button[data-w=${W}]`);
          const r=await p.evaluate(()=>Math.round(__geheim.readShare()*100));
          console.log(`  chips ${chips.join(',').padEnd(24)} ->${W} ${String(r).padStart(3)}% | ${await hint()}`);if(k===2&&lv===2)await shot('p2-sugg');continue;}
        await p.tap(`.cell[data-i="${tw.i}"]`);
      }
    }
    const mv=await p.evaluate(([tried,order])=>{const g=__geheim,G=g.G,DEK='ENISRATDHULCGMOBWFKZPVJYXQ';
      const used=new Set(Object.values(G.map));
      // 1 red word: change one of its letters (a reader suspects the newest guess first)
      for(const [w,wd] of G.words.entries())if(g.wordState(w)==='bad'){const sure=new Set();G.words.forEach((v,j)=>{if(g.wordState(j)==='ok')v.cells.forEach(i=>sure.add(G.cells[i].c));});
        const sus=[...new Set(wd.cells.map(i=>G.cells[i].c).filter(c=>!sure.has(c)))];const c=sus.sort((a,b)=>(order.indexOf(b))-(order.indexOf(a)))[0];
        const pat=wd.cells.map(i=>sure.has(G.cells[i].c)?G.cells[i].p:'_').join('');
        // the reader blanks the blue letters; if at most one gap is left or half is sure, the word is recognisable
        const gaps=new Set(wd.cells.filter(i=>!sure.has(G.cells[i].c)).map(i=>G.cells[i].c)).size;
        const shownW=wd.cells.map(i=>g.shown(i)).sort().join(''),trueW=wd.cells.map(i=>G.cells[i].p).sort().join('');
        if(shownW===trueW||(wd.cells.length>=3&&(gaps<=1||pat.replace(/_/g,'').length*2>=wd.cells.length))){const x=wd.cells.map(i=>G.cells[i]).find(x=>G.map[x.c]!==x.p);return{c:x.c,p:x.p,why:'reread '+pat};}
        const u=sus.sort((a,b)=>order.lastIndexOf(b)-order.lastIndexOf(a))[0];return{c:u,p:G.map[u],why:'undo '+wd.cells.map(i=>g.shown(i)||'_').join('')};}
      // 2 near word (all filled letters right, one sign open): read it
      for(const wd of G.words){const open=[...new Set(wd.cells.filter(i=>!g.shown(i)).map(i=>G.cells[i].c))];
        if(open.length===1&&wd.cells.length>=3&&wd.cells.every(i=>!g.shown(i)||g.shown(i)===G.cells[i].p)){const i=wd.cells.find(i=>!g.shown(i));return{c:open[0],p:G.cells[i].p,why:'read '+wd.cells.map(i=>g.shown(i)||'_').join('')};}}
      // 3 tallest open bar -> most frequent unused German letter
      const top8=[...DEK].filter(l=>!used.has(l)).slice(0,8);const c=(g.counts(G.cells).find(([c])=>!G.map[c]&&top8.some(l=>!(tried[c]||[]).includes(l)))||g.counts(G.cells).find(([c])=>!G.map[c]))[0];let t=tried[c]||[];if(![...DEK].some(l=>!used.has(l)&&!t.includes(l)))t=tried[c]=[];
      return{c,p:[...DEK].find(l=>!used.has(l)&&!t.includes(l)),why:'freq'};},[tried,order]);
    order.push(mv.c);
    (tried[mv.c]=tried[mv.c]||[]).push(mv.p);
    await p.tap(`.bar[data-c=${mv.c}]`);await p.tap(`.key[data-p=${mv.p}]`);
    const r=await p.evaluate(()=>Math.round(__geheim.readShare()*100));
    console.log(`  ${mv.why.padEnd(16)} ${mv.c}=${mv.p} ${String(r).padStart(3)}% | ${await hint()}`);
    if(k===3&&lv===2)await shot('p2-mid');
  }
  await wait(2500);
  console.log(` L${lv} card:`,await cardOpen(),await p.$eval('#cB',e=>e.textContent.slice(-36)));
  await p.tap('#cBtn');
}
// L4
console.log('L4 |',await hint());
for(let t=0;t<2;t++){const c=await p.$$eval('.bar',x=>x.map(b=>b.dataset.c));await p.tap(`.bar[data-c=${c[t]}]`);await p.tap(`.key[data-p=${'EN'[t]}]`);console.log(' ',c[t],'=',`${'EN'[t]} |`,await hint());}
await wait(1800);console.log(' card:',await p.$eval('#cT',e=>e.textContent));await shot('p4-why');
await p.tap('#cBtn');console.log(' |',await hint());
for(const P of [2,4,3]){await p.tap(`#per button[data-p="${P}"]`);
  const tops=await p.$$eval('.chart',cs=>cs.map(c=>[...c.querySelectorAll('.bar .n')].slice(0,2).map(n=>n.textContent).join('/')));console.log(' P',P,tops.join(' '),'|',await hint());}
for(let col=0;col<3;col++){const c=await p.$eval(`.chart.c${col} .bar`,e=>e.dataset.c);await p.tap(`.bar[data-c=${c}][data-col="${col}"]`);await p.tap('.key[data-p=E]');console.log(' col',col,'|',await hint());if(col===1)await shot('p4-cols');}
await wait(1600);console.log(' card:',await cardOpen(),await p.$eval('#cT',e=>e.textContent));await p.tap('#cBtn');
// L5
console.log('L5 |',await hint());
for(const l of ['shift','sub','roll','otp']){await p.tap(`.lock[data-lock=${l}]`);let last='';
  for(let i=0;i<40;i++){await wait(400);const h=await hint();if(h!==last){console.log('  ',l,'|',h);last=h;}if(!(await p.evaluate(()=>__geheim.G.busy)))break;}
  if(l==='roll')await shot('p5-roll');}
await wait(1800);console.log(' card:',await cardOpen(),await p.$eval('#cT',e=>e.textContent));await shot('p5-end');
console.log('errors:',errs);await b.close();
