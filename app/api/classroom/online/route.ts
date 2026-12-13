import {database} from '@/db/storage';
import {classIsPaused} from '@/lib/class-suspension';
import type {Workspace} from '@/lib/model';
import {normalizeMeetLink,onlineClassAvailable,onlineClassInProgress} from '@/lib/online-class';
import {identity,json,payload,validOrigin} from '@/lib/server/access';
import {RequestError,requestFailure} from '@/lib/server/http';

export const dynamic='force-dynamic';

async function context(request:Request){
 const actor=await identity(request);
 if(!actor||actor.mustChange||actor.role==='admin')throw new RequestError('دسترسی ندارید. / Access denied.',403);
 const id=new URL(request.url).searchParams.get('session');
 if(!id||id.length>128)throw new RequestError('جلسه معتبر نیست. / Invalid session.',400);
 const db=database();
 const link=actor.role==='student'?await db.prepare("SELECT teacher_id,student_id FROM classer_accounts WHERE id=? AND active=1 AND role='student'").bind(actor.id).first<{teacher_id:string;student_id:string}>():null;
 const owner=actor.role==='teacher'?actor.id:link?.teacher_id;
 const record=owner?await db.prepare('SELECT data FROM teacher_workspaces WHERE owner_id=?').bind(owner).first<{data:string}>():null;
 const workspace:Workspace|undefined=record?JSON.parse(record.data):undefined;
 const session=workspace?.sessions.find(item=>item.id===id);
 const student=workspace?.students.find(item=>item.id===session?.studentId);
 if(!owner||!session||!student||workspace?.demo||actor.role==='student'&&link?.student_id!==student.id||!onlineClassAvailable(session)||classIsPaused(session,student)){
  throw new RequestError('جلسه در دسترس نیست. / Session unavailable.',404);
 }
 return {actor,db,owner,session};
}

export async function GET(request:Request){
 try{
  const {actor,db,owner,session}=await context(request);
  if(actor.role==='student'&&!onlineClassInProgress(session,Date.now()))return json({error:'ورود فقط در زمان جلسه فعال است. / You can join during class time.'},403);
  const row=await db.prepare('SELECT meet_url FROM classer_online_class_links WHERE owner_id=? AND session_id=? AND student_id=?').bind(owner,session.id,session.studentId).first<{meet_url:string}>();
  return json({url:normalizeMeetLink(row?.meet_url)});
 }catch(error){return requestFailure(error,'دریافت لینک کلاس ممکن نشد. / Could not load the class link.');}
}

export async function PUT(request:Request){
 if(!validOrigin(request))return json({},403);
 try{
  const {actor,db,owner,session}=await context(request);
  if(actor.role!=='teacher')return json({},403);
  const {url}=await payload(request,4096);
  const link=normalizeMeetLink(url);
  if(url!==null&&!link)return json({error:'لینک یا کد Google Meet معتبر نیست. / Enter a valid Google Meet link or code.'},400);
  if(link)await db.prepare('INSERT INTO classer_online_class_links (owner_id,session_id,student_id,meet_url) VALUES (?,?,?,?) ON CONFLICT(owner_id,session_id) DO UPDATE SET student_id=excluded.student_id,meet_url=excluded.meet_url').bind(owner,session.id,session.studentId,link).run();
  else await db.prepare('DELETE FROM classer_online_class_links WHERE owner_id=? AND session_id=?').bind(owner,session.id).run();
  return json({url:link});
 }catch(error){return requestFailure(error,'ذخیرهٔ لینک کلاس ممکن نشد. / Could not save the class link.');}
}
