import {z} from 'zod';
import {adminLearner,learnerKey} from '@/lib/admin-learner';
import {database} from '@/db/storage';
import {identity,json,payload,validOrigin} from '@/lib/server/access';
import {financialWorkspace,commissionPolicy,referralCommissionColumns} from '@/lib/server/finance';
import {workspaceSchema,emptyWorkspace,billable} from '@/lib/model';
import {normalizeFinance,defaultCommission,referralCommissions,type ReferralCommission} from '@/lib/finance';
import {feeSplit,splitTotals} from '@/lib/finance';
import {RequestError,requestFailure} from '@/lib/server/http';
export const dynamic='force-dynamic';
export async function GET(r:Request){if(!(await identity(r))?.isAdmin)return json({},403);try{
 const db=database();const params=new URL(r.url).searchParams;const requested=params.get('ownerId'),view=params.get('view'),rosterOnly=view==='roster',summaryOnly=view==='summary';const missing=await db.prepare(`WITH teachers AS (
  SELECT id FROM classer_accounts WHERE role='teacher' UNION SELECT owner_id FROM teacher_public_profiles
 ) SELECT t.id,COALESCE(a.name,json_extract(p.data,'$.name')) AS name,COALESCE(a.email,'') AS email,COALESCE(a.phone,'') AS phone
 FROM teachers t LEFT JOIN classer_accounts a ON a.id=t.id LEFT JOIN teacher_public_profiles p ON p.owner_id=t.id
 WHERE (? IS NULL OR t.id=?) AND (a.id IS NULL OR a.role='teacher') AND NOT EXISTS(SELECT 1 FROM classer_administrator_ids r WHERE r.owner_id=t.id)
 AND NOT EXISTS(SELECT 1 FROM teacher_workspaces w WHERE w.owner_id=t.id) LIMIT 1000`).bind(requested,requested).all<{id:string;name:string;email:string;phone:string}>();for(const a of missing.results){const w=emptyWorkspace(a.email);w.profile.name=a.name;w.profile.phone=a.phone;await db.prepare('INSERT OR IGNORE INTO teacher_workspaces (owner_id,data,version,updated_at) VALUES (?,?,1,?)').bind(a.id,JSON.stringify(w),new Date().toISOString()).run()}const [owners,policies,referrals,accounts]=await Promise.all([
 db.prepare("SELECT w.owner_id AS id,w.data,COALESCE(json_extract(p.data,'$.name'),json_extract(w.data,'$.profile.name')) || CASE WHEN EXISTS(SELECT 1 FROM classer_administrator_ids r WHERE r.owner_id=w.owner_id) OR EXISTS(SELECT 1 FROM classer_accounts a WHERE a.id=w.owner_id AND a.role='admin') THEN ' · پروندهٔ قدیمی مدیریت' ELSE '' END AS name FROM teacher_workspaces w LEFT JOIN teacher_public_profiles p ON p.owner_id=w.owner_id WHERE (? IS NULL OR w.owner_id=?) ORDER BY name LIMIT 500").bind(requested,requested).all<{id:string;name:string;data:string}>(),
 db.prepare('SELECT owner_id,data,version FROM classer_commissions WHERE (? IS NULL OR owner_id=?)').bind(requested,requested).all<{owner_id:string;data:string;version:number}>(),
 db.prepare(`SELECT ${referralCommissionColumns},json_extract(data,'$.teacherOwnerId') AS owner FROM site_inquiries WHERE json_extract(data,'$.forwardedAt') IS NOT NULL AND (? IS NULL OR json_extract(data,'$.teacherOwnerId')=?)`).bind(requested,requested).all<ReferralCommission&{owner:string}>(),
 summaryOnly?Promise.resolve({results:[]}):db.prepare("SELECT id,teacher_id,student_id,email,phone,active FROM classer_accounts WHERE role='student' AND teacher_id IS NOT NULL AND student_id IS NOT NULL AND (? IS NULL OR teacher_id=?) ORDER BY active DESC,created_at DESC").bind(requested,requested).all<{id:string;teacher_id:string;student_id:string;email:string;phone:string;active:number}>(),
 ]);
 const linked=new Map<string,typeof accounts.results[number]>();
 for(const account of accounts.results){
  const key=learnerKey(account.teacher_id,account.student_id);
  if(!linked.has(key))linked.set(key,account);
 }
 const refsByOwner=new Map<string,ReferralCommission[]>();
 for(const row of referrals.results){
  const entries=refsByOwner.get(row.owner)??[];
  entries.push(row);
  refsByOwner.set(row.owner,entries);
 }
 const policiesByOwner=new Map(policies.results.map(row=>[row.owner_id,row]));
 const teachers=[],billableSessions=[];
 for(const owner of owners.results){
  const raw=workspaceSchema.parse(JSON.parse(owner.data));
  if(raw.demo)raw.students=[];
  if(raw.demo||rosterOnly)raw.sessions=[];
  const row=policiesByOwner.get(owner.id);
  const policy={...(row?{...JSON.parse(row.data),version:row.version}:defaultCommission),...referralCommissions(refsByOwner.get(owner.id)??[])};
  const data=normalizeFinance(raw,policy);
  if(summaryOnly){for(const session of data.sessions)if(billable(session))billableSessions.push(session);continue;}
  teachers.push({id:owner.id,name:owner.name,policy,students:data.students.map(student=>adminLearner(student,linked.get(learnerKey(owner.id,student.id)))),sessions:data.sessions.map(s=>({id:s.id,studentId:s.studentId,date:s.date,time:s.time,duration:s.duration,status:s.status,charge:s.charge,cancelReason:s.cancelReason,paid:s.paid,paidAt:s.paidAt,rate:s.rate,currency:s.currency,pricing:s.pricing,commissionPercent:s.commissionPercent??0,split:feeSplit(s)}))});
 }
 if(summaryOnly)return json({due:splitTotals(billableSessions.filter(s=>!s.paid)),paid:splitTotals(billableSessions.filter(s=>s.paid))});
 return json({teachers});
 }catch(e){if(e instanceof z.ZodError)e=new RequestError('فیلدهای گزارش معتبر نیستند. / Invalid form fields.',400);return requestFailure(e,'دریافت گزارش مالی انجام نشد. / Could not load finance report.')}}
const input=z.object({ownerId:z.string().min(1).max(160),version:z.number().int().min(0),percent:z.number().min(0).max(100).multipleOf(.01),sessions:z.record(z.string().max(80),z.number().min(0).max(100).multipleOf(.01)).refine(v=>Object.keys(v).length<=10000).optional(),students:z.record(z.string().max(80),z.number().min(0).max(100).multipleOf(.01)).refine(v=>Object.keys(v).length<=2000)});
export async function PUT(r:Request){if(!(await identity(r))?.isAdmin||!validOrigin(r))return json({},403);try{
 const parsed=input.safeParse(await payload(r,120000));if(!parsed.success)return json({error:'تنظیمات سهم معتبر نیست. / Invalid commission fields.'},400);const x=parsed.data,db=database();const w=await financialWorkspace(x.ownerId);if(!w)return json({},404);
 if(w.policy.version!==x.version)return json({error:'درصدها تغییر کرده‌اند؛ دوباره بارگیری کنید. / Commission policy changed. Reload.'},409);
 if(Object.keys(x.students).some(id=>!w.data.students.some(s=>s.id===id)))return json({error:'زبان‌آموز پیدا نشد. / Student not found.'},400);
 const sessions=x.sessions??w.policy.sessions??{};if(Object.keys(sessions).some(id=>!w.data.sessions.some(s=>s.id===id)))return json({error:'کلاس پیدا نشد. / Class not found.'},400);if(w.data.sessions.some(s=>s.paid&&sessions[s.id]!==w.policy.sessions?.[s.id]))return json({error:'سهم کلاس تسویه‌شده قابل تغییر نیست. / You cannot change the commission for a settled class.'},409);
 const data=JSON.stringify({percent:x.percent,students:x.students,sessions}),now=new Date().toISOString();
 const changed=x.version===0?await db.prepare('INSERT OR IGNORE INTO classer_commissions (owner_id,data,version,updated_at) VALUES (?,?,1,?)').bind(x.ownerId,data,now).run():await db.prepare('UPDATE classer_commissions SET data=?,version=version+1,updated_at=? WHERE owner_id=? AND version=?').bind(data,now,x.ownerId,x.version).run();
 if(!changed.meta.changes)return json({error:'Commission policy changed. Reload.'},409);
 await financialWorkspace(x.ownerId);return json({policy:await commissionPolicy(x.ownerId)});
 }catch(e){return requestFailure(e,'ذخیره سهم مدیر انجام نشد. / Could not save commission.')}}
