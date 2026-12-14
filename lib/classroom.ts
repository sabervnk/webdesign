import {z} from 'zod';
import {validRichWriting} from './chat-text.ts';
import {plainMessageError} from './plain-message.ts';
import {classroomScheduleSchema as schedule,classroomProposalSchema,extraClassFee,extraClassQuoteSchema,extraClassDurationSchema} from './classroom-schemas.ts';
import {shiftDay} from './class-form.ts';
import {changeSessionStatus,studentCanCancelSession,sessionEndTimestamp,tehranDay,proportionalFee} from './session-policy.ts';
import {classIsPaused} from './class-suspension.ts';
import {extendCourses} from './open-courses.ts';
import {classroomConflictLookup,classroomRequestDays,type ClassroomConflict} from './classroom-conflicts.ts';
import {timeNumber,validMoney,validateWorkspace,type Session,type Workspace} from './model.ts';

export const classroomActionSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('request'),id:z.string().uuid(),schedule:schedule.refine(value=>!value.note||validRichWriting(value.note,1200),plainMessageError),quote:extraClassQuoteSchema.optional(),revision:z.string().optional()}),
 z.object({action:z.literal('cancel'),id:z.string().uuid()}),
 z.object({action:z.literal('acceptProposal'),id:z.string().uuid(),revision:z.string().max(80)}).strict(),
 z.object({action:z.literal('markRequestSeen'),id:z.string().uuid(),revision:z.string().max(80)}).strict(),
 z.object({action:z.enum(['cancelSession','cancelScheduledClass']),id:z.string().min(1).max(80),reason:z.string().trim().min(1).max(1000).refine(value=>validRichWriting(value,1000),plainMessageError)}).strict(),
 z.object({action:z.literal('approve'),id:z.string().uuid(),rate:z.number().min(0).max(100000000),baseDuration:extraClassDurationSchema.optional(),revision:z.string()}),
 z.object({action:z.literal('reject'),id:z.string().uuid(),reason:z.string().trim().max(2000).refine(value=>!value||validRichWriting(value,2000),plainMessageError),revision:z.string(),proposal:classroomProposalSchema.optional()}),
 z.object({action:z.literal('requestVisibility'),id:z.string().uuid(),hidden:z.boolean()}),
 z.object({action:z.literal('removeRequest'),id:z.string().uuid()}),
 z.object({action:z.literal('fileVisibility'),id:z.string().uuid(),hidden:z.boolean()}),
 z.object({action:z.literal('removeFile'),id:z.string().uuid()}),
]);
type Actor='student'|'teacher'|'admin';
type Action=z.infer<typeof classroomActionSchema>;
export type ClassRequest=NonNullable<Workspace['classRequests']>[number];

function upcoming(schedule:Pick<Session,'date'|'time'|'duration'>,now:number){
 return sessionEndTimestamp(schedule)-schedule.duration*60000>now;
}

function editableApprovedSession(request:ClassRequest,session:Session|undefined,now:number){
 return !!session&&request.status==='approved'&&session.id===request.sessionId&&
  session.studentId===request.studentId&&session.sourceRequestId===request.id&&
  session.status==='scheduled'&&!session.paid&&upcoming(session,now);
}

type TrackedRequest=ClassRequest&{
 conflicts?:ClassroomConflict[];
 session?:Pick<Session,'date'|'time'|'duration'|'type'|'status'|'paid'|'rate'|'currency'|'cancellationNote'>&{paused:boolean};
};

export function classroomFiles(w:Workspace,studentId:string,role:Actor,sessionId?:string){
 return (w.classFiles??[]).filter(file=>file.studentId===studentId&&
  (role!=='student'||!file.hidden)&&(sessionId===undefined||file.sessionId===sessionId));
}

export function classroomFileSessions(w:Workspace,studentId:string,role:Actor){
 const linked=new Set(classroomFiles(w,studentId,role).map(file=>file.sessionId));
 return w.sessions.filter(session=>session.studentId===studentId&&linked.has(session.id))
  .map(({id,date,time})=>({id,date,time}));
}

export function classroomData(w:Workspace,studentId:string,role:Actor){
 const visible=(item:{studentId:string;hidden?:boolean})=>item.studentId===studentId&&(role!=='student'||!item.hidden);
 const student=w.students.find(s=>s.id===studentId);
 const sessions=new Map(w.sessions.filter(session=>session.studentId===studentId).map(session=>[session.id,session]));
 const ownRequests=(w.classRequests??[]).filter(visible);
 const today=tehranDay();
 const through=ownRequests.reduce((last,request)=>request.status==='pending'&&request.date>last?request.date:last,today);
 const conflicts=role==='student'?undefined:classroomConflictLookup(w,today,through);
 const requests=ownRequests.map<TrackedRequest>(request=>{
  if(conflicts&&request.status==='pending')return {...request,conflicts:conflicts(request)};
  const session=request.sessionId?sessions.get(request.sessionId):undefined;
  if(!session)return request;
  const {date,time,duration,type,status,paid,rate,currency,cancellationNote}=session;
  return {...request,session:{date,time,duration,type,status,paid,rate,currency,cancellationNote,paused:classIsPaused(session,student)}};
 });
 const now=Date.now();
 const editableFees=Object.fromEntries(requests.flatMap(request=>{
  const session=sessions.get(request.sessionId??'');
  return role!=='student'&&session&&editableApprovedSession(request,session,now)
   ?[[request.id,{rate:session.rate,currency:session.currency}]]:[];
 }));
 return {requests,editableFees,files:classroomFiles(w,studentId,role),paused:!!student?.suspended,extraClassPricing:w.extraClassPricing};
}

export function lastClassroomResponse(request:ClassRequest){
 return request.events.findLast(event=>event.action==='rejected'||event.action==='responseEdited');
}

type Participant='teacher'|'student';
const studentActions=new Set(['approved','rejected','responseEdited','feeEdited']);
const teacherActions=new Set(['requested','requestEdited','resubmitted','proposalAccepted','cancelled']);

export function classroomUpdate(request:ClassRequest,role:Participant,sessionCancelled=false){
 if(request.hidden)return;
 const event=request.events.at(-1);
 if(!event)return;
 const closed=role==='student'&&sessionCancelled&&request.status==='approved';
 const revision=closed?'cancelled:'+event.at:event.at;
 if(request.seen?.[role]===revision||(!closed&&!(role==='student'?studentActions:teacherActions).has(event.action)))return;
 return {id:request.id,revision,kind:closed?'cancelled':event.proposal&&role==='student'?'proposal':event.action};
}

export function classroomUpdates(workspace:Workspace,role:Participant,studentId?:string){
 const roster=new Set(workspace.students.map(student=>student.id));
 const cancelled=new Set(workspace.sessions.filter(session=>session.status==='cancelled').map(session=>session.id));
 return (workspace.classRequests??[]).flatMap(request=>{
  if(!roster.has(request.studentId)||(role==='student'&&request.studentId!==studentId))return [];
  const update=classroomUpdate(request,role,!!request.sessionId&&cancelled.has(request.sessionId));
  return update?[update]:[];
 }).sort((left,right)=>right.revision.slice(-24).localeCompare(left.revision.slice(-24)));
}

export function updateClassroom(w:Workspace,studentId:string,role:Actor,action:Action,today:string,now:string):Workspace{
 const student=w.students.find(s=>s.id===studentId);
 if(action.action==='fileVisibility'||action.action==='removeFile'){
  if(role==='student')throw Error('این عملیات فقط در پنل معلم یا مدیر مجاز است.');
  const files=(w.classFiles??[]).filter(f=>f.id!==action.id||f.studentId!==studentId||action.action!=='removeFile');
  return {...w,classFiles:files.map(f=>f.id===action.id&&f.studentId===studentId&&action.action==='fileVisibility'?{...f,hidden:action.hidden}:f)};
 }
 const requests=w.classRequests??[];
 const row=requests.find(item=>item.id===action.id&&item.studentId===studentId);
 if(action.action==='request'){
  if(role!=='student'||!student||student.suspended||(!row&&requests.some(item=>item.id===action.id))||
     (row&&(row.hidden||row.events.at(-1)?.action==='proposalAccepted'||!['pending','rejected'].includes(row.status))))throw Error('امکان ثبت یا ویرایش این درخواست وجود ندارد.');
  if(row&&(row.status==='pending'||action.revision!==undefined)&&action.revision!==row.events.at(-1)?.at)throw Error('درخواست تغییر کرده است. صفحه را تازه‌سازی و دوباره بررسی کنید.');
  if(action.schedule.date<today||!upcoming(action.schedule,Date.parse(now))||action.schedule.date>shiftDay(today,classroomRequestDays)||Number(action.schedule.time.slice(0,2))*60+Number(action.schedule.time.slice(3))+action.schedule.duration>1440)throw Error('تاریخ و ساعت کلاس را بررسی کنید.');
  const quote=extraClassFee(w.extraClassPricing,action.schedule.date,action.schedule.type,action.schedule.duration);
  if(quote&&!extraClassQuoteSchema.safeParse(quote).success)throw Error('مبلغ محاسبه‌شده از سقف مجاز بیشتر است. / The calculated fee exceeds the allowed maximum.');
  if(w.extraClassPricing&&!quote)throw Error('معلم برای این روز و نوع کلاس پذیرش تک‌جلسه ندارد. / Extra classes of this format are unavailable on this day.');
  if(quote?.rate!==action.quote?.rate||quote?.currency!==action.quote?.currency)throw Error('تعرفه تغییر کرده است. برای مشاهدهٔ مبلغ جدید صفحه را تازه‌سازی کنید. / Refresh to see the updated fee.');
  const next={...row,...action.schedule,quote,id:action.id,studentId,status:'pending' as const,
   events:[...(row?.events??[]),{action:row?.status==='pending'?'requestEdited':row?'resubmitted':'requested',at:now,note:'',schedule:action.schedule,quote}].slice(-100)};
  return {...w,classRequests:[...requests.filter(item=>item!==row),next]};
 }
 if(action.action==='cancelSession'||action.action==='cancelScheduledClass'){
  const sessionId=action.action==='cancelSession'&&row?.status==='approved'&&!row.hidden?row.sessionId:
   action.action==='cancelScheduledClass'?action.id:undefined;
  const session=w.sessions.find(item=>item.id===sessionId&&item.studentId===studentId);
  if(role!=='student'||!student||!session||session.status!=='scheduled'||session.paid)
   throw Error('امکان لغو این جلسه وجود ندارد. / This class cannot be cancelled.');
  if(!studentCanCancelSession(session,Date.parse(now)))
   throw Error('مهلت لغو گذشته است. لغو فقط تا ۱۲ ساعت پیش از شروع کلاس امکان دارد. / The 12-hour cancellation window has closed.');
  const linkedRequest=requests.find(item=>item.id===session.sourceRequestId&&item.studentId===studentId&&item.sessionId===session.id);
  const prior=linkedRequest?.events.at(-1)?.at;
  const stamp=prior&&Date.parse(prior)>=Date.parse(now)?new Date(Date.parse(prior)+1).toISOString():now;
  const cancelled=changeSessionStatus({...session,cancelReason:'student',cancellationNote:action.reason,charge:false},'cancelled',stamp);
  return {...w,sessions:w.sessions.map(item=>item===session?cancelled:item),classRequests:requests.map(item=>
   item===linkedRequest?{
    ...item,status:'cancelled',events:[...item.events,{action:'cancelled',at:stamp,note:action.reason}].slice(-100),
   }:item)};
 }
 if(!row||(role==='student'&&row.hidden))throw Error('درخواست پیدا نشد.');
 const previousTime=Date.parse(row.events.at(-1)?.at??'');
 if(previousTime>=Date.parse(now))now=new Date(previousTime+1).toISOString();
 if(action.action==='markRequestSeen'){
  if(role==='admin')throw Error('فقط طرف‌های درخواست می‌توانند اعلان را خوانده‌شده کنند.');
  const cancelled=w.sessions.some(session=>session.id===row.sessionId&&session.studentId===studentId&&session.status==='cancelled');
  const update=classroomUpdate(row,role,cancelled);
  if(update?.revision!==action.revision)return w;
  return {...w,classRequests:requests.map(item=>item===row?{...row,seen:{...row.seen,[role]:action.revision}}:item)};
 }
 if(action.action==='acceptProposal'){
  const latest=row.events.at(-1);
  if(role!=='student'||!student||student.suspended||row.status!=='rejected'||!latest?.proposal||
     !['rejected','responseEdited'].includes(latest.action)||latest.at!==action.revision){
   throw Error('این پیشنهاد تغییر کرده یا دیگر قابل پذیرش نیست. / The proposal changed or is no longer available.');
  }
  const slot={...latest.proposal,duration:row.duration};
  if(slot.date<today||!upcoming(slot,Date.parse(now))||classroomConflictLookup(w,today,slot.date)(slot).length){
   throw Error('زمان پیشنهادی دیگر آزاد نیست. / The proposed time is no longer available.');
  }
  return {...w,classRequests:requests.map(item=>item===row?{
   ...row,date:slot.date,time:slot.time,quote:latest.quote,status:'pending',
   events:[...row.events,{action:'proposalAccepted',at:now,note:'',proposal:latest.proposal,quote:latest.quote}].slice(-100),
  }:item)};
 }
 if(action.action==='requestVisibility'||action.action==='removeRequest'){
  if(role!=='admin')throw Error('این عملیات فقط در پنل مدیر مجاز است.');
  return {...w,classRequests:action.action==='removeRequest'?requests.filter(item=>item!==row):
   requests.map(item=>item===row?{...row,hidden:action.hidden}:item)};
 }
 const linked=w.sessions.find(session=>session.id===row.sessionId);
 const changingFee=action.action==='approve'&&linked&&editableApprovedSession(row,linked,Date.parse(now));
 const changingReason=action.action==='reject'&&row.status==='rejected';
 let sessions=w.sessions;
 if(action.action==='cancel'){
  if(role!=='student'||!['pending','rejected'].includes(row.status))throw Error('امکان لغو این درخواست وجود ندارد.');
 }else if(role==='student'||(row.status!=='pending'&&!changingFee&&!changingReason))throw Error('درخواست در انتظار بررسی نیست.');
 let openCourses=w.openCourses;
 let sessionId=row.sessionId;
 let proposalQuote:ClassRequest['quote'];
 let fee:ClassRequest['events'][number]['fee'];
 if((action.action==='approve'||action.action==='reject')&&action.revision!==row.events.at(-1)?.at)throw Error('درخواست تغییر کرده است. صفحه را تازه‌سازی و دوباره بررسی کنید.');
 if(action.action==='reject'){
  if(!action.proposal&&!action.reason)throw Error('دلیل رد درخواست را بنویسید. / Enter a reason for declining.');
  if(action.proposal){
   const slot={...action.proposal,duration:row.duration};
   if(slot.date<today||slot.date>shiftDay(today,classroomRequestDays)||
      !upcoming(slot,Date.parse(now))||timeNumber(slot.time)+slot.duration>1440){
    throw Error('تاریخ و ساعت پیشنهادی معتبر نیست. / Choose a valid future time.');
   }
   proposalQuote=extraClassFee(w.extraClassPricing,slot.date,row.type,row.duration);
   if(proposalQuote&&!extraClassQuoteSchema.safeParse(proposalQuote).success)throw Error('مبلغ محاسبه‌شده از سقف مجاز بیشتر است. / The calculated fee exceeds the allowed maximum.');
   if(w.extraClassPricing&&!proposalQuote)throw Error('این روز برای نوع کلاس درخواستی فعال نیست. / This format is unavailable on the proposed day.');
   if(classroomConflictLookup(w,today,slot.date)(slot).length){
    throw Error('زمان پیشنهادی با برنامهٔ کلاس‌های معلم تداخل دارد. / This proposed time overlaps a class.');
   }
  }
 }
 if(action.action==='approve'){
  const approved=changingFee?linked:undefined;
  const schedule=approved??row;
  const quote=approved?undefined:row.quote;
  const currency=approved?.currency??quote?.currency??student?.currency;
  if(!student||student.suspended||!currency||schedule.date<today||!upcoming(schedule,Date.parse(now)))throw Error('زبان‌آموز یا تاریخ کلاس برای ثبت معتبر نیست.');
  const baseRate=quote?.basis?.rate??quote?.rate??action.rate;
  const baseDuration=quote?.basis?.baseDuration??(quote?row.duration:action.baseDuration??schedule.duration);
  const rate=quote?.rate??proportionalFee(baseRate,baseDuration,schedule.duration,currency);
  if(!validMoney(baseRate,currency)||!extraClassQuoteSchema.safeParse({rate,currency}).success)throw Error('مبلغ تومان باید عدد صحیح و مبلغ دلار آمریکا حداکثر دو رقم اعشار داشته باشد. / Toman amounts must be whole numbers and US dollar amounts can have up to two decimal places.');
  fee={rate,currency};
  const pricing={version:2 as const,baseRate,baseDuration,currency};
  if(approved){
   sessions=w.sessions.map(session=>session===approved?{...session,...fee,pricing}:session);
  }else{
   sessionId=crypto.randomUUID();
   const session:Session={id:sessionId,studentId,date:row.date,time:row.time,duration:row.duration,type:row.type,
    status:'scheduled',cancelReason:'student',charge:false,...fee,paid:false,paidAt:'',
    note:row.note,sourceRequestId:row.id,pricing};
   const expanded=extendCourses(w,today,row.date);
   if(classroomConflictLookup(expanded,today,row.date)(row).length){
    throw Error('زمان درخواستی با برنامهٔ کلاس‌های معلم تداخل دارد. / This request overlaps a scheduled class.');
   }
   sessions=[...expanded.sessions,session];
   openCourses=expanded.openCourses;
  }
 }
 const status: 'approved'|'rejected'|'cancelled'=action.action==='approve'?'approved':action.action==='reject'?'rejected':'cancelled';
 const eventAction=changingFee?'feeEdited':changingReason?'responseEdited':status;
 const next={...w,sessions,openCourses,classRequests:requests.map(item=>item===row?{
  ...row,status,sessionId,events:[...row.events,{action:eventAction,at:now,note:action.action==='reject'?action.reason:'',...(action.action==='reject'&&action.proposal?{proposal:action.proposal,quote:proposalQuote}:{}),...(fee?{fee}:{})}].slice(-100),
 }:item)};
 validateWorkspace(next,w);
 return next;
}
