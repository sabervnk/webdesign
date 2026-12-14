import {onlineClassAvailable} from './online-class.ts';
import {classIsPaused} from './class-suspension.ts';
import {billable,type Student,type Workspace} from './model.ts';

export function learnerDashboard(workspace:Workspace,student:Student,meetLink?:(id:string)=>string|null,lesson?:(id:string)=>{goal:string;venue:string}|undefined){
 return {
  name:student.name,gender:student.gender,language:student.language,teacher:workspace.profile.name,level:student.level,suspended:!!student.suspended,
  skills:student.skills,calendar:workspace.profile.calendar==='gregory'?'gregory' as const:'persian' as const,
  assessments:workspace.assessments.filter(item=>item.studentId===student.id).map(({id,date,skills})=>({id,date,skills})),
  sessions:workspace.sessions.filter(session=>session.studentId===student.id).map(session=>{
   const {id,date,time,duration,type,status,rate,currency,paid,cancellationNote}=session;
   const suspended=classIsPaused(session,student);
   const meetUrl=!suspended&&onlineClassAvailable(session)?meetLink?.(id)??null:null;
   const plan=lesson?.(id);
   return {goal:plan?.goal,venue:plan?.venue,id,date,time,duration,type,status,rate,currency,paid,cancellationNote,billable:billable(session),suspended,meetUrl};
  }),
 };
}
export type LearnerDashboard=ReturnType<typeof learnerDashboard>;
export type LearnerSession=LearnerDashboard['sessions'][number];
