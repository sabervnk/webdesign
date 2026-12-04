'use client';

import {useEffect,useState} from 'react';
import {Download,FileText,Image,Music,Video,Upload} from 'lucide-react';
import {displayDate} from '@/lib/date-display';
import {maxClassFileBytes} from '@/lib/classroom-file';
import type {classroomFiles,classroomFileSessions} from '@/lib/classroom';
import type {ClassroomSettings} from '@/lib/classroom-settings';

type Materials={files:ReturnType<typeof classroomFiles>;fileSessions:ReturnType<typeof classroomFileSessions>;settings:ClassroomSettings};

export function ClassroomMaterials({role,owner,student,sessionId,lang='fa',onChange,allowUpload=true}:{
 role:'student'|'teacher'|'admin';owner?:string;student?:string;sessionId?:string;lang?:'fa'|'en';
 onChange?:()=>void;allowUpload?:boolean;
}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const base='/api/classroom?'+new URLSearchParams({materials:'1',...(owner?{owner}:{}),...(student?{student}:{}),...(sessionId?{session:sessionId}:{})});
 const [data,setData]=useState<Materials>();
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [filter,setFilter]=useState('');
 const [playing,setPlaying]=useState('');
 const [removing,setRemoving]=useState('');
 const [reload,setReload]=useState(0);
 const canManage=role!=='student';
 useEffect(()=>{
  const abort=new AbortController();
  setData(undefined);setError('');setFilter('');setPlaying('');setRemoving('');
  fetch(base,{cache:'no-store',signal:abort.signal}).then(async response=>{
   const body=await response.json() as Materials&{error?:string};
   if(!response.ok)throw Error(body.error||t('دریافت فایل‌ها ممکن نشد.','Could not load materials.'));
   if(!abort.signal.aborted)setData(body);
  }).catch(error=>{if(!abort.signal.aborted)setError(error.message)});
  return()=>abort.abort();
 },[base,reload,lang]);

 async function mutate(url:string,options:RequestInit){
  if(busy)return false;
  setBusy(true);setError('');
  try{
   const response=await fetch(url,{...options,method:'POST'});
   const body=await response.json() as Materials&{error?:string};
   if(!response.ok)throw Error(body.error||t('ذخیره انجام نشد.','Could not save.'));
   setData(body);onChange?.();return true;
  }catch(error){setError((error as Error).message);return false}
  finally{setBusy(false)}
 }

 async function download(url:string,name:string){
  setError('');
  try{
   const response=await fetch(url+'&download=1',{cache:'no-store'});
   if(!response.ok)throw Error(t('دریافت فایل انجام نشد.','Could not download the file.'));
   const href=URL.createObjectURL(await response.blob()),link=document.createElement('a');
   link.href=href;link.download=name;
   document.body.appendChild(link);link.click();link.remove();
   window.setTimeout(()=>URL.revokeObjectURL(href),30000);
  }catch(error){setError((error as Error).message)}
 }

 const number=new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB',{maximumFractionDigits:2});
 const timeLabel=(session:{date:string;time:string})=>displayDate(session.date,lang,{day:'numeric',month:'long',year:'numeric'})+' · '+session.time;
 const sessions=new Map(data?.fileSessions.map(session=>[session.id,session]));
 const effectiveFilter=filter&&filter!=='general'&&!sessions.has(filter)?'':filter;
 const files=(data?.files??[]).filter(file=>!effectiveFilter||
  (effectiveFilter==='general'?!file.sessionId:file.sessionId===effectiveFilter)).sort((a,b)=>b.at.localeCompare(a.at));
 const act=(action:'removeFile'|'fileVisibility',id:string,hidden?:boolean)=>
  mutate(base,{headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id,hidden})});

 return <div className="classroom-materials" aria-busy={busy}>
  {error&&<p className="form-error" role="alert">{error} {!data&&<button className="btn compact" type="button" onClick={()=>setReload(value=>value+1)}>{t('تلاش دوباره','Retry')}</button>}</p>}
  {!data&&!error&&<p role="status">{t('در حال دریافت فایل‌ها…','Loading materials…')}</p>}
  {data&&<>
   {!data.settings.files&&role!=='admin'&&<p className="status-help">{t('ارسال فایل و دسترسی شاگرد به فایل‌ها موقتاً غیرفعال است.','Uploads and student access are temporarily disabled.')}</p>}
   {canManage&&allowUpload&&(role==='admin'||data.settings.files)&&<label className="classroom-upload">
    <Upload size={19} aria-hidden="true"/>
    <span><strong>{sessionId?t('ارسال فایل برای این جلسه','Upload a file for this class'):t('بارگذاری فایل آموزشی','Upload material')}</strong>
     <small>{t('تصویر، PDF، صدا، ویدئو و آفیس بدون ماکرو · حداکثر ۵۰ مگابایت برای هر فایل','Images, PDF, audio, video and macro-free Office · up to 50 MB per file')}</small>
    </span>
    <input type="file" disabled={busy} accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.mp3,.wav,.ogg,.m4a,.mp4,.webm,.docx,.xlsx,.pptx" onChange={event=>{
     const file=event.target.files?.[0];event.target.value='';
     if(!file)return;
     if(file.size>maxClassFileBytes){setError(t('حداکثر حجم ۵۰ مگابایت است.','The file limit is 50 MB.'));return}
     void mutate(base+'&upload=1',{headers:{'Content-Type':'application/octet-stream','X-File-Name':encodeURIComponent(file.name)},body:file});
    }}/>
   </label>}
   {!sessionId&&data.fileSessions.length>0&&<label className="field classroom-material-filter">
    <span>{t('نمایش فایل‌های جلسه','Filter files by class')}</span>
    <select value={effectiveFilter} onChange={event=>{setFilter(event.target.value);setPlaying('');setRemoving('')}}>
     <option value="">{t('همهٔ فایل‌ها','All files')}</option>
     {data.files.some(file=>!file.sessionId)&&<option value="general">{t('فایل‌های عمومی شاگرد','General student files')}</option>}
     {data.fileSessions.map(session=><option key={session.id} value={session.id}>{timeLabel(session)}</option>)}
    </select>
   </label>}
   {!files.length&&<p className="small muted">{t('فایلی بارگذاری نشده است.','No files yet.')}</p>}
   <div className="classroom-file-list">
    {files.map(file=>{
     const url=base+'&file='+encodeURIComponent(file.id);
     const kind=file.type.split('/')[0],pdf=file.type==='application/pdf';
     const Icon=kind==='image'?Image:kind==='audio'?Music:kind==='video'?Video:FileText;
     const session=file.sessionId?sessions.get(file.sessionId):undefined;
     return <article className="classroom-item classroom-file" data-kind={kind} data-format={file.name.split('.').at(-1)?.toLowerCase()} key={file.id}>
      <header><span className="file-kind-icon"><Icon size={18}/></span><strong dir="auto">{file.name}</strong><span className="badge">{number.format(file.size/1048576)} MB</span>{file.hidden&&<span className="badge">{t('پنهان','Hidden')}</span>}</header>
      {!sessionId&&<p className="small muted">{session?timeLabel(session):file.sessionId?t('جلسهٔ بایگانی‌شده','Archived class'):t('فایل عمومی شاگرد','General student file')}</p>}
      <div className="actions">
       {['image','audio','video'].includes(kind)&&<button className="btn compact file-preview-btn" type="button" aria-expanded={playing===file.id} onClick={()=>setPlaying(playing===file.id?'':file.id)}><Icon size={16}/>{playing===file.id?t('بستن پیش‌نمایش','Close preview'):kind==='image'?t('نمایش تصویر','View image'):t('پخش','Play')}</button>}
       {pdf&&<a className="btn compact" href={url+'&preview=1'} target="_blank" rel="noopener noreferrer"><FileText size={16}/>{t('باز کردن PDF','Open PDF')}</a>}
       <button className="btn compact" type="button" disabled={busy} onClick={()=>void download(url,file.name)}><Download size={16}/>{t('دانلود','Download')}</button>
       {canManage&&<>
        <button className="btn compact" type="button" disabled={busy} onClick={()=>void act('fileVisibility',file.id,!file.hidden)}>{file.hidden?t('نمایش به شاگرد','Show to student'):t('پنهان‌کردن','Hide')}</button>
        <button className="btn compact" type="button" disabled={busy} onClick={()=>setRemoving(file.id)}>{t('حذف فایل','Delete file')}</button>
       </>}
      </div>
      {removing===file.id&&<div className="actions">
       <button className="btn compact" type="button" disabled={busy} onClick={async()=>{if(await act('removeFile',file.id))setRemoving('')}}>{t('تأیید حذف','Confirm deletion')}</button>
       <button className="btn compact" type="button" onClick={()=>setRemoving('')}>{t('انصراف','Cancel')}</button>
      </div>}
      {playing===file.id&&(kind==='image'?<img src={url} alt={file.name}/>:kind==='audio'?<audio src={url} controls preload="metadata"/>:<video src={url} controls playsInline preload="metadata"/>)}
     </article>;
    })}
   </div>
  </>}
 </div>;
}
