'use client';
import {BlogContent} from '@/components/blog-content';

import {LessonWork} from '@/components/lesson-work';

import {LearnerOnlineClass} from '@/components/online-class';
import {onlineClassAvailable} from '@/lib/online-class';
import {SearchableNativeSelect} from '@/components/searchable-select';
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

type Lang='fa'|'en';
const locale=(lang:Lang)=>lang==='fa'?'fa-IR':'en-GB';
const translate=(lang:Lang)=>(fa:string,en:string)=>lang==='fa'?fa:en;
export function learnerDate(day:string,calendar:LearnerCalendar,options:Intl.DateTimeFormatOptions={weekday:'long',day:'numeric',month:'long',year:'numeric'},lang:Lang='fa'){
 return displayDate(day,lang,{calendar,...options});
}
const localTime=(time:string,lang:Lang)=>lang==='en'?time:time.replace(/\d/g,digit=>'۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
export function learnerSessionState(session:LearnerSession){
 return session.suspended?'paused':session.status;
}
const statuses={
 fa:{held:'برگزارشده',cancelled:'لغوشده',paused:'معلق',scheduled:'برنامه‌ریزی‌شده'},
 en:{held:'Completed',cancelled:'Cancelled',paused:'Paused',scheduled:'Scheduled'},
};
function endTime(session:LearnerSession){
 const [hour,minute]=session.time.split(':').map(Number);
 const end=hour*60+minute+session.duration;
 return String(Math.floor(end/60)%24).padStart(2,'0')+':'+String(end%60).padStart(2,'0');
}

export function LearnerSessionCard({session,calendar,showDate=false,onChange,lang='fa'}:{session:LearnerSession;calendar:LearnerCalendar;showDate?:boolean;onChange?:()=>void;lang?:Lang}){
 const t=translate(lang),digits=new Intl.NumberFormat(locale(lang));
 const state=learnerSessionState(session),online=session.type==='online',Icon=online?Video:MapPin;
 return <article className="learner-lesson" data-status={state}>
  <div className="learner-lesson-top">
   <span className="learner-lesson-icon"><Icon size={18} aria-hidden="true"/></span>
   <div><h3>{online?t('کلاس آنلاین','Online class'):t('کلاس حضوری','In-person class')}</h3>
    {showDate&&<p>{learnerDate(session.date,calendar,{weekday:'long',day:'numeric',month:'long'},lang)}</p>}
   </div>
   <span className="learner-status" data-status={state}>{statuses[lang][state]}</span>
  </div>
  <div className="learner-lesson-time"><Clock size={15} aria-hidden="true"/>
   <span className="learner-session-hours"><bdi dir="ltr">{localTime(session.time,lang)} – {localTime(endTime(session),lang)}</bdi></span>
   <span>{t('مدت','Duration')} {digits.format(session.duration)} {t('دقیقه','min')}</span>
  </div>
  {session.goal&&<BlogContent content={session.goal} allowMedia={false}/>}
  {onlineClassAvailable(session)&&<LearnerOnlineClass url={session.meetUrl} lang={lang}/>}
  {!online&&session.venue&&<a className="btn compact" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(session.venue)} target="_blank" rel="noopener noreferrer"><MapPin size={15}/>{session.venue} · {t('نمایش روی نقشه','View map')}</a>}
  <footer>
   <span>{session.billable&&!session.paid?t('قابل پرداخت','Due'):session.paid?t('تسویه‌شده','Paid'):session.status==='cancelled'?t('بدون هزینه','No fee'):t('شهریهٔ جلسه','Class fee')}
     · {formatMoney(session.status==='cancelled'&&!session.billable&&!session.paid?0:session.rate,session.currency,lang)}</span>
   <Link className="btn compact" href={'/student?view=files&session='+encodeURIComponent(session.id)}><FolderOpen size={15} aria-hidden="true"/>{t('فایل‌های جلسه','Session files')}</Link>
  </footer>
  {session.status!=='cancelled'&&<LessonWork session={session.id} lang={lang} online={online}/>}
  {session.cancellationNote&&<div className="small muted">{t('دلیل لغو','Cancellation reason')}<BlogContent content={session.cancellationNote} allowMedia={false}/></div>}
  {onChange&&<StudentCancelClass session={session} id={session.id} onComplete={onChange} lang={lang}/>}
 </article>;
}

type Mode='week'|'month'|'list';
const modes=[['week','هفته','Week',CalendarRange],['month','ماه','Month',Calendar],['list','فهرست','List',List]] as const;
const weekdays={fa:['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'],en:['Saturday','Sunday','Monday','Tuesday','Wednesday','Thursday','Friday']};

export function LearnerSchedule({sessions,calendar,today,onChange,lang='fa'}:{sessions:LearnerSession[];calendar:LearnerCalendar;today:string;onChange:()=>void;lang?:Lang}){
 const t=translate(lang),digits=new Intl.NumberFormat(locale(lang));
 const dateLabel=(day:string,options?:Intl.DateTimeFormatOptions)=>learnerDate(day,calendar,options,lang);
 const Previous=lang==='fa'?ChevronRight:ChevronLeft,Next=lang==='fa'?ChevronLeft:ChevronRight;
 const [selected,setSelected]=useState(today);
 const [mode,setMode]=useState<Mode>('week');
 const [filter,setFilter]=useState('');
 const [statusPreview,setStatusPreview]=useState<string[]|null>(null);
 const daysBySession=useMemo(()=>{
  const grouped=new Map<string,LearnerSession[]>();
  const selectedStatuses=statusPreview??[filter];
  for(const session of [...sessions].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))){
   if(!selectedStatuses.includes('')&&!selectedStatuses.includes(learnerSessionState(session)))continue;
   const day=grouped.get(session.date)??[];
   day.push(session);grouped.set(session.date,day);
  }
  return grouped;
 },[sessions,filter,statusPreview]);
 const week=calendarWeekStart(selected),month=calendarMonth(selected,calendar);
 const first=mode==='week'?week:calendarWeekStart(month.first);
 const until=mode==='week'?shiftDay(week,7):shiftDay(calendarWeekStart(shiftDay(month.next,-1)),7);
 const days=mode==='list'?[]:calendarDays(first,until);
 const selectedSessions=daysBySession.get(selected)??[];
 const weeklyMinutes=mode==='week'?sessions.reduce((minutes,session)=>
  session.date>=week&&session.date<until&&!session.suspended&&session.status!=='cancelled'?minutes+session.duration:minutes,0):0;
 const weeksHours=new Intl.NumberFormat(locale(lang),{minimumIntegerDigits:2});
 const agenda=[...daysBySession.values()].reverse().flat();
 const agendaPage=usePagination(agenda.length,JSON.stringify([filter,statusPreview]));
 const shownDays=new Map<string,LearnerSession[]>();
 for(const session of agenda.slice(agendaPage.start,agendaPage.end)){
  const day=shownDays.get(session.date)??[];
  day.push(session);
  shownDays.set(session.date,day);
 }
 const dayPage=usePagination(selectedSessions.length,JSON.stringify([selected,filter,statusPreview]));
 const monthLabel=dateLabel(selected,{month:'long',year:'numeric'});
 const dayLabel=(day:string)=>dateLabel(day,{day:'numeric',month:'long'});
 function move(direction:number){
  setSelected(mode==='week'?shiftDay(selected,7*direction):
   direction===1?month.next:calendarMonth(shiftDay(month.first,-1),calendar).first);
 }

 return <section className="learner-schedule">
  <header className="learner-section-heading schedule-heading">
   <div className="schedule-heading-title"><span><CalendarDays size={22} aria-hidden="true"/></span><h2>{t('برنامهٔ کلاس‌ها','Class schedule')}</h2></div>
   <div className="learner-segments" role="group" aria-label={t('نمای برنامه','Schedule view')}>{modes.map(([key,fa,en,Icon])=>
    <button type="button" key={key} aria-pressed={mode===key} onClick={()=>setMode(key)}><Icon size={16} aria-hidden="true"/>{t(fa,en)}</button>)}</div>
  </header>
  <div className="learner-schedule-toolbar">
   {mode!=='list'&&<div className="learner-calendar-nav">
    <strong aria-live="polite">{mode==='week'?dayLabel(week)+t(' تا ',' to ')+dayLabel(shiftDay(week,6)):monthLabel}</strong>
    <div className="schedule-nav-buttons">
     <button className="btn compact" type="button" aria-label={mode==='week'?t('هفتهٔ قبل','Previous week'):t('ماه قبل','Previous month')} onClick={()=>move(-1)}><Previous size={17}/></button>
     <button className="btn compact" type="button" onClick={()=>setSelected(today)}>{t('امروز','Today')}</button>
     <button className="btn compact" type="button" aria-label={mode==='week'?t('هفتهٔ بعد','Next week'):t('ماه بعد','Next month')} onClick={()=>move(1)}><Next size={17}/></button>
    </div>
   </div>}
   <label className="learner-filter"><span>{t('وضعیت جلسه','Class status')}</span><SearchableNativeSelect value={filter} onSearch={setStatusPreview} onChange={event=>setFilter(event.target.value)}>
    <option value="">{t('همهٔ وضعیت‌ها','All statuses')}</option>
    {Object.entries(statuses[lang]).map(([key,label])=><option key={key} value={key}>{label}</option>)}
   </SearchableNativeSelect></label>
  </div>
  {mode==='week'&&<p className="learner-week-summary">
   <Clock size={16} aria-hidden="true"/>
   <span>{t('مجموع زمان کلاس‌های هفته','Total class time this week')}</span>
   <bdi dir="ltr">{weeksHours.format(Math.floor(weeklyMinutes/60))}:{weeksHours.format(weeklyMinutes%60)}</bdi>
  </p>}
  {mode==='list'?<div className="learner-agenda">
   {[...shownDays].map(([day,items])=><section key={day}>
    <h3>{dateLabel(day,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</h3>
    <div className="learner-lessons">{items.map(session=><LearnerSessionCard key={session.id} session={session} calendar={calendar} onChange={onChange} lang={lang}/>)}</div>
   </section>)}
   <Pagination value={agendaPage} lang={lang}/>
   {!daysBySession.size&&<p className="learner-empty">{t('جلسه‌ای با این وضعیت پیدا نشد.','No classes match this status.')}</p>}
  </div>:<>
   <div className="learner-calendar" data-mode={mode}>
    <div className="learner-calendar-weekdays" aria-hidden="true">{weekdays[lang].map((label,index)=><span key={label}><span>{label}</span><abbr title={label}>{lang==='fa'?['ش','ی','د','س','چ','پ','ج'][index]:label.slice(0,2)}</abbr></span>)}</div>
    <div className="learner-calendar-grid">{days.map(day=>{
     const items=daysBySession.get(day)??[],outside=mode==='month'&&(day<month.first||day>=month.next);
     return <button type="button" key={day} aria-pressed={selected===day} aria-current={day===today?'date':undefined}
      aria-label={dateLabel(day)+', '+digits.format(items.length)+' '+t('کلاس',items.length===1?'class':'classes')} data-outside={outside} data-has-lessons={items.length>0}
      onClick={()=>setSelected(day)}>
      <span className="schedule-day-head"><b>{dateLabel(day,{day:'numeric'})}</b></span>
      {!!items.length&&<span className="learner-day-count">{digits.format(items.length)} <span>{t('کلاس',items.length===1?'class':'classes')}</span></span>}
      {mode==='week'&&items.slice(0,2).map(item=><span key={item.id} className="learner-day-slot" data-status={learnerSessionState(item)}
       title={statuses[lang][learnerSessionState(item)]} ><bdi dir="ltr">{localTime(item.time,lang)}</bdi></span>)}
     </button>;
    })}</div>
   </div>
   <div className="learner-selected-day" aria-live="polite">
    <header className="schedule-day-title">
     <span className="schedule-day-icon"><CalendarDays size={20} aria-hidden="true"/></span>
     <div><p>{t('جلسه‌های روز انتخاب‌شده','Classes on the selected day')}</p><h3><time dateTime={selected}>{dateLabel(selected)}</time></h3></div>
     <span className="schedule-day-total">{digits.format(selectedSessions.length)} {t('کلاس',selectedSessions.length===1?'class':'classes')}</span>
    </header>
    {selectedSessions.length?<div className="learner-lessons">{selectedSessions.slice(dayPage.start,dayPage.end).map(session=><LearnerSessionCard key={session.id} session={session} calendar={calendar} onChange={onChange} lang={lang}/>)}</div>:
     <p className="learner-empty">{(filter||statusPreview)?t('در این روز جلسه‌ای با وضعیت انتخاب‌شده نیست.','No classes match this status on the selected day.'):t('برای این روز جلسه‌ای ثبت نشده است.','No classes are scheduled for this day.')}</p>}
    <Pagination value={dayPage} lang={lang}/>
   </div>
  </>}
 </section>;
}
