import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright-core';

const root=resolve(process.argv[2]??'demo/dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json',
 '.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 const extension=extname(pathname)||'.html';
 const file=resolve(root,extension==='.html'?'index.html':'.'+pathname);
 if(!file.startsWith(root+sep))return res.writeHead(404).end();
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
   await page.getByRole('heading',{name:'جلسهٔ بعدی',exact:true}).waitFor();
   const newClass=page.locator('.page-heading').getByRole('button',{name:'کلاس جدید',exact:true});
   await newClass.click();
   const note=page.locator('#new-session-note');
   await note.fill('یادداشت آزمایشی');
   await page.getByRole('button',{name:'بستن و حفظ پیش‌نویس',exact:true}).click();
   await note.waitFor({state:'detached'});
   await newClass.click();
   await page.waitForFunction(()=>document.querySelector('#new-session-note')?.textContent?.includes('یادداشت آزمایشی'));
   await page.getByRole('button',{name:'بستن و حفظ پیش‌نویس',exact:true}).click();
   await page.getByRole('link',{name:'تقویم کلاس‌ها',exact:true}).click();
   await page.locator('.teacher-week-total bdi').waitFor();
   assert.ok(await page.locator('.teacher-week-panel .teacher-day-count').count()===7);
   await page.getByRole('button',{name:'ماهانه',exact:true}).click();
   await page.locator('.teacher-month-calendar').waitFor();
   if(width<768)await page.getByRole('button',{name:'باز کردن منو',exact:true}).click();
   const teacherMenu=page.getByRole('navigation',{name:'منوی فضای کار معلم'});
   assert.equal(await teacherMenu.locator('[aria-current="page"]').count(),1);
   await teacherMenu.getByRole('link',{name:'گفتگوها',exact:true}).waitFor();
   const conversationResponse=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/messages'&&!new URL(response.url()).search);
   await page.goto(origin+'/messages');
   const conversations=await conversationResponse;
   assert.equal(conversations.status(),200);
   assert.ok((await conversations.json()).conversations.length>0);
   await page.locator('.chat-student-list button').first().waitFor();
   await page.locator('.teacher-workspace .direct-composer').waitFor();
   await panel('پنل شاگرد','.learner-dashboard');
   const learnerMenu=page.locator('.learner-nav-toggle');
   const learnerNav=page.locator('#learner-nav');
   async function learnerView(name,heading=name){
    if(width<860){
     assert.equal(await learnerNav.isVisible(),false);
     await learnerMenu.click();
     assert.equal(await learnerMenu.getAttribute('aria-expanded'),'true');
    }
    await learnerNav.getByRole('link',{name,exact:true}).click();
    await page.getByRole('heading',{name:heading,exact:true,level:2}).waitFor();
    if(width<860)assert.equal(await learnerMenu.getAttribute('aria-expanded'),'false');
    assert.equal(await learnerNav.locator('[aria-current="page"]').count(),1);
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
    assert.ok(overflow<=1,`${heading} overflowed at ${width}px`);
   }
   await learnerView('برنامهٔ کلاس‌ها');
   await page.locator('.learner-week-summary bdi').waitFor();
   await page.getByRole('button',{name:'فهرست',exact:true}).click();
   const cancelClass=page.locator('.learner-lesson .student-cancel-session[data-action="warning"]').first();
   await cancelClass.waitFor();
   assert.ok(await cancelClass.evaluate(button=>{
    const css=getComputedStyle(button),rect=button.getBoundingClientRect(),card=button.closest('.learner-lesson').getBoundingClientRect();
    return css.color!=='rgb(255, 255, 255)' && css.color!==css.backgroundColor &&
     rect.width<card.width-18 && rect.height>=40;
   }));
   await cancelClass.click();
   const cancelDialog=page.getByRole('dialog');
   await cancelDialog.waitFor();
   assert.equal(await cancelDialog.locator('button[data-action="danger"]').isDisabled(),true);
   await page.keyboard.press('Escape');
   await cancelDialog.waitFor({state:'hidden'});
   await page.getByRole('button',{name:'ماه',exact:true}).click();
   await page.locator('.learner-calendar[data-mode="month"]').waitFor();
   await learnerView('درخواست تک‌جلسه');
   await learnerView('پیگیری ثبت‌نام','درخواست‌های کلاس من');
   await learnerView('فایل‌های آموزشی');
   await page.locator('.learner-files select').waitFor();
   await learnerView('شهریه و پرداخت‌ها');
   await page.getByRole('button',{name:'تسویه‌شده',exact:true}).click();
   assert.ok(await page.locator('.learner-fees tbody tr').count()>0);
   await learnerView('سطح و مهارت‌ها');
   await learnerView('گفت‌وگو با معلم');
   await page.locator('.learner-conversation .direct-composer').waitFor();
   await learnerView('پروفایل من');
   await page.getByRole('button',{name:'تغییر زبان به انگلیسی',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('.learner-dashboard')?.getAttribute('dir')==='ltr');
   await page.getByRole('heading',{name:'My profile',exact:true,level:2}).waitFor();
   await page.getByRole('button',{name:'Switch language to Persian',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('.learner-dashboard')?.getAttribute('dir')==='rtl');
   await panel('پنل مدیر','.admin-shell');
   await page.getByRole('button',{name:'EN',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('.admin-shell')?.getAttribute('dir')==='ltr');
   const adminNav=page.getByRole('navigation',{name:'Administration sections'});
   const adminMenu=page.getByRole('button',{name:'Admin menu',exact:true});
   async function adminView(label){
    if(width<900){
     assert.equal(await adminNav.isVisible(),false);
     await adminMenu.click();
    }
    await adminNav.getByRole('button',{name:label,exact:true}).click();
    await page.getByRole('heading',{name:label,exact:true,level:1}).waitFor();
    if(width<900)assert.equal(await adminMenu.getAttribute('aria-expanded'),'false');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),label+' overflowed');
   }
   await page.getByRole('heading',{name:'Request follow-up',exact:true}).waitFor();
   if(width<900){
    await adminMenu.click();
    assert.equal(await adminNav.isVisible(),true);
    await page.keyboard.press('Escape');
    assert.equal(await adminMenu.getAttribute('aria-expanded'),'false');
   }
   await page.getByRole('button',{name:'Open request inbox',exact:true}).click();
   await page.getByText('Your request inbox is empty',{exact:true}).waitFor();
   assert.equal(await page.getByRole('region',{name:'Request details'}).count(),0);
   await page.getByRole('button',{name:/Awaiting review/}).click();
   await page.getByRole('button',{name:'Clear filters',exact:true}).click();
   await page.getByText('Your request inbox is empty',{exact:true}).waitFor();
   await adminView('Users & access');
   await page.getByText('Select a user',{exact:true}).waitFor();
   await page.getByRole('button',{name:'New user',exact:true}).click();
   await page.getByRole('heading',{name:'Create account',exact:true}).waitFor();
   await page.locator('.admin-list').getByRole('button',{name:/· teacher /}).click();
   const passwordSave=page.locator('.admin-password-action').getByRole('button',{name:'Save temporary password',exact:true});
   await passwordSave.waitFor();
   const actionStyle=button=>{
    const css=getComputedStyle(button);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=1;
    const ctx=canvas.getContext('2d');
    function color(value){
     ctx.clearRect(0,0,1,1);
     ctx.fillStyle=value;
     ctx.fillRect(0,0,1,1);
     return Array.from(ctx.getImageData(0,0,1,1).data).slice(0,3);
    }
    const luminance=value=>color(value).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
     .reduce((sum,x,i)=>sum+[.2126,.7152,.0722][i]*x,0);
    const a=luminance(css.backgroundColor),b=luminance(css.color);
    const bounds=button.getBoundingClientRect(),parent=button.form.getBoundingClientRect();
    return {background:css.backgroundColor,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),
     height:bounds.height, inset:Math.min(bounds.left-parent.left,parent.right-bounds.right,parent.bottom-bounds.bottom),
     translate:css.translate,scale:css.scale,outline:css.outlineStyle};
   };
   const idle=await passwordSave.evaluate(actionStyle);
   assert.ok(idle.contrast>=4.5 && idle.height>=44 && idle.inset>=10,JSON.stringify(idle));
   await passwordSave.focus();
   await page.keyboard.press('Shift+Tab');
   await page.keyboard.press('Tab');
   assert.notEqual((await passwordSave.evaluate(actionStyle)).outline,'none');
   if(width>=900){
    await passwordSave.hover();
    await page.waitForFunction(previous=>getComputedStyle(document.querySelector('.admin-password-action [type="submit"]')).backgroundColor!==previous,idle.background);
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.admin-password-action [type="submit"]')).translate==='0px -1px');
    const hovered=await passwordSave.evaluate(actionStyle);
    assert.ok(hovered.contrast>=4.5,JSON.stringify(hovered));
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.admin-password-action [type="submit"]')).translate==='none');
    assert.equal((await passwordSave.evaluate(actionStyle)).scale,'none');
    await page.emulateMedia({reducedMotion:'no-preference'});
   }
   await adminView('Teachers');
   await page.getByRole('heading',{name:'Teacher directory',exact:true}).waitFor();
   await page.getByRole('searchbox',{name:'Search',exact:true}).fill('no-matching-teacher');
   await page.getByRole('button',{name:'Clear filters',exact:true}).click();
   await page.getByRole('button',{name:'View record',exact:true}).first().waitFor();
   await page.reload();
   await page.getByRole('heading',{name:'Teacher directory',exact:true}).waitFor();
   await adminView('Fees & commissions');
   await page.locator('.admin-finance .settlement-badge').first().waitFor();
   await panel('پنل شاگرد','.learner-dashboard');
   const booking=await page.evaluate(async()=>{
    const {teachers}=await (await fetch('/api/catalogue')).json();
    const teacher=teachers.find(item=>item.id==='sample-sara');
    const offer=teacher.offers.find(item=>item.language==='en-GB');
    const date=new Date(Date.now()+3*86400000).toISOString().slice(0,10);
    const response=await fetch('/api/requests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
     id:crypto.randomUUID(),kind:'class',teacherId:teacher.id,teacherVersion:teacher.version,offerId:offer.id,
     language:offer.language,format:offer.format,schedule:{date,time:'18:00',duration:offer.duration},
     message:'Sample booking for language badge layout.',
    })});
    return {status:response.status,body:await response.text()};
   });
   assert.equal(booking.status,200,booking.body);
   await panel('پنل مدیر','.admin-shell');
   await adminView('Request inbox');
   const languageBadge=page.locator('.inbox-request-meta .teaching-language');
   await languageBadge.waitFor();
   const checkLanguageBadge=async(dir)=>{
    const layout=await languageBadge.evaluate(badge=>({
     display:getComputedStyle(badge).display,dir:getComputedStyle(badge).direction,
     flag:!!badge.querySelector('img'),width:badge.getBoundingClientRect().width,
     cellWidth:badge.parentElement.getBoundingClientRect().width,
    }));
    assert.equal(layout.display,'inline-flex');
    assert.equal(layout.dir,dir);
    assert.equal(layout.flag,true);
    assert.ok(layout.width<layout.cellWidth,JSON.stringify(layout));
   };
   await checkLanguageBadge('ltr');
   await page.getByRole('button',{name:/^(Persian|فارسی)$/}).click();
   await page.waitForFunction(()=>document.querySelector('.admin-shell')?.getAttribute('dir')==='rtl');
   await checkLanguageBadge('rtl');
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
