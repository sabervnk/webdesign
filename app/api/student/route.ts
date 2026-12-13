import {learnerMeetLinks} from '@/lib/server/online-class';
import {learnerDashboard} from '@/lib/learner-dashboard';
import {financialWorkspace} from '@/lib/server/finance';
import {identity,json} from '@/lib/server/access';
import {database} from '@/db/storage';
export const dynamic='force-dynamic';
export async function GET(r:Request){
 const u=await identity(r);if(!u||u.role!=='student'||u.mustChange)return json({},403);
 const row=await database().prepare('SELECT a.student_id,w.owner_id FROM classer_accounts a JOIN teacher_workspaces w ON w.owner_id=a.teacher_id WHERE a.id=? AND a.active=1 AND a.role=?').bind(u.id,'student').first<{student_id:string,owner_id:string}>();
 if(!row)return json({unlinked:true,error:'پروندهٔ شما هنوز متصل نیست. / No linked student record.'},404);
 const w=(await financialWorkspace(row.owner_id))?.data,s=w?.students.find(x=>x.id===row.student_id);
 if(!w||!s||w.demo)return json({error:'پروندهٔ شما در دسترس نیست. / Your student record is unavailable.'},404);
 return json(learnerDashboard(w,s,await learnerMeetLinks(row.owner_id,s.id)));
}
