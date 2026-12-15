import {pendingReferrals} from '@/lib/server/catalogue';
import {bookableSlot,bookingConflicts,bookingReviewSchema,bookingSlotSchema,scheduleBookedClass} from '@/lib/booking-request';
import {classroomProposalDay} from '@/lib/classroom-conflicts';
import {tehranDay} from '@/lib/session-policy';
import {isTeachingLanguage} from '@/lib/teaching-languages';
import {z} from 'zod';
import {database} from '@/db/storage';
import {teacherIdentity,json,payload,validOrigin} from '@/lib/server/access';
import {financialWorkspace} from '@/lib/server/finance';
import {workspaceSchema,studentSchema,validateWorkspace,type Session,type Student} from '@/lib/model';
import {normalizeFinance} from '@/lib/finance';
import {RequestError,requestFailure} from '@/lib/server/http';
export const dynamic='force-dynamic';
export async function GET(r:Request){const u=await teacherIdentity(r);if(!u)return json({},401);try{
 const db=database();
 const params=new URL(r.url).searchParams,date=params.get('proposalDate');
 if(params.has('pending'))return json({count:await pendingReferrals(u.id)});
 const preview=params.get('preview');
 if(preview){
  let value:unknown;try{value=JSON.parse(preview)}catch{return json({},400)}
  const slot=bookingSlotSchema.safeParse(value),today=tehranDay();
  if(!slot.success||!slot.data.weekdays||!bookableSlot(slot.data,today))return json({},400);
  const w=await financialWorkspace(u.id);
  return w&&!w.data.demo?json({conflicts:bookingConflicts(w.data,slot.data,today).slice(0,4)}):json({},404);
 }
 if(date){const w=await financialWorkspace(u.id);if(!w||w.data.demo)return json({},404);const day=classroomProposalDay(w.data,tehranDay(),date);return day?json(day):json({},400);}
 const rows=await db.prepare(`SELECT i.id,i.data,i.version,i.status,
  coalesce(learner.teacher_id<>p.owner_id,0) AS learner_linked_elsewhere
  FROM site_inquiries i JOIN teacher_public_profiles p ON p.id=json_extract(i.data,'$.teacherId')
  LEFT JOIN classer_accounts learner ON learner.id=json_extract(i.data,'$.learnerId') AND learner.role='student' AND learner.active=1
  WHERE p.owner_id=? AND json_extract(i.data,'$.teacherOwnerId')=? AND json_extract(i.data,'$.forwardedAt') IS NOT NULL
  ORDER BY i.updated_at DESC LIMIT 500`).bind(u.id,u.id).all<{id:string;data:string;version:number;status:string;learner_linked_elsewhere:number}>();
 const w=await financialWorkspace(u.id);
 return json({requests:rows.results.map(row=>{const x=JSON.parse(row.data);const slot=x.proposalAccepted?x.proposal:x.schedule;const conflicts=w&&slot&&!x.convertedStudentId?bookingConflicts(w.data,slot,tehranDay()).slice(0,30):[];return {id:row.id,version:row.version,schedule:x.schedule,proposal:x.proposal,proposalNote:x.proposalNote,proposalAccepted:x.proposalAccepted,confirmedSlot:x.confirmedSlot,status:row.status,learnerLinkedElsewhere:Boolean(row.learner_linked_elsewhere),conflicts,name:x.name,email:x.email,phone:x.phone,message:x.message,language:x.language,format:x.format,offerTitle:x.offerTitle,rate:x.rate,currency:x.currency,duration:x.duration,forwardedAt:x.forwardedAt,commissionPercent:x.commissionPercent??0,convertedStudentId:w?.data.students.find(s=>s.sourceInquiryId===row.id)?.id??x.convertedStudentId}})});
 }catch(e){if(e instanceof z.ZodError)e=new RequestError('Invalid form fields.',400);return requestFailure(e,'Could not load referred requests.')}}
export async function PUT(r:Request){
 const u=await teacherIdentity(r);
 if(!u||!validOrigin(r))return json({},403);
 try{
  const review=bookingReviewSchema.safeParse(await payload(r,3000));
  if(!review.success||review.data.action!=='propose'||!review.data.slot)return json({error:'زمان پیشنهادی معتبر نیست.'},400);
  const x=review.data,slot=review.data.slot,db=database(),today=tehranDay();
  const row=await db.prepare("SELECT data FROM site_inquiries WHERE id=? AND version=? AND status='reviewing' AND json_extract(data,'$.teacherOwnerId')=? AND json_extract(data,'$.forwardedAt') IS NOT NULL").bind(x.id,x.version,u.id).first<{data:string}>();
  if(!row)return json({error:'درخواست تغییر کرده است.'},409);
  const data=JSON.parse(row.data);
  if(!data.learnerId||!data.schedule||data.convertedStudentId||slot.duration!==data.schedule.duration||!!slot.weekdays!==!!data.schedule.weekdays||!bookableSlot(slot,today))return json({error:'زمان پیشنهادی معتبر نیست.'},400);
  const w=await financialWorkspace(u.id);
  if(!w||w.data.demo)return json({},404);
  if(bookingConflicts(w.data,slot,today).length)return json({error:'زمان پیشنهادی با برنامهٔ کلاس‌ها تداخل دارد.'},409);
  const result=await db.prepare("UPDATE site_inquiries SET data=json_remove(json_set(data,'$.proposal',json(?),'$.proposalNote',?),'$.proposalAccepted'),version=version+1,updated_at=? WHERE id=? AND version=? AND EXISTS(SELECT 1 FROM teacher_workspaces WHERE owner_id=? AND version=?)")
   .bind(JSON.stringify(slot),x.note,new Date().toISOString(),x.id,x.version,u.id,w.version).run();
  return result.meta.changes?json({ok:true}):json({error:'درخواست یا برنامهٔ کلاس تغییر کرده است.'},409);
 }catch(e){return requestFailure(e,'ارسال پیشنهاد انجام نشد.')}
}
export async function POST(r:Request){const u=await teacherIdentity(r);if(!u||!validOrigin(r))return json({},403);try{
 const x=z.object({id:z.string().uuid(),version:z.number().int().positive(),level:z.enum(['A1','A2','B1','B2','C1','C2']).default('A1'),existingStudentId:z.string().max(80).optional()}).parse(await payload(r,5000)),db=database();
 const row=await db.prepare("SELECT i.data,i.version,i.status FROM site_inquiries i JOIN teacher_public_profiles p ON p.id=json_extract(i.data,'$.teacherId') WHERE i.id=? AND p.owner_id=? AND json_extract(i.data,'$.teacherOwnerId')=? AND json_extract(i.data,'$.forwardedAt') IS NOT NULL").bind(x.id,u.id,u.id).first<{data:string;version:number;status:string}>();
 if(!row)return json({},404);const inquiry=JSON.parse(row.data),w=await financialWorkspace(u.id);if(!w)return json({},404);
 const prior=w.data.students.find(s=>s.sourceInquiryId===x.id);if(prior)return json({studentId:prior.id,alreadyImported:true});
 if(inquiry.confirmedSlot&&inquiry.convertedStudentId)return json({studentId:inquiry.convertedStudentId,alreadyImported:true});
 if(row.version!==x.version)return json({error:'Request changed; reload.'},409);
 if(inquiry.convertedStudentId)return json({error:'This request was already added. Restore or edit the existing student.'},409);
 if(w.data.demo)return json({error:'ابتدا از حالت نمونه خارج شوید. / Leave demo mode first.'},400);
 const booked=bookingSlotSchema.safeParse(inquiry.proposalAccepted?inquiry.proposal:inquiry.schedule);
 if(inquiry.learnerId){
  if(row.status!=='reviewing'||inquiry.proposal&&!inquiry.proposalAccepted||!booked.success||!bookableSlot(booked.data,tehranDay()))return json({error:'منتظر تأیید زمان بمانید یا زمان دیگری پیشنهاد کنید.'},409);
  if(bookingConflicts(w.data,booked.data,tehranDay()).length)return json({error:'این زمان با یکی از کلاس‌ها تداخل دارد. زمان دیگری پیشنهاد کنید.'},409);
 }
 const learner=inquiry.learnerId?await db.prepare("SELECT teacher_id,student_id FROM classer_accounts WHERE id=? AND active=1 AND role='student'").bind(inquiry.learnerId).first<{teacher_id:string|null;student_id:string|null}>():null;
 if(inquiry.learnerId&&(!learner||learner.teacher_id&&learner.teacher_id!==u.id))return json({error:'این زبان‌آموز به کلاس معلم دیگری متصل است.'},409);
 const linked=learner?.student_id?w.data.students.find(s=>s.id===learner.student_id):undefined;
 const duplicate=linked??w.data.students.find(s=>s.email.toLowerCase()===inquiry.email.toLowerCase());
 if(duplicate&&!linked&&!x.existingStudentId)return json({error:'این ایمیل در فهرست وجود دارد؛ پرونده موجود را انتخاب کنید. / Select the existing student record.',existingStudent:{id:duplicate.id,name:duplicate.name}},409);
 if(x.existingStudentId&&(!duplicate||duplicate.id!==x.existingStudentId||duplicate.sourceInquiryId&&!inquiry.learnerId))return json({error:'Invalid existing student selection.'},400);
 const now=new Date().toISOString(),student:Student=duplicate?(linked?duplicate:{...duplicate,sourceInquiryId:x.id}):studentSchema.parse({language:isTeachingLanguage(inquiry.language)?inquiry.language:undefined,id:crypto.randomUUID(),name:inquiry.name,email:inquiry.email,phone:inquiry.phone.replace(/[\s()-]/g,''),level:x.level,gender:'unspecified',rate:inquiry.rate??0,currency:inquiry.currency??'TOMAN',duration:inquiry.duration??60,since:now.slice(0,10),skills:{listening:0,speaking:0,reading:0,writing:0},tone:w.data.students.length%5,sourceInquiryId:x.id});
 const slot=inquiry.learnerId&&booked.success?booked.data:undefined;
 const session:Session|undefined=slot?{date:slot.date,time:slot.time,duration:slot.duration,id:crypto.randomUUID(),studentId:student.id,sourceRequestId:x.id,type:inquiry.format,status:'scheduled',cancelReason:'student',charge:false,note:'',
  rate:inquiry.rate??0,currency:inquiry.currency??student.currency,pricing:{baseRate:inquiry.rate??0,baseDuration:slot.duration,currency:inquiry.currency??student.currency,version:2},paid:false,paidAt:'',commissionPercent:inquiry.commissionPercent??0}:undefined;
 const roster={...w.data,students:duplicate?w.data.students.map(s=>s.id===student.id?student:s):[...w.data.students,student]};
 const next=normalizeFinance(session&&slot?scheduleBookedClass(roster,session,slot,tehranDay()):roster,w.policy);workspaceSchema.parse(next);validateWorkspace(next,w.data);
 // The roster write is authoritative and carries a unique source ID. Retrying
 // after a lost response cannot create a second student, even if the inbox update failed.
 const saveWorkspace=db.prepare(`UPDATE teacher_workspaces SET data=?,version=version+1,updated_at=? WHERE owner_id=? AND version=?
  AND EXISTS(SELECT 1 FROM site_inquiries WHERE id=? AND version=? AND json_extract(data,'$.teacherOwnerId')=?)
  AND (? IS NULL OR EXISTS(SELECT 1 FROM classer_accounts WHERE id=? AND role='student' AND active=1 AND
   ((teacher_id IS NULL AND student_id IS NULL) OR (teacher_id=? AND student_id=?))))`)
  .bind(JSON.stringify(next),now,u.id,w.version,x.id,row.version,u.id,inquiry.learnerId??null,inquiry.learnerId??null,u.id,student.id);
 const saveRequest=db.prepare(`UPDATE site_inquiries SET data=json_set(data,'$.convertedStudentId',?,'$.convertedAt',?,'$.confirmedSlot',json(?)),
  version=version+1,updated_at=? WHERE id=? AND version=? AND EXISTS(SELECT 1 FROM teacher_workspaces w,json_each(w.data,'$.students') s
   WHERE w.owner_id=? AND json_extract(s.value,'$.id')=? AND (json_extract(s.value,'$.sourceInquiryId')=? OR EXISTS(SELECT 1 FROM json_each(w.data,'$.sessions') cls WHERE json_extract(cls.value,'$.id')=?)))`)
  .bind(student.id,now,JSON.stringify(slot??null),now,x.id,row.version,u.id,student.id,x.id,session?.id??null);
 const statements=[saveWorkspace];
 if(inquiry.learnerId)statements.push(db.prepare(`UPDATE classer_accounts SET teacher_id=?,student_id=? WHERE id=? AND
  EXISTS(SELECT 1 FROM teacher_workspaces w,json_each(w.data,'$.students') s
   WHERE w.owner_id=? AND json_extract(s.value,'$.id')=? AND EXISTS(SELECT 1 FROM json_each(w.data,'$.sessions') cls WHERE json_extract(cls.value,'$.id')=?))`)
  .bind(u.id,student.id,inquiry.learnerId,u.id,student.id,session?.id??null));
 statements.push(saveRequest);
 const [changed]=await db.batch(statements);
 if(!changed.meta.changes)return json({error:'پرونده تغییر کرده یا زبان‌آموز به معلم دیگری متصل است.'},409);
 return json({studentId:student.id},201);
 }catch(e){if(e instanceof z.ZodError)return json({error:'Invalid referral form fields.'},400);return requestFailure(e,'افزودن زبان‌آموز انجام نشد. / Could not add the student.')}}
