import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {sampleWorkspace} from '../lib/model.ts';
import {shiftDay} from '../lib/class-form.ts';
import {tehranDay} from '../lib/session-policy.ts';

test('private materials, ranged playback and the request lifecycle honor classroom permissions',async()=>{
 const files=(await readdir('dist/server',{recursive:true})).filter(p=>p.endsWith('.js')&&p!=='index.js');
 const origin='https://mahela-classroom.lahzehtv.chatgpt.site';
 const mf=new Miniflare(convertV4MiniflareOptions({workers:[{name:'app',modules:[{type:'ESModule',path:'dist/server/index.js'},...files.map(p=>({type:'ESModule',path:'dist/server/'+p}))],compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],serviceBindings:{ASSETS:()=>new Response(null,{status:404})}}]}));
 try{
  const db=await mf.getD1Database('DB');
  for(const f of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')).sort()){
   for(const sql of (await readFile('drizzle/'+f,'utf8')).split('--> statement-breakpoint'))if(sql.trim())await db.exec(sql.replaceAll('\n',' '));
  }
  const today=tehranDay(),future=shiftDay(today,2),workspace=sampleWorkspace(today);
  workspace.demo=false;
  await db.prepare('INSERT INTO teacher_workspaces VALUES(?,?,1,?)').bind('teacher-a',JSON.stringify(workspace),new Date().toISOString()).run();
  for(const [id,student] of [['one','elena'],['two','daniel']]){
   const token='c'.repeat(63)+(id==='one'?'1':'2');
   await db.prepare("INSERT INTO classer_accounts(id,username,name,email,role,password_hash,active,must_change,teacher_id,student_id,created_at) VALUES(?,?,?,?,'student','unused',1,0,'teacher-a',?,?)").bind(id,id,id,id+'@example.com',student,new Date().toISOString()).run();
   await db.prepare('INSERT INTO classer_sessions(token,account_id,epoch,expires) VALUES (?,?,0,?)').bind(createHash('sha256').update(token).digest('hex'),id,Date.now()+3600000).run();
  }
  const call=(role,path,options={})=>{
   const headers={Origin:origin,...(role==='teacher'?{'oai-authenticated-user-id':'teacher-a'}:role==='admin'?{'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'lahzetv@gmail.com'}:{Cookie:'__Host-classer_session='+'c'.repeat(63)+(role==='one'?'1':'2')}),...options.headers};
   return mf.dispatchFetch(origin+path,{...options,headers});
  };
  const teacher='/api/classroom?student=elena',learner='/api/classroom?',admin='/api/classroom?owner=teacher-a&student=elena';
  const action=(role,path,data,method='POST')=>call(role,path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const upload=(name,body,session='')=>call('teacher',teacher+'&upload=1'+(session?'&session='+encodeURIComponent(session):''),{method:'POST',headers:{'X-File-Name':name,'Content-Type':'application/octet-stream','Content-Length':String(body.length)},body});
  assert.equal((await upload('run.exe','MZ')).status,415);
  assert.equal((await upload('wrong.pdf','<html>')).status,415);
  const session=workspace.sessions.find(item=>item.studentId==='elena');
  const different=workspace.sessions.find(item=>item.studentId!=='elena');
  assert.equal((await upload('audio.mp3','ID3example audio',different.id)).status,404);
  const added=await upload('audio.mp3','ID3example audio',session.id);
  assert.equal(added.status,200,await added.clone().text());
  const material=(await added.json()).files[0];
  assert.equal(material.sessionId,session.id);
  const file=material.id;
  const listing=await (await call('one',learner+'&materials=1&session='+encodeURIComponent(session.id))).json();
  assert.deepEqual(listing.fileSessions,[{id:session.id,date:session.date,time:session.time}]);
  assert.deepEqual(listing.files.map(item=>item.id),[file]);
  assert.equal((await call('one',learner+'&file='+file+'&session='+encodeURIComponent(different.id))).status,404);
  assert.equal((await action('teacher',teacher+'&session='+encodeURIComponent(different.id),{action:'removeFile',id:file})).status,404);
  const filePath=learner+'&file='+file;
  assert.equal((await call('two',filePath)).status,404);
  const range=await call('one',filePath,{headers:{Range:'bytes=0-2'}});
  assert.equal(range.status,206,await range.clone().text());
  assert.equal(await range.text(),'ID3');
  const download=await call('one',filePath+'&download=1');
  assert.match(download.headers.get('Content-Disposition'),/^attachment/);
  const library='/api/classroom?library=1';
  const folderId=crypto.randomUUID(),childId=crypto.randomUUID();
  assert.equal((await action('one',library,{action:'createFolder',id:folderId,parentId:null,name:'Student folder'})).status,403);
  const created=await action('teacher',library,{action:'createFolder',id:folderId,parentId:null,name:'Exercises'});
  assert.equal(created.status,200,await created.clone().text());
  assert.equal((await action('teacher',library,{action:'createFolder',id:childId,parentId:folderId,name:'Week 1'})).status,200);
  assert.equal((await action('teacher',library,{action:'moveFolder',id:folderId,parentId:childId})).status,400);
  assert.equal((await action('teacher',library,{action:'renameFolder',id:folderId,name:'Speaking'})).status,200);
  const blob='ID3one object';
  const libraryUpload=await call('teacher',library+'&upload=1&folder='+childId,{method:'POST',headers:{
   'X-File-Name':'shared.mp3','Content-Type':'application/octet-stream','Content-Length':String(blob.length),
  },body:blob});
  assert.equal(libraryUpload.status,200,await libraryUpload.clone().text());
  const libraryId=(await libraryUpload.json()).uploadedId;
  assert.equal((await call('one',library)).status,403);
  const send=await action('teacher',library,{action:'assign',ids:[libraryId],studentIds:['elena','daniel']});
  assert.equal(send.status,200,await send.clone().text());
  const shares=(await send.json()).files.find(entry=>entry.id===libraryId).recipients;
  const elenaFile=shares.find(entry=>entry.studentId==='elena').id;
  const danielFile=shares.find(entry=>entry.studentId==='daniel').id;
  assert.equal(await (await call('one',learner+'&file='+elenaFile)).text(),blob);
  assert.equal(await (await call('two',learner+'&file='+danielFile)).text(),blob);
  assert.equal((await call('two',learner+'&file='+elenaFile)).status,404);
  const renamed=await action('teacher',library,{action:'renameFile',id:libraryId,name:'Listening'});
  assert.equal(renamed.status,200,await renamed.clone().text());
  assert.equal((await action('teacher',library,{action:'moveFiles',ids:[libraryId],folderId:folderId})).status,200);
  const removedFolder=await action('teacher',library,{action:'deleteFolder',id:folderId});
  assert.equal(removedFolder.status,200,await removedFolder.clone().text());
  const report=await removedFolder.json();
  assert.equal(report.files.find(item=>item.id===libraryId).folderId,undefined);
  assert.equal(report.folders.find(item=>item.id===childId).parentId,undefined);
  const afterMove=await call('two',learner+'&file='+danielFile+'&download=1');
  assert.match(afterMove.headers.get('Content-Disposition'),/Listening\.mp3/);
  assert.equal(await afterMove.text(),blob);

  const bucket=await mf.getR2Bucket('BUCKET');
  assert.equal((await bucket.list({prefix:'class-library/teacher-a/'})).objects.length,1);
  assert.equal((await action('teacher',teacher,{action:'removeFile',id:elenaFile})).status,200);
  assert.equal(await (await call('two',learner+'&file='+danielFile)).text(),blob);
  assert.equal((await action('teacher',library,{action:'delete',id:libraryId})).status,200);
  assert.equal((await bucket.list({prefix:'class-library/teacher-a/'})).objects.length,0);
  assert.equal((await call('two',learner+'&file='+danielFile)).status,404);
  const maxBytes=50*1024*1024;
  const large=new Uint8Array(maxBytes);
  large.set(new TextEncoder().encode('%PDF-1.7'));
  const largeResponse=await upload('workbook.pdf',large);
  assert.equal(largeResponse.status,200,await largeResponse.clone().text());
  const largeFile=(await largeResponse.json()).files.find(entry=>entry.name==='workbook.pdf');
  assert.equal(largeFile.size,maxBytes);
  const recentRange=await call('one',learner+'&file='+largeFile.id+'&download=1',{headers:{Range:'bytes=-5'}});
  assert.equal(recentRange.status,206);
  assert.equal((await recentRange.arrayBuffer()).byteLength,5);
  assert.equal((await upload('oversized.pdf',new Uint8Array(maxBytes+1))).status,413);
  assert.equal((await action('admin','/api/classroom/settings',{feature:'files',enabled:false},'PATCH')).status,200);
  assert.equal((await call('one',filePath)).status,404);
  assert.equal((await upload('audio.mp3','ID3example audio')).status,403);
  assert.equal((await action('admin',admin,{action:'removeFile',id:file})).status,200);

  const id=crypto.randomUUID();
  const schedule={date:future,time:'16:00',duration:60,type:'online',note:'Extra practice'};
  let response=await action('one',learner,{action:'request',id,schedule});
  assert.equal(response.status,200,await response.clone().text());
  let revision=(await response.json()).requests[0].events.at(-1).at;
  response=await action('teacher',teacher,{action:'approve',id,revision,rate:300000});
  assert.equal(response.status,400,await response.clone().text());
  response=await action('teacher',teacher,{action:'reject',id,revision,reason:'Try 12:00.'});
  assert.equal(response.status,200,await response.clone().text());
  response=await action('one',learner,{action:'request',id,schedule:{...schedule,time:'12:00'}});
  assert.equal(response.status,200,await response.clone().text());
  assert.equal((await action('teacher',teacher,{action:'approve',id,revision,rate:300000})).status,400);
  revision=(await response.json()).requests[0].events.at(-1).at;
  response=await action('teacher',teacher,{action:'approve',id,revision,rate:300000});
  assert.equal(response.status,200,await response.clone().text());
  const request=(await response.json()).requests[0];
  assert.deepEqual(request.events.map(row=>row.action),['requested','rejected','resubmitted','approved']);
  assert.equal(request.events[1].note,'Try 12:00.');
  const saved=await (await call('teacher','/api/workspace')).json();
  assert.equal(saved.data.sessions.find(row=>row.sourceRequestId===id).rate,300000);
  assert.equal((await action('teacher',teacher,{action:'approve',id,revision,rate:300000})).status,400);
  const newId=crypto.randomUUID();
  assert.equal((await action('admin','/api/classroom/settings',{feature:'requests',enabled:false},'PATCH')).status,200);
  assert.equal((await action('one',learner,{action:'request',id:newId,schedule})).status,403);
  assert.equal((await action('admin','/api/classroom/settings',{feature:'requests',enabled:true},'PATCH')).status,200);
  assert.equal((await action('one',learner,{action:'request',id:newId,schedule})).status,200);
  const cancelled=await action('one',learner,{action:'cancel',id:newId});
  assert.equal(cancelled.status,200);
  assert.equal((await cancelled.json()).requests.find(row=>row.id===newId).status,'cancelled');

  assert.equal((await action('admin','/api/classroom/settings',{feature:'availability',enabled:false},'PATCH')).status,200);
  const document=await (await call('teacher','/api/workspace')).json();
  document.data.students[0].suspended=true;
  assert.equal((await action('teacher','/api/workspace',document,'PUT')).status,403);
 }finally{await mf.dispose()}
});
