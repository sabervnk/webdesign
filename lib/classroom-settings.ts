import type {Workspace} from './model.ts';

export const defaultClassroomSettings={requests:true,files:true,availability:true};
export type ClassroomSettings=typeof defaultClassroomSettings;
export type ClassroomFeature=keyof ClassroomSettings;

export function changesAvailability(next:Workspace,previous:Workspace){
 const students=new Map(previous.students.map(s=>[s.id,s]));
 const sessions=new Map(previous.sessions.map(s=>[s.id,s]));
 const courses=new Map(previous.openCourses?.map(c=>[c.id,c]));
 return next.students.some(s=>Boolean(s.suspended)!==Boolean(students.get(s.id)?.suspended))
  ||next.sessions.some(s=>{
   const prior=sessions.get(s.id);
   return (s.status==='scheduled'&&Boolean(s.suspended)!==Boolean(prior?.suspended))
    ||Boolean(s.courseEnded)!==Boolean(prior?.courseEnded);
  })
  ||(next.openCourses??[]).some(c=>{
   const prior=courses.get(c.id);
   return c.closedAt!==prior?.closedAt||Boolean(c.archived)!==Boolean(prior?.archived);
  })
  ||(previous.openCourses??[]).some(c=>!next.openCourses?.some(plan=>plan.id===c.id));
}
