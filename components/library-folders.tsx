'use client';
import {SearchableNativeSelect} from '@/components/searchable-select';
import Link from 'next/link';
import type {ReactNode} from 'react';
import {useState} from 'react';
import {Folder,FolderInput,FolderPlus,House,Pencil,Trash2} from 'lucide-react';
import type {Workspace} from '@/lib/model';
import type {libraryActionSchema} from '@/lib/class-library';
import type {z} from 'zod';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from './ui/dialog';

type FolderEntry=NonNullable<Workspace['classFolders']>[number];
type Lang='fa'|'en';
export type LibraryAction=z.input<typeof libraryActionSchema>;
export type OrganizeAction=
 |{kind:'create';id:string;parentId:string|null}
 |{kind:'renameFolder'|'moveFolder'|'deleteFolder';folder:FolderEntry}
 |{kind:'moveFiles';ids:string[]}
 |{kind:'renameFile';id:string;name:string};

function pathTo(folders:FolderEntry[],id?:string){
 const trail:FolderEntry[]=[];
 const lookup=new Map(folders.map(folder=>[folder.id,folder]));
 while(id&&trail.length<8){
  const folder=lookup.get(id);
  if(!folder)break;
  trail.unshift(folder);id=folder.parentId;
 }
 return trail;
}

export function LibraryFolderNav({folders,current,lang,onNavigate,onAction,busy,hrefFor,onDropFiles}:{
 folders:FolderEntry[];current:string|null;lang:Lang;onNavigate:(folder:string|null)=>void;onAction?:(action:OrganizeAction)=>void;busy:boolean;hrefFor?:(folder:string|null)=>string;onDropFiles?:(folder:string|null)=>void;
}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const trail=pathTo(folders,current??undefined),open=trail.at(-1);
 const children=folders.filter(folder=>folder.parentId===(open?.id)).sort((a,b)=>a.name.localeCompare(b.name,lang,{numeric:true}));
 function crumb(id:string|null,active:boolean,label:string,icon?:ReactNode){
  const content=<>{icon}<bdi>{label}</bdi></>;
  const current=active?'location':undefined;
  return hrefFor?<Link className="btn compact" key={id??'root'} href={hrefFor(id)} scroll={false} aria-current={current}
   title={label} onClick={event=>{if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();onNavigate(id)}}>{content}</Link>:
   <button type="button" className="btn compact" key={id??'root'} aria-current={current} title={label} onClick={()=>onNavigate(id)}>{content}</button>;
 }
 return <section className="library-folders" aria-label={t('پوشه‌ها','Folders')}>
  <div className="library-folders-heading">
   <nav aria-label={t('مسیر پوشه','Folder path')}>
    {crumb(null,!open,t('کتابخانه','Library'),<House size={15}/>)}
    {trail.map((folder,index)=>crumb(folder.id,index===trail.length-1,folder.name))}
   </nav>
   {onAction&&<div className="actions">
    <button type="button" className="btn compact" disabled={busy} onClick={()=>onAction({kind:'create',id:crypto.randomUUID(),parentId:current})}><FolderPlus size={16}/>{t('پوشهٔ جدید','New folder')}</button>
    {open&&<>
     <button type="button" className="btn compact" disabled={busy} onClick={()=>onAction({kind:'renameFolder',folder:open})}><Pencil size={15}/>{t('تغییر نام پوشه','Rename folder')}</button>
     <button type="button" className="btn compact" disabled={busy} onClick={()=>onAction({kind:'moveFolder',folder:open})}><FolderInput size={15}/>{t('انتقال پوشه','Move folder')}</button>
     <button type="button" className="btn compact library-remove" disabled={busy} onClick={()=>onAction({kind:'deleteFolder',folder:open})}><Trash2 size={15}/>{t('حذف پوشه','Delete folder')}</button>
    </>}
   </div>}
  </div>
  {!!children.length&&<div className="library-folder-grid">
   {children.map(folder=><button type="button" key={folder.id} onClick={()=>onNavigate(folder.id)}
    onDragOver={event=>{if(onDropFiles&&event.dataTransfer.types.includes('application/x-classer-file-stack')){event.preventDefault();event.dataTransfer.dropEffect='move';event.currentTarget.dataset.dropReady=''}}}
    onDragLeave={event=>{delete event.currentTarget.dataset.dropReady}}
    onDrop={event=>{
     delete event.currentTarget.dataset.dropReady;
     if(!onDropFiles||!event.dataTransfer.types.includes('application/x-classer-file-stack'))return;
     event.preventDefault();onDropFiles(folder.id);
    }}>
    <span className="library-folder-icon"><Folder size={19} aria-hidden="true"/></span>
    <strong dir="auto">{folder.name}</strong>
   </button>)}
  </div>}
 </section>;
}

export function LibraryOrganizeDialog({action,folders,lang,busy,error,onClose,onApply}:{
 action:OrganizeAction;folders:FolderEntry[];lang:Lang;busy:boolean;error:string;onClose:()=>void;onApply:(action:LibraryAction)=>void;
}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const nameMode=action.kind==='create'||action.kind==='renameFolder'||action.kind==='renameFile';
 const moveMode=action.kind==='moveFiles'||action.kind==='moveFolder';
 const [name,setName]=useState(action.kind==='renameFolder'?action.folder.name:action.kind==='renameFile'?action.name.slice(0,action.name.lastIndexOf('.')):'');
 const [destination,setDestination]=useState(action.kind==='moveFolder'?action.folder.parentId??'':'');
 const title={
  create:t('پوشهٔ جدید','New folder'),renameFolder:t('تغییر نام پوشه','Rename folder'),
  moveFolder:t('انتقال پوشه','Move folder'),deleteFolder:t('حذف پوشه','Delete folder'),
  moveFiles:t('انتقال فایل‌ها','Move files'),renameFile:t('تغییر نام فایل','Rename file'),
 }[action.kind];
 const options=folders.flatMap(folder=>{
  const trail=pathTo(folders,folder.id);
  if(action.kind==='moveFolder'&&trail.some(item=>item.id===action.folder.id))return [];
  return [{id:folder.id,path:trail.map(item=>item.name).join(' › ')}];
 }).sort((a,b)=>a.path.localeCompare(b.path,lang));
 function submit(){
  switch(action.kind){
   case 'create':return onApply({action:'createFolder',id:action.id,name,parentId:action.parentId});
   case 'renameFolder':return onApply({action:'renameFolder',id:action.folder.id,name});
   case 'renameFile':return onApply({action:'renameFile',id:action.id,name});
   case 'moveFolder':return onApply({action:'moveFolder',id:action.folder.id,parentId:destination||null});
   case 'moveFiles':return onApply({action:'moveFiles',ids:action.ids,folderId:destination||null});
   case 'deleteFolder':return onApply({action:'deleteFolder',id:action.folder.id});
  }
 }
 return <Dialog open onOpenChange={open=>{if(!open&&!busy)onClose()}}>
  <DialogContent className="modal library-organize-dialog" showCloseButton={false} dir={lang==='fa'?'rtl':'ltr'}>
   <DialogHeader><DialogTitle>{title}</DialogTitle>
    <DialogDescription>{action.kind==='deleteFolder'?t('فایل‌ها و زیرپوشه‌ها به پوشهٔ بالاتر منتقل می‌شوند و باقی می‌مانند.','Files and subfolders will be moved to the parent folder.'):
     moveMode?t('پوشهٔ مقصد را انتخاب کنید.','Choose the destination folder.'):
     nameMode&&action.kind==='renameFile'?t('پسوند فایل حفظ می‌شود.','The file extension is preserved.'):t('نام پوشه را وارد کنید.','Enter a folder name.')}</DialogDescription>
   </DialogHeader>
   <form onSubmit={event=>{event.preventDefault();if(!busy)submit()}}>
    {nameMode&&<label className="field"><span>{t('نام','Name')}</span><input autoComplete="off" autoFocus required maxLength={160} dir="auto" value={name}
     disabled={busy} onChange={event=>setName(event.target.value)}/></label>}
    {moveMode&&<label className="field"><span>{t('پوشهٔ مقصد','Destination folder')}</span><SearchableNativeSelect value={destination} disabled={busy} onChange={event=>setDestination(event.target.value)}>
     <option value="">{t('ریشهٔ کتابخانه','Library root')}</option>
     {options.map(option=><option key={option.id} value={option.id}>{option.path}</option>)}
    </SearchableNativeSelect></label>}
    {error&&<p className="form-error" role="alert">{error}</p>}
    <div className="actions">
     <button type="submit" className={'btn '+(action.kind==='deleteFolder'?'library-remove':'primary')} disabled={busy||(nameMode&&!name.trim())}>
      {action.kind==='deleteFolder'?t('تأیید حذف پوشه','Confirm folder deletion'):t('ذخیره','Save')}</button>
     <button className="btn" type="button" disabled={busy} onClick={onClose}>{t('انصراف','Cancel')}</button>
    </div>
   </form>
  </DialogContent>
 </Dialog>;
}
