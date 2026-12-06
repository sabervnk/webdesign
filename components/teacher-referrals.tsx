'use client';
import {readJson} from '@/lib/client-json';
import {referralsResponse,referralError} from '@/lib/client-response-schemas';
import {useState,useEffect} from 'react';
import {UserPlus,Check} from 'lucide-react';
import {DashboardNotice} from './dashboard-notice';
import {displayDate} from '@/lib/date-display';
import {tehranDay} from '@/lib/session-policy';
import {nextBookingDate,type BookingSlot} from '@/lib/booking-request';
import {BookingWeekdays} from './booking-weekdays';
import {describeBooking} from './booking-slot-description';
import {ClassroomProposalFields} from './classroom-proposal-fields';
import {BlogContent} from './blog-content';
import {formatMoney,type Currency} from '@/lib/model';
type Referral={schedule?:BookingSlot;proposal?:BookingSlot;proposalNote?:string;proposalAccepted?:boolean;confirmedSlot?:BookingSlot|null;status?:string;conflicts?:{date?:string;time:string;duration:number}[];id:string;version:number;name:string;email:string;phone:string;message:string;offerTitle:string;rate:number;currency:Currency;duration:number;forwardedAt:string;convertedStudentId?:string;commissionPercent:number};
export function TeacherReferrals({lang,onImported}:{lang:'fa'|'en';onImported:()=>Promise<void>}){
 const [items,setItems]=useState<Referral[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(''),[existing,setExisting]=useState<Record<string,{id:string;name:string}>>({}),[levels,setLevels]=useState<Record<string,string>>({});const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 async function load(){try{const r=await fetch('/api/referrals',{cache:'no-store'}),j=await readJson(r,referralsResponse,'Could not load requests.');setItems(j.requests);setError('')}catch(e){setError((e as Error).message)}}useEffect(()=>{void load()},[]);
 async function add(x:Referral){setBusy(x.id);setError('');try{const r=await fetch('/api/referrals',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:x.id,version:x.version,level:levels[x.id]??'A1',existingStudentId:existing[x.id]?.id})});if(!r.ok){const parsed=referralError.safeParse(await r.json().catch(()=>null));if(parsed.success&&parsed.data.existingStudent)setExisting({...existing,[x.id]:parsed.data.existingStudent});throw Error((parsed.success&&parsed.data.error)||t('افزودن زبان‌آموز ممکن نشد.','Could not add the student.'))}await onImported();await load()}catch(e){setError((e as Error).message)}finally{setBusy('')}}
 const [draft,setDraft]=useState<{id:string;date:string;time:string;note:string;weekdays?:number[]}>();
 const [validProposal,setValidProposal]=useState(false);
 const today=tehranDay();
 const proposalStart=draft?.weekdays?nextBookingDate(today,draft.weekdays,draft.time):draft?.date;
 const canPropose=draft?.weekdays?!!proposalStart:validProposal;
 const date=(value:string)=>displayDate(value,lang,{dateStyle:'medium'});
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
 if(!items.length&&!error)return null;
 return <section className="panel referral-board"><DashboardNotice tone="request" title={t('درخواست‌های تأییدشدهٔ مدیر','Admin approved requests')}
  details={t('متقاضی را بررسی کنید و پس از تأیید به زبان‌آموزان خود اضافه کنید.','Review the applicant and add them to your students.')}
  action={<button className="btn compact" onClick={load}>{t('تازه‌سازی','Refresh')}</button>}/>{error&&<p role="alert" className="form-error">{error}</p>}<div className="referral-cards">{items.map(x=><article key={x.id}><header><strong>{x.name}</strong><span className="badge">{x.convertedStudentId?t('اضافه شده','Added'):t('تأیید مدیر','Approved')}</span></header><p><bdi>{x.email}</bdi> · <bdi>{x.phone}</bdi></p><BlogContent content={x.message}/><p>{x.offerTitle} · {formatMoney(x.rate,x.currency,lang)} / {x.duration} {t('دقیقه','min')}</p><small>{t('سهم معلم','Teacher share')}: {100-x.commissionPercent}٪ · {t('سهم مدیر','Admin share')}: {x.commissionPercent}٪</small>{x.schedule&&<div className="booking-timing">
 <strong>{t('زمان درخواستی · تهران','Requested time · Tehran')}</strong>
 <p>{describeBooking(x.schedule,lang)}</p>
 {x.proposal&&<p>{t('پیشنهاد به شاگرد','Proposed to learner')}: {describeBooking(x.proposal,lang)} · {x.proposalAccepted===true?t('پذیرفته شد','Accepted'):x.proposalAccepted===false?t('رد شد','Declined'):t('منتظر پاسخ','Waiting for reply')}</p>}
 {!x.convertedStudentId&&!!x.conflicts?.length&&<p className="form-error" role="status">{t('تداخل با کلاس‌های جاری','Overlaps scheduled classes')} · {x.conflicts.slice(0,4).map(c=>[c.date&&date(c.date),c.time].filter(Boolean).join(' · ')).join('، ')}</p>}
 {x.confirmedSlot&&<p>{t('کلاس ثبت شد','Class scheduled')}: {describeBooking(x.confirmedSlot,lang)}</p>}
 {!x.convertedStudentId&&x.status!=='closed'&&(draft?.id===x.id?<form className="form-grid" onSubmit={e=>{e.preventDefault();void propose(x)}}>
  {draft.weekdays?<div className="wide booking-schedule">
   <BookingWeekdays lang={lang} days={draft.weekdays} onChange={weekdays=>setDraft({...draft,weekdays})}/>
   <label className="field">{t('ساعت به وقت تهران *','Time in Tehran *')}<input type="time" value={draft.time} onChange={event=>setDraft({...draft,time:event.target.value})}/></label>
   {proposalStart&&<p>{t('شروع پیشنهادی','Proposed start')}: {date(proposalStart)}</p>}
  </div>:<div className="wide"><ClassroomProposalFields base={'/api/referrals?id='+x.id} value={draft} today={tehranDay()} maxDays={90} duration={x.schedule.duration}
   calendar={lang==='fa'?'persian':'gregory'} lang={lang} onChange={value=>setDraft({...draft,...value})} onValid={setValidProposal}/></div>}
  <label className="field wide">{t('توضیح برای شاگرد','Note to the learner')}<textarea maxLength={1000} value={draft.note} onChange={event=>setDraft({...draft,note:event.target.value})}/></label>
  <button className="btn primary" disabled={!!busy||!canPropose}>{t('ارسال پیشنهاد','Send proposal')}</button>
  <button type="button" className="btn" onClick={()=>setDraft(undefined)}>{t('انصراف','Cancel')}</button>
 </form>:<button type="button" className="btn compact" onClick={()=>{setValidProposal(false);setDraft({id:x.id,date:x.proposal?.date??x.schedule!.date,time:x.proposal?.time??'',note:x.proposalNote??'',weekdays:x.proposal?.weekdays??x.schedule?.weekdays})}}>{t('پیشنهاد زمان دیگر','Propose another time')}</button>)}
 </div>}{!x.convertedStudentId&&x.status!=='closed'&&<div className="actions"><label>{t('سطح','Level')}<select value={levels[x.id]??'A1'} onChange={e=>setLevels({...levels,[x.id]:e.target.value})}>{['A1','A2','B1','B2','C1','C2'].map(l=><option key={l}>{l}</option>)}</select></label><button className="btn primary" disabled={!!busy||!!x.schedule&&(!!x.conflicts?.length||!!x.proposal&&!x.proposalAccepted)} onClick={()=>void add(x)} data-action="save"><UserPlus size={15}/>{existing[x.id]?t('اتصال به پروندهٔ موجود: ','Link existing record: ')+existing[x.id].name:x.schedule?t('ثبت کلاس و اتصال شاگرد','Schedule class and link learner'):t('افزودن به زبان‌آموزان','Add to students')}</button></div>}{x.convertedStudentId&&<span><Check size={14}/>{t('در فهرست زبان‌آموزان قابل ویرایش است.','You can edit this student in your roster.')}</span>}</article>)}</div></section>;
}
