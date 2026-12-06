import {classIsPaused} from './class-suspension.ts';
import {billable,type Student,type Workspace} from './model.ts';

export function learnerDashboard(workspace:Workspace,student:Student){
 return {
  name:student.name,gender:student.gender,language:student.language,teacher:workspace.profile.name,level:student.level,suspended:!!student.suspended,
  skills:student.skills,calendar:workspace.profile.calendar==='gregory'?'gregory' as const:'persian' as const,
  assessments:workspace.assessments.filter(item=>item.studentId===student.id).map(({id,date,skills})=>({id,date,skills})),
  sessions:workspace.sessions.filter(session=>session.studentId===student.id).map(session=>{
   const {id,date,time,duration,type,status,rate,currency,paid,cancellationNote}=session;
   return {id,date,time,duration,type,status,rate,currency,paid,cancellationNote,billable:billable(session),suspended:classIsPaused(session,student)};
  }),
 };
}
export type LearnerDashboard=ReturnType<typeof learnerDashboard>;
export type LearnerSession=LearnerDashboard['sessions'][number];
