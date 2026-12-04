import {classIsPaused} from './class-suspension.ts';
import {timeNumber,type Session,type Workspace} from './model.ts';
import {extendCourses} from './open-courses.ts';

type Interval = Pick<Session,'date'|'time'|'duration'>;
export type ClassroomConflict = Pick<Session,'id'|'time'|'duration'> & {studentName?:string};

export function classroomConflictLookup(workspace:Workspace,today:string,through:string){
 const students=new Map(workspace.students.map(student=>[student.id,student]));
 const days=new Map<string,ClassroomConflict[]>();
 for(const session of extendCourses(workspace,today,through).sessions){
  const student=students.get(session.studentId);
  if(session.status==='cancelled'||classIsPaused(session,student))continue;
  const entries=days.get(session.date)??[];
  entries.push({id:session.id,time:session.time,duration:session.duration,studentName:student?.name});
  days.set(session.date,entries);
 }
 return (interval:Interval)=>{
  const start=timeNumber(interval.time),end=start+interval.duration;
  return (days.get(interval.date)??[]).filter(session=>{
   const otherStart=timeNumber(session.time);
   return start<otherStart+session.duration&&otherStart<end;
  }).sort((a,b)=>a.time.localeCompare(b.time));
 };
}
