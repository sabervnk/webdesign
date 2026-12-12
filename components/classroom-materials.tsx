'use client';

import {SearchableNativeSelect} from '@/components/searchable-select';
import {useEffectEvent,useEffect,useRef,useState} from 'react';
import {FileText,FolderOpen,Send,Upload} from 'lucide-react';
import {ClassroomFileCard} from './classroom-file-card';
import {TeacherClassMaterials} from './teacher-class-materials';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from './ui/dialog';
import {Pagination,usePagination} from './pagination';
import {ViewDensity,useViewDensity} from './view-density';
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
 const [density,setDensity]=useViewDensity(role+'-materials');
 const [reload,setReload]=useState(0);
 const [picker,setPicker]=useState(false);
 const [sent,setSent]=useState(false);
 const nextFocus=useRef<HTMLElement|null>(null);
 const sessionTeacher=role==='teacher'&&!!sessionId;
 useEffect(()=>{
  nextFocus.current?.focus({preventScroll:true});
 },[picker]);
 const canManage=role!=='student';
 const loadMaterials=useEffectEvent((url:string,signal:AbortSignal)=>{
  setData(undefined);setError('');setFilter('');setPlaying('');setRemoving('');
  fetch(url,{cache:'no-store',signal}).then(async response=>{
   const body=await response.json() as Materials&{error?:string};
   if(!response.ok)throw Error(body.error||t('دریافت فایل‌ها ممکن نشد.','Could not load materials.'));
   if(!signal.aborted)setData(body);
  }).catch(error=>{if(!signal.aborted)setError(error.message)});
 });
 useEffect(()=>{
  const abort=new AbortController();
  const timer=setTimeout(()=>loadMaterials(base,abort.signal),0);
  return()=>{clearTimeout(timer);abort.abort()};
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

 const timeLabel=(session:{date:string;time:string})=>displayDate(session.date,lang,{day:'numeric',month:'long',year:'numeric'})+' · '+session.time;
 const sessions=new Map(data?.fileSessions.map(session=>[session.id,session]));
 const [sessionPreview,setSessionPreview]=useState<string[]|null>(null);
 const effectiveFilter=filter&&filter!=='general'&&!sessions.has(filter)?'':filter;
 const visibleSessions=sessionPreview??[effectiveFilter];
 const files=(data?.files??[]).filter(file=>visibleSessions.includes('')||visibleSessions.includes(file.sessionId||'general')).sort((a,b)=>b.at.localeCompare(a.at));
 const page=usePagination(files.length,JSON.stringify([base,visibleSessions]));
 const act=(action:'removeFile'|'fileVisibility',id:string,hidden?:boolean)=>
  mutate(base,{headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id,hidden})});

 const canSend=role==='teacher'&&allowUpload&&data?.settings.files&&student;
 const pickerContents=student&&<TeacherClassMaterials lang={lang} target={{studentId:student,sessionId}}
  onChange={()=>{setSent(true);setPicker(false);setReload(value=>value+1);onChange?.()}} onCancel={()=>setPicker(false)}/>;
 if(sessionTeacher&&picker)return <>
  <section className="session-material-scroll session-material-picker">
   <h3 tabIndex={-1} ref={node=>{nextFocus.current=node}}>{t('انتخاب فایل برای جلسه','Choose files for this class')}</h3>
   {pickerContents}
  </section>
 </>;
 return <div className={sessionTeacher?'classroom-materials session-material-pane':'classroom-materials'} aria-busy={busy}>
  <div className={sessionTeacher?'session-material-scroll':''}>
  {error&&<p className="form-error" role="alert">{error} {!data&&<button className="btn compact" type="button" onClick={()=>setReload(value=>value+1)}>{t('تلاش دوباره','Retry')}</button>}</p>}
  {!data&&!error&&<p role="status">{t('در حال دریافت فایل‌ها…','Loading materials…')}</p>}
  {data&&<>
   {!data.settings.files&&role!=='admin'&&<p className="status-help">{t('ارسال فایل و دسترسی شاگرد به فایل‌ها موقتاً غیرفعال است.','Uploads and student access are temporarily disabled.')}</p>}
   {!sessionTeacher&&canSend&&<button type="button" className="btn primary" onClick={()=>setPicker(true)}><FolderOpen size={17}/>{t('ارسال فایل','Send files')}</button>}
   {role==='admin'&&allowUpload&&<label className="classroom-upload">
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
    <SearchableNativeSelect value={effectiveFilter} onSearch={setSessionPreview} onChange={event=>{setFilter(event.target.value);setPlaying('');setRemoving('')}}>
     <option value="">{t('همهٔ فایل‌ها','All files')}</option>
     {data.files.some(file=>!file.sessionId)&&<option value="general">{t('فایل‌های عمومی شاگرد','General student files')}</option>}
     {data.fileSessions.map(session=><option key={session.id} value={session.id}>{timeLabel(session)}</option>)}
    </SearchableNativeSelect>
   </label>}
   {sessionTeacher&&<>
    <div className="session-material-list-title">
     <h3 tabIndex={-1} ref={node=>{nextFocus.current=node}}>{t('فایل‌های ارسالی','Sent files')}</h3>
     <span>{new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB').format(files.length)} {t('فایل','files')}</span>
    </div>
    {sent&&<p className="session-material-success" role="status">{t('فایل‌های انتخاب‌شده به این جلسه اضافه شدند.','Your files were added to this class.')}</p>}
   </>}
   {!files.length&&(sessionTeacher?<div className="session-material-empty">
    <span><FileText size={27} aria-hidden="true"/></span>
    <strong>{t('هنوز فایلی برای این جلسه ارسال نشده','No files sent for this class yet')}</strong>
    {canSend&&<p>{t('از کتابخانهٔ خود انتخاب کنید یا فایل تازه‌ای بارگذاری کنید.','Choose from your library or upload a new file.')}</p>}
   </div>:<p className="small muted">{t('فایلی بارگذاری نشده است.','No files yet.')}</p>)}
   {files.length>0&&<ViewDensity value={density} onChange={setDensity} lang={lang}/>}
   <div className="classroom-file-list" data-density={density}>
    {files.slice(page.start,page.end).map(file=>{
     const url=base+'&file='+encodeURIComponent(file.id);
     const session=file.sessionId?sessions.get(file.sessionId):undefined;
     return <ClassroomFileCard key={file.id} file={file} url={url} lang={lang} playing={playing===file.id}
      onPreview={()=>setPlaying(playing===file.id?'':file.id)} onError={setError} disabled={busy}
      actions={canManage&&(removing===file.id?<>
       <button className="btn compact" type="button" disabled={busy} onClick={async()=>{if(await act('removeFile',file.id))setRemoving('')}}>{t('تأیید حذف','Confirm deletion')}</button>
       <button className="btn compact" type="button" onClick={()=>setRemoving('')}>{t('انصراف','Cancel')}</button>
      </>:<>
       <button className="btn compact" type="button" disabled={busy} onClick={()=>void act('fileVisibility',file.id,!file.hidden)}>{file.hidden?t('نمایش به شاگرد','Show to student'):t('پنهان‌کردن','Hide')}</button>
       <button className="btn compact" type="button" disabled={busy} onClick={()=>setRemoving(file.id)}>{file.libraryId?t('برداشتن دسترسی','Remove access'):t('حذف فایل','Delete file')}</button>
      </>)}>{!sessionId&&<p className="small muted classroom-file-context">{session?timeLabel(session):file.sessionId?t('جلسهٔ بایگانی‌شده','Archived class'):t('فایل عمومی شاگرد','General student file')}</p>}</ClassroomFileCard>;
    })}
   </div>
   <Pagination value={page} lang={lang}/>
  </>}
  </div>
  {sessionTeacher&&canSend&&<footer className="session-material-footer">
   <button type="button" className="btn primary" onClick={()=>{setSent(false);setPicker(true)}}><Send size={17} aria-hidden="true"/>{t('ارسال فایل','Send files')}</button>
  </footer>}
  {!sessionId&&picker&&<Dialog open onOpenChange={setPicker}><DialogContent className="session-material-dialog library-dialog" dir={lang==='fa'?'rtl':'ltr'}>
   <DialogHeader><DialogTitle>{t('انتخاب از کتابخانهٔ فایل‌ها','Choose from the file library')}</DialogTitle>
    <DialogDescription>{t('فایل موجود را انتخاب کنید یا فایل تازه‌ای بارگذاری کنید.','Select an existing file or upload a new one.')}</DialogDescription></DialogHeader>
   {pickerContents}
  </DialogContent></Dialog>}
 </div>;
}
