'use client';
import {BlogContent} from '@/components/blog-content';

import {useEffect,useState} from 'react';
import Link from 'next/link';
import {CalendarPlus} from 'lucide-react';
import {DashboardNotice} from './dashboard-notice';
import {describeBooking} from './booking-slot-description';
import {formatMoney,type Currency} from '@/lib/model';
import {bookableSlot,type BookingSlot} from '@/lib/booking-request';
import {tehranDay} from '@/lib/session-policy';

type BookingRequest={id:string;version:number;status:string;teacherName:string;offerTitle?:string;forwardedAt?:string;
 schedule?:BookingSlot;proposal?:BookingSlot;proposalNote?:string;proposalAccepted?:boolean;confirmedSlot?:BookingSlot|null;rate?:number;currency?:Currency};
type BookingPage={requests?:BookingRequest[];hasMore?:boolean;pending?:boolean};

export function LearnerBookingRequests({summary=false,lang='fa'}:{summary?:boolean;lang?:'fa'|'en'}){
 const [data,setData]=useState<BookingPage>(),[error,setError]=useState(''),[busy,setBusy]=useState('');
 const [page,setPage]=useState(1),[revision,setRevision]=useState(0);
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 useEffect(()=>{
  const abort=new AbortController();
  const load=async()=>{
   if(document.visibilityState==='hidden')return;
   try{
    const suffix=summary?'pending=1':'page='+page;
    const response=await fetch('/api/student/booking-requests?'+suffix,{cache:'no-store',signal:abort.signal});
    if(!response.ok)throw Error(lang==='fa'?'دریافت درخواست‌ها ممکن نشد.':'Could not load booking requests.');
    const result=await response.json() as BookingPage;
    if(!abort.signal.aborted)setData(result);
   }catch(error){if(!abort.signal.aborted)setError((error as Error).message)}
  };
  void load();window.addEventListener('focus',load);
  const timer=setInterval(load,30000);
  return ()=>{abort.abort();clearInterval(timer);window.removeEventListener('focus',load)};
 },[page,revision,summary,lang]);
 async function respond(row:BookingRequest,accept:boolean){
  setBusy(row.id);setError('');
  try{
   const response=await fetch('/api/student/booking-requests',{method:'PUT',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({id:row.id,version:row.version,accept})});
   if(!response.ok){
    if(response.status===409){setRevision(value=>value+1);throw Error(t('پیشنهاد تغییر کرده یا زمانش گذشته است.','The proposal changed or has expired.'));}
    throw Error(t('پاسخ ثبت نشد.','Could not save the reply.'));
   }
   setRevision(value=>value+1);
  }catch(error){setError((error as Error).message)}finally{setBusy('')}
 }
 if(summary)return data?.pending?<DashboardNotice tone="request" title={t('معلم زمان تازه‌ای برای کلاس پیشنهاد داده است','Your teacher proposed a new class time')}
  action={<Link className="btn compact" href="/student?view=booking">{t('دیدن پیشنهاد','View proposal')}</Link>}/>:null;
 const today=tehranDay();
 function go(next:number){setData(undefined);setError('');setPage(next);}
 return <section className="panel booking-card"><header className="learner-section-heading">
  <div><h2>{t('درخواست‌های کلاس من','My class requests')}</h2><p>{t('پیگیری بررسی مدیر و پیشنهاد زمان معلم','Track admin review and teacher proposals')}</p></div>
  <Link href="/teachers" className="btn primary compact"><CalendarPlus size={17}/>{t('درخواست کلاس','Request a class')}</Link>
 </header>
 {error&&<p className="form-error" role="alert">{error}</p>}
 {!data?.requests?.length?(data?<div className="learner-empty learner-booking-empty">
  <CalendarPlus size={24} aria-hidden="true"/><strong>{t('هنوز درخواستی ثبت نشده','No enrollment requests yet')}</strong>
  <p>{t('برای شروع، مدرس و کلاس موردنظرتان را از فهرست مدرس‌ها انتخاب کنید. وضعیت درخواست را اینجا می‌بینید.','Choose a teacher and class from the directory. You can track the request here.')}</p>
 </div>:!error&&<p className="learner-empty" role="status">{t('در حال دریافت درخواست‌ها…','Loading requests…')}</p>):<div className="booking-list">
  {data.requests.map(row=>{
   const expired=!!row.proposal&&!row.confirmedSlot&&row.status==='reviewing'&&row.proposalAccepted!==false&&!bookableSlot(row.proposal,today);
   const awaiting=row.status==='reviewing'&&row.proposalAccepted===undefined&&!expired;
   return <article className="booking-card" key={row.id}><strong>{row.teacherName}</strong> · {row.offerTitle}
    <p>{row.confirmedSlot?t('کلاس ثبت شد','Class scheduled'):row.status==='closed'?t('بسته‌شده','Closed'):expired?t('در انتظار پیشنهاد زمان تازه','Waiting for a new proposal'):row.proposalAccepted?t('منتظر ثبت نهایی معلم','Awaiting teacher confirmation'):row.forwardedAt?t('ارجاع‌شده به معلم','Referred to the teacher'):t('در انتظار بررسی مدیر','Awaiting admin review')}</p>
    {row.schedule&&<p className="small">{t('زمان درخواستی','Requested time')} · {describeBooking(row.schedule,lang)}</p>}
    {row.rate!=null&&row.currency&&<p className="small">{t('شهریهٔ پیشنهادی','Proposed fee')} · {formatMoney(row.rate,row.currency,lang)}</p>}
    {row.confirmedSlot?<p className="booking-timing">{t('زمان ثبت‌شدهٔ کلاس','Scheduled class time')} · {describeBooking(row.confirmedSlot,lang)}</p>:row.proposal&&<div className="booking-timing"><strong>{t('پیشنهاد معلم','Teacher proposal')}</strong><p>{describeBooking(row.proposal,lang)}</p>{row.proposalNote&&<div className="booking-proposal-note"><BlogContent content={row.proposalNote} allowMedia={false}/></div>}
     {expired?<p className="form-error">{t('این زمان گذشته است. معلم می‌تواند برای همین درخواست زمان دیگری پیشنهاد دهد.','This time has passed. Your teacher can suggest another time on this request.')}</p>:awaiting?<div className="actions">
      <button className="btn primary compact" disabled={!!busy} onClick={()=>void respond(row,true)}>{t('پذیرش زمان','Accept time')}</button>
      <button className="btn compact" disabled={!!busy} onClick={()=>void respond(row,false)}>{t('رد زمان','Decline time')}</button>
     </div>:<small>{row.proposalAccepted?t('پذیرفته شد','Accepted'):t('پیشنهاد رد یا بسته شده است.','Proposal declined or closed.')}</small>}
    </div>}
   </article>;
  })}
 </div>}
 {(page>1||data?.hasMore)&&<nav className="actions booking-pagination" aria-label={t('صفحه‌بندی درخواست‌ها','Request pages')}>
  <button className="btn compact" disabled={page<=1} onClick={()=>go(page-1)}>{t('قبلی','Previous')}</button>
  <span aria-current="page">{page.toLocaleString(lang==='fa'?'fa-IR':'en-GB')}</span>
  <button className="btn compact" disabled={!data?.hasMore} onClick={()=>go(page+1)}>{t('بعدی','Next')}</button>
 </nav>}
 </section>;
}
