'use client';

import {useEffect,useState} from 'react';
import {RichTextEditor} from '@/components/rich-text-editor';
import {responseError} from '@/lib/client-json';
import {studentCanCancelSession} from '@/lib/session-policy';
import {notifyClassroomUpdate} from '@/hooks/use-classroom-updates';
import type {Session} from '@/lib/model';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from './ui/dialog';

export function StudentCancelClass({session,id,request=false,onComplete,lang='fa'}:{
 session:Pick<Session,'date'|'time'|'duration'|'status'|'paid'>;id:string;request?:boolean;onComplete:()=>void;lang?:'fa'|'en';
}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const [now,setNow]=useState(Date.now);
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 const [reason,setReason]=useState(''),[error,setError]=useState('');
 useEffect(()=>{
  if(session.status!=='scheduled')return;
  const tick=setInterval(()=>setNow(Date.now()),15000);
  return()=>clearInterval(tick);
 },[session.status]);
 if(session.status!=='scheduled'||session.paid)return null;
 const canCancel=studentCanCancelSession(session,now);
 const deadline=t('مهلت لغو گذشته است. لغو فقط تا ۱۲ ساعت پیش از شروع کلاس امکان دارد.','The deadline has passed. Classes may be cancelled up to 12 hours before they start.');
 async function cancel(){
  if(busy||!reason.trim())return;
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/classroom',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:request?'cancelSession':'cancelScheduledClass',id,reason:reason.trim()})});
   if(!response.ok)throw await responseError(response,t('لغو کلاس انجام نشد.','Could not cancel this class.'));
   setOpen(false);setReason('');notifyClassroomUpdate();onComplete();
  }catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }
 return <>
  {canCancel?<button type="button" className="btn compact student-cancel-session" data-action="warning" onClick={()=>{setError('');setOpen(true)}}>{t('لغو کلاس','Cancel class')}</button>:
   <p className="small muted student-cancel-deadline">{deadline}</p>}
  <Dialog open={open} onOpenChange={value=>{if(!busy)setOpen(value)}}>
   <DialogContent className="modal student-cancel-dialog" dir={lang==='fa'?'rtl':'ltr'}>
    <DialogHeader><DialogTitle>{t('لغو کلاس','Cancel class')}</DialogTitle>
     <DialogDescription>{t('دلیل لغو در پروندهٔ جلسه ثبت می‌شود و معلم می‌تواند آن را ببیند.','The reason is recorded with the class and visible to your teacher.')}</DialogDescription></DialogHeader>
    <form onSubmit={event=>{event.preventDefault();void cancel()}}>
     <label className="field">{t('دلیل لغو کلاس','Cancellation reason')}<RichTextEditor compact lang={lang} required maxLength={1000} value={reason} label={t("دلیل لغو کلاس","Cancellation reason")}
      disabled={busy} onChange={setReason}/></label>
     {(error||!canCancel)&&<p className="form-error" role="alert">{error||deadline}</p>}
     <div className="actions"><button type="button" className="btn" disabled={busy} onClick={()=>setOpen(false)}>{t('بازگشت','Go back')}</button>
      <button type="submit" className="btn student-cancel-session" data-action="danger" disabled={busy||!canCancel||!reason.trim()}>{t('تأیید لغو کلاس','Confirm class cancellation')}</button></div>
    </form>
   </DialogContent>
  </Dialog>
 </>;
}
