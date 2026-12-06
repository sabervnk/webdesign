import {profileContact} from '@/lib/profile-contact';
import {normalizeFinance} from '@/lib/finance';
import {commissionPolicy,financialWorkspace} from '@/lib/server/finance';
import {ownedArticleMedia} from '@/lib/server/blog-media';
import {database} from '@/db/storage';
import {identity,json,payload,validOrigin} from '@/lib/server/access';
import {workspaceSchema,validateWorkspace,emptyWorkspace,type Workspace} from '@/lib/model';
import {publicProfileSchema,articleSchema,initialPublicProfile} from '@/lib/catalogue';
import {requestFailure} from '@/lib/server/http';
export const dynamic='force-dynamic';
type RecordRow={data:string,version:number};
const decode=<T extends RecordRow>(row:T|null)=>row?{...row,data:JSON.parse(row.data)}:null;
function visibleWorkspace(data:Workspace):Workspace{
 return {...data,messages:[],classRequests:undefined,classFiles:undefined,classLibrary:undefined,classFolders:undefined};
}
export async function GET(r:Request){
 const viewer=await identity(r);if(!viewer?.isAdmin)return json({},403);
 const db=database(),id=new URL(r.url).searchParams.get('id');
 if(!id){
  const rows=await db.prepare(`WITH owners AS (SELECT owner_id AS id FROM teacher_workspaces UNION SELECT owner_id FROM teacher_public_profiles UNION SELECT id FROM classer_accounts WHERE role='teacher')
   SELECT owners.id,COALESCE(NULLIF(json_extract(p.data,'$.name'),''),a.name,json_extract(w.data,'$.profile.name'),owners.id) AS name,COALESCE(p.published,0) AS published,a.username,a.email,a.phone,COALESCE(a.active,CASE WHEN EXISTS(SELECT 1 FROM classer_suspended_legacy_teachers s WHERE s.owner_id=owners.id) THEN 0 ELSE 1 END) AS active,
    COALESCE(json_extract(p.data,'$.gender'),json_extract(w.data,'$.profile.gender'),'unspecified') AS gender,
    COALESCE(json_extract(p.data,'$.teachingLanguages'),json_extract(p.data,'$.languages'),'[]') AS languages,
    COALESCE(json_extract(p.data,'$.headline'),json_extract(w.data,'$.profile.specialization'),'') AS headline,
    COALESCE(json_extract(p.data,'$.city'),'') AS city,
    COALESCE(json_extract(p.data,'$.experience'),0) AS experience,
    p.id AS publicId,CASE WHEN a.id IS NULL THEN 0 ELSE 1 END AS hasAccount,CASE WHEN a.role='admin' OR EXISTS(SELECT 1 FROM classer_administrator_ids r WHERE r.owner_id=owners.id) THEN 'admin-legacy' ELSE 'teacher' END AS kind
   FROM owners LEFT JOIN teacher_workspaces w ON w.owner_id=owners.id LEFT JOIN teacher_public_profiles p ON p.owner_id=owners.id LEFT JOIN classer_accounts a ON a.id=owners.id WHERE NOT EXISTS(SELECT 1 FROM classer_administrator_ids r WHERE r.owner_id=owners.id) AND (a.id IS NULL OR a.role='teacher') ORDER BY name LIMIT 1000`).all();
  return json({teachers:rows.results.map(({languages,...row})=>({...row,languages:JSON.parse(String(languages))}))});
 }
 if(id.length>160)return json({},400);
 const [storedWorkspace,p,a]=await Promise.all([
  db.prepare('SELECT data,version FROM teacher_workspaces WHERE owner_id=?').bind(id).first<RecordRow>(),
  db.prepare('SELECT id,data,version FROM teacher_public_profiles WHERE owner_id=?').bind(id).first<RecordRow&{id:string}>(),
  db.prepare("SELECT id,version,status,json_extract(data,'$.title') AS title FROM teacher_articles WHERE owner_id=? ORDER BY updated_at DESC LIMIT 500").bind(id).all(),
 ]);
 let w=storedWorkspace;
 if(!w){const account=await db.prepare("SELECT name,email,phone FROM classer_accounts WHERE id=? AND role='teacher'").bind(id).first<{name:string;email:string;phone:string}>();if(account){const state=emptyWorkspace(account.email);state.profile.name=account.name;state.profile.phone=account.phone;await db.prepare('INSERT OR IGNORE INTO teacher_workspaces (owner_id,data,version,updated_at) VALUES (?,?,1,?)').bind(id,JSON.stringify(state),new Date().toISOString()).run();w=await db.prepare('SELECT data,version FROM teacher_workspaces WHERE owner_id=?').bind(id).first<RecordRow>()}}
 const articleId=new URL(r.url).searchParams.get('article');
 if(articleId){
  const article=await db.prepare('SELECT id,data,version FROM teacher_articles WHERE owner_id=? AND id=?').bind(id,articleId).first<RecordRow&{id:string}>();
  return article?json({article:decode(article)}):json({},404);
 }
 const workspace=w?await financialWorkspace(id):null;
 const visible=workspace?{...workspace,data:visibleWorkspace(workspace.data)}:null;
 const profile=decode(p);
 if(!profile){
  const account=await db.prepare("SELECT name FROM classer_accounts WHERE id=? AND role='teacher'").bind(id).first<{name:string}>();
  if(account||w){
   const wp=w?JSON.parse(w.data).profile:null;
   const draft=initialPublicProfile(account?.name||wp?.name||'معلم');
   if(wp){draft.gender=wp.gender;draft.headline=wp.specialization||'';draft.bio=wp.bio||'';draft.translations={en:{name:wp.nameEn||'',headline:wp.specializationEn||''},fa:{name:wp.nameFa||wp.name||''}}}
   return json({workspace:visible,profile:{data:draft,version:0},articles:a.results});
  }
 }
 return json({workspace:visible,profile,articles:a.results});
}
export async function PUT(r:Request){
 const viewer=await identity(r);if(!viewer?.isAdmin||!validOrigin(r))return json({},403);
 try{
  const b=await payload(r,1_900_000);
  if(typeof b.id!=='string'||b.id.length>160||!Number.isSafeInteger(b.version))return json({error:'شناسه یا نسخه معتبر نیست.'},400);
  const db=database(),now=new Date().toISOString();
  if(b.kind==='profile'){
   const p=publicProfileSchema.safeParse(b.data);if(!p.success)return json({error:p.error.issues[0].message},400);
   if(b.version===0){
    const id=crypto.randomUUID();
    const inserted=await db.prepare("INSERT OR IGNORE INTO teacher_public_profiles (id,owner_id,data,published,version,updated_at) SELECT ?,?,?,?,1,? WHERE EXISTS(SELECT 1 FROM classer_accounts WHERE id=? AND role='teacher') OR EXISTS(SELECT 1 FROM teacher_workspaces WHERE owner_id=?)").bind(id,b.id,JSON.stringify(p.data),Number(p.data.published),now,b.id,b.id).run();
    return inserted.meta.changes?json({id,version:1}):json({error:'پرتفولیو تغییر کرده؛ دوباره باز کنید.'},409);
   }
   const changed=await db.prepare('UPDATE teacher_public_profiles SET data=?,published=?,version=version+1,updated_at=? WHERE owner_id=? AND version=?').bind(JSON.stringify(p.data),Number(p.data.published),now,b.id,Number(b.version)).run();
   return changed.meta.changes?json({version:Number(b.version)+1}):json({error:'پرتفولیو تغییر کرده؛ دوباره باز کنید.'},409);
  }
  if(b.kind==='workspace'){
   
   const p=workspaceSchema.safeParse(b.data);if(!p.success)return json({error:p.error.issues[0].message},400);
   const prev=await db.prepare('SELECT data,version FROM teacher_workspaces WHERE owner_id=?').bind(b.id).first<RecordRow>();
   if(!prev||prev.version!==b.version)return json({error:'پرونده تغییر کرده؛ دوباره باز کنید.'},409);
   const previous=workspaceSchema.parse(JSON.parse(prev.data)),policy=await commissionPolicy(b.id);
 p.data.messages=previous.messages;p.data.classRequests=previous.classRequests;p.data.classFiles=previous.classFiles;p.data.classLibrary=previous.classLibrary;p.data.classFolders=previous.classFolders;
 const contactChanged=p.data.profile.email!==previous.profile.email||p.data.profile.phone!==previous.profile.phone;if(false||contactChanged){const contact=profileContact(p.data.profile.email,p.data.profile.phone);if(!contact.valid)return json({error:'ایمیل و شماره موبایل معتبر الزامی است. / A valid email and mobile number are required.'},400);Object.assign(p.data.profile,contact.value);}
   const requestOrigins=new Map(previous.sessions.map(s=>[s.id,s.sourceRequestId]));
 if(p.data.sessions.some(s=>s.sourceRequestId!==requestOrigins.get(s.id)))return json({error:'Request origin is server managed.'},400);
 try{validateWorkspace(p.data,previous)}catch(e){return json({error:(e as Error).message},400)}
   const canonical=normalizeFinance({...p.data,sessions:p.data.sessions.map(s=>previous.sessions.find(o=>o.id===s.id)?.paid?s:{...s,paid:false,paidAt:''})},policy);canonical.sessions=canonical.sessions.map(s=>{const submitted=p.data.sessions.find(x=>x.id===s.id)!;return {...s,paid:submitted.paid,paidAt:submitted.paidAt}});
   if(canonical.students.some(s=>s.sourceInquiryId!==previous.students.find(o=>o.id===s.id)?.sourceInquiryId))return json({error:'Referral links are server managed.'},400);
   try{validateWorkspace(canonical,previous)}catch(e){return json({error:(e as Error).message},400)}
   const changed=await db.prepare('UPDATE teacher_workspaces SET data=?,version=version+1,updated_at=? WHERE owner_id=? AND version=?').bind(JSON.stringify(canonical),now,b.id,Number(b.version)).run();
   return changed.meta.changes?json({version:Number(b.version)+1}):json({},409);
  }
  if(b.kind==='article'&&typeof b.articleId==='string'){
   const p=articleSchema.safeParse(b.data);if(!p.success)return json({error:p.error.issues[0].message},400);
   if(p.data.status==='published'){const teacher=await db.prepare('SELECT published FROM teacher_public_profiles WHERE owner_id=?').bind(b.id).first<{published:number}>();if(!teacher?.published)return json({error:'برای انتشار نوشته، ابتدا پرتفولیو را منتشر کنید.'},400)}
   const stored={...p.data,mediaIds:await ownedArticleMedia(b.id,p.data),readingMinutes:Math.max(1,Math.ceil(p.data.content.split(/\s+/).length/180))};
   const changed=await db.prepare('UPDATE teacher_articles SET data=?,status=?,version=version+1,updated_at=? WHERE owner_id=? AND id=? AND version=?').bind(JSON.stringify(stored),p.data.status,now,b.id,b.articleId,Number(b.version)).run();
   return changed.meta.changes?json({version:Number(b.version)+1}):json({error:'نوشته تغییر کرده؛ دوباره باز کنید.'},409);
  }
  return json({},400);
 }catch(e){return requestFailure(e,'ذخیره انجام نشد.')}
}
