import {shiftDay} from './class-form.ts';
import {weeklyClassDates,recurringSessions,maxCourseDays} from './class-recurrence.ts';
import {changeSessionStatus} from './session-policy.ts';
import type {Session,Workspace} from './model.ts';

export const courseLookahead = 42;
export type OpenCourse = NonNullable<Workspace['openCourses']>[number];

function openCourseDates(start:string,through:string,weekdays:number[]){
 const dates:string[]=[];
 for(let first=start;first<=through;){
  const limit=shiftDay(first,maxCourseDays-1);
  const last=limit<through?limit:through;
  dates.push(...weeklyClassDates(first,{endDate:last,weekdays}));
  first=shiftDay(last,1);
 }
 return dates;
}

export function extendCourses(workspace:Workspace,today:string,through=shiftDay(today,courseLookahead)){
 const plans=workspace.openCourses??[];
 const sessions=[...workspace.sessions];
 const occupied=new Map<string,Session[]>();
 const students=new Map(workspace.students.map(student=>[student.id,student]));
 const minutes=(time:string)=>Number(time.slice(0,2))*60+Number(time.slice(3));
 const reserve=(session:Session)=>{
  if(session.status==='cancelled'||session.suspended||
    (session.status==='scheduled'&&students.get(session.studentId)?.suspended))return;
  const day=occupied.get(session.date)??[];
  day.push(session);
  occupied.set(session.date,day);
 };
 for(const session of sessions)reserve(session);
 const ids=new Set(sessions.map(session=>session.id));
 let changed=false;
 const openCourses=plans.map(plan=>{
  const student=students.get(plan.template.studentId);
  if(plan.closedAt||!student||student.suspended||plan.generatedThrough>=through||sessions.length>=10000)return plan;
  const start=[today,plan.template.date,shiftDay(plan.generatedThrough,1)].sort().at(-1)!;
  if(start>through)return plan;
  let generatedThrough=through;
  for(const session of recurringSessions(plan.template,openCourseDates(start,through,plan.weekdays))){
   if(sessions.length>=10000){generatedThrough=shiftDay(session.date,-1);break}
   const time=minutes(session.time);
   if((occupied.get(session.date)??[]).some(other=>time<minutes(other.time)+other.duration&&minutes(other.time)<time+session.duration))session.suspended=true;
   if(ids.has(session.id))session.id=crypto.randomUUID();
   ids.add(session.id);
   sessions.push(session);
   reserve(session);
  }
  changed=true;
  return {...plan,generatedThrough};
 });
 return changed?{...workspace,sessions,openCourses}:workspace;
}

export function changeCourseAvailability(w:Workspace,id:string,today:string,action:'close'|'reopen'|'archive'){
 return {...w,
  openCourses:w.openCourses?.map(plan=>plan.id===id?{...plan,
   closedAt:action==='reopen'?undefined:plan.closedAt??new Date().toISOString(),
   archived:action==='archive'?true:undefined,
   generatedThrough:action==='reopen'?[plan.generatedThrough,shiftDay(today,-1)].sort().at(-1)!:plan.generatedThrough,
  }:plan),
  sessions:w.sessions.map(session=>{
   if(session.seriesId!==id||session.paid||session.date<today)return session;
   if(action==='reopen')return session.status==='cancelled'&&session.courseEnded
    ? {...changeSessionStatus(session,'scheduled'),courseEnded:undefined}
    : session;
   return session.seriesId===id&&!session.paid&&session.status==='scheduled'&&session.date>=today
   ? {...changeSessionStatus(session,'cancelled'),cancelReason:'teacher' as const,charge:false,courseEnded:true}
   : session;
  }),
 };
}
