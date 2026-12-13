import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import test from 'node:test';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {sampleWorkspace} from '../lib/model.ts';
import {reviewCourses,reviewSummary,reviewCommand} from '../lib/teacher-reviews.ts';

test('reviews use completed class records and follow the course lifecycle',()=>{
 const w=sampleWorkspace('2026-11-10'),student=w.students[0];
 const first={...w.sessions[0],id:'held',studentId:student.id,seriesId:'course',status:'held',date:'2026-11-10',duration:45,type:'online'};
 w.sessions=[first,{...first,id:'next',status:'scheduled',date:'2026-11-20'},{...first,id:'cancel',status:'cancelled',duration:90}];
 const [active]=reviewCourses(w,student,'2026-11-12');
 assert.equal(active.ongoing,true);
 assert.equal(active.minutes,45);
 w.sessions[1]={...w.sessions[1],courseEnded:true,status:'held',type:'in-person'};
 const [ended]=reviewCourses(w,student,'2026-11-21');
 assert.equal(ended.format,'mixed');
 assert.equal(ended.minutes,90);
 assert.equal(ended.ongoing,false);
 w.sessions.push({...first,id:'second-course',seriesId:'second',date:'2026-11-22'});
 assert.equal(reviewSummary(w,student,'2026-11-23').sessions,3);
});

test('reviews accept two thousand characters of plain Persian text and tenths',()=>{
 const input={action:'create',teacherId:'teacher',rating:3.1,body:'ی'.repeat(2000)};
 assert.equal(reviewCommand.safeParse(input).success,true);
 assert.equal(reviewCommand.safeParse({...input,body:'ی'.repeat(2001)}).success,false);
 assert.equal(reviewCommand.safeParse({...input,body:'متن **پررنگ**'}).success,false);
});

test('live review API enforces class ownership and moderation through the complete lifecycle',async()=>{
 const files=(await readdir('dist/server',{recursive:true})).filter(p=>p.endsWith('.js')&&p!=='index.js');
 const mf=new Miniflare(convertV4MiniflareOptions({workers:[{name:'app',modules:[{type:'ESModule',path:'dist/server/index.js'},
  ...files.map(p=>({type:'ESModule',path:'dist/server/'+p}))],compatibilityDate:'2026-05-15',
  compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],serviceBindings:{ASSETS:()=>new Response(null,{status:404})}}]}));
 try{
  const db=await mf.getD1Database('DB');
  for(const file of (await readdir('drizzle')).filter(file=>file.endsWith('.sql')).sort()){
   for(const sql of (await readFile('drizzle/'+file,'utf8')).split('--> statement-breakpoint')){
    if(sql.trim())await db.exec(sql.replace(/\n/g,' '));
   }
  }
  const origin='https://mahela-classroom.lahzehtv.chatgpt.site';
  const records=sampleWorkspace('2026-11-10');
  records.demo=false;
  const learner=records.students[0],id='lesson-review-fixture';
  records.sessions=[{...records.sessions[0],id,studentId:learner.id,status:'held',seriesId:id}];
  const time=new Date().toISOString();
  await db.prepare('INSERT INTO teacher_workspaces VALUES(?,?,1,?)').bind('teacher-a',JSON.stringify(records),time).run();
  for(const owner of ['teacher-a','teacher-b']){
   await db.prepare('INSERT INTO teacher_public_profiles VALUES(?,?,?,1,1,?)').bind('profile-'+owner,owner,JSON.stringify({name:owner}),time).run();
  }
  const student=async(account,owner)=>{
   const token=randomBytes(32).toString('hex');
   await db.prepare(`INSERT INTO classer_accounts(id,username,name,email,role,password_hash,active,must_change,teacher_id,student_id,created_at)
    VALUES (?,?,?,?,'student','fixture',1,0,?,?,?)`).bind(account,account,account,account+'@example.com',owner,learner.id,time).run();
   await db.prepare('INSERT INTO classer_sessions VALUES (?,?,0,?)').bind(createHash('sha256').update(token).digest('hex'),account,Date.now()+3600000).run();
   return {cookie:'__Host-classer_session='+token};
  };
  const linked=await student('review-author','teacher-a'),other=await student('review-other','teacher-b');
  const teacher={'oai-authenticated-user-id':'teacher-a','oai-authenticated-user-email':'teacher@example.com'};
  const admin={'oai-authenticated-user-id':'review-moderator','oai-authenticated-user-email':'lahzetv@gmail.com'};
  const get=async(query,headers={})=>{
   const result=await mf.dispatchFetch(origin+'/api/teacher-reviews'+query,{headers});
   assert.equal(result.status,200,await result.clone().text());
   return result.json();
  };
  const post=(headers,body)=>mf.dispatchFetch(origin+'/api/teacher-reviews',{method:'POST',
   headers:{...headers,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const create={action:'create',teacherId:'profile-teacher-a',rating:3.1,body:'My review for this teacher.'};
  assert.equal((await post(other,create)).status,403);
  assert.equal((await post(linked,{...create,rating:3.15})).status,400);
  assert.equal((await post(linked,{...create,body:'a'.repeat(2001)})).status,400);
  assert.equal((await post(linked,create)).status,201);
  assert.equal((await post(linked,create)).status,409);
  assert.equal((await get('?mode=teacher',teacher)).reviews.length,0);
  assert.equal((await get('?teacher=profile-teacher-a')).reviews.length,0);
  let row=(await get('?mode=admin',admin)).reviews[0];
  const send=(identity,action,fields={})=>post(identity,{action,id:row.id,revision:row.revision,...fields});
  assert.equal((await send(admin,'moderate',{target:'review',approve:true})).status,200);
  assert.equal((await get('?ratings=1')).ratings[0].rating,3.1);
  row=(await get('?mode=teacher',teacher)).reviews[0];
  assert.equal((await send(teacher,'reply',{body:'A moderated reply.'})).status,200);
  assert.equal((await get('?teacher=profile-teacher-a')).reviews[0].reply,undefined);
  row=(await get('?mode=admin',admin)).reviews[0];
  assert.equal((await send(admin,'moderate',{target:'reply',approve:true})).status,200);
  assert.equal((await get('?teacher=profile-teacher-a')).reviews[0].reply,'A moderated reply.');
  row=(await get('?mode=student',linked)).reviews[0];
  assert.equal((await send(other,'toggle',{active:false})).status,409);
  assert.equal((await send(linked,'toggle',{active:false})).status,200);
  assert.equal((await get('?ratings=1')).ratings.length,0);
  row=(await get('?mode=student',linked)).reviews[0];
  assert.equal((await send(linked,'toggle',{active:true})).status,200);
  row=(await get('?mode=student',linked)).reviews[0];
  assert.equal(row.replyLocked,true);
  assert.equal((await send(linked,'edit',{rating:4,body:'Edit after reply.'})).status,409);
  row=(await get('?mode=teacher',teacher)).reviews[0];
  assert.equal((await send(teacher,'editReply',{body:'An edited reply.'})).status,200);
  assert.equal((await get('?teacher=profile-teacher-a')).reviews[0].reply,undefined);
  row=(await get('?mode=teacher',teacher)).reviews[0];
  assert.equal(row.replyEdited,true);
  assert.equal(row.replyStatus,'pending');
  assert.equal((await send(teacher,'deleteReply')).status,200);
  row=(await get('?mode=student',linked)).reviews[0];
  assert.equal(row.replyLocked,true);
  assert.equal((await send(linked,'edit',{rating:3,body:'Edit after deletion.'})).status,409);
  assert.equal((await send(linked,'delete')).status,200);
  assert.equal((await get('?mode=student',linked)).reviews.length,0);
 }finally{await mf.dispose()}
});
