import {classroomProposalDay} from '@/lib/classroom-conflicts';
import {database,bucket,deleteVideo,readVideo} from '@/db/storage';
import {identity,validOrigin,payload,json} from '@/lib/server/access';
import {RequestError,requestFailure} from '@/lib/server/http';
import {classroomActionSchema,classroomData,classroomFiles,classroomFileSessions,updateClassroom} from '@/lib/classroom';
import {classFileHeaders,classFileFormat,maxClassFileBytes} from '@/lib/classroom-file';
import {financialWorkspace} from '@/lib/server/finance';
import {normalizeFinance} from '@/lib/finance';
import {workspaceSchema} from '@/lib/model';
import {tehranDay} from '@/lib/session-policy';
import {videoRange} from '@/lib/server/video';
import {classroomFeatureEnabled,getClassroomSettings} from '@/lib/server/classroom-settings';
import {drainMedia} from '@/lib/server/delete-account';
import type {ClassroomFeature} from '@/lib/classroom-settings';
export const dynamic='force-dynamic';

async function scope(r:Request){
 const actor=await identity(r);
 if(!actor||actor.mustChange)throw new RequestError('ورود به حساب لازم است.',401);
 const url=new URL(r.url),db=database();
 let ownerId=actor.isAdmin?url.searchParams.get('owner')??'':actor.id;
 let studentId=url.searchParams.get('student')??'';
 if(actor.role==='student'){
  const linked=await db.prepare("SELECT teacher_id,student_id FROM classer_accounts WHERE id=? AND active=1 AND role='student'").bind(actor.id).first<{teacher_id:string;student_id:string}>();
  ownerId=linked?.teacher_id??'';studentId=linked?.student_id??'';
 }
 if(!ownerId||!studentId||(actor.role==='admin'&&!actor.isAdmin))throw new RequestError('پرونده در دسترس نیست.',404);
 const [doc,settings]=await Promise.all([financialWorkspace(ownerId),getClassroomSettings()]);
 const student=doc?.data.students.find(s=>s.id===studentId);
 if(!doc||doc.data.demo||!student)throw new RequestError('پرونده در دسترس نیست.',404);
 return {actor,ownerId,studentId,url,db,student,settings,...doc};
}
const key=(owner:string,student:string,id:string)=>'classroom/'+encodeURIComponent(owner)+'/'+encodeURIComponent(student)+'/'+id;
type Scope=Awaited<ReturnType<typeof scope>>;
function report({data,actor,studentId,student,settings,url}:Scope){
 const sessionId=url.searchParams.get('session')??undefined;
 const filesEnabled=actor.role!=='student'||settings.files;
 const files=filesEnabled?classroomFiles(data,studentId,actor.role,sessionId):[];
 if(url.searchParams.has('materials'))return {files,fileSessions:filesEnabled?classroomFileSessions(data,studentId,actor.role):[],settings};
 return {...classroomData(data,studentId,actor.role),files,
  currency:student.currency,duration:student.duration,calendar:data.profile.calendar,settings};
}
export async function GET(r:Request){
 try{
  const context=await scope(r),{actor,ownerId,studentId,url,settings}=context;
  const proposalDate=url.searchParams.get('proposalDate');
  if(proposalDate!==null){
   if(actor.role==='student'||(!actor.isAdmin&&!settings.requests))return json({},403);
   const day=classroomProposalDay(context.data,tehranDay(),proposalDate);
   return day?json(day):json({error:'تاریخ پیشنهادی معتبر نیست.'},400);
  }
  const id=url.searchParams.get('file');
  if(!id)return json(report(context));
  if(actor.role==='student'&&!settings.files)return json({},404);
  const file=classroomFiles(context.data,studentId,actor.role,url.searchParams.get('session')??undefined).find(item=>item.id===id);
  if(!file)return json({},404);
  const headers=new Headers(classFileHeaders(file.name,file.type,url.searchParams.has('download'),url.searchParams.has('preview')));
  headers.set('Accept-Ranges','bytes');
  const range=videoRange(r.headers.get('range'),file.size);
  if(range===null){
   headers.set('Content-Range','bytes */'+file.size);
   return new Response(null,{status:416,headers});
  }
  const object=await readVideo(key(ownerId,studentId,id),range);
  if(!object)return json({},404);
  if(range)headers.set('Content-Range',`bytes ${range.offset}-${range.offset+range.length-1}/${file.size}`);
  headers.set('Content-Length',String(range?.length??file.size));
  return new Response(object.body as BodyInit,{headers,status:range?206:200});
 }catch(e){return requestFailure(e,'دریافت اطلاعات کلاس ممکن نشد.')}
}
async function cleanup(path:string){
 const db=database();
 await db.prepare('INSERT OR IGNORE INTO classer_media_deletions VALUES(?)').bind(path).run();
 await drainMedia();
}

export async function POST(r:Request){
 if(!validOrigin(r))return json({},403);
 let staged:string|undefined;
 try{
  const context=await scope(r),{actor,ownerId,studentId,url,db,data,version,policy,settings}=context;
  let next=data,removed:string|undefined,feature:ClassroomFeature|undefined;
  const now=new Date().toISOString();
  const sessionId=url.searchParams.get('session')??undefined;
  if(url.searchParams.has('upload')){
   if(actor.role==='student'||(!actor.isAdmin&&!settings.files))return json({error:'بارگذاری فایل در دسترس نیست.'},403);
   if(sessionId!==undefined&&!data.sessions.some(session=>session.id===sessionId&&session.studentId===studentId)){
    return json({error:'این جلسه در پروندهٔ شاگرد پیدا نشد.'},404);
   }
   if((data.classFiles?.length??0)>=500)return json({error:'ظرفیت تعداد فایل‌های کلاس تکمیل شده است.'},409);
   let name:string;try{name=decodeURIComponent(r.headers.get('x-file-name')??'')}catch{return json({},400)}
   const format=classFileFormat(name);
   if(!format)return json({error:'فرمت فایل مجاز نیست.'},415);
   const size=Number(r.headers.get('content-length'));
   if(size>maxClassFileBytes)return json({error:'سقف حجم هر فایل ۵۰ مگابایت است.'},413);
   if(!Number.isSafeInteger(size)||size<=0||!r.body)return json({error:'حجم فایل معتبر نیست.'},400);
   const id=crypto.randomUUID(),path=key(ownerId,studentId,id);
   staged=path;feature='files';
   const fixed=new FixedLengthStream(size);
   await Promise.all([r.body.pipeTo(fixed.writable),bucket().put(path,fixed.readable,{httpMetadata:{contentType:format.type}})]);
   const verified=await format.verify(size,async(offset,length)=>{
    const object=await readVideo(path,{offset,length});
    return object?new Uint8Array(await object.arrayBuffer()):new Uint8Array();
   });
   if(!verified)return json({error:'محتوای فایل با فرمت مجاز مطابقت ندارد.'},415);
   next={...data,classFiles:[...(data.classFiles??[]),{name:format.name,type:format.type,id,studentId,sessionId,size,at:now}]};
  }else{
   const action=classroomActionSchema.safeParse(await payload(r,10000));
   if(!action.success)return json({error:'اطلاعات درخواست معتبر نیست.'},400);
   const command=action.data;
   if(command.action==='request'||command.action==='approve'||command.action==='reject')feature='requests';
   if(feature&&!actor.isAdmin&&!settings[feature])return json({error:'درخواست جلسه فعلاً غیرفعال است.'},403);
   if(sessionId!==undefined&&(command.action==='removeFile'||command.action==='fileVisibility')&&
      !classroomFiles(data,studentId,actor.role,sessionId).some(file=>file.id===command.id))return json({},404);
   try{
    next=updateClassroom(data,studentId,actor.role,command,tehranDay(),now);
    if(command.action==='removeFile'&&data.classFiles?.some(f=>f.id===command.id&&f.studentId===studentId))removed=key(ownerId,studentId,command.id);
   }catch(e){return json({error:(e as Error).message},400)}
  }
  const checked=workspaceSchema.safeParse(next);
  if(!checked.success)return json({error:'ظرفیت پرونده تکمیل شده است یا اطلاعات معتبر نیست.'},400);
  const canonical=normalizeFinance(checked.data,policy);
  const stamp=new Date().toISOString();
  const saved=db.prepare(`UPDATE teacher_workspaces SET data=?,version=version+1,updated_at=? WHERE owner_id=? AND version=?
    AND (?=0 OR ${classroomFeatureEnabled})
    AND (?=0 OR EXISTS(SELECT 1 FROM classer_accounts WHERE id=? AND role='student' AND active=1 AND teacher_id=? AND student_id=?))`)
   .bind(JSON.stringify(canonical),stamp,ownerId,version,Number(!!feature&&!actor.isAdmin),feature??'',Number(actor.role==='student'),actor.id,ownerId,studentId);
  // Cleanup is queued in the same transaction that removes a file reference.
  const result=removed?(await db.batch([saved,db.prepare(`INSERT OR IGNORE INTO classer_media_deletions SELECT ? WHERE changes()=1`).bind(removed)]))[0]:await saved.run();
  if(!result.meta.changes)throw new RequestError('اطلاعات هم‌زمان تغییر کرد. دوباره تلاش کنید.',409);
  staged=undefined;
  if(removed)await drainMedia().catch(e=>console.error('Classroom media cleanup deferred',e));
  return json(report({...context,data:canonical}));
 }catch(e){return requestFailure(e,'ذخیرهٔ اطلاعات کلاس انجام نشد.')}
 finally{if(staged)await deleteVideo(staged).catch(()=>cleanup(staged!).catch(e=>console.error('Classroom upload cleanup deferred',e)))}
}
