'use client';
import {useCurrentTime} from '@/hooks/use-current-time';
import {useBrowserPreference} from '@/hooks/use-browser-preference';
import '../private-panel.css';

import {ProfileAvatar} from '@/components/profile-avatar';
import {TeachingLanguageBadge} from '@/components/teaching-language';
import {SettlementBadge} from '@/components/settlement-badge';
import Link from 'next/link';
import {useClassroomUpdates} from '@/hooks/use-classroom-updates';
import {RequestUpdates} from '@/components/request-updates';
import {useMessageUnread} from '@/hooks/use-message-unread';
import {useEffect,useState} from 'react';
import {ArrowUpLeft,BookOpen,CalendarDays,CalendarPlus,FolderOpen,GraduationCap,Headphones,LayoutDashboard,MessageSquare,Mic,PenLine,UserRound,Wallet} from 'lucide-react';
import {DashboardNotice} from '@/components/dashboard-notice';
import {LearnerBookingRequests} from '@/components/learner-booking-requests';
import {StudentProfile} from './student-profile';
import {ClassroomMaterials} from '@/components/classroom-materials';
import {ClassroomTools} from '@/components/classroom-tools';
import {DirectConversation} from '@/components/direct-messenger';
import {displayDate} from '@/lib/date-display';
import {formatMoney,formatTotals} from '@/lib/model';
import type {LearnerDashboard} from '@/lib/learner-dashboard';
import {sessionEndTimestamp,tehranDay} from '@/lib/session-policy';
import {LearnerSchedule,LearnerSessionCard} from './learner-schedule';

const views=[
 ['overview','نمای کلی','Overview',LayoutDashboard],['classes','برنامهٔ کلاس‌ها','Class schedule',CalendarDays],['skills','سطح و مهارت‌ها','Level and skills',GraduationCap],
 ['files','فایل‌های آموزشی','Learning materials',FolderOpen],['requests','درخواست تک‌جلسه','Extra class requests',CalendarPlus],['fees','شهریه و پرداخت‌ها','Tuition and payments',Wallet],
 ['booking','درخواست کلاس','Class requests',CalendarPlus],['conversation','گفت‌وگو با معلم','Teacher conversation',MessageSquare],['profile','پروفایل من','My profile',UserRound],
] as const;
const skillNames=[
 ['listening','شنیدن','Listening',Headphones],['speaking','گفتار','Speaking',Mic],['reading','خواندن','Reading',BookOpen],['writing','نوشتن','Writing',PenLine],
] as const;
export type StudentView=(typeof views)[number][0];
type Lang='fa'|'en';
const labelFor=(lang:Lang)=>(fa:string,en:string)=>lang==='fa'?fa:en;
const numberFor=(lang:Lang)=>new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB',{maximumFractionDigits:2});
const viewUrl=(view:StudentView)=>view==='overview'?'/student':'/student?view='+view;

function Skills({data,lang,compact=false}:{data:LearnerDashboard;lang:Lang;compact?:boolean}){
 const t=labelFor(lang),number=numberFor(lang);
 const history=[...data.assessments].sort((a,b)=>b.date.localeCompare(a.date));
 return <section className="learner-skills-panel">
  <header className="learner-section-heading"><div><h2>{t('سطح و مهارت‌ها','Level and skills')}</h2><p>{t('امتیازهای ثبت‌شده برای چهار مهارت زبان','Scores for the four language skills')}</p></div>
   <div className="learner-level"><span>{t('سطح فعلی','Current level')}</span><strong dir="ltr">{data.level}</strong></div>
  </header>
  <div className="learner-skill-chart">
   {skillNames.map(([key,fa,en,Icon])=>{
    const label=t(fa,en);
    const score=data.skills[key];
    return <div key={key} className="learner-skill-row">
     <span><Icon size={18} aria-hidden="true"/>{label}</span>
     <div className="learner-skill-bar" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={9} aria-valuenow={score}>
      <span style={{inlineSize:score/9*100+'%'}}/>
     </div>
     <bdi>{number.format(score)} / {number.format(9)}</bdi>
    </div>;
   })}
  </div>
  {!compact&&<section className="learner-assessments"><h3>{t('سوابق ارزیابی','Assessment history')}</h3>
   {history.length?<div className="learner-table-wrap"><table>
    <thead><tr><th scope="col">{t('تاریخ','Date')}</th>{skillNames.map(([key,fa,en])=><th key={key} scope="col">{t(fa,en)}</th>)}</tr></thead>
    <tbody>{history.map(item=><tr key={item.id}><th scope="row">{displayDate(item.date,lang,{day:'numeric',month:'short',year:'numeric',calendar:lang==='en'?'gregory':data.calendar})}</th>
     {skillNames.map(([key])=><td key={key}>{number.format(item.skills[key])}</td>)}
    </tr>)}</tbody>
   </table></div>:<p className="learner-empty">{t('هنوز ارزیابی جداگانه‌ای ثبت نشده است.','No assessments have been recorded yet.')}</p>}
  </section>}
  {compact&&<Link className="learner-link" href={viewUrl('skills')}>{t('مشاهدهٔ مهارت‌ها و سوابق','View skills and history')}<ArrowUpLeft size={16}/></Link>}
 </section>;
}

function Fees({data,lang}:{data:LearnerDashboard;lang:Lang}){
 const t=labelFor(lang);
 const charged=data.sessions.filter(item=>item.billable||item.paid).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
 return <section className="learner-fees">
  <header className="learner-section-heading"><div><h2>{t('شهریه و پرداخت‌ها','Tuition and payments')}</h2><p>{t('وضعیت تسویهٔ جلسات ثبت‌شده','Payment status for recorded sessions')}</p></div></header>
  <div className="learner-fee-summary">
   <div><span>{t('ماندهٔ قابل پرداخت','Amount due')}</span><strong>{formatTotals(charged.filter(item=>!item.paid),lang)}</strong></div>
   <div><span>{t('مجموع تسویه‌شده','Total paid')}</span><strong>{formatTotals(charged.filter(item=>item.paid),lang)}</strong></div>
  </div>
  {charged.length?<div className="learner-table-wrap"><table>
   <thead><tr><th scope="col">{t('تاریخ جلسه','Class date')}</th><th scope="col">{t('شهریه','Fee')}</th><th scope="col">{t('وضعیت','Status')}</th></tr></thead>
   <tbody>{charged.map(item=><tr key={item.id}>
    <th scope="row">{displayDate(item.date,lang,{day:'numeric',month:'short',year:'numeric',calendar:lang==='en'?'gregory':data.calendar})}</th>
    <td>{formatMoney(item.rate,item.currency,lang)}</td><td><SettlementBadge paid={item.paid} lang={lang}/></td>
   </tr>)}</tbody>
  </table></div>:<p className="learner-empty">{t('هنوز شهریه‌ای برای تسویه ثبت نشده است.','No fees have been recorded yet.')}</p>}
 </section>;
}

export default function StudentPanel({view,sessionId,requestId}:{view?:string|null;sessionId?:string|null;requestId?:string|null}={}){
 const requested=views.find(([key])=>key===view)?.[0]??(view==='classroom'?'requests':'overview');
 const [lang]=useBrowserPreference<Lang>('mahela-language','fa','en');
 useEffect(()=>{document.documentElement.lang=lang;document.documentElement.dir=lang==='fa'?'rtl':'ltr'},[lang]);
 const now=useCurrentTime();
 const t=labelFor(lang),number=numberFor(lang);
 const [data,setData]=useState<LearnerDashboard|null>(null),[error,setError]=useState('');
 const [revision,setRevision]=useState(0),[unlinked,setUnlinked]=useState(false);
 const available=unlinked?views.filter(([key])=>key==='overview'||key==='booking'||key==='profile'):views;
 const current=unlinked&&!available.some(([key])=>key===requested)?'booking':requested;
 const unread=useMessageUnread(!!data);
 const requestUpdates=useClassroomUpdates(!!data);
 useEffect(()=>{
  const abort=new AbortController();
  fetch('/api/student',{cache:'no-store',signal:abort.signal}).then(async response=>{
   const learner=await response.json() as LearnerDashboard&{error?:string};
   if(abort.signal.aborted)return;
   if(response.status===404&&'unlinked' in learner){setData(null);setError('');setUnlinked(true);return;}
   if(!response.ok)throw Error(lang==='fa'?'دسترسی به پرونده ممکن نیست.':'Could not load your student record.');
   if(!abort.signal.aborted){setData(learner);setError('');setUnlinked(false)}
  }).catch(error=>{if(!abort.signal.aborted)setError(error.message)});
  return ()=>abort.abort();
 },[revision,requested,lang]);
 const next=data?.sessions.filter(session=>session.status==='scheduled'&&!session.suspended&&sessionEndTimestamp(session)>(now||Infinity))
  .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0];
 const fileSession=current==='files'&&sessionId?data?.sessions.find(item=>item.id===sessionId):undefined;
 return <main className="learner-dashboard" dir={lang==='fa'?'rtl':'ltr'}>
  <header className="learner-banner">
   <div className="learner-banner-title"><span className="learner-banner-icon"><ProfileAvatar gender={data?.gender} size={72} eager/></span>
    <div><p className="learner-role-label">{t('پنل زبان‌آموز','Student portal')}</p><h1>{data?.name??t('پروندهٔ من','My student record')}</h1>{data?.language&&<TeachingLanguageBadge code={data.language} lang={lang}/>}</div>
   </div>
   <div className="learner-banner-side">
    {data&&<div className="learner-teacher-card"><span className="learner-teacher-icon"><BookOpen size={19} aria-hidden="true"/></span>
     <div><small>{t('معلم شما','Your teacher')}</small><strong dir="auto">{data.teacher}</strong></div></div>}
    <div className="actions"><Link className="btn compact" href="/">{t('صفحهٔ اصلی','Home')}</Link><Link className="btn compact" href={viewUrl('profile')}><UserRound size={16}/>{t('پروفایل من','My profile')}</Link></div>
   </div>
  </header>
  <div className="learner-layout">
   <nav className="learner-nav" aria-label={t('منوی پنل شاگرد','Student portal navigation')}>
    {available.map(([key,fa,en,Icon])=><Link className="learner-nav-link" key={key} href={viewUrl(key)}
     aria-current={key===current?'page':undefined}><Icon size={18} aria-hidden="true"/>{t(fa,en)}{key==='conversation'&&unread.messages>0&&<span className="unread-badge">{number.format(unread.messages)}</span>}{key==='requests'&&requestUpdates.length>0&&<span className="unread-badge">{number.format(requestUpdates.length)}</span>}</Link>)}
   </nav>
   <div className="learner-content">
    {current!=='overview'&&<nav className="learner-crumb" aria-label={t('مسیر صفحه','Breadcrumb')}>
     <Link href="/student">{t('پنل زبان‌آموز','Student portal')}</Link><span aria-hidden="true">‹</span>
     {current==='files'&&sessionId?<><Link href={viewUrl('files')}>{t('فایل‌های آموزشی','Learning materials')}</Link><span aria-hidden="true">‹</span><strong aria-current="page">{t('فایل‌های جلسه','Session files')}</strong></>:
      <strong aria-current="page">{available.filter(([key])=>key===current).map(([,fa,en])=>t(fa,en))[0]}</strong>}
    </nav>}
    <RequestUpdates updates={requestUpdates} role="student" lang={lang}/>
    {unread.messages>0&&<DashboardNotice tone="message" title={number.format(unread.messages)+' '+t('پیام خوانده‌نشده از معلم','unread messages from your teacher')}
     action={current!=='conversation'&&<Link className="btn compact" href={viewUrl('conversation')}>{t('باز کردن گفتگو','Open conversation')}</Link>}/>}
    {current!=='profile'&&error&&<DashboardNotice tone="error" title={t('بارگیری پرونده انجام نشد','Could not load your record')} details={error}/>}
    {current!=='profile'&&current!=='booking'&&!unlinked&&!data&&!error&&<p role="status">{t('در حال دریافت پرونده…','Loading your record…')}</p>}
    {current==='overview'&&unlinked&&<DashboardNotice tone="info" title={t('پروندهٔ آموزشی هنوز متصل نیست','Your student record is not linked yet')}
     details={t('درخواست کلاس ثبت کنید یا وضعیت درخواست‌های قبلی را ببینید. پس از ثبت کلاس، برنامه و امکانات کلاس در همین پنل در دسترس است.','Request a class or track an existing request. Your schedule and class tools appear here after booking.')}
     action={<Link className="btn compact" href={viewUrl('booking')}>{t('درخواست‌های کلاس','Class requests')}</Link>}/>}
    {current==='booking'&&<LearnerBookingRequests lang={lang}/>}
    {current==='overview'&&!unlinked&&data&&<LearnerBookingRequests summary lang={lang}/>}
    {current==='profile'&&<StudentProfile gender={data?.gender} lang={lang}/>}
    {data&&<>
     {data.suspended&&<DashboardNotice tone="warning" title={t('برنامهٔ کلاس شما فعلاً معلق است','Your class schedule is currently paused')}/>}
     {current==='overview'&&<div className="learner-overview">
      <section><header className="learner-section-heading"><div><h2>{t('جلسهٔ بعدی','Next session')}</h2><p>{t('زمان کلاس بعدی و اطلاعات جلسه','Time and details for your next class')}</p></div>
       <CalendarDays size={23} aria-hidden="true"/></header>
       {next?<LearnerSessionCard session={next} calendar={lang==='en'?'gregory':data.calendar} lang={lang} showDate onChange={()=>setRevision(value=>value+1)}/>:<p className="learner-empty">{t('جلسهٔ پیش‌رویی ثبت نشده است.','No upcoming class is scheduled.')}</p>}
       <Link className="learner-link" href={viewUrl('classes')}>{t('باز کردن تقویم کلاس‌ها','Open class calendar')}<ArrowUpLeft size={16}/></Link>
      </section>
      <Skills data={data} lang={lang} compact/>
     </div>}
     {current==='classes'&&<LearnerSchedule sessions={data.sessions} calendar={lang==='en'?'gregory':data.calendar} lang={lang} today={tehranDay()} onChange={()=>setRevision(value=>value+1)}/>}
     {current==='skills'&&<Skills data={data} lang={lang}/>}
     {current==='fees'&&<Fees data={data} lang={lang}/>}
     {current==='conversation'&&<section><header className="learner-section-heading"><h2>{t('گفت‌وگو با معلم','Teacher conversation')}</h2></header><DirectConversation lang={lang}/></section>}
     {current==='requests'&&<ClassroomTools role="student" lang={lang} section="requests" trackSession highlightId={requestId??undefined}
      refreshKey={requestUpdates.map(update=>update.revision).join(",")} onChange={()=>setRevision(value=>value+1)}/>}
     {current==='files'&&<section className="learner-files">
      <header className="learner-section-heading"><div><h2>{fileSession?t('فایل‌های جلسه','Session files'):t('فایل‌های آموزشی','Learning materials')}</h2>
       <p>{fileSession?displayDate(fileSession.date,lang,{calendar:lang==='en'?'gregory':data.calendar,weekday:'long',day:'numeric',month:'long'})+' · '+new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB',{minimumIntegerDigits:2}).format(Number(fileSession.time.slice(0,2)))+':'+new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB',{minimumIntegerDigits:2}).format(Number(fileSession.time.slice(3))):t('فایل‌هایی که معلم برای شما فرستاده است.','Files shared by your teacher.')}</p></div>
       {sessionId&&<Link className="btn compact" href={viewUrl('files')}>{t('همهٔ فایل‌ها','All files')}</Link>}
      </header>
      {sessionId&&!fileSession?<p className="learner-empty">{t('این جلسه در برنامهٔ شما پیدا نشد.','This session was not found in your schedule.')}</p>:
       <ClassroomMaterials key={fileSession?.id??'all'} role="student" lang={lang} sessionId={fileSession?.id}/>}
     </section>}
    </>}
   </div>
  </div>
 </main>;
}
