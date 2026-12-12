import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {test} from 'node:test';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {authCaptcha} from './fixtures/captcha.mjs';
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
