import {z} from 'zod';
import {classroomScheduleSchema as schedule} from './classroom-schemas.ts';
import {shiftDay} from './class-form.ts';
import {changeSessionStatus,sessionEndTimestamp} from './session-policy.ts';
import {classIsPaused} from './class-suspension.ts';
import {extendCourses} from './open-courses.ts';
import {validateWorkspace,type Session,type Workspace} from './model.ts';

export const classroomActionSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('request'),id:z.string().uuid(),schedule}),
 z.object({action:z.literal('cancel'),id:z.string().uuid()}),
 z.object({action:z.literal('cancelSession'),id:z.string().uuid()}),
 z.object({action:z.literal('approve'),id:z.string().uuid(),rate:z.number().min(0).max(100000000),revision:z.string()}),
 z.object({action:z.literal('reject'),id:z.string().uuid(),reason:z.string().trim().min(1).max(2000),revision:z.string()}),
 z.object({action:z.literal('requestVisibility'),id:z.string().uuid(),hidden:z.boolean()}),
 z.object({action:z.literal('removeRequest'),id:z.string().uuid()}),
 z.object({action:z.literal('fileVisibility'),id:z.string().uuid(),hidden:z.boolean()}),
 z.object({action:z.literal('removeFile'),id:z.string().uuid()}),
]);
type Actor='student'|'teacher'|'admin';
type Action=z.infer<typeof classroomActionSchema>;
type TrackedRequest=NonNullable<Workspace['classRequests']>[number]&{
 session?:Pick<Session,'date'|'time'|'duration'|'type'|'status'|'paid'|'rate'|'currency'>&{paused:boolean};
};

export function classroomData(w:Workspace,studentId:string,role:Actor){
 const visible=(item:{studentId:string;hidden?:boolean})=>item.studentId===studentId&&(role!=='student'||!item.hidden);
 const student=w.students.find(s=>s.id===studentId);
 const sessions=new Map(w.sessions.filter(session=>session.studentId===studentId).map(session=>[session.id,session]));
 const requests=(w.classRequests??[]).filter(visible).map<TrackedRequest>(request=>{
  const session=request.sessionId?sessions.get(request.sessionId):undefined;
  if(!session)return request;
  const {date,time,duration,type,status,paid,rate,currency}=session;
  return {...request,session:{date,time,duration,type,status,paid,rate,currency,paused:classIsPaused(session,student)}};
 });
 return {requests,files:(w.classFiles??[]).filter(visible),paused:!!student?.suspended};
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
     (row&&(row.hidden||row.status!=='rejected')))throw Error('امکان ثبت یا ویرایش این درخواست وجود ندارد.');
  if(action.schedule.date<today||sessionEndTimestamp(action.schedule)-action.schedule.duration*60000<=Date.parse(now)||action.schedule.date>shiftDay(today,400)||Number(action.schedule.time.slice(0,2))*60+Number(action.schedule.time.slice(3))+action.schedule.duration>1440)throw Error('تاریخ و ساعت کلاس را بررسی کنید.');
  const next={...action.schedule,id:action.id,studentId,status:'pending' as const,
   events:[...(row?.events??[]),{action:row?'resubmitted':'requested',at:now,note:'',schedule:action.schedule}].slice(-100)};
  return {...w,classRequests:[...requests.filter(item=>item!==row),next]};
 }
 if(!row||(role==='student'&&row.hidden))throw Error('درخواست پیدا نشد.');
 if(action.action==='requestVisibility'||action.action==='removeRequest'){
  if(role!=='admin')throw Error('این عملیات فقط در پنل مدیر مجاز است.');
  return {...w,classRequests:action.action==='removeRequest'?requests.filter(item=>item!==row):
   requests.map(item=>item===row?{...row,hidden:action.hidden}:item)};
 }
 let sessions=w.sessions;
 if(action.action==='cancelSession'){
  const session=sessions.find(session=>session.id===row.sessionId&&session.studentId===studentId);
  if(role!=='student'||row.status!=='approved'||!session||session.status!=='scheduled'||session.paid||sessionEndTimestamp(session)-session.duration*60000<=Date.parse(now))throw Error('امکان لغو این جلسه وجود ندارد.');
  const cancelled=changeSessionStatus({...session,cancelReason:'student',charge:false},'cancelled',now);
  sessions=sessions.map(item=>item===session?cancelled:item);
 }else if(action.action==='cancel'){
  if(role!=='student'||!['pending','rejected'].includes(row.status))throw Error('امکان لغو این درخواست وجود ندارد.');
 }else if(role==='student'||row.status!=='pending')throw Error('درخواست در انتظار بررسی نیست.');
 let openCourses=w.openCourses;
 let sessionId=row.sessionId;
 if((action.action==='approve'||action.action==='reject')&&action.revision!==row.events.at(-1)?.at)throw Error('درخواست تغییر کرده است. صفحه را تازه‌سازی و دوباره بررسی کنید.');
 if(action.action==='approve'){
  if(!student||student.suspended||row.date<today||sessionEndTimestamp(row)-row.duration*60000<=Date.parse(now))throw Error('زبان‌آموز یا تاریخ کلاس برای ثبت معتبر نیست.');
  sessionId=crypto.randomUUID();
  const session:Session={id:sessionId,studentId,date:row.date,time:row.time,duration:row.duration,type:row.type,
   status:'scheduled',cancelReason:'student',charge:false,rate:action.rate,currency:student.currency,paid:false,paidAt:'',
   note:row.note,sourceRequestId:row.id,pricing:{version:2,baseRate:action.rate,baseDuration:row.duration,currency:student.currency}};
  const expanded=extendCourses(w,today,row.date);
  sessions=[...expanded.sessions,session];
  openCourses=expanded.openCourses;
 }
 const status: 'approved'|'rejected'|'cancelled'=action.action==='approve'?'approved':action.action==='reject'?'rejected':'cancelled';
 const next={...w,sessions,openCourses,classRequests:requests.map(item=>item===row?{
  ...row,status,sessionId,events:[...row.events,{action:status,at:now,note:action.action==='reject'?action.reason:'',...(action.action==='approve'&&student?{fee:{rate:action.rate,currency:student.currency}}:{})}].slice(-100),
 }:item)};
 validateWorkspace(next,w);
 return next;
}
