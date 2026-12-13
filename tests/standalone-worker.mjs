import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {test} from 'node:test';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {authCaptcha} from './fixtures/captcha.mjs';
import {sampleWorkspace} from '../lib/model.ts';
import {hashPassword} from '../lib/server/password.ts';

const durableObject = {className:'ClasserFiles',useSQLite:true};
const origin='https://classer-staging.fixture.workers.dev';
const ownerId='fixture-local-owner';

test('standalone Worker uses local accounts and checks the configured origin',async()=>{
 const modules=(await readdir('dist/server',{recursive:true})).filter(path=>path.endsWith('.js'));
 const mf=new Miniflare(convertV4MiniflareOptions({workers:[{
  name:'app',modules:[...['index.js',...modules.filter(path=>path!=='index.js')].map(path=>({type:'ESModule',path:'dist/server/'+path}))],
  compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],
  bindings:{CLASSER_ORIGIN:origin,CLASSER_OWNER_ID:ownerId},
  d1Databases:['DB'],durableObjects:{CLASSER_FILES:durableObject},serviceBindings:{ASSETS:()=>new Response(null,{status:404})}
 }]}));
 try{
  const db=await mf.getD1Database('DB');
  for(const file of (await readdir('drizzle')).filter(path=>path.endsWith('.sql')).sort()){
   for(const sql of (await readFile('drizzle/'+file,'utf8')).split('--> statement-breakpoint')){
    if(sql.trim())await db.exec(sql.replace(/\n/g,' '));
   }
  }
  const password=randomBytes(24).toString('base64url');
  const hash=await hashPassword(password);
  for(const [id,username] of [[ownerId,'stage-owner'],['fixture-local-admin','stage-admin']]){
   await db.prepare(`INSERT INTO classer_accounts(id,username,name,email,phone,role,password_hash,active,must_change,created_at)
     VALUES(?,?,?,?,?,'admin',?,1,0,?)`).bind(id,username,username,username+'@example.com','',hash,new Date().toISOString()).run();
  }
  const signin=await mf.dispatchFetch(origin+'/signin');
  assert.equal(signin.status,200);
  assert.doesNotMatch(await signin.text(),/signin-with-chatgpt/);
  const response=await mf.dispatchFetch(origin+'/api/admin/overview',{
   headers:{'oai-authenticated-user-id':'upstream-fixture','oai-authenticated-user-email':'fixture@example.com'}
  });
  assert.equal(response.status,403);
  const endpoint='/api/auth/login';
  for(const [username,superAdmin] of [['stage-owner',true],['stage-admin',false]]){
   const {body,headers}=await authCaptcha(db,endpoint,{username,password},{});
   const request={method:'POST',headers:{...headers,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)};
   const rejected=await mf.dispatchFetch('https://other.example'+endpoint,request);
   assert.equal(rejected.status,403);
   const login=await mf.dispatchFetch(origin+endpoint,request);
   assert.equal(login.status,200);
   const cookie=login.headers.get('set-cookie')?.split(';')[0];
   assert(cookie);
   const overview=await mf.dispatchFetch(origin+'/api/admin/overview',{headers:{cookie}});
   assert.equal(overview.status,200);
   assert.equal((await overview.json()).superAdmin,superAdmin);
  }

  const now=new Date(Date.now()-60_000);
  const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const [date,time]=clock.format(now).split(' ');
  const workspace=sampleWorkspace(date);
  const [learner,other]=workspace.students;
  const session={...workspace.sessions[0],id:'fixture-online',date,time,duration:60,studentId:learner.id,type:'online',status:'scheduled'};
  workspace.demo=false;
  workspace.sessions=[session];
  const teacher='fixture-teacher';
  const writeWorkspace=()=>db.prepare('INSERT INTO teacher_workspaces(owner_id,data,version,updated_at) VALUES(?,?,1,?) ON CONFLICT(owner_id) DO UPDATE SET data=excluded.data')
   .bind(teacher,JSON.stringify(workspace),now.toISOString()).run();
  await writeWorkspace();
  async function loginCookie(id,role,studentId=null){
   await db.prepare('INSERT INTO classer_accounts(id,username,name,email,role,password_hash,active,must_change,teacher_id,student_id,created_at) VALUES(?,?,?,?,?,?,1,0,?,?,?)')
    .bind(id,id,id,id+'@example.com',role,hash,studentId?teacher:null,studentId,now.toISOString()).run();
   const token=randomBytes(32).toString('hex');
   await db.prepare('INSERT INTO classer_sessions VALUES(?,?,0,?)').bind(createHash('sha256').update(token).digest('hex'),id,Date.now()+3600_000).run();
   return '__Host-classer_session='+token;
  }
  const teacherCookie=await loginCookie(teacher,'teacher');
  const learnerCookie=await loginCookie('fixture-learner','student',learner.id);
  const otherCookie=await loginCookie('fixture-other','student',other.id);
  const online=origin+'/api/classroom/online?session='+session.id;
  const defaults=origin+'/api/classroom/online?student='+learner.id;
  const get=(cookie,address=online)=>mf.dispatchFetch(address,{headers:cookie?{cookie}:{}});
  const put=(cookie,body,address=online,requestOrigin=origin)=>mf.dispatchFetch(address,{method:'PUT',headers:{cookie,Origin:requestOrigin,'Content-Type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await get()).status,403);
  assert.equal((await get(learnerCookie,defaults)).status,403);
  assert.equal((await put(learnerCookie,{url:'abc-defg-hij'})).status,403);
  assert.equal((await put(teacherCookie,{url:'abc-defg-hij'},online,'https://other.example')).status,403);
  assert.equal((await put(teacherCookie,{url:'https://meet.google.com.example/abc-defg-hij'})).status,400);
  assert.equal((await put(teacherCookie,{url:'aaa-bbbb-ccc'},defaults)).status,200);
  const defaultUrl='https://meet.google.com/aaa-bbbb-ccc',customUrl='https://meet.google.com/abc-defg-hij';
  assert.deepEqual(await (await get(learnerCookie)).json(),{url:defaultUrl});
  assert.equal((await get(otherCookie)).status,404);
  assert.equal((await put(teacherCookie,{mode:'session',url:customUrl+'?authuser=1'})).status,200);
  const meeting=await get(learnerCookie);
  assert.match(meeting.headers.get('cache-control'),/no-store/);
  assert.deepEqual(await meeting.json(),{url:customUrl});
  const dashboard=()=>mf.dispatchFetch(origin+'/api/student',{headers:{cookie:learnerCookie}});
  assert.equal((await (await dashboard()).json()).sessions[0].meetUrl,customUrl);
  assert.deepEqual(await (await put(teacherCookie,{mode:'default'})).json(),{defaultUrl,sessionUrl:customUrl,mode:'default',url:defaultUrl});
  assert.equal((await (await dashboard()).json()).sessions[0].meetUrl,defaultUrl);
  assert.equal((await (await put(teacherCookie,{mode:'session'})).json()).url,customUrl);
  session.date='2099-01-01';
  await writeWorkspace();
  assert.deepEqual(await (await get(learnerCookie)).json(),{url:customUrl});
  const isolated=await mf.dispatchFetch(origin+'/api/student',{headers:{cookie:otherCookie}});
  assert.doesNotMatch(await isolated.text(),/meet\.google\.com/);
  session.status='cancelled';
  await writeWorkspace();
  assert.equal((await get(learnerCookie)).status,404);
  assert.equal((await (await dashboard()).json()).sessions[0].meetUrl,null);

  const namespace=await mf.getDurableObjectNamespace('CLASSER_FILES');
  const file=namespace.get(namespace.idFromName('fixture/test.bin'));
  const url='https://classer-files.internal/';
  const data=new Uint8Array(1024*1024+128).map((_,index)=>index%251);
  assert.equal((await file.fetch(url,{method:'PUT',body:data})).status,204);
  const partial=await file.fetch(url+'?offset=1048500&length=180');
  assert.deepEqual(new Uint8Array(await partial.arrayBuffer()),data.slice(1048500,1048680));
  assert.equal((await file.fetch(url+'?offset=9999999&length=1')).status,416);
  const firstDownload=await file.fetch(url);
  assert.equal((await file.fetch(url,{method:'HEAD'})).headers.get('content-length'),String(data.length));
  const updated=new Uint8Array([1,2,3]);
  await file.fetch(url,{method:'PUT',body:updated});
  assert.deepEqual(new Uint8Array(await firstDownload.arrayBuffer()),data);
  assert.deepEqual(new Uint8Array(await (await file.fetch(url)).arrayBuffer()),updated);
  assert.equal((await file.fetch(url,{method:'DELETE'})).status,204);
  assert.equal((await file.fetch(url)).status,404);
 }finally{
  await mf.dispose();
 }
});
