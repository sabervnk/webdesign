'use client';

import {useRef,useState} from 'react';
import {Check,MessageSquare,Send} from 'lucide-react';
import {responseError} from '@/lib/client-json';
import {paymentMessageLimit} from '@/lib/payment-request';
import {isPlainMessage} from '@/lib/plain-message';
import {useSiteText} from './site-copy-provider';
import {Pagination,usePagination} from './pagination';
import {AlertDialog,AlertDialogAction,AlertDialogCancel,AlertDialogContent,AlertDialogDescription,AlertDialogFooter,AlertDialogHeader,AlertDialogTitle} from './ui/alert-dialog';

export type PaymentDraft={key:string;studentId:string;studentName:string;text:string;total:string;count:number};
type Edit={id:string;text:string;sent?:boolean};

export function PaymentRequests({lang,drafts,busy,onSent}:{
 lang:'fa'|'en';drafts:PaymentDraft[];busy:boolean;onSent:()=>void;
}){
 const t=useSiteText(lang);
 const [edits,setEdits]=useState<Record<string,Edit>>({});
 const [open,setOpen]=useState(false);
 const [sending,setSending]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 const page=usePagination(drafts.length,drafts.map(draft=>draft.key).join('|'));
 const unsent=drafts.filter(draft=>!edits[draft.key]?.sent);
 const text=(draft:PaymentDraft)=>edits[draft.key]?.text??draft.text;
 const invalid=unsent.some(draft=>!isPlainMessage(text(draft),paymentMessageLimit));
 async function send(){
  if(lock.current||!unsent.length||invalid)return;
  lock.current=true;setSending(true);setError('');
  const failures:string[]=[];
  try{
   for(const draft of unsent){
    const current=edits[draft.key]??{id:crypto.randomUUID(),text:draft.text};
    setEdits(previous=>({...previous,[draft.key]:current}));
    try{
     const response=await fetch('/api/messages',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'send',id:current.id,studentId:draft.studentId,text:current.text.trim()})});
     if(!response.ok)throw await responseError(response,t('ارسال ممکن نشد.','Could not send this message.'));
     setEdits(previous=>({...previous,[draft.key]:{...current,sent:true}}));
    }catch(error){failures.push(draft.studentName+' · '+(error as Error).message)}
   }
   setOpen(false);
   if(failures.length)setError(failures.join('\n'));else onSent();
  }finally{lock.current=false;setSending(false)}
 }
 return <section className="panel finance-personal-step">
  <div className="panel-head"><div><h2>{t('متن درخواست تسویه','Payment request message')}</h2>
   <p>{t('متن هر شاگرد را همین‌جا ویرایش کنید. پیام‌ها جداگانه در گفت‌وگو ارسال می‌شوند.','Edit each student’s message here. Messages are sent in separate conversations.')}</p></div></div>
  <div className="panel-body">
   {!drafts.length&&<p className="payment-compose-empty"><MessageSquare size={20} aria-hidden="true"/>{t('برای آماده‌شدن متن، شاگرد و جلسه‌های در انتظار تسویه را انتخاب کنید.','Select students and outstanding classes to prepare a message.')}</p>}
   <div className="payment-compose-grid">
    {drafts.slice(page.start,page.end).map(draft=><article className="payment-compose-card" key={draft.key}>
     <span className="payment-compose-heading"><span className="payment-compose-icon"><MessageSquare size={18} aria-hidden="true"/></span>
      <strong dir="auto">{draft.studentName}</strong>{edits[draft.key]?.sent&&<span className="badge"><Check size={14}/>{t('ارسال شد','Sent')}</span>}</span>
     <span className="payment-compose-meta">{new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-US').format(draft.count)} {t('جلسه','classes')} · {draft.total}</span>
     <textarea className="plain-message-input" aria-label={t("متن تسویه برای ","Payment request for ")+draft.studentName} dir="auto" rows={5}
      disabled={busy||sending||edits[draft.key]?.sent} maxLength={paymentMessageLimit} value={text(draft)}
      onChange={event=>{
       const value=event.target.value;
       setEdits(previous=>({...previous,[draft.key]:{id:previous[draft.key]?.id??crypto.randomUUID(),text:value}}));
      }}/>
     {text(draft).trim()&&!isPlainMessage(text(draft),paymentMessageLimit)&&<small role="status">{t("از حروف، اعداد و نشانه‌های نگارشی ساده استفاده کنید.","Use letters, numbers, and basic punctuation.")}</small>}
    </article>)}
   </div>
   <Pagination value={page} lang={lang}/>
   {error&&<p className="form-error" role="alert">{error}</p>}
   {!!drafts.length&&<div className="actions payment-compose-actions">
    <button className="btn primary" type="button" disabled={busy||sending||!unsent.length||invalid} onClick={()=>setOpen(true)}><Send size={16}/>{t('ارسال درخواست تسویه','Send payment requests')}</button>
   </div>}
  </div>
  <AlertDialog open={open} onOpenChange={value=>{if(!lock.current)setOpen(value)}}>
   <AlertDialogContent dir={lang==='fa'?'rtl':'ltr'}>
    <AlertDialogHeader><AlertDialogTitle>{t('درخواست‌های تسویه ارسال شوند؟','Send these payment requests?')}</AlertDialogTitle>
     <AlertDialogDescription>{t(
      `پیام تسویه برای ${new Intl.NumberFormat('fa-IR').format(unsent.length)} شاگرد در گفت‌وگوی جداگانه ارسال می‌شود.`,
      `A separate payment request will be sent to each of the ${unsent.length} selected students.`)}</AlertDialogDescription></AlertDialogHeader>
    <AlertDialogFooter><AlertDialogCancel disabled={sending}>{t('بازگشت به متن','Return to messages')}</AlertDialogCancel>
     <AlertDialogAction disabled={sending||!unsent.length||invalid} onClick={event=>{event.preventDefault();void send()}}>{sending?t('در حال ارسال…','Sending…'):t('تأیید و ارسال','Confirm and send')}</AlertDialogAction></AlertDialogFooter>
   </AlertDialogContent>
  </AlertDialog>
 </section>;
}
