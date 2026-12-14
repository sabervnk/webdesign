'use client';
import {useEffect,useState} from 'react';
import {ClassDatePicker} from './class-date-picker';
import {LocalizedIntegerInput} from './number-input';
import {formatClockInput} from '@/lib/class-form';
import {tehranDay} from '@/lib/session-policy';
import {displayDate} from '@/lib/date-display';
import type {BookingSlot} from '@/lib/booking-request';

function label(slot:BookingSlot,lang:'fa'|'en'){
 const clock=lang==='fa'?slot.time.replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)]):slot.time;
 return displayDate(slot.date,lang,{weekday:'long',month:'long',day:'numeric'})+' · '+clock;
}
export function NearestTime({teacher,duration,lang}:{teacher:string;duration:number;lang:'fa'|'en'}){
 const query=new URLSearchParams({teacher,duration:String(duration)}).toString();
 const [result,setResult]=useState<{query:string;next:BookingSlot|null}>();
 const next=result?.query===query?result.next:null;
 useEffect(()=>{if(process.env.NEXT_PUBLIC_HOSTING_TARGET!=='demo')return;const controller=new AbortController();
 fetch('/api/availability?'+query,{signal:controller.signal}).then(r=>r.json() as Promise<{next:BookingSlot|null}>).then(v=>{if(!controller.signal.aborted)setResult({query,next:v.next??null})}).catch(()=>{});return()=>controller.abort()},[query]);
 return next?<p><strong>{lang==='fa'?'نزدیک‌ترین وقت آزاد':'Next available time'}</strong> {label(next,lang)}</p>:null;
}
export function PublishedTimes({lang}:{lang:'fa'|'en'}){
 const fa=lang==='fa',t=(a:string,b:string)=>fa?a:b;
 const [date,setDate]=useState(tehranDay()),[time,setTime]=useState(''),[duration,setDuration]=useState('60'),[slots,setSlots]=useState<BookingSlot[]>([]),[error,setError]=useState(false),[busy,setBusy]=useState(false);
 useEffect(()=>{if(process.env.NEXT_PUBLIC_HOSTING_TARGET==='demo')fetch('/api/availability').then(r=>r.json() as Promise<{slots:BookingSlot[]}>).then(v=>setSlots(v.slots??[])).catch(()=>setError(true))},[]);
 if(process.env.NEXT_PUBLIC_HOSTING_TARGET!=='demo')return null;
 async function change(action:string,slot:BookingSlot){
  setBusy(true);setError(false);
  try{const r=await fetch('/api/availability',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,slot})});if(!r.ok)throw Error();setSlots((await r.json() as {slots:BookingSlot[]}).slots)}catch{setError(true)}finally{setBusy(false)}
 }
 return <details className="lesson-queue"><summary>{t('وقت‌های آزاد پرتفولیو','Available times on your profile')}</summary>
 <ClassDatePicker value={date} onChange={setDate} today={tehranDay()} editing={false} calendar={fa?'persian':'gregory'} lang={lang}/>
 <label>{t('ساعت شروع به وقت تهران','Start time in Tehran')}<input dir="ltr" inputMode="numeric" value={fa?time.replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)]):time} placeholder={fa?'۱۸:۳۰':'18:30'} onChange={e=>setTime(formatClockInput(e.target.value,time))}/></label>
 <label>{t('مدت وقت آزاد به دقیقه','Available minutes')}<LocalizedIntegerInput min={15} max={300} value={duration} onValueChange={setDuration} lang={lang}/></label>
 <button type="button" className="btn" disabled={busy} onClick={()=>change('add',{date,time,duration:Number(duration)})}>{t('ثبت وقت آزاد','Publish time')}</button>
 {slots.map(slot=><div key={slot.date+slot.time}>{label(slot,lang)} <button type="button" className="btn compact" disabled={busy} onClick={()=>change('remove',slot)}>{t('برداشتن','Remove')}</button></div>)}
 {error&&<p role="alert">{t('تاریخ، ساعت، مدت و تداخل با برنامه را بررسی کنید.','Check date, time, duration and schedule conflicts.')}</p>}</details>
}
