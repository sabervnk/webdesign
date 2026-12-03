import {database,bucket,deleteVideo,readVideo} from '@/db/storage';
import {identity,validOrigin,payload} from '@/lib/server/access';
import {RequestError,readBytes,requestFailure} from '@/lib/server/http';
import {classroomActionSchema,classroomData,updateClassroom} from '@/lib/classroom';
import {classFileHeaders,identifyClassFile,maxClassFileBytes} from '@/lib/classroom-file';
import {financialWorkspace} from '@/lib/server/finance';
import {normalizeFinance} from '@/lib/finance';
import {workspaceSchema} from '@/lib/model';
import {tehranDay} from '@/lib/session-policy';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});

async function scope(r:Request){
 const actor=await identity(r);
 if(!actor||actor.mustChange)throw new RequestError('ورود به حساب لازم است.',401);
 const url=new URL(r.url),db=database();
 let ownerId=actor.role==='admin'&&actor.isAdmin?url.searchParams.get('owner')??'':actor.id;
 let studentId=url.searchParams.get('student')??'';
 if(actor.role==='student'){
  const linked=await db.prepare("SELECT teacher_id,student_id FROM classer_accounts WHERE id=? AND active=1 AND role='student'").bind(actor.id).first<{teacher_id:string;student_id:string}>();
  ownerId=linked?.teacher_id??'';studentId=linked?.student_id??'';
 }
 if(!ownerId||!studentId||(actor.role==='admin'&&!actor.isAdmin))throw new RequestError('پرونده در دسترس نیست.',404);
 const doc=await financialWorkspace(ownerId);
 if(!doc||doc.data.demo||!doc.data.students.some(s=>s.id===studentId))throw new RequestError('پرونده در دسترس نیست.',404);
 return {actor,ownerId,studentId,url,db,...doc};
}
const key=(owner:string,student:string,id:string)=>'classroom/'+encodeURIComponent(owner)+'/'+encodeURIComponent(student)+'/'+id;
export async function GET(r:Request){
 try{
  const {actor,ownerId,studentId,url,data}=await scope(r);
  const items=classroomData(data,studentId,actor.role);
  const id=url.searchParams.get('file');
  if(!id)return json({...items,currency:data.students.find(s=>s.id===studentId)?.currency});
  const file=items.files.find(item=>item.id===id);
  if(!file)return json({},404);
  const headers=new Headers(classFileHeaders(file.name,file.type,url.searchParams.has('download')));
  headers.set('Accept-Ranges','bytes');
  const range=r.headers.get('range');
  let byteRange:{offset:number;length:number}|undefined;
  if(range){
   const match=/^bytes=(\d*)-(\d*)$/.exec(range);
   if(!match||(!match[1]&&!match[2]))return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+file.size}});
   const start=match[1]?Number(match[1]):Math.max(0,file.size-Number(match[2]));
   const end=match[1]&&match[2]?Math.min(Number(match[2]),file.size-1):file.size-1;
   if(start>=file.size||end<start)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+file.size}});
   byteRange={offset:start,length:end-start+1};
   headers.set('Content-Range','bytes '+start+'-'+end+'/'+file.size);
  }
  const object=await readVideo(key(ownerId,studentId,id),byteRange);
  if(!object)return json({},404);
  headers.set('Content-Length',String(byteRange?.length??file.size));
  return new Response(object.body as BodyInit,{headers,status:byteRange?206:200});
 }catch(e){return requestFailure(e,'دریافت اطلاعات کلاس ممکن نشد.')}
}
export async function POST(r:Request){
 if(!validOrigin(r))return json({},403);
 try{
  const {actor,ownerId,studentId,url,db,data,version,policy}=await scope(r);
  let next=data,newUpload:string|undefined,removed:string|undefined;
  const now=new Date().toISOString();
  if(url.searchParams.has('upload')){
   if(actor.role==='student')return json({},403);
   if((data.classFiles?.length??0)>=500)return json({error:'ظرفیت تعداد فایل‌های کلاس تکمیل شده است.'},409);
   const name=decodeURIComponent(r.headers.get('x-file-name')??'');
   const bytes=await readBytes(r,maxClassFileBytes),file=identifyClassFile(name,bytes);
   if(!file)return json({error:'نوع یا محتوای فایل مجاز نیست.'},415);
   newUpload=crypto.randomUUID();
   await bucket().put(key(ownerId,studentId,newUpload),bytes.buffer as ArrayBuffer,{httpMetadata:{contentType:file.type}});
   next={...data,classFiles:[...(data.classFiles??[]),{...file,id:newUpload,studentId,size:bytes.length,at:now}]};
  }else{
   const action=classroomActionSchema.safeParse(await payload(r,10000));
   if(!action.success)return json({error:'اطلاعات درخواست معتبر نیست.'},400);
   try{
    next=updateClassroom(data,studentId,actor.role,action.data,tehranDay(),now);
    const command=action.data;
    if(command.action==='removeFile'&&data.classFiles?.some(f=>f.id===command.id&&f.studentId===studentId))removed=command.id;
   }catch(e){return json({error:(e as Error).message},400)}
  }
  try{
   const canonical=normalizeFinance(workspaceSchema.parse(next),policy);
   const saved=await db.prepare('UPDATE teacher_workspaces SET data=?,version=version+1,updated_at=? WHERE owner_id=? AND version=?').bind(JSON.stringify(canonical),now,ownerId,version).run();
   if(!saved.meta.changes)throw new RequestError('اطلاعات هم‌زمان تغییر کرد. دوباره تلاش کنید.',409);
  }catch(e){if(newUpload)await deleteVideo(key(ownerId,studentId,newUpload));throw e}
  if(removed)await deleteVideo(key(ownerId,studentId,removed));
  return json({...classroomData(next,studentId,actor.role),currency:data.students.find(s=>s.id===studentId)?.currency});
 }catch(e){return requestFailure(e,'ذخیرهٔ اطلاعات کلاس انجام نشد.')}
}
