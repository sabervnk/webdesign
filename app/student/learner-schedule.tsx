'use client';

import {StudentCancelClass} from '@/components/student-cancel-class';
import {Pagination,usePagination} from '@/components/pagination';
import {useMemo,useState} from 'react';
import {CalendarDays,ChevronLeft,ChevronRight,Clock,FolderOpen,MapPin,Video,CalendarRange,Calendar, List} from 'lucide-react';
import Link from 'next/link';
import {shiftDay} from '@/lib/class-form';
import {displayDate} from '@/lib/date-display';
import {formatMoney} from '@/lib/model';
import {calendarDays,calendarMonth,calendarWeekStart,type LearnerCalendar} from '@/lib/learner-calendar';
import type {LearnerSession} from '@/lib/learner-dashboard';

const digits=new Intl.NumberFormat('fa-IR');
export function learnerDate(day:string,calendar:LearnerCalendar,options:Intl.DateTimeFormatOptions={weekday:'long',day:'numeric',month:'long',year:'numeric'}){
 return displayDate(day,'fa',{calendar,...options});
}
const localTime=(time:string)=>time.replace(/\d/g,digit=>digits.format(Number(digit)));
export function learnerSessionState(session:LearnerSession){
 return session.suspended?'paused':session.status;
}
const statusText={held:'برگزارشده',cancelled:'لغوشده',paused:'معلق',scheduled:'برنامه‌ریزی‌شده'};
function endTime(session:LearnerSession){
 const [hour,minute]=session.time.split(':').map(Number);
 const end=hour*60+minute+session.duration;
 return String(Math.floor(end/60)%24).padStart(2,'0')+':'+String(end%60).padStart(2,'0');
}

export function LearnerSessionCard({session,calendar,showDate=false,onChange}:{session:LearnerSession;calendar:LearnerCalendar;showDate?:boolean;onChange?:()=>void}){
 const state=learnerSessionState(session),online=session.type==='online',Icon=online?Video:MapPin;
 return <article className="learner-lesson" data-status={state}>
  <div className="learner-lesson-top">
   <span className="learner-lesson-icon"><Icon size={18} aria-hidden="true"/></span>
   <div><h3>{online?'کلاس آنلاین':'کلاس حضوری'}</h3>
    {showDate&&<p>{learnerDate(session.date,calendar,{weekday:'long',day:'numeric',month:'long'})}</p>}
   </div>
   <span className="learner-status" data-status={state}>{statusText[state]}</span>
  </div>
  <div className="learner-lesson-time"><Clock size={15} aria-hidden="true"/>
   <span dir="ltr">{localTime(session.time)} – {localTime(endTime(session))}</span>
   <span>{digits.format(session.duration)} دقیقه</span>
  </div>
  <footer>
   <span>{session.billable&&!session.paid?'قابل پرداخت · ':session.paid?'تسویه‌شده · ':session.status==='cancelled'?'بدون هزینه · ':'شهریهٔ جلسه · '}
    {formatMoney(session.status==='cancelled'&&!session.billable&&!session.paid?0:session.rate,session.currency)}</span>
   <Link className="btn compact" href={'/student?view=files&session='+encodeURIComponent(session.id)}><FolderOpen size={15} aria-hidden="true"/>فایل‌های جلسه</Link>
  </footer>
  {session.cancellationNote&&<p className="small muted" dir="auto">دلیل لغو · {session.cancellationNote}</p>}
  {onChange&&<StudentCancelClass session={session} id={session.id} onComplete={onChange}/>}
 </article>;
}

type Mode='week'|'month'|'list';
const modes=[['week','هفته',CalendarRange],['month','ماه',Calendar],['list','فهرست',List]] as const;
const weekdays=['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];

export function LearnerSchedule({sessions,calendar,today,onChange}:{sessions:LearnerSession[];calendar:LearnerCalendar;today:string;onChange:()=>void}){
 const [selected,setSelected]=useState(today);
 const [mode,setMode]=useState<Mode>('week');
 const [filter,setFilter]=useState('');
 const daysBySession=useMemo(()=>{
  const grouped=new Map<string,LearnerSession[]>();
  for(const session of [...sessions].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))){
   if(filter&&learnerSessionState(session)!==filter)continue;
   const day=grouped.get(session.date)??[];
   day.push(session);grouped.set(session.date,day);
  }
  return grouped;
 },[sessions,filter]);
 const week=calendarWeekStart(selected),month=calendarMonth(selected,calendar);
 const first=mode==='week'?week:calendarWeekStart(month.first);
 const until=mode==='week'?shiftDay(week,7):shiftDay(calendarWeekStart(shiftDay(month.next,-1)),7);
 const days=mode==='list'?[]:calendarDays(first,until);
 const selectedSessions=daysBySession.get(selected)??[];
 const agenda=[...daysBySession.values()].reverse().flat();
 const agendaPage=usePagination(agenda.length,filter);
 const shownDays=new Map<string,LearnerSession[]>();
 for(const session of agenda.slice(agendaPage.start,agendaPage.end)){
  const day=shownDays.get(session.date)??[];
  day.push(session);
  shownDays.set(session.date,day);
 }
 const dayPage=usePagination(selectedSessions.length,selected+'|'+filter);
 const monthLabel=learnerDate(selected,calendar,{month:'long',year:'numeric'});
 const dayLabel=(day:string)=>learnerDate(day,calendar,{day:'numeric',month:'long'});
 function move(direction:number){
  setSelected(mode==='week'?shiftDay(selected,7*direction):
   direction===1?month.next:calendarMonth(shiftDay(month.first,-1),calendar).first);
 }

 return <section className="learner-schedule">
  <header className="learner-section-heading schedule-heading">
   <div className="schedule-heading-title"><span><CalendarDays size={22} aria-hidden="true"/></span><h2>برنامهٔ کلاس‌ها</h2></div>
   <div className="learner-segments" role="group" aria-label="نمای برنامه">{modes.map(([key,label,Icon])=>
    <button type="button" key={key} aria-pressed={mode===key} onClick={()=>setMode(key)}><Icon size={16} aria-hidden="true"/>{label}</button>)}</div>
  </header>
  <div className="learner-schedule-toolbar">
   {mode!=='list'&&<div className="learner-calendar-nav">
    <strong aria-live="polite">{mode==='week'?dayLabel(week)+' تا '+dayLabel(shiftDay(week,6)):monthLabel}</strong>
    <div className="schedule-nav-buttons">
     <button className="btn compact" type="button" aria-label={mode==='week'?'هفتهٔ قبل':'ماه قبل'} onClick={()=>move(-1)}><ChevronRight size={17}/></button>
     <button className="btn compact" type="button" onClick={()=>setSelected(today)}>امروز</button>
     <button className="btn compact" type="button" aria-label={mode==='week'?'هفتهٔ بعد':'ماه بعد'} onClick={()=>move(1)}><ChevronLeft size={17}/></button>
    </div>
   </div>}
   <label className="learner-filter"><span>وضعیت جلسه</span><select value={filter} onChange={event=>setFilter(event.target.value)}>
    <option value="">همهٔ وضعیت‌ها</option>
    {Object.entries(statusText).map(([key,label])=><option key={key} value={key}>{label}</option>)}
   </select></label>
  </div>
  {mode==='list'?<div className="learner-agenda">
   {[...shownDays].map(([day,items])=><section key={day}>
    <h3>{learnerDate(day,calendar,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</h3>
    <div className="learner-lessons">{items.map(session=><LearnerSessionCard key={session.id} session={session} calendar={calendar} onChange={onChange}/>)}</div>
   </section>)}
   <Pagination value={agendaPage}/>
   {!daysBySession.size&&<p className="learner-empty">جلسه‌ای با این وضعیت پیدا نشد.</p>}
  </div>:<>
   <div className="learner-calendar" data-mode={mode}>
    <div className="learner-calendar-weekdays" aria-hidden="true">{weekdays.map(label=><span key={label}>{label}</span>)}</div>
    <div className="learner-calendar-grid">{days.map(day=>{
     const items=daysBySession.get(day)??[],outside=mode==='month'&&(day<month.first||day>=month.next);
     return <button type="button" key={day} aria-pressed={selected===day} aria-current={day===today?'date':undefined}
      aria-label={learnerDate(day,calendar)+'، '+digits.format(items.length)+' جلسه'} data-outside={outside} data-has-lessons={items.length>0}
      onClick={()=>setSelected(day)}>
      <span className="schedule-day-head"><b>{learnerDate(day,calendar,{day:'numeric'})}</b>
       {!!items.length&&<span className="learner-day-count" title={digits.format(items.length)+' جلسه'}>{digits.format(items.length)}</span>}
      </span>
      {mode==='week'&&items.slice(0,2).map(item=><span key={item.id} className="learner-day-slot" data-status={learnerSessionState(item)}
       title={statusText[learnerSessionState(item)]} dir="ltr">{localTime(item.time)}</span>)}
     </button>;
    })}</div>
   </div>
   <div className="learner-selected-day" aria-live="polite">
    <header className="schedule-day-title">
     <span className="schedule-day-icon"><CalendarDays size={20} aria-hidden="true"/></span>
     <div><p>جلسه‌های روز انتخاب‌شده</p><h3><time dateTime={selected}>{learnerDate(selected,calendar)}</time></h3></div>
     <span className="schedule-day-total">{digits.format(selectedSessions.length)} جلسه</span>
    </header>
    {selectedSessions.length?<div className="learner-lessons">{selectedSessions.slice(dayPage.start,dayPage.end).map(session=><LearnerSessionCard key={session.id} session={session} calendar={calendar} onChange={onChange}/>)}</div>:
     <p className="learner-empty">{filter?'در این روز جلسه‌ای با وضعیت انتخاب‌شده نیست.':'برای این روز جلسه‌ای ثبت نشده است.'}</p>}
    <Pagination value={dayPage}/>
   </div>
  </>}
 </section>;
}
