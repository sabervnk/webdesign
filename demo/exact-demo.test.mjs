import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {shiftDay} from '../lib/class-form.ts';
import {classOffers} from '../lib/catalogue.ts';
import {createState,handle,today} from './.test/runtime.mjs';
const storage=new Map(),blobs={get:async k=>storage.get(k),put:async(k,v)=>storage.set(k,v),remove:async k=>storage.delete(k)};
function call(state,path,method='GET',body){return handle(new Request('https://demo.example'+path,{method,...body!==undefined?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}}),state,blobs)}
test('original UI modules and original styles are the build inputs',async()=>{const source=await readFile(new URL('./src/application.tsx',import.meta.url),'utf8');for(const p of ['app/public-site','app/workspace','app/admin/panel','app/student/student-panel','components/local-login'])assert.ok(source.includes('../../'+p),p);const metadata=JSON.parse(await readFile(new URL('./dist/demo-version.json',import.meta.url),'utf8'));assert.equal(metadata.ui,'original-components');for(const [path,hash] of Object.entries(metadata.sourceHashes))assert.equal(createHash('sha256').update(await readFile(new URL('../'+path,import.meta.url))).digest('hex'),hash,path);const css=await readFile(new URL('./src/ui.css',import.meta.url),'utf8');assert.ok(!css.includes("admin-design.css"));assert.match(await readFile(new URL('../app/admin/panel.tsx',import.meta.url),'utf8'),/admin-design\.css/);assert.ok(!source.includes('teacherCard('));});
test('three failed demo sign-ins require the security check',async()=>{
 const state=createState(),attempt=body=>call(state,'/api/auth/login','POST',{username:'teacher',...body});
 for(let index=0;index<2;index++)assert.equal((await attempt({password:'incorrect-password'})).status,401);
 assert.equal((await (await attempt({password:'incorrect-password'})).json()).code,'captcha_required');
 assert.equal((await (await attempt({password:'demo1234'})).json()).code,'captcha_required');
 assert.equal((await (await attempt({password:'demo1234',captchaCode:'999999'})).json()).code,'invalid_captcha');
 assert.equal((await attempt({password:'demo1234',captchaCode:'123456'})).status,200);
 assert.equal((await attempt({password:'demo1234'})).status,200);
});
test('original login and captcha contract works with local demo credentials',async()=>{const s=createState();const captcha=await(await call(s,'/api/auth/captcha')).json();assert.ok(captcha.image.startsWith('data:image/png;base64,'));const login=await(await call(s,'/api/auth/login','POST',{username:'teacher',password:'demo1234',captchaCode:'123456'})).json();assert.equal(login.next,'/dashboard');const workspace=await(await call(s,'/api/workspace')).json();assert.equal(workspace.data.students.length,5);assert.equal(workspace.ownerId,'sample-sara');assert.ok(workspace.portfolioIdentity.fa.name);const studio=await(await call(s,'/api/studio')).json();assert.equal(studio.profile.id,'sample-sara');assert.ok(studio.articles.length);});
test('original workspace updates persist, stale versions fail, and price rules are retained',async()=>{const s=createState();s.currentAccount='sample-sara';const initial=await(await call(s,'/api/workspace')).json();const data=structuredClone(initial.data);data.memos.push({id:'test-note',title:'Test',body:'Local note',color:'mint',pinned:false,updatedAt:new Date().toISOString()});let response=await call(s,'/api/workspace','PUT',{data,version:initial.version});assert.equal(response.status,200);assert.equal((await(await call(s,'/api/workspace')).json()).data.memos.at(-1).title,'Test');response=await call(s,'/api/workspace','PUT',{data,version:initial.version});assert.equal(response.status,409);});
test('public forms and admin inbox use the original request shape without a network service',async()=>{const s=createState();const req={id:crypto.randomUUID(),kind:'contact',name:'Sample User',email:'sample@example.com',message:'**A sample contact message**\n\n- A first item\n- A second item'};assert.equal((await call(s,'/api/requests','POST',req)).status,200);assert.equal((await call(s,'/api/requests','POST',req)).status,200);assert.equal((await call(s,'/api/requests','POST',{...req,message:'A different message.'})).status,409);s.currentAccount='demo-admin';const inbox=await(await call(s,'/api/admin/requests')).json();assert.equal(inbox.requests[0].name,'Sample User');assert.equal(inbox.requests[0].message,req.message);const overview=await(await call(s,'/api/admin/overview')).json();assert.equal(overview.counts.pending,1);const content=await(await call(s,'/api/admin/content')).json();assert.ok(content.catalogue.length>100);});
test('original media URLs return locally stored uploads and preserve photo contracts',async()=>{const s=createState();s.currentAccount='sample-sara';const bytes=new Blob(['sample-webp'],{type:'image/webp'});const response=await handle(new Request('https://demo.example/api/photo',{method:'POST',body:bytes,headers:{'Content-Type':'image/webp'}}),s,blobs);assert.equal(response.status,200);const photo=await call(s,'/api/public-photo/sample-sara');assert.equal(photo.headers.get('Content-Type'),'image/webp');assert.equal(await photo.text(),'sample-webp');});
test('admin, student, messaging and content editing contracts return usable local data',async()=>{const s=createState();s.currentAccount='demo-admin';for(const p of ['/api/admin/accounts','/api/admin/teachers','/api/admin/teachers?id=sample-sara','/api/admin/finance','/api/admin/overview','/api/admin/content'])assert.equal((await call(s,p)).status,200,p);s.currentAccount='demo-student';const learner=await(await call(s,'/api/student')).json();assert.ok(learner.sessions.length);assert.ok(learner.skills.speaking);const thread=await(await call(s,'/api/messages')).json();assert.equal(thread.role,'student');assert.equal(thread.studentId,'elena');});
test('output is static and API simulation is in a browser service worker',async()=>{const names=await readdir(new URL('./dist',import.meta.url));assert.ok(names.includes('index.html'));assert.ok(names.includes('demo-worker.js'));assert.ok(!names.includes('_worker.js'));assert.ok(!names.includes('wrangler.json'));assert.ok(!names.includes('server'));});

test('Pages uses static internal routes and the native SPA fallback without redirect rules', async () => {
  const dist = new URL('./dist/', import.meta.url);
  const files = await readdir(dist);
  for (const name of ['_redirects', '404.html']) {
    assert.ok(!files.includes(name), name);
  }
  const home = await readFile(new URL('index.html', dist), 'utf8');
  assert.equal(await readFile(new URL('classer-internal.html', dist), 'utf8'), home);
  const signin = await readFile(new URL('signin.html', dist), 'utf8');
  assert.match(home, /^<!doctype html>\s*<!--/i);
  assert.match(signin, /^<!doctype html>\s*<!--/i);
  assert.notEqual(home, signin);
  assert.equal(home.slice(home.indexOf('-->')), signin.slice(signin.indexOf('-->')));
});

test('weekly classes persist as individual editable records in the demo workspace', async () => {
  const state = createState();
  state.currentAccount = 'sample-sara';
  const base = await (await call(state, '/api/workspace')).json();
  const student = base.data.students[0];
  const template = {
    studentId: student.id, time: '17:00', duration: student.duration, type: 'online',
    status: 'scheduled', cancelReason: 'student', charge: false, note: '',
    rate: student.rate, currency: student.currency, paid: false, paidAt: '', seriesId: 'test-course',
    pricing: {baseRate: student.rate, baseDuration: student.duration, currency: student.currency, version: 2},
  };
  const course = ['2030-01-07', '2030-01-09'].map(date => ({...template, date, id: 'test-course:' + date}));
  const save = (sessions, version) => call(state, '/api/workspace', 'PUT', {
    data: {...base.data, sessions}, version,
  });
  const original = base.data.sessions;
  const collision = {...course[1], id: 'conflict'};
  assert.equal((await save([...original, ...course, collision], base.version)).status, 400);
  const untouched = await (await call(state, '/api/workspace')).json();
  assert.equal(untouched.version, base.version);
  assert.deepEqual(untouched.data.sessions, original);
  const created = await save([...original, ...course], base.version);
  assert.equal(created.status, 200);
  const {version} = await created.json();
  const moved = {...course[0], date: '2030-01-08', time: '18:00', type: 'in-person'};
  assert.equal((await save([...original, moved, course[1]], version)).status, 200);
  const persisted = await (await call(state, '/api/workspace')).json();
  assert.deepEqual(persisted.data.sessions.slice(-2), [moved, course[1]]);
});

test('extra class requests can be rejected, revised, approved and stored with their origin',async()=>{
 const state=createState();
 const student=state.accounts.find(account=>account.role==='student');
 const query='/api/classroom?student='+student.student_id;
 const id=crypto.randomUUID();
 const future=new Date(Date.now()+14*86400000).toISOString().slice(0,10);
 const draft={action:'request',id,schedule:{date:future,time:'21:00',duration:60,type:'online',note:'Speaking practice'}};
 state.currentAccount=student.id;
 let submitted=await call(state,query,'POST',draft);
 assert.equal(submitted.status,200);
 let revision=(await submitted.json()).requests[0].events.at(-1).at;
 state.currentAccount=student.teacher_id;
 assert.equal((await call(state,query,'POST',{action:'reject',id,reason:'Please try 22:00.',revision})).status,200);
 state.currentAccount=student.id;
 submitted=await call(state,query,'POST',{...draft,schedule:{...draft.schedule,time:'22:00'}});
 assert.equal(submitted.status,200);
 revision=(await submitted.json()).requests[0].events.at(-1).at;
 state.currentAccount=student.teacher_id;
 const response=await call(state,query,'POST',{action:'approve',id,rate:200000,revision});
 assert.equal(response.status,200);
 const result=await response.json();
 assert.deepEqual(result.requests[0].events.map(event=>event.action),['requested','rejected','resubmitted','approved']);
 const workspace=await(await call(state,'/api/workspace')).json();
 assert.equal(workspace.data.sessions.find(session=>session.sourceRequestId===id)?.time,'22:00');
 assert.equal((await call(state,query,'POST',{action:'approve',id,rate:200000,revision})).status,400);
 assert.equal(result.requests[0].session.status,'scheduled');
 const heldSession=result.requests[0].sessionId;
 const heldWorkspace={...workspace.data,sessions:workspace.data.sessions.map(session=>session.id===heldSession?{...session,status:'held'}:session)};
 assert.equal((await call(state,'/api/workspace','PUT',{version:workspace.version,data:heldWorkspace})).status,200);
 state.currentAccount=student.id;
 let tracked=await (await call(state,query)).json();
 assert.equal(tracked.requests.find(item=>item.id===id).session.status,'held');
 assert.equal((await call(state,query,'POST',{action:'cancelSession',id})).status,400);
 const secondId=crypto.randomUUID();
 const secondDraft={...draft,id:secondId,schedule:{...draft.schedule,time:'23:00'}};
 const secondRequest=await (await call(state,query,'POST',secondDraft)).json();
 const secondRevision=secondRequest.requests.find(item=>item.id===secondId).events.at(-1).at;
 state.currentAccount=student.teacher_id;
 assert.equal((await call(state,query,'POST',{action:'approve',id:secondId,rate:200000,revision:secondRevision})).status,200);
 state.currentAccount=student.id;
 const cancelled=await call(state,query,'POST',{action:'cancelSession',id:secondId,reason:'Schedule conflict'});
 assert.equal(cancelled.status,200);
 tracked=(await cancelled.json()).requests.find(item=>item.id===secondId);
 assert.equal(tracked.session.status,'cancelled');
 assert.deepEqual(tracked.events.map(event=>event.action),['requested','approved','cancelled']);
 state.currentAccount=student.teacher_id;
 const finalWorkspace=await (await call(state,'/api/workspace')).json();
 assert.equal(finalWorkspace.data.sessions.find(session=>session.sourceRequestId===secondId).status,'cancelled');
});

test('class files use private student scope and reject executable formats',async()=>{
 const state=createState();
 const student=state.accounts.find(account=>account.role==='student');
 const query='/api/classroom?student='+student.student_id;
 const upload=(name,body)=>handle(new Request('https://demo.example'+query+'&upload=1',{
  method:'POST',headers:{'Content-Type':'application/octet-stream','X-File-Name':name},body,
 }),state,blobs);
 state.currentAccount=student.teacher_id;
 assert.equal((await upload('unsafe.exe','MZ')).status,415);
 assert.equal((await upload('fake.pdf','MZ')).status,415);
 const response=await upload('lesson.pdf','%PDF-1.6 source');
 assert.equal(response.status,200);
 const id=(await response.json()).files[0].id;
 state.currentAccount=student.id;
 assert.equal((await upload('private.pdf','%PDF-1.6 source')).status,403);
 const file=await call(state,query+'&file='+id);
 assert.equal(await file.text(),'%PDF-1.6 source');
 assert.match(file.headers.get('Content-Disposition'),/^attachment/);
 state.currentAccount=student.teacher_id;
 await call(state,query,'POST',{action:'fileVisibility',id,hidden:true});
 state.currentAccount=student.id;
 assert.equal((await call(state,query+'&file='+id)).status,404);
});

test('visitors can switch among the three sample roles and settings stay browser-local',async()=>{
 const state=createState(),other=createState();
 const enter=role=>call(state,'/__classer_demo__/role','POST',{role});
 const settings='/api/classroom/settings';
 assert.equal((await call(state,settings)).status,403);
 assert.equal((await (await enter('admin')).json()).next,'/admin');
 assert.equal((await call(state,settings,'PATCH',{feature:'files',enabled:false})).status,200);
 assert.equal((await (await enter('teacher')).json()).next,'/dashboard');
 const workspace=await (await call(state,'/api/workspace')).json();
 const classroom=await (await call(state,'/api/classroom?student=elena')).json();
 assert.equal(workspace.classroomSettings.files,false);
 assert.equal(classroom.settings.files,false);
 assert.equal(classroom.duration,workspace.data.students[0].duration);
 assert.equal((await call(state,settings,'PATCH',{feature:'files',enabled:true})).status,403);
 assert.equal((await (await enter('student')).json()).next,'/student');
 assert.equal(other.currentAccount,null);
 assert.equal(other.classroomSettings.files,true);
 assert.equal((await enter('owner')).status,400);
});

test('the sample teacher can end the provided open course while preserving session records',async()=>{
 const state=createState();
 await call(state,'/__classer_demo__/role','POST',{role:'teacher'});
 const {data,version}=await (await call(state,'/api/workspace')).json();
 const course=data.openCourses[0];
 const sessions=data.sessions.filter(session=>session.seriesId===course.id);
 assert.ok(sessions.length);
 course.closedAt=new Date().toISOString();
 data.sessions=data.sessions.map(session=>session.seriesId!==course.id?session:{
  ...session,status:'cancelled',cancelReason:'teacher',courseEnded:true,charge:false,
 });
 const saved=await call(state,'/api/workspace','PUT',{data,version});
 assert.equal(saved.status,200,await saved.clone().text());
 const result=await (await call(state,'/api/workspace')).json();
 assert.ok(result.data.openCourses.find(item=>item.id===course.id).closedAt);
 assert.deepEqual(result.data.sessions.filter(session=>session.seriesId===course.id).map(session=>session.id),sessions.map(session=>session.id));
});

test('direct student links require a student session before loading the learner and thread',async()=>{
 const state=createState();
 assert.equal((await call(state,'/api/student')).status,403);
 assert.equal((await call(state,'/api/messages')).status,401);
 await call(state,'/__classer_demo__/role','POST',{role:'teacher'});
 assert.equal((await call(state,'/api/student')).status,403);
 await call(state,'/__classer_demo__/role','POST',{role:'student'});
 assert.equal((await call(state,'/api/student')).status,200);
 const thread=await (await call(state,'/api/messages')).json();
 assert.equal(thread.role,'student');
 assert.ok(Array.isArray(thread.messages));
});

test('demo finance, inbox, messages, and blog media satisfy the client response schemas',async()=>{
 const {financeResponse,inboxResponse,overviewResponse,threadResponse,mediaResponse,mediaListResponse}=await import('../lib/client-response-schemas.ts');
 const state=createState();
 state.currentAccount='demo-admin';
 for(const [path,schema] of [['/api/admin/finance',financeResponse],['/api/admin/requests',inboxResponse],['/api/admin/overview',overviewResponse]]){
  const response=await call(state,path);
  assert.equal(response.status,200);
  schema.parse(await response.json());
 }
 state.currentAccount='demo-student';
 threadResponse.parse(await (await call(state,'/api/messages')).json());
 state.currentAccount='sample-sara';
 const uploaded=await handle(new Request('https://demo.example/api/studio/media',{
  method:'POST',body:new Blob(['sample'],{type:'image/png'}),headers:{'X-File-Name':'lesson.png'},
 }),state,blobs);
 const media=mediaResponse.parse(await uploaded.json());
 assert.equal(media.type,'image/png');
 assert.equal(media.size,6);
 state.media.push({id:'old-file',ownerId:'sample-sara',name:'old.png',type:'image',mime:'image/png',bytes:4});
 const library=mediaListResponse.parse(await (await call(state,'/api/studio/media')).json());
 assert.equal(library.media.find(file=>file.id==='old-file').size,4);
});

test('both roles can edit the same extra lesson without losing its history or creating duplicates',async()=>{
 const state=createState();
 const student=state.accounts.find(account=>account.role==='student');
 const path='/api/classroom?student='+student.student_id;
 const id=crypto.randomUUID();
 const date=new Date(Date.now()+14*86400000).toISOString().slice(0,10);
 const request={action:'request',id,schedule:{date,time:'23:00',duration:45,type:'online',note:'Original'}};
 const act=async(account,action)=>{
  state.currentAccount=account;
  const response=await call(state,path,'POST',action);
  assert.equal(response.status,200,await response.clone().text());
  return (await response.json()).requests.find(row=>row.id===id);
 };
 let row=await act(student.id,request);
 const revision=()=>row.events.at(-1).at;
 row=await act(student.id,{...request,revision:revision(),schedule:{...request.schedule,note:'Corrected'}});
 row=await act(student.teacher_id,{action:'reject',id,revision:revision(),reason:'Try later'});
 row=await act(student.teacher_id,{action:'reject',id,revision:revision(),reason:'Ready to review'});
 row=await act(student.id,{...request,revision:revision(),schedule:{...request.schedule,note:'Revised'}});
 row=await act(student.teacher_id,{action:'approve',id,revision:revision(),rate:420000});
 const sessionId=row.sessionId;
 row=await act(student.teacher_id,{action:'approve',id,revision:revision(),rate:425000});
 assert.equal(row.sessionId,sessionId);
 assert.equal(row.session.rate,425000);
 assert.deepEqual(row.events.map(event=>event.action),['requested','requestEdited','rejected','responseEdited','resubmitted','approved','feeEdited']);
 assert.equal(state.workspaces[student.teacher_id].data.sessions.filter(session=>session.sourceRequestId===id).length,1);
 row=await act(student.id,{action:'cancelSession',id,reason:'Schedule conflict'});
 assert.equal(row.session.status,'cancelled');
});

test('teachers see overlaps in pending extra-class requests before review and concurrent schedules still block approval',async()=>{
 const state=createState();
 const teacher=state.accounts.find(account=>account.role==='teacher');
 const student=state.accounts.find(account=>account.role==='student');
 const doc=state.workspaces[teacher.id];
 const other=doc.data.students.find(item=>item.id!==student.student_id);
 const day=new Date(Date.now()+20*86400000).toISOString().slice(0,10);
 const farDay=new Date(Date.now()+390*86400000).toISOString().slice(0,10);
 const start=new Date(Date.now()+2*86400000).toISOString().slice(0,10);
 const {shiftDay}=await import('../lib/class-form.ts');
 const base={...doc.data.sessions[0],date:day,studentId:other.id,paid:false,paidAt:'',status:'scheduled',charge:false};
 const conflict={...base,id:crypto.randomUUID(),time:'20:00',duration:60};
 const paused={...base,id:crypto.randomUUID(),time:'21:00',duration:60,suspended:true};
 const cancelled={...base,id:crypto.randomUUID(),time:'21:00',duration:60,status:'cancelled'};
 doc.data.sessions=[conflict,paused,cancelled];
 const seriesId=crypto.randomUUID();
 doc.data.openCourses=[{id:seriesId,template:{...base,id:seriesId,date:start,time:'16:00',duration:60},weekdays:[new Date(farDay+'T12:00:00Z').getUTCDay()],generatedThrough:shiftDay(start,-1)}];
 const path='/api/classroom?student='+student.student_id;
 async function request(date,time){
  const id=crypto.randomUUID();
  const response=await call(state,path,'POST',{action:'request',id,schedule:{date,time,duration:30,type:'online',note:''}});
  assert.equal(response.status,200,await response.clone().text());
  assert.equal((await response.json()).requests.find(item=>item.id===id).conflicts,undefined);
  return id;
 }
 state.currentAccount=student.id;
 const blocked=await request(day,'20:45');
 const next=await request(day,'21:00');
 const far=await request(farDay,'16:10');
 state.currentAccount=teacher.id;
 const storedCount=doc.data.sessions.length;
 const report=await (await call(state,path)).json();
 const items=new Map(report.requests.map(item=>[item.id,item]));
 assert.deepEqual(items.get(blocked).conflicts,[{id:conflict.id,time:'20:00',duration:60,studentName:other.name}]);
 assert.deepEqual(items.get(next).conflicts,[]);
 assert.equal(items.get(far).conflicts[0].time,'16:00');
 assert.equal(doc.data.sessions.length,storedCount,'Reading the report must not add classes');
 const approve=async id=>call(state,path,'POST',{action:'approve',rate:150000,id,revision:items.get(id).events.at(-1).at});
 assert.match((await (await approve(blocked)).json()).error,/تداخل/);
 assert.match((await (await approve(far)).json()).error,/تداخل/);
 // A newly scheduled class can occupy the slot after the report was read.
 doc.data.sessions.push({...conflict,id:crypto.randomUUID(),time:'21:00'});
 assert.match((await (await approve(next)).json()).error,/تداخل/);
});

test('an alternative notifies both parties and is accepted on the same request before final scheduling',async()=>{
 const state=createState();
 const student=state.accounts.find(account=>account.role==='student');
 const teacher=state.accounts.find(account=>account.id===student.teacher_id);
 const doc=state.workspaces[teacher.id];
 const date=new Date(Date.now()+15*86400000).toISOString().slice(0,10);
 const booking={...doc.data.sessions[0],id:crypto.randomUUID(),date,time:'20:00',duration:60,status:'scheduled',paid:false,paidAt:'',pricing:undefined};
 doc.data.sessions.push(booking);
 const id=crypto.randomUUID();
 const path='/api/classroom?student='+student.student_id;
 const dayPath=path+'&proposalDate='+date;
 const schedule={date,time:'20:30',duration:45,type:'online',note:'Speaking practice'};
 state.currentAccount=student.id;
 let response=await call(state,path,'POST',{action:'request',id,schedule});
 assert.equal(response.status,200);
 let revision=(await response.json()).requests[0].events.at(-1).at;
 assert.equal((await call(state,dayPath)).status,403);
 state.currentAccount=teacher.id;
 response=await call(state,dayPath);
 assert.equal(response.status,200);
 assert.ok((await response.json()).classes.some(session=>session.id===booking.id));
 const reply={action:'reject',id,revision,reason:'بعد از کلاس قبلی وقت دارم.',proposal:{date,time:'20:30'}};
 assert.match((await (await call(state,path,'POST',reply)).json()).error,/تداخل/);
 response=await call(state,path,'POST',{...reply,proposal:{date,time:'21:00'}});
 assert.equal(response.status,200,await response.clone().text());
 revision=(await response.json()).requests[0].events.at(-1).at;
 response=await call(state,path,'POST',{...reply,revision,reason:'',proposal:{date,time:'21:30'}});
 assert.equal(response.status,200,await response.clone().text());
 state.currentAccount=student.id;
 const received=(await (await call(state,path)).json()).requests[0];
 assert.deepEqual(received.events.at(-2).proposal,{date,time:'21:00'});
 assert.deepEqual(received.events.at(-1).proposal,{date,time:'21:30'});
 assert.equal(doc.data.sessions.filter(item=>item.sourceRequestId===id).length,0);
 const updates=()=>call(state,'/api/classroom?updates=1').then(response=>response.json()).then(result=>result.updates);
 const receivedRevision=received.events.at(-1).at;
 assert.equal((await updates())[0].kind,'proposal');
 const stale=await call(state,path,'POST',{action:'acceptProposal',id,revision:'outdated'});
 assert.equal(stale.status,400);
 const seen=await call(state,path,'POST',{action:'markRequestSeen',id,revision:receivedRevision});
 assert.equal(seen.status,200);
 assert.deepEqual(await updates(),[]);
 const accept={action:'acceptProposal',id,revision:receivedRevision};
 response=await call(state,path,'POST',accept);
 assert.equal(response.status,200,await response.clone().text());
 const result=await response.json(),updated=result.requests[0];
 assert.equal(result.requests.length,1);
 assert.equal(updated.status,'pending');
 assert.equal(updated.time,'21:30');
 assert.equal(updated.duration,45);
 assert.equal(updated.events.at(-1).action,'proposalAccepted');
 assert.equal(doc.data.sessions.filter(item=>item.sourceRequestId===id).length,0);
 assert.equal((await call(state,path,'POST',accept)).status,400);
 state.currentAccount=teacher.id;
 assert.equal((await updates())[0].kind,'proposalAccepted');
 response=await call(state,path,'POST',{action:'approve',id,revision:updated.events.at(-1).at,rate:300000});
 assert.equal(response.status,200,await response.clone().text());
 assert.equal(doc.data.sessions.filter(item=>item.sourceRequestId===id).length,1);
 state.currentAccount=student.id;
 assert.equal((await updates())[0].kind,'approved');
 const final=await (await call(state,path)).json();
 assert.equal(final.requests[0].session.time,'21:30');

});

test('per-session materials retain legacy files, restrict access and support ranged playback',async()=>{
 const state=createState();
 const pupil=state.accounts.find(account=>account.role==='student');
 const {data}=state.workspaces[pupil.teacher_id];
 const session=data.sessions.find(item=>item.studentId===pupil.student_id);
 const different=data.sessions.find(item=>item.studentId!==pupil.student_id);
 const base='/api/classroom?materials=1&student='+pupil.student_id;
 const exact=base+'&session='+encodeURIComponent(session.id);
 const wrong=base+'&session='+encodeURIComponent(different.id);
 const upload=(query,name,body)=>handle(new Request('https://demo.example'+query+'&upload=1',{
  method:'POST',headers:{'Content-Type':'application/octet-stream','X-File-Name':name},body,
 }),state,blobs);
 state.currentAccount=pupil.teacher_id;
 assert.equal((await upload(base,'general.pdf','%PDF-1.7 legacy')).status,200);
 assert.equal((await upload(wrong,'audio.mp3','ID3audio')).status,404);
 const uploaded=await upload(exact,'audio.mp3','ID3audio');
 assert.equal(uploaded.status,200);
 const metadata=await uploaded.json();
 assert.equal(metadata.files[0].sessionId,session.id);
 assert.deepEqual(metadata.fileSessions,[{id:session.id,date:session.date,time:session.time}]);
 const id=metadata.files[0].id;
 assert.equal((await call(state,wrong,'POST',{action:'removeFile',id})).status,404);
 state.currentAccount=pupil.id;
 const all=await (await call(state,base)).json();
 assert.equal(all.files.length,2);
 const pdf=all.files.find(item=>item.name==='general.pdf');
 const preview=await call(state,base+'&file='+pdf.id+'&preview=1');
 assert.equal(preview.headers.get('Content-Type'),'application/pdf');
 assert.match(preview.headers.get('Content-Disposition'),/^inline/);
 assert.equal((await call(state,wrong+'&file='+id)).status,404);
 assert.deepEqual((await (await call(state,wrong)).json()).files,[]);
 const range=await handle(new Request('https://demo.example'+exact+'&file='+id,{headers:{Range:'bytes=0-2'}}),state,blobs);
 assert.equal(range.status,206);
 assert.equal(range.headers.get('Content-Range'),'bytes 0-2/8');
 assert.equal(await range.text(),'ID3');
 state.currentAccount=pupil.teacher_id;
 assert.equal((await call(state,exact,'POST',{action:'fileVisibility',id,hidden:true})).status,200);
 state.currentAccount=pupil.id;
 assert.equal((await call(state,exact+'&file='+id)).status,404);
 state.currentAccount=pupil.teacher_id;
 assert.equal((await call(state,exact,'POST',{action:'removeFile',id})).status,200);
 assert.deepEqual((await (await call(state,exact)).json()).files,[]);
});

test('teacher library shares a single stored file with multiple students and reuses older uploads',async()=>{
 const state=createState();
 const pupil=state.accounts.find(account=>account.role==='student');
 const teacher=pupil.teacher_id;
 const workspace=state.workspaces[teacher].data;
 const other=workspace.students.find(item=>item.id!==pupil.student_id);
 const second={...pupil,id:'second-demo-student',student_id:other.id};
 state.accounts.push(second);
 const session=workspace.sessions.find(item=>item.studentId===pupil.student_id);
 const library='/api/classroom?library=1';
 const base='/api/classroom?materials=1';
 const upload=(query,name,body)=>handle(new Request('https://demo.example'+query+'&upload=1',{
  method:'POST',headers:{'Content-Type':'application/octet-stream','X-File-Name':name},body,
 }),state,blobs);
 const getFile=(query,id)=>call(state,query+'&file='+id);
 const assign=(id,studentIds,sessionId)=>call(state,library,'POST',{action:'assign',ids:[id],studentIds,sessionId});
 state.currentAccount=teacher;
 const created=await (await upload(library,'shared.mp3','ID3library')).json();
 const id=created.uploadedId;
 assert.deepEqual(created.files.find(file=>file.id===id).recipients,[]);
 assert.equal((await assign(id,[other.id],session.id)).status,400);
 const both=await (await assign(id,[pupil.student_id,other.id,other.id])).json();
 const recipients=both.files.find(file=>file.id===id).recipients;
 assert.equal(recipients.length,2);
 assert.equal((await (await assign(id,[pupil.student_id,other.id])).json()).files.find(file=>file.id===id).recipients.length,2);
 const linked=await (await assign(id,[pupil.student_id],session.id)).json();
 const forSession=linked.files.find(file=>file.id===id).recipients.find(item=>item.sessionId===session.id);
 const one=recipients.find(item=>item.studentId===pupil.student_id);
 const two=recipients.find(item=>item.studentId===other.id);
 const legacy=await (await upload(base+'&student='+pupil.student_id,'old.pdf','%PDF-1.7 legacy')).json();
 const oldId=legacy.files.find(file=>file.name==='old.pdf').id;
 const oldShares=await (await assign(oldId,[other.id])).json();
 const oldForSecond=oldShares.files.find(file=>file.id===oldId).recipients.find(item=>item.studentId===other.id);
 state.currentAccount=pupil.id;
 assert.equal((await call(state,library)).status,403);
 assert.equal(await (await getFile(base,one.id)).text(),'ID3library');
 assert.equal((await getFile(base,two.id)).status,404);
 assert.equal(await (await getFile(base+'&session='+session.id,forSession.id)).text(),'ID3library');
 assert.equal(await (await getFile(base,oldId)).text(),'%PDF-1.7 legacy');
 state.currentAccount=second.id;
 assert.equal(await (await getFile(base,two.id)).text(),'ID3library');
 assert.equal(await (await getFile(base,oldForSecond.id)).text(),'%PDF-1.7 legacy');
 state.currentAccount=teacher;
 assert.equal((await call(state,base+'&student='+other.id,'POST',{action:'removeFile',id:two.id})).status,200);
 assert.equal(await (await getFile(library,id)).text(),'ID3library');
 assert.equal((await call(state,library,'POST',{action:'delete',id})).status,200);
 state.currentAccount=pupil.id;
 assert.equal((await getFile(base,one.id)).status,404);
 assert.equal((await getFile(base,forSession.id)).status,404);
});

test('student schedule and skill history include only the linked learner and public assessment data',async()=>{
 const state=createState();
 const student=state.accounts.find(account=>account.role==='student');
 const workspace=state.workspaces[student.teacher_id].data;
 state.currentAccount=student.id;
 const response=await call(state,'/api/student');
 assert.equal(response.status,200);
 const learner=await response.json();
 assert.equal(learner.calendar,'persian');
 assert.deepEqual(learner.sessions.map(session=>session.id),workspace.sessions.filter(session=>session.studentId===student.student_id).map(session=>session.id));
 assert.ok(learner.sessions.every(session=>!('note' in session)&&typeof session.billable==='boolean'));
 assert.ok(learner.assessments.length>0&&learner.assessments.every(item=>!('note' in item)));
});

test('chat reuses files, marks only the opened thread read, and allows author edits',async()=>{
 const state=createState();
 const pupil=state.accounts.find(account=>account.role==='student'),teacher=pupil.teacher_id;
 const other={...pupil,id:'second-pupil',student_id:'daniel'};
 state.accounts.push(other);
 const msg=(data)=>call(state,'/api/messages','POST',data);
 const id=crypto.randomUUID();
 state.currentAccount=pupil.id;
 assert.equal((await msg({action:'send',id,text:'سلام استاد'})).status,201);
 assert.equal((await msg({action:'send',id:crypto.randomUUID(),text:'پیام دوم'})).status,201);
 state.currentAccount=other.id;
 assert.equal((await msg({action:'send',id:crypto.randomUUID(),text:'سلام از دنیل'})).status,201);
 state.currentAccount=teacher;
 assert.deepEqual(await (await call(state,'/api/messages?unread=1')).json(),{messages:3,threads:2});
 assert.equal((await msg({action:'edit',id,studentId:'elena',text:'ویرایش غیرمجاز'})).status,404);
 const thread=await (await call(state,'/api/messages?studentId=elena')).json();
 assert.equal((await msg({action:'read',studentId:'elena',throughId:thread.messages.at(-1).id})).status,200);
 assert.deepEqual(await (await call(state,'/api/messages?unread=1')).json(),{messages:1,threads:1});
 const uploaded=await handle(new Request('https://demo.example/api/classroom?library=1&upload=1',{
  method:'POST',headers:{'X-File-Name':'practice.mp3','Content-Type':'application/octet-stream'},body:'ID3chat-test',
 }),state,blobs);
 const {uploadedId}=await uploaded.json();
 assert.ok(uploadedId);
 const sent={action:'send',id:crypto.randomUUID(),studentId:'elena',libraryIds:[uploadedId]};
 assert.equal((await msg(sent)).status,201);
 assert.equal((await msg(sent)).status,200);
 const snapshot=await (await call(state,'/api/messages?studentId=elena')).json();
 assert.equal(snapshot.messages.filter(message=>message.id===sent.id).length,1);
 state.currentAccount=pupil.id;
 assert.equal((await msg({action:'edit',id,text:'سلام استاد ۲.'})).status,200);
 const mine=await (await call(state,'/api/messages')).json();
 assert.ok(mine.messages.find(message=>message.id===id).editedAt);
 assert.equal(mine.messages.find(message=>message.id===id).text,'سلام استاد ۲.');
 const attachment=mine.messages.find(message=>message.id===sent.id).attachments[0];
 assert.equal(attachment.name,'practice.mp3');
 assert.equal(await (await call(state,'/api/classroom?file='+attachment.id)).text(),'ID3chat-test');
 state.currentAccount=other.id;
 assert.equal((await call(state,'/api/classroom?file='+attachment.id)).status,404);
 state.currentAccount=teacher;
 assert.equal((await call(state,'/api/classroom?student=elena','POST',{action:'fileVisibility',id:attachment.id,hidden:true})).status,200);
 state.currentAccount=pupil.id;
 const hidden=await (await call(state,'/api/messages')).json();
 assert.deepEqual(hidden.messages.find(message=>message.id===sent.id).attachments,[]);
});

test('library folders preserve shared pointers and stay scoped to their own teacher',async()=>{
 const state=createState(),teacher='sample-sara',other='sample-arman',student='demo-student';
 const url='/api/classroom?library=1';
 const post=body=>call(state,url,'POST',body);
 const root=crypto.randomUUID(),child=crypto.randomUUID(),foreign=crypto.randomUUID();
 state.currentAccount=teacher;
 assert.equal((await post({action:'createFolder',id:root,parentId:null,name:'درس‌ها'})).status,200);
 assert.equal((await post({action:'createFolder',id:child,parentId:root,name:'آزمون‌ها'})).status,200);
 assert.equal((await post({action:'moveFolder',id:root,parentId:child})).status,400);
 const uploaded=await handle(new Request('https://demo.example'+url+'&upload=1&folder='+child,{
  method:'POST',headers:{'X-File-Name':'guide.pdf','Content-Type':'application/octet-stream'},body:'%PDF-1.5 library',
 }),state,blobs);
 assert.equal(uploaded.status,200);
 const file=(await uploaded.json()).uploadedId;
 const shared=await (await post({action:'assign',ids:[file],studentIds:['elena']})).json();
 const recipient=shared.files.find(item=>item.id===file).recipients[0];
 state.currentAccount=other;
 assert.equal((await post({action:'createFolder',id:foreign,parentId:null,name:'Other folder'})).status,200);
 assert.equal((await call(state,url+'&file='+file)).status,404);
 assert.equal((await post({action:'moveFiles',ids:[file],folderId:foreign})).status,400);
 state.currentAccount=teacher;
 assert.equal((await post({action:'moveFiles',ids:[file],folderId:foreign})).status,400);
 const renamed=await (await post({action:'renameFile',id:file,name:'مرور جلسه'})).json();
 assert.equal(renamed.files.find(item=>item.id===file).name,'مرور جلسه.pdf');
 assert.equal((await post({action:'moveFiles',ids:[file],folderId:root})).status,200);
 const removed=await (await post({action:'deleteFolder',id:root})).json();
 assert.equal(removed.folders.find(item=>item.id===child).parentId,undefined);
 assert.equal(removed.files.find(item=>item.id===file).folderId,undefined);
 state.currentAccount=student;
 assert.equal((await post({action:'createFolder',id:crypto.randomUUID(),parentId:null,name:'پوشه'})).status,403);
 assert.equal((await call(state,'/api/workspace?ownerId='+teacher)).status,403);
 assert.equal((await (await call(state,'/api/classroom?materials=1')).json()).files.find(item=>item.id===recipient.id).name,'مرور جلسه.pdf');
 assert.equal(await (await call(state,'/api/classroom?file='+recipient.id)).text(),'%PDF-1.5 library');
});

test('weekly extra class rates control dates, show the quoted fee and keep it through confirmation',async()=>{
 const state=createState();
 const student=state.accounts.find(account=>account.role==='student');
 const teacher=state.accounts.find(account=>account.id===student.teacher_id);
 const date=new Date(Date.now()+15*86400000).toISOString().slice(0,10);
 const alternate=new Date(Date.now()+16*86400000).toISOString().slice(0,10);
 const weekday=date=>new Date(date+'T12:00:00Z').getUTCDay();
 const days=Array.from({length:7},()=>({online:null,'in-person':null}));
 days[weekday(date)]={online:175000,'in-person':250000};
 days[weekday(alternate)]={online:200000,'in-person':null};
 const schedule={date,time:'20:30',duration:60,type:'online',note:''};
 const id=crypto.randomUUID(),path='/api/classroom?student='+student.student_id;
 const fee=rate=>({rate,currency:'TOMAN'});
 state.currentAccount=teacher.id;
 const initial=await (await call(state,'/api/workspace')).json();
 const data={...initial.data,extraClassPricing:{currency:'TOMAN',days}};
 assert.equal((await call(state,'/api/workspace','PUT',{data,version:initial.version})).status,200);
 state.currentAccount=student.id;
 const request=(schedule,quote)=>call(state,path,'POST',{action:'request',id,schedule,quote});
 const report=await (await call(state,path)).json();
 assert.deepEqual(report.extraClassPricing.days,days);
 assert.equal((await request({...schedule,date:alternate,type:'in-person'},fee(250000))).status,400);
 assert.equal((await request(schedule,fee(150000))).status,400);
 let response=await request(schedule,fee(175000));
 assert.equal(response.status,200,await response.clone().text());
 let row=(await response.json()).requests.find(request=>request.id===id);
 assert.deepEqual(row.quote,fee(175000));
 state.currentAccount=teacher.id;
 response=await call(state,path,'POST',{action:'reject',reason:'',id,revision:row.events.at(-1).at,proposal:{date:alternate,time:'21:00'}});
 assert.equal(response.status,200,await response.clone().text());
 row=(await response.json()).requests.find(request=>request.id===id);
 assert.deepEqual(row.events.at(-1).quote,fee(200000));
 const latest=await (await call(state,'/api/workspace')).json();
 days[weekday(alternate)].online=350000;
 assert.equal((await call(state,'/api/workspace','PUT',{data:{...latest.data,extraClassPricing:{currency:'TOMAN',days}},version:latest.version})).status,200);
 state.currentAccount=student.id;
 response=await call(state,path,'POST',{action:'acceptProposal',id,revision:row.events.at(-1).at});
 assert.equal(response.status,200,await response.clone().text());
 row=(await response.json()).requests.find(request=>request.id===id);
 assert.deepEqual(row.quote,fee(200000));
 state.currentAccount=teacher.id;
 response=await call(state,path,'POST',{action:'approve',id,revision:row.events.at(-1).at,rate:999999});
 assert.equal(response.status,200,await response.clone().text());
 assert.equal((await response.json()).requests.find(request=>request.id===id).session.rate,200000);
});

test('extra class quotes use the selected weekday and format currency independently',async()=>{
 const state=createState(),student=state.accounts.find(account=>account.role==='student');
 const teacher=state.accounts.find(account=>account.id===student.teacher_id);
 const date=new Date(Date.now()+15*86400000).toISOString().slice(0,10);
 const alternate=new Date(Date.now()+16*86400000).toISOString().slice(0,10);
 const weekday=value=>new Date(value+'T12:00:00Z').getUTCDay();
 const toman={rate:250000,currency:'TOMAN'},usd={rate:24.5,currency:'USD'};
 const days=Array.from({length:7},()=>({online:null,'in-person':null}));
 days[weekday(date)]={online:usd,'in-person':toman};
 days[weekday(alternate)]={online:toman,'in-person':null};
 state.currentAccount=teacher.id;
 const workspace=await (await call(state,'/api/workspace')).json();
 const saved=await call(state,'/api/workspace','PUT',{data:{...workspace.data,extraClassPricing:{days}},version:workspace.version});
 assert.equal(saved.status,200,await saved.clone().text());
 state.currentAccount=student.id;
 const path='/api/classroom?student='+student.student_id;
 const id=crypto.randomUUID();
 const schedule={date,time:'20:30',duration:60,type:'online',note:''};
 const request=quote=>call(state,path,'POST',{action:'request',id,schedule,quote});
 assert.equal((await request(toman)).status,400);
 const requested=await request(usd);
 assert.equal(requested.status,200,await requested.clone().text());
 let row=(await requested.json()).requests.find(r=>r.id===id);
 assert.deepEqual(row.quote,usd);
 state.currentAccount=teacher.id;
 const suggested=await call(state,path,'POST',{action:'reject',reason:'',id,revision:row.events.at(-1).at,proposal:{date:alternate,time:'21:00'}});
 assert.equal(suggested.status,200,await suggested.clone().text());
 row=(await suggested.json()).requests.find(r=>r.id===id);
 assert.deepEqual(row.events.at(-1).quote,toman);
});

test('student profiles verify both existing channels before updating contact details and notifying administration',async()=>{
 const state=createState(),path='/api/student/profile',value='updated-learner@example.com';
 const student=state.accounts.find(account=>account.role==='student');
 assert.equal((await call(state,path)).status,403);
 state.currentAccount=student.id;
 const before=await (await call(state,path)).json();
 assert.equal(before.email,student.email);
 const request=await call(state,path,'POST',{action:'request',field:'email',value});
 const {challenge,demo}=await request.json();
 assert.ok(demo&&challenge);
 const verify={action:'verify',challenge,emailCode:'123456',phoneCode:'654321'};
 assert.equal((await call(state,path,'POST',{...verify,phoneCode:'000000'})).status,400);
 assert.equal((await (await call(state,path)).json()).email,before.email);
 assert.equal((await call(state,path,'POST',verify)).status,200);
 assert.equal((await (await call(state,path)).json()).email,value);
 assert.equal((await call(state,path,'POST',verify)).status,400);
 state.currentAccount='demo-admin';
 const notices=(await (await call(state,'/api/admin/overview')).json()).contactChanges;
 assert.equal(notices.length,1);assert.equal(notices[0].field,'email');
 assert.equal('value' in notices[0],false);
 assert.equal((await call(state,path)).status,403);
});

test('a scheduled class needs a reason and uses a twelve-hour deadline on the server',async()=>{
 const state=createState(),student=state.accounts.find(account=>account.role==='student');
 const data=state.workspaces[student.teacher_id].data;
 const template=data.sessions.find(session=>session.studentId===student.student_id);
 const slot=hours=>{
  const [date,time]=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran',dateStyle:'short',timeStyle:'short'}).format(new Date(Date.now()+hours*3600000)).split(' ');
  return {...template,id:crypto.randomUUID(),date,time,status:'scheduled',paid:false,paidAt:''};
 };
 const near=slot(8),later=slot(40),path='/api/classroom';
 data.sessions.push(near,later);
 state.currentAccount=student.id;
 const cancel=(id,reason)=>call(state,path,'POST',{action:'cancelScheduledClass',id,reason});
 assert.equal((await cancel(later.id,'  ')).status,400);
 const refused=await cancel(near.id,'Schedule conflict');
 assert.equal(refused.status,400);assert.match((await refused.json()).error,/۱۲ ساعت/);
 assert.equal((await cancel(later.id,'Schedule conflict')).status,200);
 const classes=(await (await call(state,'/api/student')).json()).sessions;
 assert.equal(classes.find(item=>item.id===later.id).cancellationNote,'Schedule conflict');
 assert.equal(classes.find(item=>item.id===later.id).status,'cancelled');
});

test('saved teaching languages govern public availability and preserve previously defined class options',async()=>{
 const state=createState();
 state.currentAccount='sample-sara';
 const path='/api/studio/profile';
 const {sampleTeachers}=await import('../lib/catalogue.ts');
 state.teachers[0]=structuredClone(sampleTeachers[0]);
 const initial=(await (await call(state,'/api/studio')).json()).profile;
 const languages=['fr','en'];
 let response=await call(state,path,'PATCH',{version:initial.version,teachingLanguages:languages});
 assert.equal(response.status,200,await response.clone().text());
 const {version}=await response.json();
 const published=async()=>(await (await call(state,'/api/catalogue')).json()).teachers.find(teacher=>teacher.id===initial.id);
 let card=await published();
 assert.deepEqual(card.languages,languages);
 assert.deepEqual([...new Set(card.offers.map(offer=>offer.language))],['en']);
 const kept=card.offers;
 const fee={id:'fr-online-demo',language:'fr',format:'online',rate:300000,duration:60,currency:'TOMAN'};
 const studio=(await (await call(state,'/api/studio')).json()).profile;
 response=await call(state,path,'PUT',{version,profile:{...studio,languages,offers:[...kept,fee]}});
 assert.equal(response.status,200,await response.clone().text());
 const saved=await response.json();
 assert.equal((await published()).offers.some(offer=>offer.id===fee.id),true);
 response=await call(state,path,'PATCH',{version:saved.version,teachingLanguages:['fr']});
 assert.equal(response.status,200,await response.clone().text());
 card=await published();
 assert.deepEqual(card.languages,['fr']);
 assert.deepEqual(card.offers.map(offer=>offer.id),[fee.id]);
 const own=(await (await call(state,'/api/studio')).json()).profile;
 assert.deepEqual(own.offers.filter(offer=>offer.language==='en'),kept);
 assert.equal((await call(state,path,'PATCH',{version:saved.version,teachingLanguages:['en']})).status,409);
});

test('admin directory separates account status and finance from private conversations',async()=>{
 const state=createState(),teacherId='sample-sara';
 state.currentAccount='demo-admin';
 const path='/api/admin/finance?ownerId='+teacherId;
 const {teachers:[before]}=await (await call(state,path)).json();
 assert.ok(before.students.some(student=>student.level&&student.gender&&student.rate>0));
 const update={ownerId:teacherId,percent:27.5,version:before.policy.version,students:before.policy.students,sessions:before.policy.sessions};
 assert.equal((await call(state,'/api/admin/finance','PUT',update)).status,200);
 const {teachers:[after]}=await (await call(state,path)).json();
 assert.equal(after.policy.percent,27.5);
 assert.deepEqual(after.sessions.filter(session=>session.paid),before.sessions.filter(session=>session.paid));
 const {workspace}=await (await call(state,'/api/admin/teachers?id='+teacherId)).json();
 assert.deepEqual(workspace.data.messages,[]);
 assert.equal(workspace.data.classRequests,undefined);
 for(const path of ['/api/messages?teacherId=sample-sara&studentId=elena','/api/messages?unread=1','/api/classroom?owner=sample-sara&library=1']){
  assert.equal((await call(state,path)).status,403,path);
 }
 for(const [action,active] of [['deactivate',0],['activate',1]]){
  assert.equal((await call(state,'/api/admin/accounts','PATCH',{id:teacherId,action})).status,200);
  const {teachers}=await (await call(state,'/api/admin/teachers')).json();
  assert.equal(teachers.find(teacher=>teacher.id===teacherId).active,active);
 }
});

test('every supported teaching language has a locally published flag',async()=>{
 const {languageCodes,languageFlagCountries}=await import('../lib/teaching-languages.ts');
 assert.equal(languageFlagCountries.en,'us');
 for(const language of languageCodes){
  const country=languageFlagCountries[language];
  const asset=await readFile(new URL('./dist/language-flags/'+country+'.svg',import.meta.url),'utf8');
  assert.match(asset,/<svg\b/,language);
 }
});


test('a booking keeps the selected English variety and rejects a different variety for the same offer',async()=>{
 const state=createState(),teacher=state.teachers[0];
 const offer=teacher.offers.find(offer=>offer.language==='en-GB');
 state.currentAccount='demo-student';
 const data={id:crypto.randomUUID(),kind:'class',teacherId:teacher.id,teacherVersion:teacher.version,offerId:offer.id,
  schedule:{date:shiftDay(today(),2),time:'18:00',duration:offer.duration},language:'en-GB',format:offer.format,name:'Sample Learner',email:'learner@example.com',phone:'+989121234567',message:'British English for work.'};
 assert.equal((await call(state,'/api/requests','POST',{...data,language:'en-US'})).status,400);
 const response=await call(state,'/api/requests','POST',data);
 assert.equal(response.status,200);
 assert.ok((await response.json()).reference);
 state.currentAccount='demo-admin';
 const {requests:[saved]}=await (await call(state,'/api/admin/requests')).json();
 assert.equal(saved.language,'en-GB');
 assert.equal(saved.rate,offer.rate);
});

test('the administrator sees learner profiles with and without linked login accounts',async()=>{
 const state=createState();
 state.currentAccount='demo-admin';
 const {teachers}=await (await call(state,'/api/admin/finance?view=roster')).json();
 const teacher=teachers.find(item=>item.id==='sample-sara');
 const account=state.accounts.find(item=>item.id==='demo-student');
 const linked=teacher.students.find(student=>student.id===account.student_id);
 assert.equal(linked.accountId,account.id);
 assert.equal(linked.email,account.email);
 assert.equal(linked.phone,account.phone);
 assert.ok(linked.skills&&linked.since);
 assert.ok(teacher.students.some(student=>!student.accountId));
 assert.equal(teacher.sessions.length,0);
 const withoutAccount=teachers.find(item=>item.id!==teacher.id).students.find(student=>student.id===account.student_id);
 assert.equal(withoutAccount.accountId,undefined);
});

test('country contact input normalizes numbers and checks local lengths',async()=>{
 const {internationalPhone,inferPhoneCountry,contactEmailValid}=await import('../lib/country-contact.ts');
 assert.equal(inferPhoneCountry(''),'IR');
 assert.equal(inferPhoneCountry('+12025550123'),'US');
 assert.equal(inferPhoneCountry('+12684601234'),'AG');
 assert.equal(internationalPhone('۰۹۱۲ ۳۴۵ ۶۷۸۹','IR'),'+989123456789');
 assert.equal(internationalPhone('07700 900123','GB'),'+447700900123');
 assert.equal(internationalPhone('07700','GB'),'');
 assert.equal(contactEmailValid('missing@'),false);
 assert.equal(contactEmailValid('learner@example.com'),true);
});


test('dial code search matches Persian and English country names and localized digits',async()=>{
 const {matchesPhoneCountry}=await import('../lib/country-contact.ts');
 const iran=['ایران','Iran'];
 const britain=['بریتانیا','United Kingdom'];
 for(const query of ['Iran','ايران','98','+۹۸','٠٠٩٨','۹۸'])assert(matchesPhoneCountry('IR',iran,query),query);
 assert(matchesPhoneCountry('GB',britain,'kingdom'));
 assert(matchesPhoneCountry('GB',britain,'44'));
 assert(!matchesPhoneCountry('IR',iran,'44'));
 assert(!matchesPhoneCountry('GB',britain,'Germany'));
});

test('learner signup, admin referral and teacher scheduling preserve authenticated contact and prevent overlaps',async()=>{
 const state=createState(),teacher=state.teachers[0],offer=teacher.offers[0];
 const schedule={date:shiftDay(today(),3),time:'18:00',duration:90},id=crypto.randomUUID();
 const booking={id,kind:'class',teacherId:teacher.id,teacherVersion:teacher.version,offerId:offer.id,language:offer.language,format:offer.format,
  schedule,name:'Changed Name',email:'changed@example.com',phone:'+989111111111',message:'I would like conversation practice.'};
 assert.equal((await call(state,'/api/requests','POST',booking)).status,403);
 const signup=await call(state,'/api/auth/signup','POST',{username:'first-learner',name:'First Learner',email:'first@example.com',phone:'+989121234567',password:'Autumn mist in the mountains',captchaCode:'123456'});
 assert.equal(signup.status,201,await signup.clone().text());
 const learner=state.currentAccount;
 assert.equal((await call(state,'/api/student')).status,404);
 assert.equal((await call(state,'/api/requests','POST',booking)).status,200);
 const secondTeacher=state.teachers[1],secondOffer=classOffers(secondTeacher)[0],secondId=crypto.randomUUID();
 const secondBooking={...booking,id:secondId,teacherId:secondTeacher.id,teacherVersion:secondTeacher.version,
  offerId:secondOffer.id,language:secondOffer.language,format:secondOffer.format};
 assert.notEqual(secondBooking.language,booking.language);
 assert.equal((await call(state,'/api/requests','POST',secondBooking)).status,200);
 state.currentAccount='demo-admin';
 const overview=await (await call(state,'/api/admin/overview')).json();
 assert.equal(overview.newLearners[0].id,learner);
 assert.ok(overview.newLearners[0].at);
 const saved=(await (await call(state,'/api/admin/requests')).json()).requests.find(item=>item.id===id);
 assert.equal(saved.name,'First Learner');
 assert.equal(saved.email,'first@example.com');
 assert.equal(saved.rate,offer.rate*1.5);
 assert.equal((await call(state,'/api/admin/requests','PUT',{id,version:1,action:'forward',commissionPercent:25})).status,200);
 const workspace=state.workspaces[teacher.id].data;
 workspace.sessions.push({...workspace.sessions[0],id:crypto.randomUUID(),...schedule,status:'scheduled',paid:false,paidAt:''});
 state.currentAccount=teacher.id;
 const referral=(await (await call(state,'/api/referrals')).json()).requests[0];
 assert.equal(referral.conflicts.length,1);
 assert.equal((await call(state,'/api/referrals','POST',{id,version:2})).status,409);
 assert.equal((await call(state,'/api/referrals','PUT',{id,version:2,action:'propose',slot:schedule})).status,409);
 const slot={...schedule,time:'20:00'};
 assert.equal((await call(state,'/api/referrals','PUT',{id,version:2,action:'propose',slot,note:'**This time is available.**'})).status,200);
 assert.equal((await call(state,'/api/referrals','POST',{id,version:3})).status,409);
 state.currentAccount='demo-student';
 assert.deepEqual((await (await call(state,'/api/student/booking-requests')).json()).requests,[]);
 state.currentAccount=learner;
 assert.equal((await (await call(state,'/api/student/booking-requests')).json()).requests[0].proposalNote,'**This time is available.**');
 assert.equal((await call(state,'/api/student/booking-requests','PUT',{id,version:3,accept:true})).status,200);
 state.currentAccount=teacher.id;
 const final=await call(state,'/api/referrals','POST',{id,version:4});
 assert.equal(final.status,201);
 const {studentId}=await final.json();
 assert.equal(workspace.sessions.find(session=>session.studentId===studentId).commissionPercent,25);
 state.currentAccount=learner;
 assert.ok((await (await call(state,'/api/student')).json()).sessions.some(session=>session.time===slot.time));
 state.currentAccount='demo-admin';
 for(const [index,status] of ['reviewing','closed','reviewing'].entries()){
  const updated=await call(state,'/api/admin/requests','PUT',{id:secondId,version:index+1,action:'save',status});
  assert.equal(updated.status,200);
 }
 const forwarded=await call(state,'/api/admin/requests','PUT',{id:secondId,version:4,action:'forward',commissionPercent:25});
 assert.equal(forwarded.status,200);
 state.currentAccount=secondTeacher.id;
 const otherReferral=(await (await call(state,'/api/referrals')).json()).requests.find(item=>item.id===secondId);
 assert.equal(otherReferral?.learnerLinkedElsewhere,true);
 assert.equal((await call(state,'/api/referrals','POST',{id:secondId,version:5})).status,409);
 assert.equal(state.accounts.find(account=>account.id===learner).teacher_id,teacher.id);
 state.currentAccount=learner;


 const {nextBookingDate,weekdayOf}=await import('../lib/booking-request.ts');
 const weeklyId=crypto.randomUUID(),weekdays=[6,3],time='21:45';
 const first=nextBookingDate(today(),weekdays,time);
 const weekly={date:first,time,duration:offer.duration,weekdays};
 assert(weekdays.includes(weekdayOf(first)));
 assert.equal((await call(state,'/api/requests','POST',{...booking,id:weeklyId,schedule:weekly})).status,200);
 state.currentAccount='demo-admin';
 assert.equal((await call(state,'/api/admin/requests','PUT',{id:weeklyId,version:1,action:'forward',commissionPercent:22})).status,200);
 state.currentAccount=teacher.id;
 const later=shiftDay(first,7);
 const conflictId=crypto.randomUUID();
 workspace.sessions.push({...workspace.sessions[0],id:conflictId,date:later,time,duration:offer.duration,status:'scheduled',paid:false,paidAt:''});
 const referredWeekly=(await (await call(state,'/api/referrals')).json()).requests.find(item=>item.id===weeklyId);
 assert.deepEqual(referredWeekly.schedule.weekdays,weekdays);
 assert(referredWeekly.conflicts.some(item=>item.date===later));
 assert.equal((await call(state,'/api/referrals','POST',{id:weeklyId,version:2})).status,409);
 workspace.sessions=workspace.sessions.filter(item=>item.id!==conflictId);
 const renewed=await call(state,'/api/referrals','POST',{id:weeklyId,version:2});
 assert.equal(renewed.status,201,await renewed.clone().text());
 assert.equal((await renewed.json()).studentId,studentId);
 const plan=workspace.openCourses.find(item=>item.template.sourceRequestId===weeklyId);
 assert.deepEqual(plan.weekdays,weekdays);
 assert(workspace.sessions.filter(item=>item.seriesId===plan.id).length>2);
 assert(workspace.sessions.filter(item=>item.seriesId===plan.id).every(item=>weekdays.includes(weekdayOf(item.date))&&item.commissionPercent===22));
});

test('teacher classroom activity combines updates, counts, and the workspace version',async()=>{
 const state=createState();
 state.currentAccount='sample-sara';
 const read=async path=>(await call(state,path)).json();
 const counts=await read('/api/classroom?pending=1&referrals=1');
 const updates=await read('/api/classroom?updates=1');
 const workspace=await read('/api/workspace');
 assert.deepEqual(await read('/api/classroom?pending=1&referrals=1&updates=1'),{
  ...counts,...updates,version:workspace.version,
 });
 state.currentAccount='demo-admin';
 assert.equal((await call(state,'/api/classroom?pending=1&referrals=1&updates=1')).status,403);
});

test('review demo enforces shared class eligibility, moderation, edit locks and visibility',async()=>{
 const s=createState(),url='/api/teacher-reviews',teacher='sample-sara',marker='review-rich-v1\n**A student review for moderation**';
 const list=async query=>(await (await call(s,url+query)).json()).reviews;
 const send=command=>call(s,url,'POST',command);
 const published=await list('?teacher='+teacher);
 let visitorCount=published.length;
 assert.deepEqual(new Set(published.map(row=>row.course.ongoing)),new Set([true,false]));
 assert.equal((await send({action:'create',teacherId:teacher,body:marker,rating:3.1})).status,403);
 s.currentAccount='demo-student';
 for(const prior of await list('?mode=student')){
  if(prior.teacherId===teacher){
   assert.equal((await send({action:'delete',id:prior.id,revision:prior.revision})).status,200);
   if(prior.status==='approved'&&prior.active)visitorCount--;
  }
 }
 const {courses}=await (await call(s,url+'?mode=student&teacher='+teacher)).json();
 assert.ok(courses.length);
 assert.equal((await send({action:'create',teacherId:'sample-arman',body:marker,rating:3.1})).status,403);
 assert.equal((await send({action:'create',teacherId:teacher,body:marker,rating:3.1})).status,201);
 assert.equal((await send({action:'create',teacherId:teacher,body:marker,rating:3.2})).status,409);
 let pending=(await list('?mode=student')).find(item=>item.body===marker);
 assert.equal((await send({action:'edit',id:pending.id,revision:pending.revision,body:marker,rating:4.2})).status,200);
 pending=(await list('?mode=student')).find(item=>item.body===marker);
 assert.equal(pending.edited,true);
 assert.equal(pending.status,'pending');
 s.currentAccount=teacher;
 assert.ok(!(await list('?mode=teacher')).some(item=>item.body===marker));
 assert.equal((await list('?teacher='+teacher)).length,visitorCount);
 s.currentAccount='demo-admin';
 let row=(await list('?mode=admin')).find(item=>item.body===marker);
 const command=(action,extra={})=>send({action,id:row.id,revision:row.revision,...extra});
 assert.equal((await command('moderate',{target:'review',approve:true})).status,200);
 s.currentAccount=teacher;
 row=(await list('?mode=teacher')).find(item=>item.body===marker);
 assert.equal((await command('reply',{body:'review-rich-v1\n*Thanks for the feedback.*'})).status,200);
 assert.equal((await list('?teacher='+teacher)).find(item=>item.id===row.id).reply,undefined);
 s.currentAccount='demo-admin';
 row=(await list('?mode=admin')).find(item=>item.id===row.id);
 assert.equal((await command('moderate',{target:'reply',approve:true})).status,200);
 assert.equal((await list('?teacher='+teacher)).find(item=>item.id===row.id).reply,'review-rich-v1\n*Thanks for the feedback.*');
 s.currentAccount='demo-student';
 row=(await list('?mode=student')).find(item=>item.id===row.id);
 assert.equal(row.replyLocked,true);
 assert.equal((await command('edit',{body:'Edited after reply.',rating:5})).status,403);
 s.currentAccount=teacher;
 row=(await list('?mode=teacher')).find(item=>item.id===row.id);
 assert.equal((await command('editReply',{body:'Thank you for sharing your experience.'})).status,200);
 assert.equal((await list('?teacher='+teacher)).find(item=>item.id===row.id).reply,undefined);
 row=(await list('?mode=teacher')).find(item=>item.id===row.id);
 assert.equal(row.replyEdited,true);
 assert.equal(row.replyStatus,'pending');
 assert.equal((await command('deleteReply')).status,200);
 s.currentAccount='demo-student';
 row=(await list('?mode=student')).find(item=>item.id===row.id);
 assert.equal(row.replyLocked,true);
 assert.equal((await command('edit',{body:'Edited after deletion.',rating:5})).status,403);
 assert.equal((await command('toggle',{active:false})).status,200);
 row=(await list('?mode=student')).find(item=>item.id===row.id);
 assert.equal(row.active,false);
 assert.equal((await command('delete')).status,200);
 assert.ok(!(await list('?mode=student')).some(item=>item.id===row.id));
});

test('all sample teachers have varied reviews derived from their roster and the demo panels are populated',async()=>{
 const state=createState(),url='/api/teacher-reviews';
 const list=async query=>(await (await call(state,url+query)).json()).reviews;
 for(const teacher of state.teachers.filter(item=>item.sample&&item.published)){
  const reviews=await list('?teacher='+teacher.id);
  const roster=state.workspaces[teacher.id].data.students;
  assert.equal(reviews.length,3,teacher.id);
  assert.deepEqual(new Set(reviews.map(row=>row.course.ongoing)),new Set([true,false]));
  assert.ok(reviews.every(row=>roster.some(student=>student.name===row.studentName)));
  assert.ok(reviews.every(row=>row.photo?.startsWith('/images/avatar-')));
  assert.equal(reviews.filter(row=>row.reply).length,1);
 }
 const ratings=(await (await call(state,url+'?ratings=1')).json()).ratings;
 assert.equal(ratings.length,3);
 assert.equal(new Set(ratings.map(row=>row.rating)).size,3);
 state.currentAccount='demo-admin';
 const queue=await list('?mode=admin');
 assert.equal(new Set(queue.filter(row=>row.status==='pending').map(row=>row.teacherId)).size,3);
 assert.equal(queue.filter(row=>row.replyStatus==='pending').length,3);
 state.currentAccount='demo-student';
 const dashboard=(await (await call(state,url+'?mode=student')).json());
 assert.ok(dashboard.reviews.some(row=>row.active&&row.status==='approved'));
 assert.equal(dashboard.reviews.length,1);
 assert.equal(dashboard.reviews[0].replyLocked,false);
 assert.equal(dashboard.courses.length,0);
 const first=dashboard.reviews.find(row=>row.active&&row.status==='approved');
 await call(state,url,'POST',{action:'delete',id:first.id,revision:first.revision});
 assert.ok(!(await list('?mode=student')).some(row=>row.id===first.id));
 const afterDelete=await (await call(state,url+'?mode=student')).json();
 assert.equal(afterDelete.courses.length,1);
});

test('single-session prices use the configured duration or an explicit manual base',async()=>{
 const state=createState(),student=state.accounts.find(account=>account.role==='student');
 const date=shiftDay(today(),18),later=shiftDay(date,1),weekday=new Date(date+'T12:00:00Z').getUTCDay();
 const path='/api/classroom?student='+student.student_id;
 const base={rate:600000,currency:'TOMAN',baseDuration:60};
 const days=Array.from({length:7},()=>({online:null,'in-person':null}));
 state.currentAccount=student.teacher_id;
 let workspace=await (await call(state,'/api/workspace')).json();
 const template=workspace.data.sessions[0];
 const manual={...template,id:crypto.randomUUID(),date:later,time:'20:00',duration:45,rate:450000,
  pricing:{version:2,source:'extra',baseRate:600000,baseDuration:60,currency:'TOMAN'}};
 assert.equal((await call(state,'/api/workspace','PUT',{data:{...workspace.data,sessions:[...workspace.data.sessions,manual]},version:workspace.version})).status,200);
 workspace=await (await call(state,'/api/workspace')).json();
 assert.equal(workspace.data.sessions.find(session=>session.id===manual.id).rate,450000);
 state.currentAccount=student.id;
 const manualId=crypto.randomUUID();
 const manualRequest=await call(state,path,'POST',{action:'request',id:manualId,schedule:{date:later,time:'22:00',duration:90,type:'online',note:''}});
 assert.equal(manualRequest.status,200,await manualRequest.clone().text());
 let row=(await manualRequest.json()).requests.find(request=>request.id===manualId);
 state.currentAccount=student.teacher_id;
 const approved=await call(state,path,'POST',{action:'approve',id:manualId,rate:600000,baseDuration:60,revision:row.events.at(-1).at});
 assert.equal(approved.status,200,await approved.clone().text());
 assert.equal((await approved.json()).requests.find(request=>request.id===manualId).session.rate,900000);
 workspace=await (await call(state,'/api/workspace')).json();
 days[weekday].online=base;
 days[(weekday+1)%7].online={...base,rate:800000};
 assert.equal((await call(state,'/api/workspace','PUT',{data:{...workspace.data,extraClassPricing:{days}},version:workspace.version})).status,200);
 state.currentAccount=student.id;
 const quotedId=crypto.randomUUID(),schedule={date,time:'20:00',duration:45,type:'online',note:''};
 const request=rate=>call(state,path,'POST',{action:'request',id:quotedId,schedule,quote:{rate,currency:'TOMAN'}});
 assert.equal((await request(600000)).status,400);
 const quoted=await request(450000);
 assert.equal(quoted.status,200,await quoted.clone().text());
 row=(await quoted.json()).requests.find(request=>request.id===quotedId);
 assert.deepEqual(row.quote,{rate:450000,currency:'TOMAN',basis:base});
 state.currentAccount=student.teacher_id;
 const proposal=await call(state,path,'POST',{action:'reject',id:quotedId,reason:'',revision:row.events.at(-1).at,proposal:{date:later,time:'19:00'}});
 assert.equal(proposal.status,200,await proposal.clone().text());
 assert.equal((await proposal.json()).requests.find(request=>request.id===quotedId).events.at(-1).quote.rate,600000);
});

test('a learner can submit two attempts and receive feedback on their own lesson',async()=>{
 const state=createState(),student=state.accounts.find(a=>a.id==='demo-student');
 const sessions=state.workspaces[student.teacher_id].data.sessions;
 const session=sessions.find(s=>s.studentId===student.student_id&&s.status!=='cancelled');
 const url='/api/lessons?session='+session.id;
 const plan={goal:'Explain a route',skill:'speaking',practice:'Record directions',resource:'',venue:'',summary:'Directions',due:'',feedback:''};
 state.currentAccount=student.teacher_id;
 assert.equal((await call(state,url,'PUT',{plan,revision:0,template:true})).status,200);
 assert.equal((await call(state,url,'PUT',{plan,revision:0})).status,409);
 state.currentAccount=student.id;
 assert.equal((await call(state,'/api/lessons?session='+sessions.find(s=>s.studentId!==student.student_id).id)).status,404);
 assert.equal((await call(state,url,'PUT',{plan,revision:1})).status,405);
 const submit=async token=>{
  const form=new FormData();form.set('attempt',token);form.set('text','Turn left.');form.set('file',new File(['audio'],'sample.mp3',{type:'audio/mpeg'}));
  return handle(new Request('https://demo.example'+url,{method:'POST',body:form}),state,blobs);
 };
 const token=crypto.randomUUID();assert.equal((await submit(token)).status,200);
 assert.equal((await(await submit(token)).json()).attempts.length,1);
 assert.equal(await(await call(state,url+'&file='+token)).text(),'audio');
 state.currentAccount=student.teacher_id;
 const reviewed=await(await call(state,url,'PUT',{plan:{...plan,feedback:'Clear instructions'},revision:2})).json();
 assert.equal(reviewed.reviewedAttempts,1);assert.equal(reviewed.templates[0].goal,plan.goal);
 state.currentAccount=student.id;
 const second=await(await submit(crypto.randomUUID())).json();
 assert.equal(second.attempts.length,2);assert.deepEqual(second.templates,[]);
 assert.equal(second.plan.feedback,'Clear instructions');assert.equal(second.reviewedAttempts,1);
 const dashboard=await(await call(state,'/api/student?overview=1')).json();
 assert.ok(dashboard.sessions.length<=1);assert.deepEqual(dashboard.assessments,[]);
});

test('published availability only returns a future slot that fits the class and current timetable',async()=>{
 const state=createState();state.currentAccount='sample-sara';
 const slot={date:shiftDay(today(),10),time:'05:00',duration:60};
 assert.equal((await call(state,'/api/availability','POST',{action:'add',slot})).status,200);
 state.currentAccount=null;
 const query='/api/availability?teacher=sample-sara&duration=';
 assert.equal((await(await call(state,query+'45')).json()).next.time,slot.time);
 assert.equal((await(await call(state,query+'90')).json()).next,null);
 assert.equal((await call(state,'/api/availability','POST',{action:'remove',slot})).status,403);
 const w=state.workspaces['sample-sara'].data;w.sessions.push({...w.sessions[0],...slot,status:'scheduled'});
 assert.equal((await(await call(state,query+'45')).json()).next,null);
});

test('formatted chat messages survive sending and editing across roles',async()=>{
 const state=createState();
 const student=state.accounts.find(a=>a.id==='demo-student');
 const id=crypto.randomUUID(),path='/api/messages?studentId='+student.student_id;
 state.currentAccount=student.teacher_id;
 const text='chat-rich-v1\n**جلسهٔ امروز** 😊';
 assert.equal((await call(state,path,'POST',{action:'send',id,text})).status,201);
 assert.equal((await call(state,path,'POST',{action:'edit',id,text:'chat-rich-v1\n![x](https://example.com/x.png)'})).status,400);
 const updated='chat-rich-v1\n*تمرین*\n\n- مرور\n- مکالمه';
 assert.equal((await call(state,path,'POST',{action:'edit',id,text:updated})).status,200);
 state.currentAccount=student.id;
 const thread=await(await call(state,'/api/messages')).json();
 assert.equal(thread.messages.find(item=>item.id===id).text,updated);
});
