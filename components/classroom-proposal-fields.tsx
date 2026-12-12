'use client';

import {SearchableNativeSelect} from '@/components/searchable-select';
import {useCurrentTime} from '@/hooks/use-current-time';
import {useEffect,useState} from 'react';
import {CalendarClock} from 'lucide-react';
import {ClassDatePicker} from './class-date-picker';
import {shiftDay} from '@/lib/class-form';
import {classroomRequestDays,type classroomProposalDay} from '@/lib/classroom-conflicts';
import {endTime,timeNumber} from '@/lib/model';
import {sessionEndTimestamp} from '@/lib/session-policy';

type Day=NonNullable<ReturnType<typeof classroomProposalDay>>;
export type ProposalTime={date:string;time:string};

export function ClassroomProposalFields({base,value,onChange,onValid,duration,today,calendar,lang,maxDays=classroomRequestDays}:{
 base:string;value:ProposalTime;onChange:(value:ProposalTime)=>void;onValid:(valid:boolean)=>void;duration:number;today:string;
 calendar:'persian'|'gregory';lang:'fa'|'en';maxDays?:number;
}){
 const now=useCurrentTime();
 const [day,setDay]=useState<{key:string;value:Day}>();
 const [failedKey,setFailedKey]=useState('');
 const [retry,setRetry]=useState(0);
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const {date,time}=value;
 const requestKey=JSON.stringify([base,date,retry]);
 useEffect(()=>{
  const abort=new AbortController();
  fetch(base+'&proposalDate='+encodeURIComponent(date),{cache:'no-store',signal:abort.signal}).then(async response=>{
   if(!response.ok)throw Error('Schedule unavailable');
   const result=await response.json() as Day;
   if(!abort.signal.aborted)setDay({key:requestKey,value:result});
  }).catch(()=>{if(!abort.signal.aborted)setFailedKey(requestKey)});
  return()=>abort.abort();
 },[base,date,requestKey]);
 const schedule=day?.key===requestKey?day.value:undefined;
 const loaded=schedule?.date===date;
 const midnight=sessionEndTimestamp({date,time:'00:00',duration:0});
 const occupied=(loaded?schedule.classes:[]).map(item=>({start:timeNumber(item.time),end:timeNumber(endTime(item))}));
 const choices=[...new Set([...Array.from({length:288},(_,i)=>i*5),...occupied.map(item=>item.end),...(time?[timeNumber(time)]:[])])]
  .sort((a,b)=>a-b).filter(start=>start+duration<=1440&&midnight+start*60000>(now||Infinity)&&
   occupied.every(item=>start+duration<=item.start||start>=item.end))
  .map(start=>String(Math.floor(start/60)).padStart(2,'0')+':'+String(start%60).padStart(2,'0'));
 const selected=loaded&&choices.includes(time)?time:'';
 useEffect(()=>onValid(!!selected),[onValid,selected]);

 return <div className="classroom-proposal-fields">
  <div>
   <h4>{t('تاریخ پیشنهادی','Proposed date')}</h4>
   <ClassDatePicker value={date} onChange={next=>onChange({date:next,time:''})} today={today}
    editing={false} calendar={calendar} lang={lang} latest={shiftDay(today,maxDays)}/>
  </div>
  <section className="classroom-proposal-day" aria-label={t('کنداکتور روز انتخاب‌شده','Schedule for the selected day')}>
   <h4><CalendarClock size={17}/>{t('برنامهٔ معلم در این روز','Teacher schedule for this day')}</h4>
   {loaded?(schedule.classes.length>0?<ul>{schedule.classes.map(item=><li key={item.id}>
    <span dir="auto">{item.studentName??t('کلاس ثبت‌شده','Scheduled class')}</span>
    <bdi dir="ltr">{item.time}–{endTime(item)}</bdi>
   </li>)}</ul>:<p>{t('برای این روز کلاسی در برنامه نیست.','There are no classes on this day.')}</p>):
   failedKey===requestKey?<div role="alert">{t('دریافت برنامه ممکن نشد.','Could not load the schedule.')} <button type="button" className="btn compact" onClick={()=>setRetry(count=>count+1)}>{t('تلاش دوباره','Retry')}</button></div>:
   <p role="status">{t('در حال دریافت برنامه…','Loading the schedule…')}</p>}
   <label className="field">
    <span>{t('ساعت پیشنهادی به وقت تهران','Proposed start time in Tehran')}</span>
    <SearchableNativeSelect required disabled={!loaded||!choices.length} dir="ltr" value={selected} onChange={event=>onChange({date,time:event.target.value})}>
     <option value="">{t('انتخاب ساعت آزاد','Choose an available time')}</option>
     {loaded&&choices.map(start=><option key={start} value={start}>{start}–{endTime({time:start,duration})}</option>)}
    </SearchableNativeSelect>
   </label>
   {loaded&&!choices.length&&<p>{t('بازهٔ آزادی برای مدت این جلسه در این روز وجود ندارد.','No remaining time fits this class on this day.')}</p>}
  </section>
 </div>;
}
