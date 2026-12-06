'use client';

import {NativeImage} from '@/components/native-image';
import type {ReactNode} from 'react';
import {Download,FileText,Image,Music,Video} from 'lucide-react';

export function ClassroomFileCard({file,url,lang,playing,onPreview,onError,children,actions,disabled}:{
 file:{name:string;type:string;size:number;hidden?:boolean};url:string;lang:'fa'|'en';
 playing:boolean;onPreview:()=>void;onError:(error:string)=>void;children?:ReactNode;actions?:ReactNode;disabled?:boolean;
}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const number=new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB',{maximumFractionDigits:2});
 const kind=file.type.split('/')[0];
 const extension=file.name.split('.').at(-1)?.toUpperCase();
 const typeLabel=kind==='audio'?t('صوت','Audio'):kind==='video'?t('ویدیو','Video'):kind==='image'?t('تصویر','Image'):extension||t('سند','Document');
 const Icon=kind==='image'?Image:kind==='audio'?Music:kind==='video'?Video:FileText;

 async function download(){
  onError('');
  try{
   const response=await fetch(url+'&download=1',{cache:'no-store'});
   if(!response.ok)throw Error(t('دریافت فایل انجام نشد.','Could not download the file.'));
   const href=URL.createObjectURL(await response.blob()),link=document.createElement('a');
   link.href=href;link.download=file.name;
   document.body.appendChild(link);link.click();link.remove();
   window.setTimeout(()=>URL.revokeObjectURL(href),30000);
  }catch(error){onError((error as Error).message)}
 }

 return <article className="classroom-item classroom-file" data-kind={kind} data-format={file.name.split('.').at(-1)?.toLowerCase()}>
  <header>
   <span className="file-kind-icon" aria-hidden="true"><Icon size={18}/></span>
   <div className="classroom-file-info"><strong dir="auto" title={file.name}>{file.name}</strong>
    <div className="classroom-file-meta"><span>{typeLabel}</span><bdi dir="ltr">{number.format(file.size/1048576)} MB</bdi>
     {file.hidden&&<span className="badge">{t('پنهان','Hidden')}</span>}
    </div>
   </div>
  </header>
  {children}
  <div className="actions">
   {['image','audio','video'].includes(kind)&&<button className="btn compact file-preview-btn" type="button" aria-expanded={playing} onClick={onPreview}><Icon size={16}/>{playing?t('بستن پیش‌نمایش','Close preview'):kind==='image'?t('نمایش تصویر','View image'):t('پخش','Play')}</button>}
   {file.type==='application/pdf'&&<a className="btn compact" href={url+'&preview=1'} target="_blank" rel="noopener noreferrer"><FileText size={16}/>{t('باز کردن PDF','Open PDF')}</a>}
   <button className="btn compact" type="button" disabled={disabled} onClick={()=>void download()}><Download size={16}/>{t('دانلود','Download')}</button>
   {actions}
  </div>
  {playing&&(kind==='image'?<NativeImage src={url} alt={file.name}/>:kind==='audio'?<audio src={url} controls preload="metadata"/>:<video src={url} controls playsInline preload="metadata"/>)}
 </article>;
}
