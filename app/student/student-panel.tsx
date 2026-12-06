'use client';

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
 ['overview','نمای کلی',LayoutDashboard],['classes','برنامهٔ کلاس‌ها',CalendarDays],['skills','سطح و مهارت‌ها',GraduationCap],
 ['files','فایل‌های آموزشی',FolderOpen],['requests','درخواست تک‌جلسه',CalendarPlus],['fees','شهریه و پرداخت‌ها',Wallet],
 ['booking','درخواست کلاس',CalendarPlus],['conversation','گفت‌وگو با معلم',MessageSquare],['profile','پروفایل من',UserRound],
] as const;
const skillNames=[
 ['listening','شنیدن',Headphones],['speaking','گفتار',Mic],['reading','خواندن',BookOpen],['writing','نوشتن',PenLine],
] as const;
export type StudentView=(typeof views)[number][0];
const number=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2});
const viewUrl=(view:StudentView)=>view==='overview'?'/student':'/student?view='+view;

function Skills({data,compact=false}:{data:LearnerDashboard;compact?:boolean}){
 const history=[...data.assessments].sort((a,b)=>b.date.localeCompare(a.date));
 return <section className="learner-skills-panel">
  <header className="learner-section-heading"><div><h2>سطح و مهارت‌ها</h2><p>امتیازهای ثبت‌شده برای چهار مهارت زبان</p></div>
   <div className="learner-level"><span>سطح فعلی</span><strong dir="ltr">{data.level}</strong></div>
  </header>
  <div className="learner-skill-chart">
   {skillNames.map(([key,label,Icon])=>{
    const score=data.skills[key];
    return <div key={key} className="learner-skill-row">
     <span><Icon size={18} aria-hidden="true"/>{label}</span>
     <div className="learner-skill-bar" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={9} aria-valuenow={score}>
      <span style={{inlineSize:score/9*100+'%'}}/>
     </div>
     <bdi>{number.format(score)} / ۹</bdi>
    </div>;
   })}
  </div>
  {!compact&&<section className="learner-assessments"><h3>سوابق ارزیابی</h3>
   {history.length?<div className="learner-table-wrap"><table>
    <thead><tr><th scope="col">تاریخ</th>{skillNames.map(([key,label])=><th key={key} scope="col">{label}</th>)}</tr></thead>
    <tbody>{history.map(item=><tr key={item.id}><th scope="row">{displayDate(item.date,'fa',{day:'numeric',month:'short',year:'numeric',calendar:data.calendar})}</th>
     {skillNames.map(([key])=><td key={key}>{number.format(item.skills[key])}</td>)}
    </tr>)}</tbody>
   </table></div>:<p className="learner-empty">هنوز ارزیابی جداگانه‌ای ثبت نشده است.</p>}
  </section>}
  {compact&&<Link className="learner-link" href={viewUrl('skills')}>مشاهدهٔ مهارت‌ها و سوابق<ArrowUpLeft size={16}/></Link>}
 </section>;
}

function Fees({data}:{data:LearnerDashboard}){
 const charged=data.sessions.filter(item=>item.billable||item.paid).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
 return <section className="learner-fees">
  <header className="learner-section-heading"><div><h2>شهریه و پرداخت‌ها</h2><p>وضعیت تسویهٔ جلسات ثبت‌شده</p></div></header>
  <div className="learner-fee-summary">
   <div><span>ماندهٔ قابل پرداخت</span><strong>{formatTotals(charged.filter(item=>!item.paid))}</strong></div>
   <div><span>مجموع تسویه‌شده</span><strong>{formatTotals(charged.filter(item=>item.paid))}</strong></div>
  </div>
  {charged.length?<div className="learner-table-wrap"><table>
   <thead><tr><th scope="col">تاریخ جلسه</th><th scope="col">شهریه</th><th scope="col">وضعیت</th></tr></thead>
   <tbody>{charged.map(item=><tr key={item.id}>
    <th scope="row">{displayDate(item.date,'fa',{day:'numeric',month:'short',year:'numeric',calendar:data.calendar})}</th>
    <td>{formatMoney(item.rate,item.currency)}</td><td><SettlementBadge paid={item.paid}/></td>
   </tr>)}</tbody>
  </table></div>:<p className="learner-empty">هنوز شهریه‌ای برای تسویه ثبت نشده است.</p>}
 </section>;
}

export default function StudentPanel({view,sessionId,requestId}:{view?:string|null;sessionId?:string|null;requestId?:string|null}={}){
 const current=views.find(([key])=>key===view)?.[0]??(view==='classroom'?'requests':'overview');
 const [data,setData]=useState<LearnerDashboard|null>(null),[error,setError]=useState('');
 const [revision,setRevision]=useState(0),[unlinked,setUnlinked]=useState(false);
 const unread=useMessageUnread();
 const requestUpdates=useClassroomUpdates();
 useEffect(()=>{
  const abort=new AbortController();
  fetch('/api/student',{cache:'no-store',signal:abort.signal}).then(async response=>{
   const learner=await response.json() as LearnerDashboard&{error?:string};
   if(response.status===404&&'unlinked' in learner){setData(null);setError('');setUnlinked(true);return;}
   if(!response.ok)throw Error(learner.error||'دسترسی به پرونده ممکن نیست.');
   if(!abort.signal.aborted){setData(learner);setError('');setUnlinked(false)}
  }).catch(error=>{if(!abort.signal.aborted)setError(error.message)});
  return ()=>abort.abort();
 },[revision,current]);
 const next=data?.sessions.filter(session=>session.status==='scheduled'&&!session.suspended&&sessionEndTimestamp(session)>Date.now())
  .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0];
 const fileSession=current==='files'&&sessionId?data?.sessions.find(item=>item.id===sessionId):undefined;
 return <main className="learner-dashboard" dir="rtl">
  <header className="learner-banner">
   <div className="learner-banner-title"><span className="learner-banner-icon"><ProfileAvatar gender={data?.gender} size={72} eager/></span>
    <div><p className="learner-role-label">پنل زبان‌آموز</p><h1>{data?.name??'پروندهٔ من'}</h1>{data?.language&&<TeachingLanguageBadge code={data.language}/>}</div>
   </div>
   <div className="learner-banner-side">
    {data&&<div className="learner-teacher-card"><span className="learner-teacher-icon"><BookOpen size={19} aria-hidden="true"/></span>
     <div><small>معلم شما</small><strong dir="auto">{data.teacher}</strong></div></div>}
    <div className="actions"><Link className="btn compact" href="/">صفحهٔ اصلی</Link><Link className="btn compact" href={viewUrl('profile')}><UserRound size={16}/>پروفایل من</Link></div>
   </div>
  </header>
  <div className="learner-layout">
   <nav className="learner-nav" aria-label="منوی پنل شاگرد">
    {views.map(([key,label,Icon])=><Link className="learner-nav-link" key={key} href={viewUrl(key)}
     aria-current={key===current?'page':undefined}><Icon size={18} aria-hidden="true"/>{label}{key==='conversation'&&unread.messages>0&&<span className="unread-badge">{number.format(unread.messages)}</span>}{key==='requests'&&requestUpdates.length>0&&<span className="unread-badge">{number.format(requestUpdates.length)}</span>}</Link>)}
   </nav>
   <div className="learner-content">
    {current!=='overview'&&<nav className="learner-crumb" aria-label="مسیر صفحه">
     <Link href="/student">پنل زبان‌آموز</Link><span aria-hidden="true">‹</span>
     {current==='files'&&sessionId?<><Link href={viewUrl('files')}>فایل‌های آموزشی</Link><span aria-hidden="true">‹</span><strong aria-current="page">فایل‌های جلسه</strong></>:
      <strong aria-current="page">{views.find(([key])=>key===current)?.[1]}</strong>}
    </nav>}
    <RequestUpdates updates={requestUpdates} role="student"/>
    {unread.messages>0&&<DashboardNotice tone="message" title={number.format(unread.messages)+' پیام خوانده‌نشده از معلم'}
     action={current!=='conversation'&&<Link className="btn compact" href={viewUrl('conversation')}>باز کردن گفتگو</Link>}/>}
    {current!=='profile'&&error&&<DashboardNotice tone="error" title="بارگیری پرونده انجام نشد" details={error}/>}
    {current!=='profile'&&current!=='booking'&&!unlinked&&!data&&!error&&<p role="status">در حال دریافت پرونده…</p>}
    {(current==='booking'||unlinked&&current!=='profile')&&<LearnerBookingRequests/>}
    {current==='overview'&&!unlinked&&data&&<LearnerBookingRequests summary/>}
    {current==='profile'&&<StudentProfile gender={data?.gender}/>}
    {data&&<>
     {data.suspended&&<DashboardNotice tone="warning" title="برنامهٔ کلاس شما فعلاً معلق است"/>}
     {current==='overview'&&<div className="learner-overview">
      <section><header className="learner-section-heading"><div><h2>جلسهٔ بعدی</h2><p>زمان کلاس بعدی و اطلاعات جلسه</p></div>
       <CalendarDays size={23} aria-hidden="true"/></header>
       {next?<LearnerSessionCard session={next} calendar={data.calendar} showDate onChange={()=>setRevision(value=>value+1)}/>:<p className="learner-empty">جلسهٔ پیش‌رویی ثبت نشده است.</p>}
       <Link className="learner-link" href={viewUrl('classes')}>باز کردن تقویم کلاس‌ها<ArrowUpLeft size={16}/></Link>
      </section>
      <Skills data={data} compact/>
     </div>}
     {current==='classes'&&<LearnerSchedule sessions={data.sessions} calendar={data.calendar} today={tehranDay()} onChange={()=>setRevision(value=>value+1)}/>}
     {current==='skills'&&<Skills data={data}/>}
     {current==='fees'&&<Fees data={data}/>}
     {current==='conversation'&&<section><header className="learner-section-heading"><h2>گفت‌وگو با معلم</h2></header><DirectConversation/></section>}
     {current==='requests'&&<ClassroomTools role="student" section="requests" trackSession highlightId={requestId??undefined}
      refreshKey={requestUpdates.map(update=>update.revision).join(",")} onChange={()=>setRevision(value=>value+1)}/>}
     {current==='files'&&<section className="learner-files">
      <header className="learner-section-heading"><div><h2>{fileSession?'فایل‌های جلسه':'فایل‌های آموزشی'}</h2>
       <p>{fileSession?displayDate(fileSession.date,'fa',{calendar:data.calendar,weekday:'long',day:'numeric',month:'long'})+' · '+fileSession.time:'فایل‌هایی که معلم برای شما فرستاده است.'}</p></div>
       {sessionId&&<Link className="btn compact" href={viewUrl('files')}>همهٔ فایل‌ها</Link>}
      </header>
      {sessionId&&!fileSession?<p className="learner-empty">این جلسه در برنامهٔ شما پیدا نشد.</p>:
       <ClassroomMaterials key={fileSession?.id??'all'} role="student" sessionId={fileSession?.id}/>}
     </section>}
    </>}
   </div>
  </div>
 </main>;
}
