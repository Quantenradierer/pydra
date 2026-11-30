import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
const b=await chromium.launch();const errs=[];
const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:true});
const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+process.cwd()+'/index.html?level=3');
// play L3 by truth for 6 taps, then screenshot
for(let k=0;k<6;k++){const c=await p.evaluate(()=>__geheim.G.selC);const t=await p.evaluate(c=>__geheim.G.cells.find(x=>x.c===c).p,c);await p.tap(`.key[data-p=${t}]`);}
await p.screenshot({path:'shot-3-l3-reduced.png'});
const anim=await p.evaluate(()=>[...document.querySelectorAll('*')].filter(e=>getComputedStyle(e).animationName!=='none').length);
console.log('animated elements under reduced motion:',anim,'errors',errs);
// overflow check per level
for(const n of [0,1,2,3]){await p.evaluate(n=>__geheim.load(n),n);const o=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,msg:document.querySelector('#msg').scrollHeight>document.querySelector('#msg').clientHeight}));console.log('level',n+1,o);}
await b.close();
