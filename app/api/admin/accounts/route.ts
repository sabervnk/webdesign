import {normalizeMobile,mobileValid} from '@/lib/account-contact';
import {removeIdentity,drainMedia} from '@/lib/server/delete-account';
import {isVeryWeakPassword} from '@/lib/password-policy';
import {z} from 'zod';
import {identity,json,payload,validOrigin,superAdministrator} from '@/lib/server/access';
import {hashPassword,issueRecovery,passwordValid,usernameValid,type AccountRow} from '@/lib/server/accounts';
import {database} from '@/db/storage';
import {requestFailure} from '@/lib/server/http';
export const dynamic='force-dynamic';
const weakPassword=()=>json({error:'رمز خیلی ضعیف است. رمز قوی‌تری انتخاب کنید. / Choose a stronger password.'},400);
const forbidden=()=>json({},403);
const role=z.enum(['admin','teacher','student']);
const values=z.object({username:z.string().trim().toLowerCase().refine(usernameValid),name:z.string().trim().min(2).max(100),email:z.string().trim().toLowerCase().max(200).email(),phone:z.string().transform(normalizeMobile).refine(mobileValid),role,teacherId:z.string().max(160).optional(),studentId:z.string().max(100).optional(),active:z.boolean().default(true)});
const teacherExists=async(id:string)=>!!await database().prepare('SELECT 1 AS present WHERE NOT EXISTS(SELECT 1 FROM classer_accounts WHERE id=? AND role=?) AND NOT EXISTS(SELECT 1 FROM classer_administrator_ids WHERE owner_id=?) AND ( EXISTS(SELECT 1 FROM teacher_workspaces WHERE owner_id=?) OR EXISTS(SELECT 1 FROM teacher_public_profiles WHERE owner_id=?) OR EXISTS(SELECT 1 FROM classer_accounts WHERE id=? AND role=?))').bind(id,'admin',id,id,id,id,'teacher').first();
async function validStudent(teacherId?:string,studentId?:string){
 if(!teacherId||!studentId||!await teacherExists(teacherId))return false;
 const row=await database().prepare('SELECT data FROM teacher_workspaces WHERE owner_id=?').bind(teacherId).first<{data:string}>();
 return !!row&&!JSON.parse(row.data).demo&&JSON.parse(row.data).students.some((s:{id:string})=>s.id===studentId);
}
export async function GET(r:Request){
 const u=await identity(r);if(!u?.isAdmin)return forbidden();
 if(superAdministrator(u))await drainMedia();
 const a=await database().prepare('SELECT id,username,name,email,phone,role,active,must_change,teacher_id,student_id,created_at FROM classer_accounts ORDER BY created_at DESC LIMIT 1000').all();
 const legacy=await database().prepare(`WITH owners AS (SELECT owner_id AS id FROM teacher_workspaces UNION SELECT owner_id FROM teacher_public_profiles)
 SELECT owners.id,'' AS username,COALESCE(json_extract(w.data,'$.profile.name'),json_extract(p.data,'$.name'),owners.id) AS name,COALESCE(json_extract(w.data,'$.profile.email'),'') AS email,COALESCE(json_extract(w.data,'$.profile.phone'),'') AS phone,'teacher' AS role,1 AS active,0 AS must_change,NULL AS teacher_id,NULL AS student_id,1 AS legacy
 FROM owners LEFT JOIN teacher_workspaces w ON w.owner_id=owners.id LEFT JOIN teacher_public_profiles p ON p.owner_id=owners.id WHERE NOT EXISTS(SELECT 1 FROM classer_accounts a WHERE a.id=owners.id) AND NOT EXISTS(SELECT 1 FROM classer_administrator_ids r WHERE r.owner_id=owners.id) LIMIT 1000`).all();
 return json({accounts:[...a.results,...legacy.results]});
}
export async function DELETE(r:Request){
 const u=await identity(r);if(!superAdministrator(u)||!u||!validOrigin(r))return forbidden();
 try{
  const b=await payload(r,2000);
  if(typeof b.teacherId==='string'&&typeof b.studentId==='string'&&b.teacherId.length<=160&&b.studentId.length<=80&&b.teacherId&&b.studentId){const status=await removeIdentity('',u.id,{teacherId:b.teacherId,studentId:b.studentId});return json({deleted:status===200},status)}
  if(typeof b.id!=='string'||!b.id||b.id.length>160)return json({},400);
  const status=await removeIdentity(b.id,u.id);
  return json(status===200?{deleted:true}:{error:status===403?'حساب مالک یا حساب خودتان قابل حذف نیست. / The owner account and your own account cannot be deleted.':'کاربر پیدا نشد. / User not found.'},status);
 }catch(e){return requestFailure(e,'حذف کاربر انجام نشد. / Could not delete the user.')}
}
export async function POST(r:Request){
 const u=await identity(r);if(!u?.isAdmin||!validOrigin(r))return forbidden();
 let stage='validation';
 try{
  const b=await payload(r,12000),v=values.safeParse(b);
  if(!v.success||typeof b.password!=='string'||!passwordValid(b.password))return json({error:'نام کاربری، اطلاعات و رمز موقت (حداقل ۸ نویسه) را بررسی کنید. / Check account details and temporary password.'},400);
  if(isVeryWeakPassword(b.password))return weakPassword();
  const a=v.data;if(a.role==='admin'&&!superAdministrator(u))return forbidden();const existing=typeof b.existingTeacher==='string'?b.existingTeacher:'';
  if(existing&&(a.role!=='teacher'||!await teacherExists(existing)))return json({error:'فضای معلم معتبر نیست. / Invalid existing teacher.'},400);
  if(a.role==='student'&&!await validStudent(a.teacherId,a.studentId))return json({error:'زبان‌آموز واقعی را از پروندهٔ یک معلم انتخاب کنید. / Choose a real student from a teacher workspace.'},400);
  const id=existing||'account-'+crypto.randomUUID();
  stage='hash';
  const passwordHash=await hashPassword(b.password);
  stage='insert';
  const suspended=existing&&await database().prepare('SELECT 1 FROM classer_suspended_legacy_teachers WHERE owner_id=?').bind(existing).first();
  const result=await database().prepare('INSERT OR IGNORE INTO classer_accounts (id,username,name,email,phone,role,password_hash,active,must_change,teacher_id,student_id,created_at) SELECT ?,?,?,?,?,?,?,?,1,?,?,? WHERE NOT EXISTS(SELECT 1 FROM classer_accounts WHERE lower(trim(email))=?)').bind(id,a.username,a.name,a.email,a.phone,a.role,passwordHash,Number(a.active&&!suspended),a.role==='student'?a.teacherId!:null,a.role==='student'?a.studentId!:null,new Date().toISOString(),a.email).run();
  return result.meta.changes?json({id},201):json({error:'نام کاربری، ایمیل یا فضای معلم از قبل حساب دارد. / Username, email or teacher is already linked.'},409);
 }catch(e){if(stage!=='validation')console.error('Account creation failed at '+stage,e instanceof Error?e.name:'unknown');return requestFailure(e,'ایجاد حساب ممکن نشد. / Could not create the account.')}
}
export async function PATCH(r:Request){
 const u=await identity(r);if(!u?.isAdmin||!validOrigin(r))return forbidden();
 try{
  const b=await payload(r,12000);if(typeof b.id!=='string'||b.id===u.id)return forbidden();
  const db=database(),a=await db.prepare('SELECT * FROM classer_accounts WHERE id=?').bind(b.id).first<AccountRow>();
  const toggle=b.action==='deactivate'||b.action==='activate';
  if(!a&&toggle){
   if(!await teacherExists(b.id))return json({},404);
   const query=b.action==='deactivate'
    ?'INSERT OR IGNORE INTO classer_suspended_legacy_teachers SELECT ? WHERE NOT EXISTS(SELECT 1 FROM classer_accounts WHERE id=?)'
    :'DELETE FROM classer_suspended_legacy_teachers WHERE owner_id=? AND NOT EXISTS(SELECT 1 FROM classer_accounts WHERE id=?)';
   await db.prepare(query).bind(b.id,b.id).run();
   return json({saved:true});
  }
  if(!a)return json({},404);if(a.role==='admin'&&!superAdministrator(u))return forbidden();
  if(b.action==='recovery'){
   if(!a.active)return json({error:'ابتدا حساب را فعال کنید. / Activate this account first.'},409);
   return json({code:await issueRecovery(a),minutes:30});
  }
  if(b.action==='password'){
   if(typeof b.password!=='string'||!passwordValid(b.password))return json({error:'رمز موقت حداقل ۸ نویسه باشد. / Temporary password must be at least 8 characters.'},400);
   if(isVeryWeakPassword(b.password))return weakPassword();
   const changed=await db.prepare('UPDATE classer_accounts SET password_hash=?,epoch=epoch+1,must_change=1 WHERE id=? AND epoch=?').bind(await hashPassword(b.password),a.id,a.epoch).run();
   return changed.meta.changes?json({saved:true}):json({},409);
  }
  if(b.action==='deactivate'||b.action==='activate'){
   const active=b.action==='activate'?1:0;
   const changed=await db.prepare('UPDATE classer_accounts SET active=?,epoch=epoch+1 WHERE id=? AND epoch=?').bind(active,a.id,a.epoch).run();
   if(!changed.meta.changes)return json({error:'وضعیت حساب تغییر کرده است. دوباره تلاش کنید. / The account changed. Try again.'},409);
   return json({saved:true});
  }
  const v=values.safeParse(b);
  if(!v.success)return json({error:'اطلاعات حساب معتبر نیست. / Check the account fields.'},400);
  const p=v.data;if(p.role==='admin'&&!superAdministrator(u))return forbidden();
  if(p.role==='student'&&!await validStudent(p.teacherId,p.studentId))return json({error:'معلم و زبان‌آموز معتبر نیستند. / Choose a valid teacher and student.'},400);
  const updated=await db.prepare('UPDATE OR IGNORE classer_accounts SET username=?,name=?,email=?,phone=?,role=?,active=?,teacher_id=?,student_id=?,epoch=epoch+1 WHERE id=? AND epoch=? AND NOT EXISTS(SELECT 1 FROM classer_accounts other WHERE lower(trim(other.email))=? AND other.id<>?)').bind(p.username,p.name,p.email,p.phone,p.role,Number(p.active),p.role==='student'?p.teacherId!:null,p.role==='student'?p.studentId!:null,a.id,a.epoch,p.email,a.id).run();
  if(updated.meta.changes){const row=await db.prepare('SELECT data,version FROM teacher_workspaces WHERE owner_id=?').bind(a.id).first<{data:string;version:number}>();if(row){const w=JSON.parse(row.data);w.profile={...w.profile,name:p.name,email:p.email,phone:p.phone};await db.prepare('UPDATE teacher_workspaces SET data=?,version=version+1,updated_at=? WHERE owner_id=? AND version=?').bind(JSON.stringify(w),new Date().toISOString(),a.id,row.version).run()}}
  return updated.meta.changes?json({saved:true}):json({error:'نام کاربری تکراری است یا حساب تغییر کرده. / Username already taken or account changed.'},409);
 }catch(e){return requestFailure(e,'به‌روزرسانی حساب انجام نشد. / Could not update the account.')}
}
