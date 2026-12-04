import {z} from 'zod';
import {database} from '@/db/storage';
import {json,payload,validOrigin} from '@/lib/server/access';
import {messageScope} from '@/lib/server/messages';
import {requestFailure} from '@/lib/server/http';
import {digest} from '@/lib/server/accounts';
import {classroomFeatureEnabled,getClassroomSettings} from '@/lib/server/classroom-settings';
import {messageAction,shareMessageFiles,visibleMessageFiles} from '@/lib/message-actions';
export const dynamic='force-dynamic';

type Row={id:string;body:string;sender_id:string;teacher_id:string;student_id:string;sender_role:'teacher'|'student';
 created_at:string;teacher_read_at:string|null;student_read_at:string|null;edited_at:string|null;attachment_ids:string};
const threadKey='teacher_id=? AND student_id=?';
const activeThread=`EXISTS(SELECT 1 FROM classer_accounts WHERE role='student' AND active=1 AND teacher_id=? AND student_id=?)
 AND EXISTS(SELECT 1 FROM teacher_workspaces w,json_each(w.data,'$.students') s
  WHERE w.owner_id=? AND json_extract(w.data,'$.demo')=0 AND json_extract(s.value,'$.id')=?)`;

export async function GET(r:Request){try{
 const url=new URL(r.url),scope=await messageScope(r,url.searchParams.get('studentId')??undefined,url.searchParams.get('teacherId')??undefined);
 const db=database(),{u,teacherId,studentId}=scope;
 if(url.searchParams.has('unread')){
  if(u.role==='student'){
   const count=await db.prepare(`SELECT count(*) AS total FROM classer_direct_messages WHERE ${threadKey} AND sender_role='teacher' AND student_read_at IS NULL`).bind(teacherId,studentId).first<{total:number}>();
   return json({messages:count?.total??0,threads:count?.total?1:0});
  }
  const tally=await db.prepare(`SELECT count(*) AS total,count(DISTINCT m.student_id) AS threads
   FROM classer_direct_messages m JOIN teacher_workspaces w ON w.owner_id=m.teacher_id
   JOIN json_each(w.data,'$.students') s ON json_extract(s.value,'$.id')=m.student_id
   WHERE m.teacher_id=? AND m.sender_role='student' AND m.teacher_read_at IS NULL`).bind(teacherId).first<{total:number;threads:number}>();
  return json({messages:tally?.total??0,threads:tally?.threads??0});
 }
 if(!studentId){
  const [accounts,counts]=await Promise.all([
   db.prepare("SELECT DISTINCT student_id FROM classer_accounts WHERE teacher_id=? AND role='student' AND active=1").bind(teacherId).all<{student_id:string}>(),
   db.prepare("SELECT student_id,count(*) AS total,sum(CASE WHEN sender_role='student' AND teacher_read_at IS NULL THEN 1 ELSE 0 END) AS unread FROM classer_direct_messages WHERE teacher_id=? GROUP BY student_id").bind(teacherId).all<{student_id:string;total:number;unread:number}>(),
  ]);
  return json({actorId:u.id,role:u.role,conversations:scope.w.students.map(s=>({id:s.id,name:s.name,
   available:!scope.w.demo&&accounts.results.some(a=>a.student_id===s.id),...(counts.results.find(c=>c.student_id===s.id)??{total:0,unread:0})}))});
 }
 const before=url.searchParams.get('before');
 let older:{id:string;created_at:string}|null=null;
 if(before){
  if(!z.string().uuid().safeParse(before).success)return json({},400);
  older=await db.prepare(`SELECT id,created_at FROM classer_direct_messages WHERE id=? AND ${threadKey}`).bind(before,teacherId,studentId).first();
  if(!older)return json({},404);
 }
 const rows=older?await db.prepare(`SELECT * FROM classer_direct_messages WHERE ${threadKey} AND (created_at<? OR (created_at=? AND id<?)) ORDER BY created_at DESC,id DESC LIMIT 51`)
  .bind(teacherId,studentId,older.created_at,older.created_at,older.id).all<Row>():
  await db.prepare(`SELECT * FROM classer_direct_messages WHERE ${threadKey} ORDER BY created_at DESC,id DESC LIMIT 51`).bind(teacherId,studentId).all<Row>();
 const selected=rows.results.slice(0,50).reverse();
 const hasFiles=selected.some(message=>message.attachment_ids!=='[]');
 const filesEnabled=hasFiles&&(u.role!=='student'||(await getClassroomSettings()).files);
 const files=hasFiles?visibleMessageFiles(scope.w,studentId,u.role==='student',filesEnabled):new Map();
 return json({actorId:u.id,role:u.role,teacherId,studentId,teacherName:scope.w.profile.name,studentName:scope.record!.name,
  available:scope.available,hasMore:rows.results.length>50,olderCursor:selected[0]?.id??null,messages:selected.map(m=>{
   const ids=JSON.parse(m.attachment_ids) as string[];
   return {id:m.id,text:m.body,sender:m.sender_role,sentAt:m.created_at,editedAt:m.edited_at,
    readAt:m.sender_role==='teacher'?m.student_read_at:m.teacher_read_at,attachmentCount:ids.length,
    attachments:ids.flatMap(id=>files.has(id)?[files.get(id)]:[])};
  })});
 }catch(e){return requestFailure(e,'دریافت پیام‌ها ممکن نشد. / Could not load messages.')}}

export async function POST(r:Request){
 if(!validOrigin(r))return json({},403);
 try{
  const input=messageAction.safeParse(await payload(r,24000));
  if(!input.success)return json({error:'Invalid message.'},400);
  const b=input.data,scope=await messageScope(r,b.studentId,b.teacherId),db=database(),{u,teacherId,studentId}=scope;
  if(u.isAdmin)return json({error:'مدیر پیام‌ها را فقط مشاهده می‌کند. / Administrators cannot send or edit messages.'},403);
  if(!studentId)return json({},400);
  const now=new Date().toISOString();
  if(b.action==='read'){
   const edge=await db.prepare(`SELECT id,created_at FROM classer_direct_messages WHERE id=? AND ${threadKey}`).bind(b.throughId,teacherId,studentId).first<{id:string;created_at:string}>();
   if(!edge)return json({},404);
   const column=u.role==='teacher'?'teacher_read_at':'student_read_at',other=u.role==='teacher'?'student':'teacher';
   await db.prepare(`UPDATE classer_direct_messages SET ${column}=? WHERE ${threadKey} AND sender_role=? AND ${column} IS NULL AND (created_at<? OR (created_at=? AND id<=?))`)
    .bind(now,teacherId,studentId,other,edge.created_at,edge.created_at,edge.id).run();
   return json({read:true});
  }
  if(!scope.available)return json({error:'حساب فعال زبان‌آموز باید به این پرونده متصل باشد. / An active learner account is required.'},409);
  const prior=await db.prepare('SELECT * FROM classer_direct_messages WHERE id=?').bind(b.id).first<Row>();
  const own=prior?.sender_id===u.id&&prior.teacher_id===teacherId&&prior.student_id===studentId;
  if(b.action==='edit'){
   if(!own||!prior)return json({error:'فقط فرستنده می‌تواند پیام را ویرایش کند. / Only the sender can edit a message.'},404);
   if(prior.body===b.text)return json({editedAt:prior.edited_at});
   const changed=await db.prepare(`UPDATE classer_direct_messages SET body=?,edited_at=? WHERE id=? AND ${threadKey} AND sender_id=? AND body=? AND ${activeThread}`)
    .bind(b.text,now,b.id,teacherId,studentId,u.id,prior.body,teacherId,studentId,teacherId,studentId).run();
   return changed.meta.changes?json({editedAt:now}):json({error:'پیام تغییر کرده است. دوباره تلاش کنید. / Message changed. Try again.'},409);
  }
  if(b.libraryIds&&u.role!=='teacher')return json({},403);
  const text=b.text??'';
  if(!text&&!b.libraryIds)return json({},400);
  if(prior){
   const links=JSON.parse(prior.attachment_ids) as string[];
   const requested=[...new Set(b.libraryIds??[])];
   const sameFiles=links.length===requested.length&&links.every(id=>{
    const file=scope.w.classFiles?.find(file=>file.id===id&&file.studentId===studentId);
    return file&&requested.includes(file.libraryId??file.id);
   });
   return own&&prior.body===text&&sameFiles?json({id:b.id,sentAt:prior.created_at,alreadySent:true}):json({error:'Message identifier already used.'},409);
  }
  let sharing:ReturnType<typeof shareMessageFiles>|undefined;
  if(b.libraryIds){
   if(!(await getClassroomSettings()).files)return json({error:'ارسال فایل موقتاً غیرفعال است.'},403);
   try{sharing=shareMessageFiles(scope.w,studentId,b.libraryIds,now)}
   catch(error){return json({error:(error as Error).message},400)}
  }
  const limitId=await digest('message:'+u.id+':'+Math.floor(Date.now()/60000));
  const budget=await db.prepare('INSERT INTO classer_security_limits (id,count,expires) VALUES (?,1,?) ON CONFLICT(id) DO UPDATE SET count=count+1 WHERE count<30').bind(limitId,Date.now()+120000).run();
  if(!budget.meta.changes)return json({error:'کمی بعد دوباره پیام بفرستید. / Please wait before sending more messages.'},429);
  const sender=u.role==='student'?'student':'teacher';
  const insert=db.prepare(`INSERT OR IGNORE INTO classer_direct_messages
   (id,teacher_id,student_id,sender_id,sender_role,body,created_at,teacher_read_at,student_read_at,attachment_ids)
   SELECT ?,?,?,?,?,?,?,?,?,? WHERE ${activeThread}${sharing?' AND EXISTS(SELECT 1 FROM teacher_workspaces WHERE owner_id=? AND version=?) AND '+classroomFeatureEnabled:''}`)
   .bind(b.id,teacherId,studentId,u.id,sender,text,now,sender==='teacher'?now:null,sender==='student'?now:null,JSON.stringify(sharing?.attachmentIds??[]),
    teacherId,studentId,teacherId,studentId,...(sharing?[teacherId,scope.version,'files']:[]));
  const result=sharing?(await db.batch([insert,db.prepare('UPDATE teacher_workspaces SET data=?,version=version+1,updated_at=? WHERE owner_id=? AND changes()=1')
   .bind(JSON.stringify(sharing.data),now,teacherId)]))[0]:await insert.run();
  if(!result.meta.changes){
   const raced=await db.prepare('SELECT sender_id,body,teacher_id,student_id,created_at,attachment_ids FROM classer_direct_messages WHERE id=?').bind(b.id).first<Row>();
   if(!sharing&&raced?.sender_id===u.id&&raced.body===text&&raced.teacher_id===teacherId&&raced.student_id===studentId&&raced.attachment_ids==='[]'){
    return json({id:b.id,sentAt:raced.created_at,alreadySent:true});
   }
   return json({error:'گفتگو تغییر کرده است. دوباره تلاش کنید. / Thread changed. Try again.'},409);
  }
  return json({id:b.id,sentAt:now},201);
 }catch(e){return requestFailure(e,'ذخیرهٔ پیام انجام نشد. / Could not save the message.')}
}
