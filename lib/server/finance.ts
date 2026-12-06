import {extendCourses} from '@/lib/open-courses';
import {tehranDay} from '@/lib/session-policy';
import {database} from '@/db/storage';
import {defaultCommission,normalizeFinance,referralCommissions,type CommissionPolicy,type ReferralCommission} from '@/lib/finance';
import {workspaceSchema,type Workspace} from '@/lib/model';
export const referralCommissionColumns="id,json_extract(data,'$.commissionPercent') AS percent,json_extract(data,'$.schedule') IS NOT NULL AS booked";
export async function commissionPolicy(ownerId:string):Promise<CommissionPolicy>{
 const db=database();
 const [row,refs]=await Promise.all([
  db.prepare('SELECT data,version FROM classer_commissions WHERE owner_id=?').bind(ownerId).first<{data:string;version:number}>(),
  db.prepare(`SELECT ${referralCommissionColumns} FROM site_inquiries WHERE json_extract(data,'$.teacherOwnerId')=? AND json_extract(data,'$.forwardedAt') IS NOT NULL`).bind(ownerId).all<ReferralCommission>(),
 ]);
 return {...(row?{...JSON.parse(row.data),version:row.version}:defaultCommission),...referralCommissions(refs.results)};
}
export async function financialWorkspace(ownerId:string){
 const db=database(),policy=await commissionPolicy(ownerId);
 for(let attempt=0;attempt<3;attempt++){
  const row=await db.prepare('SELECT data,version FROM teacher_workspaces WHERE owner_id=?').bind(ownerId).first<{data:string;version:number}>();if(!row)return null;
  const previous=workspaceSchema.parse(JSON.parse(row.data)),data=normalizeFinance(extendCourses(previous,tehranDay()),policy);
  if(JSON.stringify(data)===JSON.stringify(previous))return {data,version:row.version,policy};
  const changed=await db.prepare('UPDATE teacher_workspaces SET data=?,version=version+1,updated_at=? WHERE owner_id=? AND version=?').bind(JSON.stringify(data),new Date().toISOString(),ownerId,row.version).run();
  if(changed.meta.changes)return {data,version:row.version+1,policy};
 }
 throw Error('Workspace changed; reload.');
}
