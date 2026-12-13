'use client';

import {useEffect,useState} from 'react';
import {Video} from 'lucide-react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle,DialogTrigger} from '@/components/ui/dialog';
import {useCurrentTime} from '@/hooks/use-current-time';
import type {Session} from '@/lib/model';
import {normalizeMeetLink,onlineClassInProgress} from '@/lib/online-class';

type Language='fa'|'en';
const endpoint=(id:string)=>'/api/classroom/online?session='+encodeURIComponent(id);

async function meeting(id:string,method:'GET'|'PUT',url?:string|null,signal?:AbortSignal){
 const response=await fetch(endpoint(id),{method,signal,cache:'no-store',
  ...(method==='PUT'?{headers:{'Content-Type':'application/json'},body:JSON.stringify({url})}:{})});
 const body=await response.json() as {error?:unknown;url?:unknown};
 if(!response.ok)throw Error(typeof body.error==='string'?body.error:'');
 return normalizeMeetLink(body.url);
}

export function TeacherOnlineClass({session,lang,now}:{session:Session;lang:Language;now:number}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const [open,setOpen]=useState(false),[value,setValue]=useState(''),[saved,setSaved]=useState<string|null>(null);
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[loaded,setLoaded]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{
  if(!open)return;
  const controller=new AbortController();
  meeting(session.id,'GET',undefined,controller.signal).then(link=>{
   if(controller.signal.aborted)return;
   setValue(link??'');setSaved(link);setLoaded(true);
  }).catch(()=>{
   if(!controller.signal.aborted)setMessage(lang==='fa'?'لینک جلسه دریافت نشد.':'Could not load the meeting link.');
  }).finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return ()=>controller.abort();
 },[open,session.id,lang]);
 async function save(){
  const link=value.trim()?normalizeMeetLink(value):null;
  if(value.trim()&&!link){setMessage(t('لینک یا کد Google Meet معتبر نیست.','Enter a valid Google Meet link or code.'));return;}
  setSaving(true);setMessage('');
  try{
   const result=await meeting(session.id,'PUT',link);
   setValue(result??'');setSaved(result);setMessage(result?t('لینک ذخیره شد.','Link saved.'):t('لینک حذف شد.','Link removed.'));
  }catch{setMessage(t('ذخیرهٔ لینک ممکن نشد.','Could not save the meeting link.'));}
  finally{setSaving(false);}
 }
 return <Dialog open={open} onOpenChange={next=>{
  if(saving)return;
  if(next){setLoading(true);setLoaded(false);setMessage('');}
  setOpen(next);
 }}>
  <DialogTrigger asChild><button type="button" className="btn compact"><Video size={15} aria-hidden="true"/>{t('کلاس آنلاین','Online classroom')}</button></DialogTrigger>
  <DialogContent className="modal" dir={lang==='fa'?'rtl':'ltr'}>
   <DialogHeader>
    <DialogTitle>{t('کلاس آنلاین با Google Meet','Online class with Google Meet')}</DialogTitle>
    <DialogDescription>{t('برای این جلسه در Google Meet یک تماس بسازید و لینک آن را وارد کنید. زبان‌آموز در زمان جلسه می‌تواند وارد شود.','Create a Google Meet call and enter its link here. The learner can join during class time.')}</DialogDescription>
   </DialogHeader>
   <form onSubmit={event=>{event.preventDefault();void save();}}>
    <label className="field"><span>{t('لینک یا کد جلسه','Meeting link or code')}</span>
     <input type="text" inputMode="url" dir="ltr" value={value} disabled={loading||saving||!loaded} maxLength={2048} placeholder="https://meet.google.com/abc-defg-hij" onChange={event=>{setValue(event.target.value);setMessage('');}} onBlur={()=>{
      if(value.trim()&&!normalizeMeetLink(value))setMessage(t('لینک یا کد Google Meet معتبر نیست.','Enter a valid Google Meet link or code.'));
     }}/>
    </label>
    <p className="small muted" role="status">{loading?t('در حال دریافت لینک…','Loading meeting link…'):message}</p>
    <div className="session-row-actions">
     <button type="submit" className="btn primary" disabled={!loaded||saving||value.trim()===(saved??'')}>{!value.trim()&&saved?t('حذف لینک','Remove link'):t('ذخیرهٔ لینک','Save link')}</button>
     {saved&&onlineClassInProgress(session,now)&&<a className="btn" href={saved} target="_blank" rel="noreferrer">{t('شروع کلاس','Start class')}</a>}
    </div>
   </form>
  </DialogContent>
 </Dialog>;
}

export function LearnerOnlineClass({session,lang}:{session:Pick<Session,'id'|'date'|'time'|'duration'|'type'|'status'|'suspended'>;lang:Language}){
 const now=useCurrentTime(5000),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 if(!onlineClassInProgress(session,now))return null;
 async function join(){
  setBusy(true);setMessage('');
  try{
   const link=await meeting(session.id,'GET');
   if(link){window.location.assign(link);return;}
   setMessage(t('معلم هنوز لینک جلسه را ثبت نکرده است.','Your teacher has not added the meeting link yet.'));
  }catch{setMessage(t('لینک در دسترس نیست. زمان جلسه را بررسی کنید.','The link is unavailable. Check your class time.'));}
  finally{setBusy(false);}
 }
 return <div>
  <button type="button" className="btn primary compact" disabled={busy} onClick={join}><Video size={15} aria-hidden="true"/>{t('ورود به کلاس','Join class')}</button>
  {message&&<p className="small muted" role="status">{message}</p>}
 </div>;
}
