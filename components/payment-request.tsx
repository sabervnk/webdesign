'use client';
import {responseError} from '@/lib/client-json';
import {useRef,useState} from 'react';
import {Check, FileText, MessageSquare, Send} from 'lucide-react';
import {useSiteText} from './site-copy-provider';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from './ui/dialog';
import {paymentMessageLimit,paymentTokens} from '@/lib/payment-request';
import type {Workspace} from '@/lib/model';

type Template=Workspace['paymentTemplate'];
export type PaymentDraft={id:string;studentId:string;studentName:string;text:string;sent?:boolean};
type Language='fa'|'en';

export function PaymentTemplateSettings({template,busy,lang,onSave}:{
 template:Template;busy:boolean;lang:Language;onSave:(template:Template)=>Promise<boolean>;
}){
 const t=useSiteText(lang);
 const [text,setText]=useState(template?.text??''),[enabled,setEnabled]=useState(template?.enabled??false);
 const dirty=text.trim()!==(template?.text??'')||enabled!==(template?.enabled??false);
 async function remove(){
  if(await onSave(undefined)){setText('');setEnabled(false)}
 }
 return <details className="panel payment-template">
  <summary><FileText size={18}/><strong>{t('متن پیش‌فرض درخواست تسویه','Default payment request message')}</strong>
   <span className="badge">{template?.enabled?t('متن شخصی فعال','Custom message active'):t('متن سایت فعال','Site message active')}</span>
  </summary>
  <form className="payment-template-form" onSubmit={async event=>{
   event.preventDefault();
   if(text.trim())await onSave({text:text.trim(),enabled});
  }}>
   <label className="field"><span>{t('متن شخصی معلم','Your custom message')}</span>
    <textarea rows={5} value={text} dir="auto" maxLength={paymentMessageLimit} disabled={busy} onChange={event=>setText(event.target.value)} />
   </label>
   <p className="small muted">{t('می‌توانید نام زبان‌آموز، تعداد جلسات، مجموع و فهرست جلسات را با این عبارت‌ها وارد کنید.','Use these placeholders for the student name, class count, total and class list.')}
    {' '}{paymentTokens.map(token=><code dir="ltr" key={token}>{'{'+token+'}'}</code>)}
   </p>
   <label className="payment-template-toggle"><input type="checkbox" checked={enabled} disabled={busy} onChange={event=>setEnabled(event.target.checked)} />
    {t('استفاده از الگوی ذخیره‌شده هنگام شخصی‌سازی','Use the saved template when personalizing')}
   </label>
   <div className="actions">
    <button className="btn primary" type="submit" disabled={busy||!dirty||!text.trim()} data-action="save"><Check size={16}/>{t('ذخیرهٔ متن','Save template')}</button>
    <button className="btn" type="button" disabled={busy||!template} onClick={remove} data-action="neutral">{t('حذف متن شخصی','Delete custom message')}</button>
   </div>
  </form>
 </details>;
}

export function PaymentRequestDialog({open,lang,drafts,onChange,onOpenChange,onSent,editable=true}:{
 open:boolean;lang:Language;drafts:PaymentDraft[];onChange:(drafts:PaymentDraft[])=>void;onOpenChange:(open:boolean)=>void;onSent:()=>void;editable?:boolean;
}){
 const t=useSiteText(lang);
 const pending=useRef(false);
 const [sending,setSending]=useState(false),[error,setError]=useState('');
 const unsent=drafts.filter(draft=>!draft.sent);
 async function send(){
  if(pending.current||!unsent.length||unsent.some(d=>!d.text.trim()||d.text.trim().length>paymentMessageLimit))return;
  pending.current=true;
  setSending(true);
  setError('');
  let current=drafts;
  try{
   for(const draft of unsent){
    const response=await fetch('/api/messages',{method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({action:'send', id:draft.id, studentId:draft.studentId, text:draft.text.trim()})});
    if(!response.ok){
     throw await responseError(response,t('ارسال ممکن نشد.','Could not send this message.'));
    }
    current=current.map(item=>item.id===draft.id?{...item,sent:true}:item);
    onChange(current);
   }
   onSent();
  }catch(e){setError((e as Error).message)}
  finally{pending.current=false;setSending(false)}
 }
 return <Dialog open={open} onOpenChange={next=>{if(!pending.current){setError('');onOpenChange(next)}}}>
  <DialogContent className="modal payment-request-dialog" dir={lang==='fa'?'rtl':'ltr'}>
   <DialogHeader>
    <DialogTitle><MessageSquare size={20}/>{t('پیش‌نمایش درخواست تسویه','Review payment request')}</DialogTitle>
    <DialogDescription>{editable?t('متن را بررسی کنید و در صورت نیاز تغییر دهید.','Review the message and edit it if needed.'):t('متن آمادهٔ هر شاگرد را پیش از ارسال بررسی کنید.','Review each student’s message before sending.')}</DialogDescription>
   </DialogHeader>
   <form onSubmit={event=>{event.preventDefault();void send()}}>
    {drafts.map(draft=><label className="field payment-recipient" key={draft.id}>
     <span>{draft.studentName} {draft.sent&&<span className="badge">{t('ارسال شد','Sent')}</span>}</span>
     <textarea dir="auto" rows={6} required readOnly={!editable||sending||draft.sent} value={draft.text} maxLength={paymentMessageLimit}
      onChange={event=>onChange(drafts.map(item=>item.id===draft.id?{...item,text:event.target.value}:item))}/>
    </label>)}
    {error&&<p className="form-error" role="alert">{error}</p>}
    <div className="actions payment-dialog-actions">
     <button className="btn" type="button" disabled={sending} onClick={()=>onOpenChange(false)}>{t('بستن','Close')}</button>
     <button className="btn primary" type="submit" disabled={sending||!unsent.length||unsent.some(d=>!d.text.trim()||d.text.trim().length>paymentMessageLimit)}><Send size={16}/>{sending?t('در حال ارسال…','Sending…'):t('ارسال در گفتگو','Send in conversation')}</button>
    </div>
   </form>
  </DialogContent>
 </Dialog>;
}
