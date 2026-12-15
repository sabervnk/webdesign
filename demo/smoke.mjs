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
   async function assertEditorFocus(editor){
    await editor.focus();
    const styles=await editor.evaluate(element=>{
     const editorStyle=getComputedStyle(element);
     const wrapper=element.closest('.standard-rich-editor,.plain-text-editor');
     return {outline:editorStyle.outlineStyle,innerShadow:editorStyle.boxShadow,outerShadow:getComputedStyle(wrapper).boxShadow};
    });
    assert.equal(styles.outline,'none','Text surface drew a second focus outline');
    assert.equal(styles.innerShadow,'none','Text surface drew a second focus shadow');
    assert.notEqual(styles.outerShadow,'none','Editor lost its visible focus indicator');
   }
   async function assertSearchIconSpacing(input){
    await input.focus();
    const gap=await input.evaluate(element=>{
     const icon=element.parentElement.querySelector('svg').getBoundingClientRect();
     const rect=element.getBoundingClientRect();
     const style=getComputedStyle(element),padding=parseFloat(style.paddingInlineStart);
     return style.direction==='rtl'?icon.left-(rect.right-padding):rect.left+padding-icon.right;
    });
    assert.ok(gap>=4,'Search text overlaps its icon');
   }
   await page.goto(origin);
   await page.locator('.public-site').waitFor();
   const theme=page.getByRole('button',{name:'تغییر حالت روشن و تیره',exact:true});
   await theme.click();
   await page.waitForFunction(()=>document.documentElement.classList.contains('dark'));
   await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-theme-transition'));
   await page.emulateMedia({reducedMotion:'reduce'});
   await theme.click();
   await page.waitForFunction(()=>!document.documentElement.classList.contains('dark'));
   assert.equal(await page.locator('html').getAttribute('data-theme-transition'),null);
   await page.emulateMedia({reducedMotion:'no-preference'});
   await page.getByRole('button',{name:'بازنشانی دمو',exact:true}).click();
   const hold=page.getByRole('button',{name:'برای تأیید نگه دارید',exact:true});
   await hold.click();
   await hold.waitFor();
   await page.getByRole('alertdialog').press('Escape');
   await hold.waitFor({state:'detached'});
   const language=page.locator('#hero-language');
   await language.scrollIntoViewIfNeeded();
   const pageGeometry=()=>page.evaluate(()=>{
    const root=document.documentElement;
    const trigger=document.getElementById('hero-language').getBoundingClientRect();
    return {scrollY:window.scrollY,clientWidth:root.clientWidth,scrollWidth:root.scrollWidth,
     left:trigger.left,top:trigger.top,bodyOverflow:getComputedStyle(document.body).overflowY,
     rootOverflow:getComputedStyle(root).overflowY};
   });
   const beforeMenu=await pageGeometry();
   await language.click();
   const popup=page.locator('.searchable-select-popup');
   await popup.waitFor();
   assert.deepEqual(await pageGeometry(),beforeMenu,'Opening the language menu moved or locked the page');
   assert.ok(await popup.evaluate(element=>{
    const rect=element.getBoundingClientRect();
    return rect.left>=-1&&rect.right<=window.innerWidth+1&&rect.top>=-1&&rect.bottom<=window.innerHeight+1;
   }),'Language menu escaped the viewport');
   const optionSearch=page.getByPlaceholder('جست‌وجوی گزینه‌ها…',{exact:true});
   try{
    await optionSearch.fill('عربي',{timeout:5000});
   }catch(error){
    const state=await language.evaluate(button=>({
     expanded:button.getAttribute('aria-expanded'),
     popups:[...document.querySelectorAll('.searchable-select-popup')].map(popup=>({
      bounds:popup.getBoundingClientRect().toJSON(),text:popup.textContent?.slice(0,140),
     })),
    }));
    throw new Error('Home language search did not open: '+JSON.stringify({width,state,errors}),{cause:error});
   }
   await page.getByRole('option',{name:'عربی',exact:true}).waitFor();
   assert.equal(await page.getByRole('option').count(),1);
   await optionSearch.fill('zzzzzz');
   await page.getByText('گزینه‌ای پیدا نشد',{exact:true}).waitFor();
   await optionSearch.fill('Arabic');
   await optionSearch.press('Enter');
   await language.getByText('عربی',{exact:true}).waitFor();
   assert.deepEqual(await pageGeometry(),beforeMenu,'Selecting a language moved or locked the page');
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
   const studentChoice=page.locator('.class-people .searchable-select');
   await studentChoice.click();
   await optionSearch.fill('النا');
   await page.getByRole('option',{name:/النا کیم/}).click();
   await studentChoice.getByText('النا کیم',{exact:true}).waitFor();
   const note=page.locator('#new-session-note');
   await assertEditorFocus(note);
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
   await page.locator('.learner-files .searchable-select').waitFor();
   await learnerView('شهریه و پرداخت‌ها');
   await page.getByRole('button',{name:'تسویه‌شده',exact:true}).click();
   assert.ok(await page.locator('.learner-fees tbody tr').count()>0);
   await learnerView('سطح و مهارت‌ها');
   await learnerView('گفت‌وگو با معلم');
   await assertEditorFocus(page.locator('.learner-conversation .direct-composer .ql-editor'));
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
   await Promise.all([
    page.waitForResponse(r=>{
     const url=new URL(r.url());
     return url.pathname==='/api/admin/requests'&&url.searchParams.get('status')==='all';
    }),
    page.getByRole('button',{name:'Clear filters',exact:true}).click(),
   ]);
   await page.getByText('Your request inbox is empty',{exact:true}).waitFor();
   await assertSearchIconSpacing(page.locator('.request-search input'));
   await page.locator('.admin-topbar-actions button:has(svg.lucide-globe)').click();
   await page.waitForFunction(()=>document.querySelector('.admin-shell')?.getAttribute('dir')==='rtl');
   await assertSearchIconSpacing(page.locator('.request-search input'));
   await page.getByRole('button',{name:'EN',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('.admin-shell')?.getAttribute('dir')==='ltr');
   const [firstRequest,secondRequest]=await page.evaluate(async()=>{
    // Reproduce two open requests created before the learner was linked to the first teacher.
    const db=await new Promise((resolve,reject)=>{
     const open=indexedDB.open('classer-original-ui-demo-v1');
     open.onsuccess=()=>resolve(open.result);
     open.onerror=()=>reject(open.error);
    });
    const ids=[crypto.randomUUID(),crypto.randomUUID()];
    await new Promise((resolve,reject)=>{
     const transaction=db.transaction('records','readwrite');
     transaction.oncomplete=resolve;
     transaction.onerror=()=>reject(transaction.error);
     const store=transaction.objectStore('records'),read=store.get('state');
     read.onsuccess=()=>{
      const state=read.result,at=new Date().toISOString();
      const learner=state.accounts.find(a=>a.id==='demo-student');
      const request={kind:'class',learnerId:learner.id,name:learner.name,email:learner.email,phone:learner.phone,
       message:'Request closure regression fixture',format:'online',rate:450000,currency:'TOMAN',duration:60,
       status:'reviewing',commissionPercent:25,adminNote:'',events:[],notes:[],createdAt:at,updatedAt:at,version:1};
      state.requests.push(
       {...request,id:ids[0],teacherId:learner.teacher_id,teacherName:'Sara Mehr',language:'en-US'},
       {...request,id:ids[1],teacherId:'sample-arman',teacherName:'Arman Rad',language:'de'},
      );
      store.put(state,'state');
     };
    });
    db.close();
    return ids;
   });
   await page.getByRole('button',{name:'Refresh',exact:true}).click();
   for(const id of [firstRequest,secondRequest]){
    const row=page.locator('.request-preview').filter({hasText:id.slice(0,8).toUpperCase()});
    await row.click();
    const detail=page.getByRole('region',{name:'Request details'});
    await detail.getByRole('button',{name:'Approve & refer request',exact:true}).waitFor();
    await assertEditorFocus(detail.locator('.ql-editor'));
    await detail.getByRole('combobox',{name:'Follow-up status',exact:true}).click();
    await page.getByRole('option',{name:'Closed',exact:true}).click();
    await detail.getByRole('button',{name:'Approve & refer request',exact:true}).waitFor({state:'hidden'});
    const response=page.waitForResponse(r=>r.url().endsWith('/api/admin/requests')&&r.request().method()==='PUT');
    await detail.getByRole('button',{name:'Close request',exact:true}).click();
    const saved=await response;
    assert.equal(saved.status(),200);
    const payload=saved.request().postDataJSON();
    assert.deepEqual([payload.id,payload.status,payload.action],[id,'closed','save']);
    await row.locator('.state-closed').waitFor();
   }
   const reopened=page.getByRole('region',{name:'Request details'});
   await reopened.getByRole('combobox',{name:'Follow-up status',exact:true}).click();
   await page.getByRole('option',{name:'In progress',exact:true}).click();
   const reopenedRow=page.locator('.request-preview').filter({hasText:secondRequest.slice(0,8).toUpperCase()});
   await reopened.getByRole('button',{name:'Save status & add note',exact:true}).click();
   await reopenedRow.locator('.state-reviewing').waitFor();
   const forwarding=page.waitForResponse(r=>r.url().endsWith('/api/admin/requests')&&r.request().method()==='PUT');
   await reopened.getByRole('button',{name:'Approve & refer request',exact:true}).click();
   const forwarded=await forwarding;
   assert.equal(forwarded.status(),200);
   assert.equal(forwarded.request().postDataJSON().id,secondRequest);
   assert.equal((await forwarded.json()).request.teacherOwnerId,'sample-arman');
   await adminView('Users & access');
   await page.getByText('Select a user',{exact:true}).waitFor();
   const accountRole=page.locator('.account-list-filters .searchable-select');
   await accountRole.click();
   const adminSearch=page.getByPlaceholder('Search options…',{exact:true});
   await adminSearch.fill('zzzzzz');
   await page.getByText('No matching options',{exact:true}).waitFor();
   await adminSearch.press('Escape');
   await accountRole.getByText('All roles',{exact:true}).waitFor();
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
   const extra=await page.evaluate(async()=>{
    const id=crypto.randomUUID(),date=new Date(Date.now()+14*86400000).toISOString().slice(0,10);
    const response=await fetch('/api/classroom',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
     action:'request',id,schedule:{date,time:'21:00',duration:60,type:'online',note:'Sample extra class.'},
    })});
    return {id,status:response.status,body:await response.text()};
   });
   assert.equal(extra.status,200,extra.body);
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
   const forward=await page.evaluate(async()=>{
    const {requests:[item]}=await (await fetch('/api/admin/requests')).json();
    const response=await fetch('/api/admin/requests',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({
     id:item.id,version:item.version,action:'forward',commissionPercent:20,
    })});
    return {status:response.status,body:await response.text()};
   });
   assert.equal(forward.status,200,forward.body);
   await panel('پنل معلم','.teacher-workspace .page-heading h1');
   await page.goto(origin+'/class-requests?request='+extra.id);
   const requestPage=page.locator('.teacher-request-sections');
   await requestPage.locator('.referral-cards article').waitFor();
   await requestPage.locator('.classroom-review-inline .classroom-item').waitFor();
   const refresh=requestPage.getByRole('button',{name:'تازه‌سازی',exact:true});
   assert.equal(await refresh.count(),1);
   const awaits=[page.waitForResponse(response=>new URL(response.url()).pathname==='/api/workspace'),
    page.waitForResponse(response=>new URL(response.url()).pathname==='/api/referrals')];
   await refresh.click();
   assert.ok((await Promise.all(awaits)).every(response=>response.ok()));
   const density=requestPage.locator('.view-density');
   await density.getByRole('button',{name:'فهرستی',exact:true}).click();
   const referral=requestPage.locator('.referral-cards[data-density="list"] article');
   await referral.waitFor();
   assert.equal(await referral.getByRole('button',{name:'ثبت کلاس و اتصال شاگرد',exact:true}).isVisible(),false);
   await referral.getByRole('button',{name:'جزئیات',exact:true}).click();
   await referral.getByRole('button',{name:'ثبت کلاس و اتصال شاگرد',exact:true}).waitFor();
   await density.getByRole('button',{name:'عادی',exact:true}).click();
   await requestPage.locator('.referral-cards[data-density="regular"]').waitFor();
   const review=requestPage.locator('.classroom-review-inline');
   await review.getByRole('button',{name:/^(تعیین هزینه و تأیید|تأیید نهایی)$/}).click();
   const fee=review.getByRole('textbox',{name:/مبلغ پایه/});
   if(await fee.count())await fee.fill('200000');
   await review.getByRole('button',{name:'ثبت پاسخ',exact:true}).click();
   await requestPage.locator('.class-request-card').waitFor({state:'detached'});
   assert.equal(await requestPage.getByRole('button',{name:/در انتظار بررسی/}).getAttribute('aria-pressed'),'true');
   await requestPage.getByRole('button',{name:'ثبت کلاس و اتصال شاگرد',exact:true}).click();
   await requestPage.getByText('درخواستی در انتظار بررسی نیست.',{exact:true}).waitFor();
   await requestPage.getByRole('button',{name:/بایگانی/}).click();
   await requestPage.locator('.class-request-card').waitFor();
   await requestPage.getByRole('heading',{name:'بایگانی ارجاع‌های مدیریت',exact:true}).waitFor();
   assert.equal(await requestPage.getByRole('button',{name:'ثبت کلاس و اتصال شاگرد',exact:true}).count(),0);
   await page.goto(origin+'/finance');
   await page.locator('.finance-student-options label').filter({hasText:'النا کیم'}).locator('input').check();
   const payment=page.locator('.payment-compose-card');
   const paymentText=payment.getByRole('textbox',{name:/متن تسویه/});
   await paymentText.fill('');
   await payment.locator('button.ql-bold').click();
   await paymentText.pressSequentially('Sample balanced payment.');
   await page.getByRole('button',{name:'ارسال درخواست تسویه',exact:true}).click();
   const sent=page.waitForRequest(request=>new URL(request.url()).pathname==='/api/messages'&&request.method()==='POST');
   await page.getByRole('button',{name:'تأیید و ارسال',exact:true}).click();
   assert.equal((await sent).postDataJSON().text,'chat-rich-v1\n**Sample balanced payment.**');
   await payment.getByText('ارسال شد',{exact:true}).waitFor();
   await page.goto(origin+'/journal');
   await page.getByRole('button',{name:/افزودن نوشته/}).click();
   const articleEditor=page.locator('.post-editor-page .standard-rich-editor').first();
   const editor=articleEditor.locator('.ql-editor');
   await assertEditorFocus(editor);
   await editor.fill('Sample formatted blog text.');
   await editor.press('Control+a');
   await articleEditor.locator('.ql-toolbar button.ql-bold').click();
   await editor.locator('strong').waitFor();
   await editor.press('Control+a');
   const copied=await editor.evaluate(element=>{
    const clipboardData=new DataTransfer();
    element.dispatchEvent(new ClipboardEvent('copy',{bubbles:true,cancelable:true,clipboardData}));
    return {text:clipboardData.getData('text/plain'),html:clipboardData.getData('text/html')};
   });
   assert.equal(copied.text.trim(),'Sample formatted blog text.');
   const boldText=await page.evaluate(html=>new DOMParser().parseFromString(html,'text/html').querySelector('strong')?.textContent?.replace(/\u00a0/g,' '),copied.html);
   assert.equal(boldText,'Sample formatted blog text.');
   await panel('پنل مدیر','.admin-shell');
   await page.goto(origin+'/admin/content');
   await assertEditorFocus(page.locator('.plain-text-editor #content-draft'));
   await assertSearchIconSpacing(page.locator('.cw-search input'));
   const branding=page.locator('.cw-branding');
   const presets=branding.locator('.cw-branding-presets button');
   await presets.first().waitFor();
   assert.deepEqual((await presets.allTextContents()).map(text=>text.trim()),[
    'لاجوردی و هلویی','نیلی و یاسی','زرشکی و کرم عسلی','سبز کلاسیک','آبی معاصر','بنفش خلاق','آجری گرم',
   ]);
   const palette=branding.getByRole('button',{name:'زرشکی و کرم عسلی',exact:true});
   await palette.click();
   assert.equal(await palette.getAttribute('aria-pressed'),'true');
   const preview=branding.locator('.cw-branding-preview');
   assert.equal(await preview.getAttribute('data-preview-theme'),'light');
   await preview.getByRole('button',{name:'تیره',exact:true}).click();
   assert.equal(await preview.getAttribute('data-preview-theme'),'dark');
   const paletteColor=async key=>(await page.locator('html').evaluate((html,key)=>getComputedStyle(html).getPropertyValue(key),key)).trim().toLowerCase();
   assert.notEqual(await paletteColor('--primary'),'#87364c','Preview changed the global palette before saving');
   await branding.getByRole('button',{name:'ذخیرهٔ هویت بصری',exact:true}).click();
   await branding.getByRole('status').getByText('هویت بصری ذخیره شد.').waitFor();
   assert.equal(await paletteColor('--primary'),'#87364c');
   await page.goto(origin);
   await page.locator('.home-stage').waitFor();
   assert.equal(await paletteColor('--home-base'),'#421f35');
   assert.equal(await paletteColor('--home-highlight'),'#f2c98c');
   await page.getByRole('button',{name:'تغییر حالت روشن و تیره',exact:true}).click();
   await page.waitForFunction(()=>document.documentElement.classList.contains('dark')&&!document.documentElement.hasAttribute('data-theme-transition'));
   assert.equal(await paletteColor('--primary'),'#f1a9bb');
   await page.goto(origin+'/admin');
   await page.locator('.admin-shell').waitFor();
   assert.equal(await paletteColor('--background'),'#221922');
   assert.equal(await paletteColor('--primary'),'#f1a9bb');
   await page.getByRole('button',{name:/^(حالت روشن|Light mode)$/}).click();
   await page.waitForFunction(()=>!document.documentElement.classList.contains('dark'));
   assert.equal(await paletteColor('--primary'),'#87364c');
   await page.goto(origin+'/contact');
   const contactEditor=page.locator('.inquiry-form .standard-rich-editor');
   await assertEditorFocus(contactEditor.locator('.ql-editor'));
   await contactEditor.getByRole('button',{name:/^(بزرگ‌کردن ویرایشگر|Expand editor)$/}).click();
   assert.equal(await contactEditor.getAttribute('data-expanded'),'true');
   const country=page.locator('.account-phone-country');
   const flag=country.locator('.phone-country-flag');
   await flag.waitFor();
   assert.ok(await flag.evaluate(async el=>{
    const font=getComputedStyle(el).fontFamily;
    const faces=await document.fonts.load('16px "Country flags"',el.textContent);
    return font.startsWith('"Country flags"')&&faces.some(face=>face.status==='loaded');
   }),'The contact form did not load the country flag font');
   const phone=page.locator('.account-phone-line input[type=tel]');
   const [selectorRect,phoneRect]=await Promise.all([country.boundingBox(),phone.boundingBox()]);
   assert.ok(selectorRect&&phoneRect&&Math.abs(selectorRect.y-phoneRect.y)<4&&selectorRect.x+selectorRect.width<=phoneRect.x,'The country selector and phone input were not aligned');
   await country.click();
   const countries=page.locator('.account-phone-options');
   await countries.waitFor();
   await countries.locator('input').fill('Germany');
   const germany=countries.locator('.phone-country-results button');
   assert.equal(await germany.count(),1);
   assert.equal(await germany.locator('.phone-country-flag').textContent(),'🇩🇪');
   assert.equal(await germany.locator('.phone-country-option').evaluate(el=>getComputedStyle(el).display),'grid');
   await germany.click();
   assert.match(await country.textContent(),/\+(۴۹|49)/);
   await page.goto(origin+'/teachers');
   await assertSearchIconSpacing(page.locator('.directory-search input'));
   assert.deepEqual(errors,[]);
   console.log(`Passed public, teacher, learner, admin and content studio at ${width}px. Initial CSS: ${homeBytes} bytes.`);
  }finally{await context.close();}
 }
}finally{
 await browser?.close();
 server.close();
}
