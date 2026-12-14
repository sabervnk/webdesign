'use client';
import {BlogContent} from '@/components/blog-content';


import {useEffect,useMemo,useRef,useState} from 'react';
import Link from 'next/link';
import {CalendarDays,ChevronDown,Clock,RefreshCw} from 'lucide-react';
import {lastClassroomResponse,classroomUpdate} from '@/lib/classroom';
import {Pagination,usePagination} from './pagination';
import {ViewDensity,useViewDensity} from './view-density';
import {ClassroomTools} from './classroom-tools';
import {ClassroomConflictNotice} from './classroom-conflict-notice';
import {classroomConflictLookup} from '@/lib/classroom-conflicts';
import {displayDate} from '@/lib/date-display';
import {endTime,type Workspace} from '@/lib/model';
import {notifyClassroomUpdate} from '@/hooks/use-classroom-updates';
import {TeacherReferrals,useTeacherReferrals} from './teacher-referrals';

type View='pending'|'conflicts'|'archive';

export function TeacherClassRequests({workspace,today,enabled,lang,onRefresh,highlightId,pendingReferrals}:{
 workspace:Workspace;today:string;enabled:boolean;lang:'fa'|'en';onRefresh:()=>Promise<void>;highlightId?:string;pendingReferrals:number;
}){
 const [view,setView]=useState<View>('pending');
 const [open,setOpen]=useState('');
 const [refreshing,setRefreshing]=useState(false);
 const [refreshRevision,setRefreshRevision]=useState(0);
 const referrals=useTeacherReferrals(pendingReferrals);
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const number=new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-US');
 const calendar=workspace.profile.calendar==='auto'?(lang==='fa'?'persian':'gregory'):workspace.profile.calendar;
 const requests=useMemo(()=>{
  const students=new Map(workspace.students.map(student=>[student.id,student.name]));
  const visible=(workspace.classRequests??[]).filter(request=>!request.hidden&&students.has(request.studentId));
  const through=visible.reduce((last,request)=>request.status==='pending'&&request.date>last?request.date:last,today);
  const conflicts=classroomConflictLookup(workspace,today,through);
  return visible.map(request=>({...request,name:students.get(request.studentId)!,conflicts:request.status==='pending'?conflicts(request):[]}));
 },[workspace,today]);
 const highlightedCard=useRef<HTMLLIElement|null>(null);
 const [density,setDensity]=useViewDensity('teacher-request-inbox');
 const highlighted=requests.find(item=>item.id===highlightId);
 const highlightedStatus=highlighted?.status;
 const highlightKey=highlighted?.id??'';
 const [previousHighlight,setPreviousHighlight]=useState('');
 if(highlightKey!==previousHighlight){
  setPreviousHighlight(highlightKey);
  if(highlightId&&highlightedStatus){setView(highlightedStatus==='pending'?'pending':'archive');setOpen(highlightId)}
 }
 const referralsPending=referrals.items.filter(item=>!item.convertedStudentId&&!item.confirmedSlot&&item.status!=='closed');
 const referralsArchived=referrals.items.filter(item=>item.convertedStudentId||item.confirmedSlot||item.status==='closed');
 const referralsConflicting=referralsPending.filter(item=>item.conflicts?.length);
 const visibleReferrals=view==='pending'?referralsPending:view==='archive'?referralsArchived:referralsConflicting;
 const pending=requests.filter(request=>request.status==='pending');
 const conflicting=pending.filter(request=>request.conflicts.length>0);
 const archive=requests.filter(request=>request.status!=='pending');
 const visible=[...(view==='pending'?pending:view==='conflicts'?conflicting:archive)].sort((a,b)=>
  view==='archive'
   ?(b.events.at(-1)?.at??'').localeCompare(a.events.at(-1)?.at??'')
   :(a.date+a.time).localeCompare(b.date+b.time));
 const page=usePagination(visible.length,view,visible.findIndex(item=>item.id===highlightId));
 const highlightedVisible=visible.slice(page.start,page.end).some(item=>item.id===highlightId);
 useEffect(()=>{
  if(highlightedVisible&&open===highlightId)highlightedCard.current?.scrollIntoView({block:'nearest'});
 },[highlightedVisible,highlightId,open]);
 const status={pending:t('در انتظار بررسی','Awaiting review'),approved:t('تأییدشده','Approved'),rejected:t('ردشده','Declined'),cancelled:t('لغوشده','Cancelled')};
 const unread=(items:typeof requests)=>items.filter(item=>classroomUpdate(item,'teacher')).length;
 const filters=[
  ['pending',t('در انتظار بررسی','Awaiting review'),pending.length+referralsPending.length,unread(pending)],
  ['conflicts',t('دارای تداخل','With conflicts'),conflicting.length+referralsConflicting.length,unread(conflicting)],
  ['archive',t('بایگانی','Archive'),archive.length+referralsArchived.length,unread(archive)],
 ] as const;

 return <div className="teacher-class-requests teacher-request-sections">
  <header className="page-heading">
   <div><h1>{t('درخواست‌های کلاس','Class requests')}</h1>
    <p>{t('درخواست تک‌جلسه و ارجاع‌های مدیریت را بررسی کنید.','Review extra class requests and referrals.')}</p></div>
   <button className="btn" type="button" disabled={refreshing} onClick={async()=>{
    setRefreshing(true);
    try{
     await Promise.all([onRefresh(),referrals.load()]);
     setRefreshRevision(value=>value+1);
     notifyClassroomUpdate();
    }finally{setRefreshing(false)}
   }}><RefreshCw size={16} className={refreshing?'animate-spin motion-reduce:animate-none':undefined} aria-hidden="true"/>
    {refreshing?t('در حال تازه‌سازی…','Refreshing…'):t('تازه‌سازی','Refresh')}</button>
  </header>
  <div className="class-request-filters" role="group" aria-label={t('فیلتر درخواست‌ها','Filter requests')}>
   {filters.map(([key,label,count,newCount])=><button className="btn" type="button" key={key} aria-pressed={view===key} onClick={()=>{setView(key);setOpen('')}}>
    {label}<span className="badge" aria-label={t('تعداد','Count')}>{number.format(count)}</span>{newCount>0&&<span className="unread-badge" aria-label={number.format(newCount)+' '+t('اعلان خوانده‌نشده','unread updates')}>{number.format(newCount)}</span>}
   </button>)}
  </div>
  {!!(visible.length||visibleReferrals.length)&&<ViewDensity value={density} onChange={setDensity} lang={lang}/>}
  {!enabled&&<p className="status-help">{t('ثبت و بررسی درخواست جلسه موقتاً غیرفعال است.','New requests and reviews are temporarily disabled.')}</p>}
  {visible.length===0&&!visibleReferrals.length&&!referrals.error&&<div className="panel class-request-empty">{view==='conflicts'
   ?t('هیچ درخواست بازی با برنامهٔ کلاس‌ها تداخل ندارد.','No pending requests overlap the schedule.')
   :view==='archive'?t('هنوز درخواستی در بایگانی نیست.','There are no archived requests yet.')
   :t('درخواستی در انتظار بررسی نیست.','No requests are awaiting review.')}</div>}
  {!!visible.length&&<section className="teacher-extra-class-list" aria-labelledby="teacher-extra-title">
  <h2 id="teacher-extra-title">{t('درخواست‌های تک‌جلسه','Extra class requests')}</h2>
  <ul className="class-request-list" data-density={density}>
   {visible.slice(page.start,page.end).map(item=>{
    const expanded=open===item.id;
    return <li className="panel class-request-card" key={item.id} data-conflict={item.conflicts.length>0} ref={highlightId===item.id?highlightedCard:undefined}>
     <div className="class-request-overview"><div className="class-request-card-head">
      <div><h2 dir="auto">{item.name}</h2><span className="badge">{item.events.at(-1)?.action==='proposalAccepted'&&item.status==='pending'?t('پذیرفته‌شده، منتظر تأیید نهایی','Accepted, awaiting confirmation'):item.status==='rejected'&&lastClassroomResponse(item)?.proposal?t('زمان دیگری پیشنهاد شد','New time proposed'):status[item.status]}</span></div>
      <button className="btn" type="button" aria-expanded={expanded} aria-controls={'review-'+item.id} onClick={()=>setOpen(expanded?'':item.id)}>
       {expanded?t('بستن بررسی','Close review'):t('بررسی درخواست','Review request')}<ChevronDown size={16}/>
      </button>
     </div>
     <div className="class-request-meta">
      <span><CalendarDays size={16} aria-hidden="true"/>{displayDate(item.date,lang,density==='list'?{calendar,day:'numeric',month:'short'}:{calendar,weekday:'long',day:'numeric',month:'long',year:'numeric'})}</span>
      <span><Clock size={16} aria-hidden="true"/><bdi dir="ltr">{item.time}–{endTime(item)}</bdi></span>
      <span>{number.format(item.duration)} {t('دقیقه','min')} · {item.type==='online'?t('آنلاین','Online'):t('حضوری','In person')}</span>
     </div>
     </div>{item.note&&(density==='regular'||expanded)&&<div className="class-request-note"><BlogContent content={item.note} allowMedia={false}/></div>}
     {!expanded&&<ClassroomConflictNotice conflicts={item.conflicts} lang={lang}/>}
     <div id={'review-'+item.id} hidden={!expanded}>
      {expanded&&<>
       <ClassroomTools role="teacher" student={item.studentId} requestId={item.id} lang={lang} onChange={onRefresh} refreshKey={refreshRevision?String(refreshRevision):undefined}/>
       <Link className="text-link" href={'/students/'+encodeURIComponent(item.studentId)+'?tab=classroom'}>{t('باز کردن پروندهٔ شاگرد','Open student record')}</Link>
      </>}
     </div>
    </li>;
   })}
  </ul>
  <Pagination value={page} lang={lang}/>
  </section>}
  <TeacherReferrals lang={lang} onImported={onRefresh} items={visibleReferrals} load={referrals.load} loadError={referrals.error} density={density} archive={view==='archive'}/>
 </div>;
}
