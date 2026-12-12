'use client';
import {HoldConfirmButton} from '@/components/hold-confirm-button';

import {SearchableNativeSelect} from '@/components/searchable-select';
import {SearchInput} from '@/components/search-input';
import {useRouter,useSearchParams} from 'next/navigation';
import {Pagination,usePagination} from './pagination';
import {ViewDensity,useViewDensity} from './view-density';
import {useEffect,useMemo,useRef,useState} from 'react';
import {FolderOpen,Send,Trash2,Upload,Pencil,FolderInput} from 'lucide-react';
import {ClassroomFileCard} from './classroom-file-card';
import {displayDate} from '@/lib/date-display';
import {maxClassFileBytes} from '@/lib/classroom-file';
import type {libraryReport} from '@/lib/class-library';
import {DashboardNotice} from './dashboard-notice';
import {LibraryFolderNav,LibraryOrganizeDialog,type LibraryAction,type OrganizeAction} from './library-folders';
import type {Workspace} from '@/lib/model';

type Library=ReturnType<typeof libraryReport>;
type FileEntry=Library['files'][number];
const libraryUrl='/api/classroom?library=1';
const formats=[
 ['image','تصویر','Images'],['audio','صدا','Audio'],['video','ویدئو','Video'],['pdf','PDF','PDF'],['office','آفیس','Office'],
] as const;
const sortOptions=[
 ['newest','تازه‌ترین','Newest'],['oldest','قدیمی‌ترین','Oldest'],['name','نام فایل','Name'],
 ['type','نوع فایل','File type'],['size','بزرگ‌ترین','Largest'],
] as const;
const kind=(file:FileEntry)=>file.type==='application/pdf'?'pdf':file.type.startsWith('application/')?'office':file.type.split('/')[0];
const searchKey=(value:string)=>value.normalize('NFKC').toLowerCase().replaceAll('ي','ی').replaceAll('ك','ک').replace(/[\u200c\u200d]/g,' ').trim();
const toggle=(values:string[],id:string)=>values.includes(id)?values.filter(value=>value!==id):[...values,id];

export function TeacherClassMaterials({workspace,lang,target,onChange,onCancel,onChatShare}:{
 workspace?:Workspace;lang:'fa'|'en';target?:{studentId:string;sessionId?:string};onChange:()=>void;onCancel?:()=>void;onChatShare?:(ids:string[])=>Promise<void>;
}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const [data,setData]=useState<Library>();
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [status,setStatus]=useState('');
 const [attempt,setAttempt]=useState(0);
 const [query,setQuery]=useState('');
 const [recipientQuery,setRecipientQuery]=useState('');
 const [type,setType]=useState('');
 const [typePreview,setTypePreview]=useState<string[]|null>(null);
 const [sort,setSort]=useState('newest');
 const [selected,setSelected]=useState<string[]>([]);
 const dragIds=useRef<string[]>([]),stack=useRef<HTMLButtonElement>(null);
 const [recipientSearch,setRecipientSearch]=useState('');
 const [recipients,setRecipients]=useState<string[]>([]);
 const [playing,setPlaying]=useState('');
 const [expanded,setExpanded]=useState('');
 const [deleting,setDeleting]=useState('');
 const [revoking,setRevoking]=useState('');
 const [folder,setFolder]=useState<string|null>(null),[organize,setOrganize]=useState<OrganizeAction>();
 const folders=data?.folders??[];
 const routeFolder=useSearchParams().get('folder');
 const router=useRouter();
 const activeFolder=folders.find(item=>item.id===(target?folder:routeFolder))??null;
 const [density,setDensity]=useViewDensity(target?'file-picker':'teacher-files');
 const folderHref=(id:string|null)=>'/class-materials'+(id?'?folder='+encodeURIComponent(id):'');
 function openFolder(id:string|null){
  if(target)setFolder(id);else router.push(folderHref(id),{scroll:false});
  setQuery('');setPlaying('');setDeleting('');
 }
 function openOrganization(action:OrganizeAction){setError('');setOrganize(action)}
 function organizeLibrary(command:LibraryAction){
  void mutate(libraryUrl,{headers:{'Content-Type':'application/json'},body:JSON.stringify(command)},()=>{
   if(command.action==='deleteFolder')openFolder(activeFolder?.parentId??null);
   if(command.action==='moveFiles')setSelected(current=>current.filter(id=>!command.ids.includes(id)));
   setOrganize(undefined);
   setStatus(t('تغییرات کتابخانه ذخیره شد.','Library changes saved.'));
   onChange();
  });
 }
 const names=useMemo(()=>new Map(workspace?.students.map(student=>[student.id,student.name])),[workspace?.students]);
 const sessions=useMemo(()=>new Map(workspace?.sessions.map(session=>[session.id,session])),[workspace?.sessions]);
 const number=new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB');

 useEffect(()=>{
  const abort=new AbortController();
  fetch(libraryUrl,{cache:'no-store',signal:abort.signal}).then(async response=>{
   if(!response.ok)throw Error(lang==='fa'?'دریافت کتابخانه انجام نشد.':'Could not load the library.');
   const result=await response.json() as Library;
   if(!abort.signal.aborted){setError('');setData(result)}
  }).catch(error=>{if(!abort.signal.aborted)setError(error.message)});
  return()=>abort.abort();
 },[attempt,lang]);

 async function mutate(url:string,options:RequestInit,after:(uploadedId?:string)=>void){
  if(busy)return;
  setBusy(true);setError('');setStatus('');
  try{
   const response=await fetch(url,{...options,method:'POST'});
   const result=await response.json() as Partial<Library>&{error?:string;uploadedId?:string};
   if(!response.ok)throw Error(result.error||t('ذخیره انجام نشد.','Could not save.'));
   if(result.files&&typeof result.enabled==='boolean')setData({files:result.files,enabled:result.enabled,folders:result.folders??[]});
   else setAttempt(value=>value+1);
   after(result.uploadedId);
  }catch(error){setError((error as Error).message)}
  finally{setBusy(false)}
 }

 async function send(){
  if(busy||!selected.length||(!target&&!recipients.length))return;
  if(onChatShare){
   setBusy(true);setError('');setStatus('');
   try{await onChatShare(selected);setSelected([])}
   catch(error){setError((error as Error).message)}
   finally{setBusy(false)}
   return;
  }
  const studentIds=target?[target.studentId]:recipients;
  void mutate(libraryUrl,{headers:{'Content-Type':'application/json'},body:JSON.stringify({
   action:'assign',ids:selected,studentIds,sessionId:target?.sessionId,
  })},()=>{
   setSelected([]);setRecipients([]);
   setStatus(t('دسترسی شاگردان به فایل‌ها ثبت شد.','Files shared with the selected students.'));
   onChange();
  });
 }

 function updateRecipient(recipient:FileEntry['recipients'][number],action:'removeFile'|'fileVisibility'){
  void mutate('/api/classroom?'+new URLSearchParams({student:recipient.studentId,materials:'1'}),{
   headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id:recipient.id,hidden:!recipient.hidden}),
  },()=>{setRevoking('');onChange()});
 }

 const filtered=(data?.files??[]).filter(file=>
  (query.trim()||(!activeFolder&&target)||file.folderId===activeFolder?.id)&&
  (typePreview?(typePreview.includes('')||typePreview.includes(kind(file))):(!type||kind(file)===type))&&searchKey(file.name).includes(searchKey(query))&&
  (!recipientQuery.trim()||file.recipients.some(item=>searchKey(names.get(item.studentId)??'').includes(searchKey(recipientQuery))))
 ).sort((a,b)=>{
  if(sort==='name')return a.name.localeCompare(b.name,lang,{numeric:true});
  if(sort==='type')return kind(a).localeCompare(kind(b))||a.name.localeCompare(b.name,lang,{numeric:true});
  if(sort==='size')return b.size-a.size;
  return sort==='oldest'?a.at.localeCompare(b.at):b.at.localeCompare(a.at);
 });
 const page=usePagination(filtered.length,JSON.stringify([activeFolder?.id,query,recipientQuery,type,sort,typePreview]));
 const students=(workspace?.students??[]).filter(student=>searchKey(student.name).includes(searchKey(recipientSearch)));

 return <div className="teacher-file-library" data-library-ready={Boolean(data)||undefined} aria-busy={busy}>
  {!target&&<header className="page-heading"><div><h1>{t('مدیریت فایل‌های آموزشی','Manage class materials')}</h1>
   <p>{t('فایل‌ها را در کتابخانه نگه دارید و به یک یا چند شاگرد اختصاص دهید.','Keep files in your library and share them with one or more students.')}</p></div></header>}
  {error&&!organize&&<p className="form-error" role="alert">{error} {!data&&<button className="btn compact" type="button" onClick={()=>setAttempt(value=>value+1)}>{t('تلاش دوباره','Retry')}</button>}</p>}
  {status&&<DashboardNotice tone="success" title={status}/>}
  {!data&&!error&&<p role="status">{t('در حال دریافت فایل‌ها…','Loading files…')}</p>}
  {data&&<>
   {(!target||folders.length>0)&&<LibraryFolderNav folders={folders} current={activeFolder?.id??null} lang={lang} busy={busy}
    onDropFiles={!target&&!busy?(folderId=>{
     const ids=dragIds.current;dragIds.current=[];
     if(ids.length)organizeLibrary({action:'moveFiles',ids,folderId});
    }):undefined}
    onNavigate={openFolder} hrefFor={target?undefined:folderHref} onAction={target?undefined:openOrganization}/>}
   {!data.enabled&&<p className="status-help">{t('بارگذاری و ارسال فایل موقتاً غیرفعال است.','Uploading and sharing are temporarily disabled.')}</p>}
   {data.enabled&&<label className="classroom-upload library-upload">
    <Upload size={19} aria-hidden="true"/>
    <span className="library-upload-copy"><strong>{t('بارگذاری فایل تازه','Upload a new file')}</strong>
     <small>{t('تصویر، PDF، صدا، ویدئو و آفیس بدون ماکرو · حداکثر ۵۰ مگابایت','Images, PDF, audio, video and macro-free Office · up to 50 MB')}</small>
    </span>
    <span className="btn library-upload-button">{t('انتخاب فایل','Browse files')}</span>
    <input className="sr-only" type="file" aria-label={t('بارگذاری فایل تازه','Upload a new file')} disabled={busy} accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.mp3,.wav,.ogg,.m4a,.mp4,.webm,.docx,.xlsx,.pptx" onChange={event=>{
     const file=event.target.files?.[0];event.target.value='';
     if(!file)return;
     if(file.size>maxClassFileBytes){setError(t('حداکثر حجم ۵۰ مگابایت است.','The file limit is 50 MB.'));return}
     void mutate(libraryUrl+'&upload=1'+(activeFolder?'&folder='+encodeURIComponent(activeFolder.id):''),{headers:{'Content-Type':'application/octet-stream','X-File-Name':encodeURIComponent(file.name)},body:file},uploadedId=>{
      if(uploadedId)setSelected(values=>values.length>=50?values:[...values,uploadedId]);
      setQuery('');setRecipientQuery('');setType('');setSort('newest');
      setStatus(t('فایل به کتابخانه اضافه شد و برای ارسال انتخاب شده است.','File uploaded and selected for sharing.'));
     });
    }}/>
   </label>}
   {data.files.length>0&&<div className={target?'library-filters':'library-filters list-sticky-tools'}>
    <label className="field"><span>{t('جست‌وجوی فایل','Find a file')}</span>
     <SearchInput value={query} onChange={event=>{setQuery(event.target.value)}}/></label>
    {!target&&<label className="field"><span>{t('جست‌وجو بر اساس نام شاگرد','Filter by student name')}</span>
     <SearchInput value={recipientQuery} onChange={event=>{setRecipientQuery(event.target.value)}}/></label>}
    <label className="field"><span>{t('نوع فایل','File type')}</span>
     <SearchableNativeSelect aria-label={t('نوع فایل','File type')} value={type} onSearch={setTypePreview} onChange={event=>{setType(event.target.value)}}>
      <option value="">{t('همهٔ انواع','All types')}</option>
      {formats.map(([value,fa,en])=><option key={value} value={value}>{t(fa,en)}</option>)}
     </SearchableNativeSelect></label>
    <label className="field"><span>{t('مرتب‌سازی','Sort by')}</span>
     <SearchableNativeSelect aria-label={t('مرتب‌سازی','Sort by')} value={sort} onChange={event=>{setSort(event.target.value)}}>
      {sortOptions.map(([value,fa,en])=><option key={value} value={value}>{t(fa,en)}</option>)}
     </SearchableNativeSelect></label>
   </div>}
   {!target&&selected.length>0&&<section className="library-send">
    <button type="button" ref={stack} disabled={busy} draggable={!busy} className="library-selection-stack"
     aria-label={t('انتقال فایل‌های انتخاب‌شده','Move selected files')}
     onClick={()=>openOrganization({kind:'moveFiles',ids:selected})}
     onDragStart={event=>{
      dragIds.current=selected;
      event.dataTransfer.setData('application/x-classer-file-stack','selected');
      event.dataTransfer.effectAllowed='move';
      if(stack.current)event.dataTransfer.setDragImage(stack.current,26,21);
     }}
     onDragEnd={()=>{dragIds.current=[]}}>
     <span className="library-stack-icon" aria-hidden="true"><FolderInput size={20}/></span>
     <span><strong>{number.format(selected.length)} {t('فایل انتخاب شده','files selected')}</strong>
      <small>{t('انتخاب پوشهٔ مقصد','Choose a destination folder')}</small></span>
    </button>
    {!target&&selected.length>0&&<fieldset>
     <legend>{t('گیرندگان فایل','File recipients')}</legend>
     <label className="field"><span>{t('جست‌وجوی گیرنده','Find a recipient')}</span>
      <SearchInput value={recipientSearch} onChange={event=>setRecipientSearch(event.target.value)}/></label>
     <div className="library-recipient-options">{students.map(student=><label key={student.id} className="library-check">
      <input type="checkbox" checked={recipients.includes(student.id)} disabled={busy} onChange={()=>setRecipients(values=>toggle(values,student.id))}/>{student.name}
     </label>)}
     {!students.length&&<p className="small muted">{t('شاگردی پیدا نشد.','No matching students.')}</p>}</div>
    </fieldset>}
    <div className="actions">
     <span className="small muted">{number.format(selected.length)} {t('فایل انتخاب شده','files selected')}{!target&&' · '+number.format(recipients.length)+' '+t('گیرنده','recipients')}</span>
     <button type="button" className="btn primary" disabled={busy||!data.enabled||!selected.length||(!target&&!recipients.length)}
      onClick={send}><Send size={16}/>{t('ارسال فایل‌های انتخاب‌شده','Send selected files')}</button>
     <button type="button" className="btn compact" disabled={busy} onClick={()=>{setSelected([]);setRecipients([])}}>{t('پاک کردن انتخاب','Clear selection')}</button>
    </div>
   </section>}
   <ViewDensity value={density} onChange={setDensity} lang={lang}/>
   <p className="small muted library-count">{number.format(filtered.length)} {t('فایل','files')}</p>
   {!filtered.length&&<div className="library-empty" data-motion-empty><FolderOpen size={23} aria-hidden="true"/>
    <p>{data.files.length?t('فایلی در این نما پیدا نشد.','No files in this view.'):t('کتابخانه خالی است.','Your library is empty.')}</p></div>}
   <div className="classroom-file-list library-file-grid" data-density={density}>
    {filtered.slice(page.start,page.end).map(file=>{
     const isSelected=selected.includes(file.id);
     const sent=!onChatShare&&target&&file.recipients.some(recipient=>recipient.studentId===target.studentId&&recipient.sessionId===target.sessionId&&!recipient.hidden);
     const recipientCount=new Set(file.recipients.map(item=>item.studentId)).size;
     return <ClassroomFileCard key={file.id} file={file} url={libraryUrl+'&file='+file.id} lang={lang} playing={playing===file.id}
      onPreview={()=>setPlaying(playing===file.id?'':file.id)} onError={setError} disabled={busy}
      actions={!target&&(deleting===file.id?<div className="library-confirm">
       <span>{t('فایل از کتابخانه و دسترسی همهٔ شاگردان حذف می‌شود.','This removes the file and access for every student.')}</span>
       <HoldConfirmButton className="compact library-remove" disabled={busy}
        holdLabel={t('برای حذف فایل نگه دارید','Hold to delete file')} onConfirm={()=>void mutate(libraryUrl,{
        headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'delete',id:file.id}),
       },()=>{setDeleting('');setSelected(values=>values.filter(id=>id!==file.id));onChange()})}>{t('برای حذف فایل نگه دارید','Hold to delete file')}</HoldConfirmButton>
       <button type="button" className="btn compact" onClick={()=>setDeleting('')}>{t('انصراف','Cancel')}</button>
      </div>:<>
       <button type="button" className="btn compact" disabled={busy}
        onClick={()=>openOrganization({kind:'renameFile',id:file.id,name:file.name})}><Pencil size={15}/>{t('تغییر نام','Rename')}</button>
       <button type="button" className="btn compact" disabled={busy} onClick={()=>openOrganization({kind:'moveFiles',ids:[file.id]})}><FolderInput size={15}/>{t('انتقال','Move')}</button>
       <button type="button" className="btn compact library-remove" disabled={busy} onClick={()=>setDeleting(file.id)}><Trash2 size={15}/>{t('حذف از کتابخانه','Delete from library')}</button>
      </>)}>
      <div className="library-file-meta">
       {data.enabled&&!sent&&<label className="library-check"><input type="checkbox" checked={isSelected} disabled={busy||(!isSelected&&selected.length>=50)}
        aria-label={t('انتخاب فایل ','Select file ')+file.name} onChange={()=>setSelected(values=>toggle(values,file.id))}/>{t('انتخاب','Select')}</label>}
       {target?(sent&&<span className="badge">{t('قبلاً ارسال شده','Already shared')}</span>):
        <button type="button" className="btn compact" aria-expanded={expanded===file.id} disabled={!recipientCount}
         onClick={()=>setExpanded(expanded===file.id?'':file.id)}>{recipientCount
          ?number.format(recipientCount)+' '+t('شاگرد','students'):t('ارسال نشده','Unshared')}</button>}
      </div>
      {expanded===file.id&&!target&&<ul className="library-recipients">
       {file.recipients.map(recipient=>{
        const session=recipient.sessionId?sessions.get(recipient.sessionId):undefined;
        return <li key={recipient.id}><div><strong>{names.get(recipient.studentId)??t('پروندهٔ بایگانی‌شده','Archived student')}</strong>
         <small>{session?displayDate(session.date,lang,{day:'numeric',month:'short',year:'numeric'})+' · '+session.time:
          recipient.sessionId?t('جلسهٔ بایگانی‌شده','Archived class'):t('فایل عمومی شاگرد','General student file')}</small>
         {recipient.hidden&&<small>{t('پنهان','Hidden')}</small>}</div>
         {names.has(recipient.studentId)&&(revoking===recipient.id?<div className="actions">
          <button type="button" className="btn compact" disabled={busy} onClick={()=>updateRecipient(recipient,'removeFile')}>{t('تأیید','Confirm')}</button>
          <button type="button" className="btn compact" onClick={()=>setRevoking('')}>{t('انصراف','Cancel')}</button>
         </div>:<div className="actions">
          <button type="button" className="btn compact" disabled={busy} onClick={()=>updateRecipient(recipient,'fileVisibility')}>{recipient.hidden?t('نمایش به شاگرد','Show to student'):t('پنهان‌کردن','Hide')}</button>
          <button type="button" className="btn compact" disabled={busy} onClick={()=>setRevoking(recipient.id)}>{t('برداشتن دسترسی','Remove access')}</button>
         </div>)}
        </li>;
       })}
      </ul>}
     </ClassroomFileCard>;
    })}
   </div>
   <Pagination value={page} lang={lang}/>

   {target&&<footer className="library-picker-footer">
    <span>{number.format(selected.length)} {t('فایل انتخاب‌شده','files selected')}</span>
    <div className="actions">
     <button type="button" className="btn" disabled={busy} onClick={onCancel}>{t('بازگشت','Back')}</button>
     <button type="button" className="btn primary" disabled={busy||!data.enabled||!selected.length}
      onClick={send}><Send size={16} aria-hidden="true"/>{(onChatShare?t('ارسال در گفتگو','Send in conversation'):target.sessionId?t('ارسال به جلسه','Send to class'):t('ارسال به شاگرد','Send to student'))}</button>
    </div>
   </footer>}
  </>}
  {organize&&<LibraryOrganizeDialog action={organize} folders={folders} lang={lang} busy={busy} error={error}
   onClose={()=>{setOrganize(undefined);setError('')}} onApply={organizeLibrary}/>}
 </div>;
}
