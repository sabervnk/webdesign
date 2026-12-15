import {inboxFilters,inquiryPage,inquiryPageSize} from '@/lib/inquiry-list';
import {requestFailure} from '@/lib/server/http';
import {z} from 'zod';
import {database} from '@/db/storage';
import {identity,json,validOrigin,payload} from '@/lib/server/access';
export const dynamic='force-dynamic';
export async function GET(r:Request){
 if(!(await identity(r))?.isAdmin)return json({},403);
 try{
  const params=new URL(r.url).searchParams,db=database(),paged=params.has('page');
  const {status,kind,search}=inboxFilters(params);
  const conditions:string[]=[],values:string[]=[];
  if(status){conditions.push('status=?');values.push(status);}
  if(kind==='forwarded')conditions.push("json_extract(data,'$.forwardedAt') IS NOT NULL");
  else if(kind){conditions.push("json_extract(data,'$.kind')=?");values.push(kind);}
  if(search){
   conditions.push("instr(lower(id||' '||coalesce(json_extract(data,'$.name'),'')||' '||coalesce(json_extract(data,'$.email'),'')||' '||coalesce(json_extract(data,'$.phone'),'')||' '||coalesce(json_extract(data,'$.teacherName'),'')),?)>0");
   values.push(search);
  }
  const where=conditions.length?' WHERE '+conditions.join(' AND '):'';
  const limit=paged?inquiryPageSize:1000,offset=paged?(inquiryPage(params)-1)*limit:0;
  const [rows,total,stats]=await Promise.all([
   db.prepare('SELECT * FROM site_inquiries'+where+' ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?')
    .bind(...values,limit,offset).all<{id:string;data:string;status:string;version:number;created_at:string;updated_at:string}>(),
   paged?db.prepare('SELECT count(*) AS count FROM site_inquiries'+where).bind(...values).first<{count:number}>():null,
   paged?db.prepare('SELECT status,count(*) AS count FROM site_inquiries GROUP BY status').all<{status:string;count:number}>():null,
  ]);
  const requests=rows.results.map(x=>({...JSON.parse(x.data),id:x.id,status:x.status,version:x.version,createdAt:x.created_at,updatedAt:x.updated_at}));
  return json({requests,total:total?.count,counts:stats?Object.fromEntries(stats.results.map(row=>[row.status,row.count])):undefined});
 }catch{return json({error:'صندوق درخواست‌ها در دسترس نیست. / Inbox unavailable.'},503)}
}
const schema=z.object({id:z.string().uuid(),version:z.number().int().positive(),status:z.enum(['new','reviewing','closed']),adminNote:z.string().trim().max(4000).default(''),action:z.enum(['save','forward']).default('save'),commissionPercent:z.number().min(0).max(100).multipleOf(.01).optional()});
export async function PUT(r:Request){const u=await identity(r);if(!u?.isAdmin||!validOrigin(r))return json({},403);try{
 const p=schema.safeParse(await payload(r,14000));if(!p.success)return json({error:'اطلاعات درخواست معتبر نیست. / Invalid request'},400);const x=p.data,db=database(),row=await db.prepare('SELECT data,status,version,created_at FROM site_inquiries WHERE id=?').bind(x.id).first<{data:string;status:string;version:number;created_at:string}>();
 if(!row)return json({},404);if(row.version!==x.version)return json({error:'درخواست تغییر کرده است. دوباره بارگیری کنید. / Request changed; reload.'},409);
 const old=JSON.parse(row.data),now=new Date().toISOString(),author=u.name||'Administrator';
 const notes=[...(old.notes??[])];if(!notes.length&&old.adminNote?.trim())notes.push({id:'legacy-note',text:old.adminNote,at:row.created_at,author:'Administrator',dateUnknown:true});
 if(x.adminNote)notes.push({id:crypto.randomUUID(),text:x.adminNote,at:now,author});
 if(notes.length>200)return json({error:'ظرفیت تاریخچهٔ یادداشت‌ها تکمیل شده است. / Note history is full.'},400);
 const nextStatus=x.action==='forward'?'reviewing':x.status;
 const events=[...(old.events??[])];if(nextStatus!==row.status)events.push({id:crypto.randomUUID(),type:'status:'+nextStatus,at:now,author});
 const data={...old,adminNote:'',notes,events};
 if(x.action==='forward'){
  if(old.kind!=='class'||old.convertedStudentId)return json({error:'فقط درخواست کلاسی که هنوز به پرونده تبدیل نشده قابل ارجاع است. / Only an unconverted class request can be referred.'},400);
  if(old.learnerId&&x.commissionPercent===undefined)return json({error:'درصد کمیسیون را وارد کنید. / Set a commission percentage.'},400);
  if(!/^\+?[\d\s()-]{8,30}$/.test(old.phone??''))return json({error:'شماره تماس درخواست کامل نیست. / The request needs a valid phone number.'},400);
  const target=await db.prepare('SELECT owner_id FROM teacher_public_profiles WHERE id=?').bind(old.teacherId).first<{owner_id:string}>();if(!target)return json({error:'معلم پیدا نشد. / Teacher not found.'},404);
  // Referring a request does not change the learner's roster assignment.
  if(old.learnerId){
   const eligible=await db.prepare("SELECT id FROM classer_accounts WHERE id=? AND role='student' AND active=1").bind(old.learnerId).first();
   if(!eligible)return json({error:'این زبان‌آموز دیگر برای ارجاع به این مدرس در دسترس نیست. / This learner is no longer eligible for referral to this teacher.'},409);
  }
  data.teacherOwnerId=target.owner_id;data.forwardedAt=now;data.commissionPercent=x.commissionPercent??old.commissionPercent??0;
  events.push({id:crypto.randomUUID(),type:'forwarded',at:now,author});
 }
 const changed=await db.prepare('UPDATE site_inquiries SET data=?,status=?,version=version+1,updated_at=? WHERE id=? AND version=?').bind(JSON.stringify(data),nextStatus,now,x.id,x.version).run();if(!changed.meta.changes)return json({error:'درخواست تغییر کرده است. دوباره بارگیری کنید. / Request changed; reload.'},409);
 return json({version:x.version+1,request:{...data,id:x.id,status:nextStatus,version:x.version+1,createdAt:row.created_at,updatedAt:now}});
 }catch(e){return requestFailure(e,'ذخیرهٔ درخواست انجام نشد. / Could not save request.')}}
