import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';

const root=resolve(process.argv[2]??'demo/dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json',
 '.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 const extension=extname(pathname)||'.html';
 const file=resolve(root,extension==='.html'?'index.html':'.'+pathname);
 if(!file.startsWith(root+'/'))return res.writeHead(404).end();
 try{
  const content=await readFile(file);
  res.writeHead(200,{'Content-Type':mime[extension]??'application/octet-stream'}).end(content);
 }catch{res.writeHead(404).end();}
});
await new Promise(ready=>server.listen(0,'127.0.0.1',ready));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome'});
 for(const width of [390,1440]){
  const context=await browser.newContext({
   viewport:{width,height:900},isMobile:width<500,hasTouch:width<500,
  });
  try{
   const page=await context.newPage();
   const errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.goto(origin);
   await page.locator('.public-site').waitFor();
   const homeCss=await page.locator('link[rel=stylesheet]').evaluateAll(links=>links.map(link=>link.href));
   const homeBytes=(await Promise.all(homeCss.map(url=>readFile(resolve(root,'.'+new URL(url).pathname))))).reduce((sum,css)=>sum+css.length,0);
   assert.ok(homeBytes>0 && homeBytes<430000,`Home CSS was ${homeBytes} bytes`);
   const panel=async(name,selector)=>{
    await page.getByRole('button',{name,exact:true}).click();
    await page.locator(selector).waitFor();
    const viewport=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:document.documentElement.clientWidth}));
    assert.ok(viewport.scroll<=viewport.width+1,`${name} overflowed at ${width}px: ${JSON.stringify(viewport)}`);
   };
   const [activity]=await Promise.all([
    page.waitForResponse(response=>response.url().includes('/api/classroom?updates=1&pending=1')),
    panel('پنل معلم','.workspace .page-heading h1'),
   ]);
   assert.equal(activity.status(),200);
   assert.ok(Array.isArray((await activity.json()).updates));
   const panelCss=await page.locator('link[rel=stylesheet]').evaluateAll(links=>links.map(link=>link.href));
   assert.ok(panelCss.some(url=>!homeCss.includes(url)),'Teacher panel did not load a separate stylesheet');
   const newClass=page.locator('.page-heading').getByRole('button',{name:'کلاس جدید',exact:true});
   await newClass.click();
   const note=page.locator('#new-session-note');
   await note.fill('یادداشت آزمایشی');
   await page.getByRole('button',{name:'بستن و حفظ پیش‌نویس',exact:true}).click();
   await note.waitFor({state:'detached'});
   await newClass.click();
   await page.waitForFunction(()=>document.querySelector('#new-session-note')?.textContent?.includes('یادداشت آزمایشی'));
   await page.getByRole('button',{name:'بستن و حفظ پیش‌نویس',exact:true}).click();
   const conversationResponse=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/messages'&&!new URL(response.url()).search);
   await page.goto(origin+'/messages');
   const conversations=await conversationResponse;
   assert.equal(conversations.status(),200);
   assert.ok((await conversations.json()).conversations.length>0);
   await page.locator('.chat-student-list button').first().waitFor();
   await panel('پنل شاگرد','.learner-dashboard');
   await panel('پنل مدیر','.admin-shell');
   await page.getByRole('button',{name:'EN',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('.admin-shell')?.getAttribute('dir')==='ltr');
   if(width<500)await page.getByRole('button',{name:'Admin menu',exact:true}).click();
   await page.getByRole('button',{name:'Teachers',exact:true}).click();
   await page.getByRole('heading',{name:'Teacher directory',exact:true}).waitFor();
   await page.reload();
   await page.getByRole('heading',{name:'Teacher directory',exact:true}).waitFor();
   await page.goto(origin+'/admin/content');
   await page.locator('.cw').waitFor();
   assert.deepEqual(errors,[]);
   console.log(`Passed public, teacher, learner, admin and content studio at ${width}px. Initial CSS: ${homeBytes} bytes.`);
  }finally{await context.close();}
 }
}finally{
 await browser?.close();
 server.close();
}
