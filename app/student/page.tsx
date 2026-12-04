import {requireRole} from '@/lib/server/access';
import StudentPanel from './student-panel';
export const dynamic='force-dynamic';
export default async function StudentPage({searchParams}:{
 searchParams:Promise<{view?:string|string[];session?:string|string[]}>;
}){
 await requireRole('student');
 const {view,session}=await searchParams;
 return <StudentPanel view={typeof view==='string'?view:undefined} sessionId={typeof session==='string'?session:undefined}/>;
}
