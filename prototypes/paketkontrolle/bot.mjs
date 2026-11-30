import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
// node bot.mjs   (BAD=1 inverts every decision, SHOTS=dir saves a few screenshots)
const BAD = !!process.env.BAD, SHOTS = process.env.SHOTS;
const b = await chromium.launch();
const pg = await b.newPage({viewport:{width:412,height:915},hasTouch:true,deviceScaleFactor:1});
const errs=[]; pg.on('pageerror',e=>errs.push(e.message)); pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await pg.addInitScript(()=>{window.__speed=25});
await pg.goto('file://'+new URL('.', import.meta.url).pathname+'index.html');
let n=0, wrong=0, fbs=0, overflow=0, maxH=0; const perDay=[];
for(let guard=0;guard<4000;guard++){
  const ph = await pg.evaluate(()=>__game.phase);
  if(ph==='end') break;
  if(ph==='start'||ph==='memo'){ await pg.tap('#go'); continue; }
  if(ph==='sum'){ perDay.push(await pg.evaluate(()=>document.querySelector('.stat').innerText.replace(/\n/g,' '))); await pg.tap('#go'); continue; }
  if(ph==='fb'){ fbs++; const t=await pg.evaluate(()=>document.querySelector('#fb').innerText); if(!/\S/.test(t)) errs.push('leeres Feedback'); await pg.tap('#nx'); continue; }
  const st = await pg.evaluate(()=>({has:!!__game.cur&&!__game.state.stamp, v:__game.cur&&__game.cur.v}));
  if(!st.has){ await pg.waitForTimeout(15); continue; }
  const accept = (st.v===0) !== BAD;
  const d=await pg.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight}));
  if(d.w>412) overflow++; maxH=Math.max(maxH,d.h);
  await pg.tap(accept?'#ok':'#no'); n++; if(BAD) wrong++;
}
console.log(perDay.map((s,i)=>`T${i+1}: ${s}`).join('\n'));
console.log({phase:await pg.evaluate(()=>__game.phase), decisions:n, feedbacks:fbs, overflow, maxH, errs});
await b.close();
