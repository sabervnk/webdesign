import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {registerHooks} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,extname} from 'node:path';
import {createHash,randomBytes} from 'node:crypto';

const root=fileURLToPath(new URL('../',import.meta.url));
const origin='https://classer.example';
const stubs={
 '@/db/storage':"export const database=()=>globalThis.__contactFixture.db; export const bucket=()=>({head:async()=>null})",
 '@platform/recovery-config':"export const getStudentContactDelivery=()=>globalThis.__contactFixture.config",
 '@/lib/server/access':`export const json=(body,status=200)=>Response.json(body,{status});
 export const validOrigin=r=>r.headers.get('origin')===${JSON.stringify(origin)};
 export const payload=r=>r.json();`,
};
const hooks=registerHooks({resolve(specifier,context,nextResolve){
 if(stubs[specifier])return {url:'data:text/javascript,'+encodeURIComponent(stubs[specifier]),shortCircuit:true};
 if(specifier.startsWith('@/'))return nextResolve(pathToFileURL(resolve(root,specifier.slice(2)+'.ts')).href,context);
 if(specifier.startsWith('.')&&!extname(specifier)&&context.parentURL?.startsWith('file:'))return nextResolve(new URL(specifier+'.ts',context.parentURL).href,context);
 return nextResolve(specifier,context);
}});
const {GET,POST}=await import('../app/api/student/profile/route.ts');
const {studentCanCancelSession,sessionEndTimestamp}=await import('../lib/session-policy.ts');

test('student cancellation closes immediately after the twelve-hour boundary',()=>{
 const session={date:'2026-12-31',time:'20:30',duration:60,status:'scheduled',paid:false};
 const start=sessionEndTimestamp(session)-session.duration*60_000;
 assert.equal(studentCanCancelSession(session,start-12*3_600_000),true);
 assert.equal(studentCanCancelSession(session,start-12*3_600_000+1),false);
 assert.equal(studentCanCancelSession({...session,paid:true},start-14*3_600_000),false);
});

test('contact change requires both old channels, is session-bound and creates one admin event',async t=>{
 const sqlite=new DatabaseSync(':memory:');
 t.after(()=>{sqlite.close();delete globalThis.__contactFixture;hooks.deregister()});
 for(const f of ['0003_natural_mathemanic.sql','0009_messages_captcha.sql','0015_student_contact_changes.sql']){
  sqlite.exec((await readFile(resolve(root,'drizzle',f),'utf8')).replaceAll('--> statement-breakpoint',''));
 }
 sqlite.exec("ALTER TABLE classer_accounts ADD COLUMN phone TEXT NOT NULL DEFAULT ''");
 const db={prepare(query){
  let values=[];
  const stmt={bind(...args){values=args;return stmt},run(){return {meta:{changes:Number(sqlite.prepare(query).run(...values).changes)}}},
   first(){return sqlite.prepare(query).get(...values)??null}};
  return stmt;
 },async batch(stmts){
  sqlite.exec('BEGIN');
  try{const results=stmts.map(stmt=>stmt.run());sqlite.exec('COMMIT');return results}
  catch(error){sqlite.exec('ROLLBACK');throw error}
 }};
 const config={email:{apiKey:'fixture-token',from:'auth@example.com',secret:'fixture-secret-for-only-one-integration-test'},apiKey:'fixture-sms-key',template:'classer-contact'};
 globalThis.__contactFixture={db,config};
 const stamp=new Date().toISOString(),expires=Date.now()+600000;
 const account=sqlite.prepare("INSERT INTO classer_accounts(id,username,name,email,role,password_hash,must_change,created_at,phone) VALUES(?,?,?,?,?, 'unused',0,?,?)");
 account.run('student','user','Student','old@example.com','student',stamp,'+989121234567');
 account.run('teacher','teacher','Teacher','teacher@example.com','teacher',stamp,'+989121234568');
 const session=sqlite.prepare('INSERT INTO classer_sessions VALUES(?,?,0,?)');
 function login(id){
  const token=randomBytes(32).toString('hex');
  session.run(createHash('sha256').update(token).digest('hex'),id,expires);
  return '__Host-classer_session='+token;
 }
 const cookie=login('student'),otherSession=login('student'),teacherCookie=login('teacher');
 const send=(body,auth=cookie)=>POST(new Request(origin+'/api/student/profile',{method:'POST',headers:{
  Origin:origin,Cookie:auth,'Content-Type':'application/json'},body:JSON.stringify(body)}));
 const deliveries=[];
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  if(url==='https://api.resend.com/emails'){
   const mail=JSON.parse(options.body);
   deliveries.push({email:mail.to[0],code:mail.text.match(/: (\d{6})/)[1]});
   return Response.json({id:'mail-receipt'});
  }
  assert.match(url,/\/verify\/lookup\.json$/);
  deliveries.push({phone:options.body.get('receptor'),code:options.body.get('token')});
  return Response.json({return:{status:200}});
 });
 const command={action:'request',field:'email',value:'new@example.com'};
 assert.equal((await send(command,teacherCookie)).status,403);
 const request=await send(command);
 assert.equal(request.status,200,await request.clone().text());
 const {challenge}=await request.json();
 assert.equal(deliveries[0].email,'old@example.com');
 assert.equal(deliveries[1].phone,'09121234567');
 const codes={action:'verify',challenge,emailCode:deliveries[0].code,phoneCode:deliveries[1].code};
 assert.equal((await send(codes,otherSession)).status,400);
 assert.equal((await send({...codes,phoneCode:codes.phoneCode==='123456'?'654321':'123456'})).status,400);
 const verified=await send(codes);
 assert.equal(verified.status,200,await verified.clone().text());
 assert.equal((await verified.json()).email,command.value);
 assert.match(verified.headers.get('set-cookie'),/__Host-classer_session=/);
 assert.equal((await GET(new Request(origin,{headers:{Cookie:cookie}}))).status,403);
 assert.equal((await send(codes,verified.headers.get('set-cookie').split(';')[0])).status,400);
 const events=sqlite.prepare('SELECT field,value,email_digest,phone_digest FROM classer_student_contact_changes WHERE completed_at IS NOT NULL').all();
 assert.equal(events.length,1);assert.deepEqual({...events[0]},{field:'email',value:'',email_digest:'',phone_digest:''});
});
