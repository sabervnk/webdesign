import TeacherWorkspace from '../workspace';
import {requireRole} from '@/lib/server/access';
import {notFound,redirect} from 'next/navigation';

export const dynamic='force-dynamic';

export default async function WorkspacePage({params,searchParams}:{
 params:Promise<{path:string[]}>;
 searchParams:Promise<{tab?:string|string[]}>;
}){
 const {path}=await params;
 if(path[0]==='settings'&&path.length===1)redirect('/studio?tab=account');
 if(path[0]==='studio'&&path.length===1&&(await searchParams).tab==='reviews')redirect('/reviews');
 if(!['students','schedule','class-requests','class-materials','finance','messages','reviews','studio','journal'].includes(path[0]))notFound();
 return <ProtectedWorkspace/>;
}

async function ProtectedWorkspace(){
 await requireRole('teacher');
 return <TeacherWorkspace/>;
}
