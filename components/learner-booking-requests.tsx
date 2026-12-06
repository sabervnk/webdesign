'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {DashboardNotice} from './dashboard-notice';
import {CalendarPlus} from 'lucide-react';
import {displayDate} from '@/lib/date-display';
import {formatMoney,type Currency} from '@/lib/model';
import type {BookingSlot} from '@/lib/booking-request';

type Request={id:string;version:number;status:string;teacherName:string;offerTitle?:string;forwardedAt?:string;
 schedule?:BookingSlot;proposal?:BookingSlot;proposalNote?:string;proposalAccepted?:boolean;confirmedSlot?:BookingSlot|null;rate?:number;currency?:Currency};
const describe=(slot:BookingSlot)=>displayDate(slot.date,'fa',{dateStyle:'medium'})+' · '+slot.time+' · '+new Intl.NumberFormat('fa').format(slot.duration)+' دقیقه';
export function LearnerBookingRequests({summary=false}:{summary?:boolean}){
 const [requests,setRequests]=useState<Request[]>(),[error,setError]=useState(''),[busy,setBusy]=useState('');
 async function load(){
  try{
   const response=await fetch('/api/student/booking-requests',{cache:'no-store'});
   if(!response.ok)throw Error('دریافت درخواست‌ها ممکن نشد.');
   setRequests((await response.json() as {requests:Request[]}).requests);setError('');
  }catch(error){setError((error as Error).message)}
 }
 useEffect(()=>{void load();const refresh=()=>{if(document.visibilityState==='visible')void load()};window.addEventListener('focus',refresh);return ()=>window.removeEventListener('focus',refresh)},[]);
 async function respond(row:Request,accept:boolean){
  setBusy(row.id);setError('');
  try{
   const response=await fetch('/api/student/booking-requests',{method:'PUT',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({id:row.id,version:row.version,accept})});
   if(!response.ok)throw Error((await response.json() as {error?:string}).error||'پاسخ ثبت نشد.');
   await load();
  }catch(error){setError((error as Error).message)}finally{setBusy('')}
 }
 const awaiting=requests?.filter(row=>row.status==='reviewing'&&row.proposal&&!row.confirmedSlot&&row.proposalAccepted===undefined).length??0;
 if(summary)return awaiting>0?<DashboardNotice tone="request" title="معلم زمان تازه‌ای برای کلاس پیشنهاد داده است"
  action={<Link className="btn compact" href="/student?view=booking">دیدن پیشنهاد</Link>}/>:null;
 return <section className="panel booking-card"><header className="learner-section-heading">
  <div><h2>درخواست‌های کلاس من</h2><p>پیگیری بررسی مدیر و پیشنهاد زمان معلم</p></div>
  <Link href="/teachers" className="btn primary compact"><CalendarPlus size={17}/>درخواست کلاس</Link>
 </header>
 {error&&<p className="form-error" role="alert">{error}</p>}
 {!requests?.length?<p className="muted">{requests?'هنوز درخواست کلاسی ثبت نکرده‌اید.':'در حال دریافت درخواست‌ها…'}</p>:<div className="booking-list">
  {requests.map(row=><article className="booking-card" key={row.id}><strong>{row.teacherName}</strong> · {row.offerTitle}
   <p>{row.confirmedSlot?'کلاس ثبت شد':row.status==='closed'?'بسته‌شده':row.proposalAccepted?'منتظر ثبت نهایی معلم':row.forwardedAt?'ارجاع‌شده به معلم':'در انتظار بررسی مدیر'}</p>
   {row.schedule&&<p className="small">زمان درخواستی: {describe(row.schedule)}</p>}
   {row.rate!=null&&row.currency&&<p className="small">شهریهٔ پیشنهادی: {formatMoney(row.rate,row.currency)}</p>}
   {row.confirmedSlot?<p className="booking-timing">زمان ثبت‌شدهٔ کلاس: {describe(row.confirmedSlot)}</p>:row.proposal&&<div className="booking-timing"><strong>پیشنهاد معلم</strong><p>{describe(row.proposal)}</p>{row.proposalNote&&<p className="booking-proposal-note" dir="auto">{row.proposalNote}</p>}
    {row.proposalAccepted===undefined&&row.status!=='closed'?<div className="actions">
     <button className="btn primary compact" disabled={!!busy} onClick={()=>void respond(row,true)}>پذیرش زمان</button>
     <button className="btn compact" disabled={!!busy} onClick={()=>void respond(row,false)}>رد زمان</button>
    </div>:<small>{row.proposalAccepted?'پذیرفته شد':'پیشنهاد رد یا بسته شده است.'}</small>}
   </div>}
  </article>)}
 </div>}
 </section>;
}
