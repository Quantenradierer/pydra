import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
const b=await chromium.launch();const errs=[];
const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,reducedMotion:'reduce',colorScheme:'dark',hasTouch:true});
const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
for(const n of [1,2,3,4,5]){await p.goto('file://'+process.cwd()+'/index.html?level='+n);
 const o=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,msgOverflow:document.querySelector('#msg').scrollHeight>document.querySelector('#msg').clientHeight+1,keysBottom:document.querySelector('#keysec').getBoundingClientRect().bottom}));console.log('level',n,JSON.stringify(o));}
// L4 in P=5 overflow + solve by truth via clicks
await p.goto('file://'+process.cwd()+'/index.html?level=4');
for(let k=0;k<3;k++){const c=await p.$$eval('.bar',x=>x[0].dataset.c);await p.tap(`.bar[data-c=${c}]`);await p.tap('.key[data-p=E]');await wait(1000);if(await p.isVisible('#card'))break;}
await wait(1200);await p.tap('#cBtn');await p.tap('#per button[data-p="5"]');
console.log('P5 overflow',await p.evaluate(()=>({sw:document.documentElement.scrollWidth,bottom:document.querySelector('#keysec').getBoundingClientRect().bottom})));
// L5 otp directly
await p.goto('file://'+process.cwd()+'/index.html?level=5');await p.tap('.lock[data-lock=otp]');
await wait(500);await p.screenshot({path:'shot-n8-final-dark-rm.png'});
for(let k=0;k<40&&!(await p.isVisible('#card'));k++)await wait(300);
console.log('final card',await p.$eval('#cT',e=>e.textContent));
const anim=await p.evaluate(()=>[...document.querySelectorAll('*')].filter(e=>getComputedStyle(e).animationName!=='none').length);
console.log('animated under RM:',anim,'errors',errs.length?errs:'none');
await b.close();
