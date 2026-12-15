'use client';
import {SearchableNativeSelect} from '@/components/searchable-select';
import {RichTextEditor} from '@/components/rich-text-editor';
import {readJson} from '@/lib/client-json';
import {referralsResponse,referralError} from '@/lib/client-response-schemas';
import {useState,useEffect,useCallback,useRef} from 'react';
import {UserPlus,Check} from 'lucide-react';
import {displayDate} from '@/lib/date-display';
import {tehranDay} from '@/lib/session-policy';
import {formatClockInput} from '@/lib/class-form';
import {bookableSlot,bookingSlotSchema,nextBookingDate,type BookingSlot} from '@/lib/booking-request';
import {BookingWeekdays} from './booking-weekdays';
import {describeBooking} from './booking-slot-description';
import {ClassroomProposalFields} from './classroom-proposal-fields';
import {BlogContent} from './blog-content';
import {formatMoney,type Currency} from '@/lib/model';
type Referral={schedule?:BookingSlot;proposal?:BookingSlot;proposalNote?:string;proposalAccepted?:boolean;confirmedSlot?:BookingSlot|null;status?:string;learnerLinkedElsewhere?:boolean;conflicts?:{date?:string;time:string;duration:number}[];id:string;version:number;name:string;email:string;phone:string;message:string;offerTitle:string;rate:number;currency:Currency;duration:number;forwardedAt:string;convertedStudentId?:string;commissionPercent:number};
export function useTeacherReferrals(pending:number){
 const [items,setItems]=useState<Referral[]>([]),[error,setError]=useState('');
 const request=useRef<AbortController|null>(null);
 const load=useCallback(async()=>{
  request.current?.abort();
  const controller=new AbortController();
  request.current=controller;
  try{
   const response=await fetch('/api/referrals',{cache:'no-store',signal:controller.signal});
   const data=await readJson(response,referralsResponse,'Could not load requests.');
   if(!controller.signal.aborted){setItems(data.requests);setError('')}
  }catch(e){if(!controller.signal.aborted)setError((e as Error).message)}
 },[]);
 useEffect(()=>{
  const timer=setTimeout(()=>void load(),0);
  return()=>{clearTimeout(timer);request.current?.abort()};
 },[load,pending]);
 return {items,error,load};
}

export function TeacherReferrals({lang,onImported,items,load,loadError,density,archive}:{
 lang:'fa'|'en';onImported:()=>Promise<void>;items:Referral[];load:()=>Promise<void>;
 loadError:string;density:'regular'|'list';archive:boolean;
}){
 const [error,setError]=useState(''),[busy,setBusy]=useState('');
 const [existing,setExisting]=useState<Record<string,{id:string;name:string}>>({});
 const [levels,setLevels]=useState<Record<string,string>>({}),[expanded,setExpanded]=useState('');
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 async function add(x:Referral){setBusy(x.id);setError('');try{const r=await fetch('/api/referrals',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:x.id,version:x.version,level:levels[x.id]??'A1',existingStudentId:existing[x.id]?.id})});if(!r.ok){const parsed=referralError.safeParse(await r.json().catch(()=>null));if(parsed.success&&parsed.data.existingStudent)setExisting({...existing,[x.id]:parsed.data.existingStudent});throw Error((parsed.success&&parsed.data.error)||t('افزودن زبان‌آموز ممکن نشد.','Could not add the student.'))}await Promise.all([onImported(),load()])}catch(e){setError((e as Error).message)}finally{setBusy('')}}
 const [draft,setDraft]=useState<{id:string;date:string;time:string;note:string;weekdays?:number[]}>();
 const [validProposal,setValidProposal]=useState(false);
 const today=tehranDay();
 const proposalStart=draft?.weekdays?nextBookingDate(today,draft.weekdays,draft.time):draft?.date;
 const [preview,setPreview]=useState<{key:string;conflicts:{date?:string;time:string}[];failed?:boolean}>();
 const duration=items.find(item=>item.id===draft?.id)?.schedule?.duration;
 const slot=bookingSlotSchema.safeParse({date:proposalStart,time:draft?.time,duration,weekdays:draft?.weekdays});
 const previewKey=slot.success&&slot.data.weekdays?JSON.stringify(slot.data):'';
 useEffect(()=>{
  if(!previewKey)return;
  const abort=new AbortController();
  const timer=setTimeout(async()=>{
   try{
    const r=await fetch('/api/referrals?'+new URLSearchParams({preview:previewKey}),{cache:'no-store',signal:abort.signal});
    if(!r.ok)throw Error();
    const {conflicts}=await r.json() as {conflicts:{date?:string;time:string}[]};
    if(!abort.signal.aborted)setPreview({key:previewKey,conflicts});
   }catch{if(!abort.signal.aborted)setPreview({key:previewKey,conflicts:[],failed:true});}
  },250);
  return ()=>{clearTimeout(timer);abort.abort()};
 },[previewKey]);
 const checked=preview?.key===previewKey?preview:undefined;
 const canPropose=slot.success&&bookableSlot(slot.data,today)&&(draft?.weekdays?!!checked&&!checked.failed&&!checked.conflicts.length:validProposal);
 const date=(value:string)=>displayDate(value,lang,{dateStyle:'medium'});
 const digits=(value:string)=>lang==='fa'?value.replace(/\d/g,digit=>'۰۱۲۳۴۵۶۷۸۹'[Number(digit)]):value;
 async function propose(x:Referral){
  if(!draft||!x.schedule||!canPropose)return;
  setBusy(x.id);setError('');
  try{
   const response=await fetch('/api/referrals',{method:'PUT',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({id:x.id,version:x.version,action:'propose',note:draft.note,slot:{date:proposalStart,time:draft.time,duration:x.schedule.duration,weekdays:draft.weekdays}})});
   const result=await response.json() as {error?:string};
   if(!response.ok)throw Error(result.error||t('ارسال پیشنهاد انجام نشد.','Could not send the proposal.'));
   setDraft(undefined);await load();
  }catch(error){setError((error as Error).message)}finally{setBusy('')}
 }
 if(!items.length&&!loadError&&!error)return null;
 return <section id="class-referrals" className="panel referral-board">
  <div className="panel-head"><div>
   <h2>{archive?t('بایگانی ارجاع‌های مدیریت','Archived referrals'):t('ارجاع‌های مدیریت','Admin referrals')}</h2>
   <p>{archive?t('درخواست‌های ثبت‌شده و بسته‌شده','Scheduled and closed requests'):t('زمان پیشنهادی را بررسی یا کلاس را ثبت کنید.','Review the proposed time or schedule the class.')}</p>
  </div></div>
  {(loadError||error)&&<p role="alert" className="form-error referral-error">{error||loadError}</p>}
  <div className="referral-cards" data-density={density}>{items.map(x=>{
  const proposed=x.proposal??x.schedule;
  const canSchedule=!x.convertedStudentId&&x.status!=='closed'&&!x.learnerLinkedElsewhere;
  const expired=canSchedule&&!!proposed&&!bookableSlot(proposed,today);
  return <article key={x.id}><header><strong dir="auto">{x.name}</strong><span className="badge">{x.confirmedSlot?t('کلاس ثبت شد','Class scheduled'):x.convertedStudentId?t('اضافه شده','Added'):x.status==='closed'?t('بسته‌شده','Closed'):t('تأیید مدیر','Approved')}</span>
   {density==='list'&&<button className="btn compact" type="button" aria-expanded={expanded===x.id} aria-controls={'referral-'+x.id}
    onClick={()=>setExpanded(expanded===x.id?'':x.id)}>{expanded===x.id?t('بستن جزئیات','Close details'):t('جزئیات','Details')}</button>}</header>
   <div id={'referral-'+x.id} hidden={density==='list'&&expanded!==x.id}><p><bdi>{x.email}</bdi> · <bdi>{x.phone}</bdi></p><BlogContent content={x.message} allowMedia={false}/><p>{x.offerTitle} · {formatMoney(x.rate,x.currency,lang)} / {digits(String(x.duration))} {t('دقیقه','min')}</p><small>{t('سهم معلم','Teacher share')}: {digits(String(100-x.commissionPercent))}{t('٪','%')} · {t('سهم مدیر','Admin share')}: {digits(String(x.commissionPercent))}{t('٪','%')}</small>{x.schedule&&<div className="booking-timing">
 <strong>{t('زمان درخواستی · تهران','Requested time · Tehran')}</strong>
 <p>{describeBooking(x.schedule,lang)}</p>
 {x.proposal&&<p>{t('پیشنهاد به شاگرد','Proposed to learner')}: {describeBooking(x.proposal,lang)} · {x.proposalAccepted===true?t('پذیرفته شد','Accepted'):x.proposalAccepted===false?t('رد شد','Declined'):t('منتظر پاسخ','Waiting for reply')}</p>}
 {!x.convertedStudentId&&!!x.conflicts?.length&&<p className="form-error" role="status">{t('تداخل با کلاس‌های جاری','Overlaps scheduled classes')} · {x.conflicts.slice(0,4).map(c=>[c.date&&date(c.date),c.time].filter(Boolean).join(' · ')).join('، ')}</p>}
 {expired&&<p className="form-error" role="status">{t('زمان شروع گذشته است. زمان تازه‌ای برای تأیید شاگرد پیشنهاد دهید.','The start has passed. Propose a new start for the learner to confirm.')}</p>}
 {x.confirmedSlot&&<p>{t('کلاس ثبت شد','Class scheduled')}: {describeBooking(x.confirmedSlot,lang)}</p>}
 {canSchedule&&(draft?.id===x.id?<form className="form-grid" onSubmit={e=>{e.preventDefault();void propose(x)}}>
  {draft.weekdays?<div className="wide booking-schedule">
   <BookingWeekdays lang={lang} days={draft.weekdays} onChange={weekdays=>setDraft({...draft,weekdays})}/>
   <label className="field">{t('ساعت به وقت تهران *','Time in Tehran *')}<input dir="ltr" type="text" inputMode="numeric" autoComplete="off" value={digits(draft.time)} onChange={event=>setDraft({...draft,time:formatClockInput(event.target.value,draft.time)})}/></label>
   {proposalStart&&<p>{t('شروع پیشنهادی','Proposed start')} · {date(proposalStart)}</p>}
   {previewKey&&!checked&&<p role="status">{t('در حال بررسی تقویم…','Checking the calendar…')}</p>}
   {checked?.failed&&<p className="form-error">{t('زمان یا تقویم قابل بررسی نیست. زمان را تغییر دهید یا دوباره فرم را باز کنید.','The time or calendar could not be checked. Change the time or reopen the form.')}</p>}
   {!!checked?.conflicts.length&&<p className="form-error" role="status">{t('تداخل با کلاس‌های جاری','Overlaps scheduled classes')} · {checked.conflicts.map(c=>[c.date&&date(c.date),digits(c.time)].filter(Boolean).join(' · ')).join(' / ')}</p>}
  </div>:<div className="wide"><ClassroomProposalFields base={'/api/referrals?id='+x.id} value={draft} today={tehranDay()} maxDays={90} duration={x.schedule.duration}
   calendar={lang==='fa'?'persian':'gregory'} lang={lang} onChange={value=>setDraft({...draft,...value})} onValid={setValidProposal}/></div>}
  <label className="field wide">{t('توضیح برای شاگرد','Note to the learner')}<RichTextEditor compact lang={lang} label={t("توضیح برای شاگرد","Note to the learner")} maxLength={1000} value={draft.note} onChange={note=>setDraft({...draft,note})}/></label>
  <button className="btn primary" disabled={!!busy||!canPropose}>{t('ارسال پیشنهاد','Send proposal')}</button>
  <button type="button" className="btn" onClick={()=>setDraft(undefined)}>{t('انصراف','Cancel')}</button>
 </form>:<button type="button" className="btn compact" onClick={()=>{setValidProposal(false);setPreview(undefined);setDraft({id:x.id,date:expired?today:proposed!.date,time:proposed?.weekdays?proposed.time:x.proposal?.time??'',note:x.proposalNote??'',weekdays:proposed?.weekdays})}}>{expired?t('پیشنهاد شروع تازه','Propose a new start'):t('پیشنهاد زمان دیگر','Propose another time')}</button>)}
 </div>}{x.learnerLinkedElsewhere&&!x.convertedStudentId&&x.status!=='closed'&&<p className="status-help">{t('این حساب به معلم دیگری متصل است. می‌توانید با اطلاعات همین درخواست هماهنگ کنید. ثبت کلاس از این پنل به اتصال حساب نیاز دارد.','This account is linked to another teacher. Use the contact details on this request to coordinate. Scheduling from this panel requires a linked account.')}</p>}{canSchedule&&<div className="actions"><label>{t('سطح','Level')}<SearchableNativeSelect value={levels[x.id]??'A1'} onChange={e=>setLevels({...levels,[x.id]:e.target.value})}>{['A1','A2','B1','B2','C1','C2'].map(l=><option key={l}>{l}</option>)}</SearchableNativeSelect></label><button className="btn primary" disabled={!!busy||!!x.schedule&&(expired||!!x.conflicts?.length||!!x.proposal&&!x.proposalAccepted)} onClick={()=>void add(x)} data-action="save"><UserPlus size={15}/>{existing[x.id]?t('اتصال به پروندهٔ موجود: ','Link existing record: ')+existing[x.id].name:x.schedule?t('ثبت کلاس و اتصال شاگرد','Schedule class and link learner'):t('افزودن به زبان‌آموزان','Add to students')}</button></div>}{x.convertedStudentId&&<span><Check size={14}/>{t('در فهرست زبان‌آموزان قابل ویرایش است.','You can edit this student in your roster.')}</span>}</div></article>})}</div></section>;
}
