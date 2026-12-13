import {database} from '@/db/storage';
import {classIsPaused} from '@/lib/class-suspension';
import type {Workspace} from '@/lib/model';
import {meetingSettings,normalizeMeetLink,onlineClassAvailable} from '@/lib/online-class';
import {identity,json,payload,validOrigin} from '@/lib/server/access';
import {RequestError,requestFailure} from '@/lib/server/http';
import {defaultMeetLink} from '@/lib/server/online-class';

export const dynamic='force-dynamic';

async function context(request:Request,write=false){
 const actor=await identity(request);
 if(!actor||actor.mustChange||actor.role==='admin'||write&&actor.role!=='teacher')throw new RequestError('دسترسی ندارید. / Access denied.',403);
 const params=new URL(request.url).searchParams;
 const sessionId=params.get('session'),studentId=params.get('student');
 if(Boolean(sessionId)===Boolean(studentId)||(sessionId??studentId??'').length>128)throw new RequestError('جلسه یا پرونده معتبر نیست. / Invalid session or learner.',400);
 if(studentId&&actor.role!=='teacher')throw new RequestError('دسترسی ندارید. / Access denied.',403);
 const db=database();
 const linked=actor.role==='student'?await db.prepare("SELECT teacher_id,student_id FROM classer_accounts WHERE id=? AND active=1 AND role='student'").bind(actor.id).first<{teacher_id:string;student_id:string}>():null;
 const owner=actor.role==='teacher'?actor.id:linked?.teacher_id;
 const record=owner?await db.prepare('SELECT data FROM teacher_workspaces WHERE owner_id=?').bind(owner).first<{data:string}>():null;
 const workspace:Workspace|undefined=record?JSON.parse(record.data):undefined;
 const session=sessionId?workspace?.sessions.find(item=>item.id===sessionId):undefined;
 const student=workspace?.students.find(item=>item.id===(session?.studentId??studentId));
 if(!owner||!student||workspace?.demo||actor.role==='student'&&linked?.student_id!==student.id||sessionId&&(!session||!onlineClassAvailable(session)||classIsPaused(session,student))){
  throw new RequestError('جلسه یا پرونده در دسترس نیست. / Session or learner unavailable.',404);
 }
 return {actor,db,owner,student,session};
}

type Context=Awaited<ReturnType<typeof context>>;
async function settings({db,owner,student,session}:Context){
 const [fallback,row]=await Promise.all([
  defaultMeetLink(db,owner,student.id),
  session?db.prepare('SELECT meet_url,inherit_default FROM classer_online_class_links WHERE owner_id=? AND session_id=? AND student_id=?').bind(owner,session.id,student.id).first<{meet_url:string;inherit_default:number}>():null,
 ]);
 return meetingSettings(fallback?.meet_url,row?.meet_url,Boolean(row?.inherit_default));
}

export async function GET(request:Request){
 try{
  const scope=await context(request);
  const result=await settings(scope);
  return json(scope.actor.role==='teacher'?result:{url:result.url});
 }catch(error){return requestFailure(error,'دریافت لینک کلاس ممکن نشد. / Could not load the class link.');}
}

export async function PUT(request:Request){
 if(!validOrigin(request))return json({},403);
 try{
  const scope=await context(request,true);
  const {db,owner,student,session}=scope;
  const {url,mode}=await payload(request,4096);
  const link=normalizeMeetLink(url);
  const invalid=()=>json({error:'لینک یا کد Google Meet معتبر نیست. / Enter a valid Google Meet link or code.'},400);
  if(!session){
   if(url!==null&&!link)return invalid();
   if(link)await db.prepare('INSERT INTO classer_student_meet_links (owner_id,student_id,meet_url) VALUES (?,?,?) ON CONFLICT(owner_id,student_id) DO UPDATE SET meet_url=excluded.meet_url').bind(owner,student.id,link).run();
   else await db.prepare('DELETE FROM classer_student_meet_links WHERE owner_id=? AND student_id=?').bind(owner,student.id).run();
  }else if(mode==='default'||mode==='session'&&url===undefined){
   const result=await db.prepare('UPDATE classer_online_class_links SET inherit_default=? WHERE owner_id=? AND session_id=? AND student_id=?').bind(Number(mode==='default'),owner,session.id,student.id).run();
   if(mode==='session'&&!result.meta.changes)return json({error:'لینک قبلی برای این جلسه ثبت نشده است. / No saved link for this session.'},409);
  }else{
   if(mode!==undefined&&mode!=='session'||url!==null&&!link)return invalid();
   if(link)await db.prepare('INSERT INTO classer_online_class_links (owner_id,session_id,student_id,meet_url) VALUES (?,?,?,?) ON CONFLICT(owner_id,session_id) DO UPDATE SET student_id=excluded.student_id,meet_url=excluded.meet_url,inherit_default=0').bind(owner,session.id,student.id,link).run();
   else await db.prepare('DELETE FROM classer_online_class_links WHERE owner_id=? AND session_id=? AND student_id=?').bind(owner,session.id,student.id).run();
  }
  return json(await settings(scope));
 }catch(error){return requestFailure(error,'ذخیرهٔ لینک کلاس ممکن نشد. / Could not save the class link.');}
}
