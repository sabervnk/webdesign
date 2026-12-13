import {database} from '@/db/storage';
import {identity,json,payload,validOrigin} from '@/lib/server/access';
import {avatarResponse} from '@/lib/server/avatar';
import {teachingOwner} from '@/lib/server/teacher-roles';
import {reviewCourses,reviewSummary,reviewCommand,type ReviewCourse,type ReviewStatus,type TeacherReview} from '@/lib/teacher-reviews';
import {tehranDay} from '@/lib/session-policy';
import type {Workspace} from '@/lib/model';

export const dynamic='force-dynamic';

type ReviewRow={
 id:string; teacher_id:string; teacher_name:string; student_account_id:string; student_name:string;
 course:string; rating:number; body:string; created_at:string; edited_at:string|null; active:number;
 status:ReviewStatus; reply:string|null; reply_status:ReviewStatus|null; reply_locked:number; reply_edited_at:string|null; revision:number;
};
const from=`FROM classer_teacher_reviews r JOIN teacher_public_profiles p ON p.id=r.teacher_id`;
const live=`r.status='approved' AND r.active=1 AND p.published=1 AND ${teachingOwner('p.owner_id')}`;
const select=`SELECT r.*,json_extract(p.data,'$.name') AS teacher_name ${from}`;
const forbidden=()=>json({error:'دسترسی به این عملیات مجاز نیست. / Access denied.'},403);
const unavailable=()=>json({error:'این نظر تغییر کرده یا دیگر در دسترس نیست. / Review changed or is unavailable.'},409);

function view(row:ReviewRow, mode:'public'|'student'|'teacher'|'admin'):TeacherReview{
 return {
  id:row.id,teacherId:row.teacher_id,teacherName:row.teacher_name,studentName:row.student_name,
  course:JSON.parse(row.course),rating:row.rating,body:row.body,created:row.created_at,edited:!!row.edited_at,
  ...(row.status==='approved'&&row.active?{photo:'/api/teacher-reviews?photo='+encodeURIComponent(row.id)}:{}),
  ...(row.reply&&(mode==='admin'||mode==='teacher'||row.reply_status==='approved')?{reply:row.reply,replyEdited:!!row.reply_edited_at}:{}),
  ...(mode==='public'?{}:{status:row.status,active:!!row.active,revision:row.revision}),
  ...(mode==='student'?{replyLocked:!!row.reply_locked}:{}),
  ...((mode==='admin'||mode==='teacher')&&row.reply_status?{replyStatus:row.reply_status}:{}),
 };
}
async function studentCourses(accountId:string, teacherId?:string){
 const db=database();
 const row=await db.prepare(`SELECT a.student_id,a.teacher_id,p.id AS profile_id,p.published,w.data
  FROM classer_accounts a JOIN teacher_workspaces w ON w.owner_id=a.teacher_id
  LEFT JOIN teacher_public_profiles p ON p.owner_id=a.teacher_id
  WHERE a.id=? AND a.active=1 AND a.role='student' AND ${teachingOwner('a.teacher_id')}`)
  .bind(accountId).first<{student_id:string;teacher_id:string;profile_id:string|null;published:number;data:string}>();
 if(!row?.profile_id||!row.published||(teacherId&&teacherId!==row.profile_id))return null;
 const workspace:Workspace=JSON.parse(row.data),student=workspace.students.find(item=>item.id===row.student_id);
 if(workspace.demo||!student)return null;
 return {row,student,course:reviewSummary(workspace,student,tehranDay())};
}

async function currentCourses(ownerId:string, reviews:ReviewRow[]){
 if(!reviews.length)return new Map<string,ReviewCourse>();
 const row=await database().prepare('SELECT data FROM teacher_workspaces WHERE owner_id=?').bind(ownerId).first<{data:string}>();
 const workspace:Workspace|null=row?JSON.parse(row.data):null;
 if(!workspace)return new Map<string,ReviewCourse>();
 const accounts=await database().prepare('SELECT id,student_id FROM classer_accounts WHERE teacher_id=? AND role=?').bind(ownerId,'student').all<{id:string;student_id:string}>();
 const byAccount=new Map(accounts.results.map(item=>[item.id,item.student_id]));
 const result=new Map<string,ReviewCourse>();
 for(const accountId of new Set(reviews.map(review=>review.student_account_id))){
  const student=workspace.students.find(item=>item.id===byAccount.get(accountId));
  if(!student)continue;
  const today=tehranDay(),summary=reviewSummary(workspace,student,today);
  if(summary)result.set(accountId+'|'+summary.id,summary);
  for(const course of reviewCourses(workspace,student,today))result.set(accountId+'|'+course.id,course);
 }
 return result;
}

export async function GET(request:Request){
 const url=new URL(request.url),db=database();
 try{
  const photo=url.searchParams.get('photo');
  if(photo){
   const row=await db.prepare(`SELECT r.student_account_id ${from} WHERE r.id=? AND ${live}`).bind(photo).first<{student_account_id:string}>();
   return row?await avatarResponse('student/'+row.student_account_id):json({},404);
  }
  if(url.searchParams.has('ratings')){
   const items=await db.prepare(`SELECT r.teacher_id AS id,ROUND(AVG(r.rating),1) AS rating,COUNT(*) AS count ${from} WHERE ${live} GROUP BY r.teacher_id`).all();
   return json({ratings:items.results});
  }
  const mode=url.searchParams.get('mode')??'public',teacherId=url.searchParams.get('teacher');
  if(mode==='public'){
   if(!teacherId)return json({reviews:[]});
   const rows=await db.prepare(`${select} WHERE r.teacher_id=? AND ${live} ORDER BY r.created_at DESC LIMIT 100`).bind(teacherId).all<ReviewRow>();
   const owner=rows.results.length?await db.prepare('SELECT owner_id FROM teacher_public_profiles WHERE id=?').bind(teacherId).first<{owner_id:string}>():null;
   const courses=owner?await currentCourses(owner.owner_id,rows.results):new Map<string,ReviewCourse>();
   const reviews=rows.results.map(row=>{
    const review=view(row,'public');
    return {...review,course:courses.get(row.student_account_id+'|'+review.course.id)??review.course};
   });
   const viewer=await identity(request);
   const canManage=viewer?.role==='teacher'&&!viewer.mustChange&&!!await db.prepare('SELECT 1 FROM teacher_public_profiles WHERE id=? AND owner_id=?').bind(teacherId,viewer.id).first();
   return json({reviews,canManage});
  }
  const user=await identity(request);
  if(!user||user.mustChange)return forbidden();
  if(mode==='student'&&user.role==='student'){
   const [rows,linked]=await Promise.all([
    db.prepare(`${select} WHERE r.student_account_id=? ORDER BY r.created_at DESC LIMIT 200`).bind(user.id).all<ReviewRow>(),
    studentCourses(user.id,teacherId??undefined),
   ]);
   const reviews=rows.results.map(row=>view(row,'student'));
   const courses=linked?.course&&!reviews.some(review=>review.teacherId===linked.row.profile_id)?[linked.course]:[];
   return json({reviews,courses,teacherId:linked?.row.profile_id??null});
  }
  if(mode==='teacher'&&user.role==='teacher'){
   const rows=await db.prepare(`${select} WHERE p.owner_id=? AND r.status='approved' AND r.active=1 ORDER BY r.created_at DESC LIMIT 200`).bind(user.id).all<ReviewRow>();
   const courses=await currentCourses(user.id,rows.results);
   return json({reviews:rows.results.map(row=>{
    const review=view(row,'teacher');
    return {...review,course:courses.get(row.student_account_id+'|'+review.course.id)??review.course};
   })});
  }
  if(mode==='admin'&&user.isAdmin){
   const rows=await db.prepare(`${select} ORDER BY (r.status='pending' OR r.reply_status='pending') DESC,r.created_at DESC LIMIT 250`).all<ReviewRow>();
   return json({reviews:rows.results.map(row=>view(row,'admin'))});
  }
  return forbidden();
 }catch(error){console.error('Unable to load teacher reviews',error);return json({error:'دریافت نظرات ممکن نشد. / Could not load reviews.'},503)}
}

export async function POST(request:Request){
 if(!validOrigin(request))return forbidden();
 try{
  const user=await identity(request);
  if(!user||user.mustChange)return forbidden();
  const parsed=reviewCommand.safeParse(await payload(request,32000));
  if(!parsed.success)return json({error:'متن نظر و امتیاز را بررسی کنید. / Check the review text and rating.'},400);
  const command=parsed.data,db=database(),time=new Date().toISOString();
  if(command.action==='create'){
   if(user.role!=='student')return forbidden();
   const linked=await studentCourses(user.id,command.teacherId);
   const course=linked?.course;
   if(!linked||!course)return forbidden();
   const saved=await db.prepare(`INSERT OR IGNORE INTO classer_teacher_reviews
    (id,student_account_id,teacher_id,course_id,student_name,course,rating,body,created_at)
    SELECT ?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM classer_accounts WHERE id=? AND role='student' AND active=1 AND teacher_id=? AND student_id=?)
    AND NOT EXISTS (SELECT 1 FROM classer_teacher_reviews WHERE student_account_id=? AND teacher_id=?)`)
    .bind(crypto.randomUUID(),user.id,command.teacherId,course.id,linked.student.name,JSON.stringify(course),command.rating,command.body.trim(),time,
     user.id,linked.row.teacher_id,linked.student.id,user.id,command.teacherId).run();
   return saved.meta.changes?json({ok:true},201):unavailable();
  }
  let saved;
  if(command.action==='moderate'){
   if(!user.isAdmin)return forbidden();
   const next=command.approve?'approved':'rejected';
   saved=command.target==='review'
    ?await db.prepare("UPDATE classer_teacher_reviews SET status=?,revision=revision+1 WHERE id=? AND revision=? AND status='pending'").bind(next,command.id,command.revision).run()
    :await db.prepare("UPDATE classer_teacher_reviews SET reply_status=?,revision=revision+1 WHERE id=? AND revision=? AND status='approved' AND reply_status='pending'").bind(next,command.id,command.revision).run();
  }else if(command.action==='reply'||command.action==='editReply'||command.action==='deleteReply'){
   if(user.role!=='teacher')return forbidden();
   const scope=[command.id,command.revision,user.id] as const;
   const criteria="id=? AND revision=? AND active=1 AND status='approved' AND teacher_id IN (SELECT id FROM teacher_public_profiles WHERE owner_id=?)";
   if(command.action==='deleteReply')saved=await db.prepare("UPDATE classer_teacher_reviews SET reply=NULL,reply_status=NULL,reply_edited_at=NULL,revision=revision+1 WHERE "+criteria+" AND reply IS NOT NULL").bind(...scope).run();
   else saved=await db.prepare("UPDATE classer_teacher_reviews SET reply=?,reply_status='pending',reply_locked=1,reply_edited_at=?,revision=revision+1 WHERE "+criteria+(command.action==='reply'?" AND reply IS NULL":" AND reply IS NOT NULL")).bind(command.body.trim(),command.action==='editReply'?time:null,...scope).run();
 }else{
   if(user.role!=='student')return forbidden();
   const scope=[command.id,command.revision,user.id] as const;
   if(command.action==='delete')saved=await db.prepare('DELETE FROM classer_teacher_reviews WHERE id=? AND revision=? AND student_account_id=?').bind(...scope).run();
   else if(command.action==='toggle')saved=await db.prepare('UPDATE classer_teacher_reviews SET active=?,revision=revision+1 WHERE id=? AND revision=? AND student_account_id=?').bind(Number(command.active),...scope).run();
   else saved=await db.prepare(`UPDATE classer_teacher_reviews SET body=?,rating=?,edited_at=?,status='pending',revision=revision+1
    WHERE id=? AND revision=? AND student_account_id=? AND reply_locked=0`).bind(command.body.trim(),command.rating,time,...scope).run();
  }
  return saved.meta.changes?json({ok:true}):unavailable();
 }catch(error){console.error('Unable to save teacher review',error);return json({error:'ذخیرهٔ نظر انجام نشد. / Could not save the review.'},503)}
}
