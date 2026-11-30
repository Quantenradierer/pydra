import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
const [file,q,out,scheme]=process.argv.slice(2);
const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,colorScheme:scheme||'light',hasTouch:true});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+process.cwd()+'/'+file+(q||''));await p.waitForTimeout(400);
await p.screenshot({path:out});console.log('errs',errs);await b.close();
