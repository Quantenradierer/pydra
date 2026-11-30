import { chromium } from '/var/home/leto/projects/pythontrainer/node_modules/playwright/index.mjs';
const b = await chromium.launch();
const pg = await b.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:1});
await pg.goto('file://'+process.cwd()+'/index.html');
await pg.waitForTimeout(400); await pg.screenshot({path:'/tmp/claude-1000/-var-home-leto-projects-pythontrainer/3e71f700-b5a8-40fe-a8a3-7152f64966ac/scratchpad/t1.png'});
// jump to day 4 mail, wrong decision on a fake link
await pg.evaluate(()=>{__proto.startDay(3); const i=__proto.order.findIndex(m=>m.s==='Wähle deinen Liefertermin'); __proto.idx=i; __proto.startDay; });
await pg.evaluate(()=>{const S=__proto; S.phase='mail'; S.noAnim=true;}); 
await pg.evaluate(()=>{ __proto.next; }); 
await pg.evaluate(()=>{ document.querySelector('#yes') ; });
await pg.evaluate(()=>{ __proto.phase='fb'; __proto.idx--; __proto.next(); });
await pg.waitForTimeout(400); await pg.screenshot({path:'/tmp/claude-1000/-var-home-leto-projects-pythontrainer/3e71f700-b5a8-40fe-a8a3-7152f64966ac/scratchpad/t2.png'});
await pg.tap('#yes');
await pg.waitForTimeout(400); await pg.screenshot({path:'/tmp/claude-1000/-var-home-leto-projects-pythontrainer/3e71f700-b5a8-40fe-a8a3-7152f64966ac/scratchpad/t3.png'});
await b.close();
