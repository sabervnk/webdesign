'use client';
import {readJson} from '@/lib/client-json';
import {referralsResponse,referralError} from '@/lib/client-response-schemas';
import {useState,useEffect} from 'react';
import {UserPlus,Check} from 'lucide-react';
import {DashboardNotice} from './dashboard-notice';
import {displayDate} from '@/lib/date-display';
import {tehranDay} from '@/lib/session-policy';
import type {BookingSlot} from '@/lib/booking-request';
import {ClassroomProposalFields} from './classroom-proposal-fields';
import {BlogContent} from './blog-content';
import {formatMoney,type Currency} from '@/lib/model';
type Referral={schedule?:BookingSlot;proposal?:BookingSlot;proposalNote?:string;proposalAccepted?:boolean;confirmedSlot?:BookingSlot|null;status?:string;conflicts?:{time:string;duration:number}[];id:string;version:number;name:string;email:string;phone:string;message:string;offerTitle:string;rate:number;currency:Currency;duration:number;forwardedAt:string;convertedStudentId?:string;commissionPercent:number};
export function TeacherReferrals({lang,onImported}:{lang:'fa'|'en';onImported:()=>Promise<void>}){
 const [items,setItems]=useState<Referral[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(''),[existing,setExisting]=useState<Record<string,{id:string;name:string}>>({}),[levels,setLevels]=useState<Record<string,string>>({});const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 async function load(){try{const r=await fetch('/api/referrals',{cache:'no-store'}),j=await readJson(r,referralsResponse,'Could not load requests.');setItems(j.requests);setError('')}catch(e){setError((e as Error).message)}}useEffect(()=>{void load()},[]);
 async function add(x:Referral){setBusy(x.id);setError('');try{const r=await fetch('/api/referrals',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:x.id,version:x.version,level:levels[x.id]??'A1',existingStudentId:existing[x.id]?.id})});if(!r.ok){const parsed=referralError.safeParse(await r.json().catch(()=>null));if(parsed.success&&parsed.data.existingStudent)setExisting({...existing,[x.id]:parsed.data.existingStudent});throw Error((parsed.success&&parsed.data.error)||t('افزودن زبان‌آموز ممکن نشد.','Could not add the student.'))}await onImported();await load()}catch(e){setError((e as Error).message)}finally{setBusy('')}}
 const [draft,setDraft]=useState<{id:string;date:string;time:string;note:string}>();
 const [validProposal,setValidProposal]=useState(false);
 const date=(value:string)=>displayDate(value,lang,{dateStyle:'medium'});
 async function propose(x:Referral){
  if(!draft||!x.schedule||!validProposal)return;
  setBusy(x.id);setError('');
  try{
   const response=await fetch('/api/referrals',{method:'PUT',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({id:x.id,version:x.version,action:'propose',note:draft.note,slot:{date:draft.date,time:draft.time,duration:x.schedule.duration}})});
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
 <p>{date(x.schedule.date)} · <bdi>{x.schedule.time}</bdi> · {x.schedule.duration} {t('دقیقه','min')}</p>
 {x.proposal&&<p>{t('پیشنهاد به شاگرد','Proposed to learner')}: {date(x.proposal.date)} · <bdi>{x.proposal.time}</bdi> · {x.proposalAccepted===true?t('پذیرفته شد','Accepted'):x.proposalAccepted===false?t('رد شد','Declined'):t('منتظر پاسخ','Waiting for reply')}</p>}
 {!x.convertedStudentId&&!!x.conflicts?.length&&<p className="form-error" role="status">{t('تداخل با کلاس‌های جاری','Overlaps scheduled classes')} · {x.conflicts.map(c=>c.time).join('، ')}</p>}
 {x.confirmedSlot&&<p>{t('کلاس ثبت شد','Class scheduled')}: {date(x.confirmedSlot.date)} · <bdi>{x.confirmedSlot.time}</bdi></p>}
 {!x.convertedStudentId&&x.status!=='closed'&&(draft?.id===x.id?<form className="form-grid" onSubmit={e=>{e.preventDefault();void propose(x)}}>
  <div className="wide"><ClassroomProposalFields base={'/api/referrals?id='+x.id} value={draft} today={tehranDay()} maxDays={90} duration={x.schedule.duration}
   calendar={lang==='fa'?'persian':'gregory'} lang={lang} onChange={value=>setDraft({...draft,...value})} onValid={setValidProposal}/></div>
  <label className="field wide">{t('توضیح برای شاگرد','Note to the learner')}<textarea maxLength={1000} value={draft.note} onChange={event=>setDraft({...draft,note:event.target.value})}/></label>
  <button className="btn primary" disabled={!!busy||!validProposal}>{t('ارسال پیشنهاد','Send proposal')}</button>
  <button type="button" className="btn" onClick={()=>setDraft(undefined)}>{t('انصراف','Cancel')}</button>
 </form>:<button type="button" className="btn compact" onClick={()=>{setValidProposal(false);setDraft({id:x.id,date:x.proposal?.date??x.schedule!.date,time:x.proposal?.time??'',note:x.proposalNote??''})}}>{t('پیشنهاد زمان دیگر','Propose another time')}</button>)}
 </div>}{!x.convertedStudentId&&x.status!=='closed'&&<div className="actions"><label>{t('سطح','Level')}<select value={levels[x.id]??'A1'} onChange={e=>setLevels({...levels,[x.id]:e.target.value})}>{['A1','A2','B1','B2','C1','C2'].map(l=><option key={l}>{l}</option>)}</select></label><button className="btn primary" disabled={!!busy||!!x.schedule&&(!!x.conflicts?.length||!!x.proposal&&!x.proposalAccepted)} onClick={()=>void add(x)} data-action="save"><UserPlus size={15}/>{existing[x.id]?t('اتصال به پروندهٔ موجود: ','Link existing record: ')+existing[x.id].name:x.schedule?t('ثبت کلاس و اتصال شاگرد','Schedule class and link learner'):t('افزودن به زبان‌آموزان','Add to students')}</button></div>}{x.convertedStudentId&&<span><Check size={14}/>{t('در فهرست زبان‌آموزان قابل ویرایش است.','You can edit this student in your roster.')}</span>}</article>)}</div></section>;
}
