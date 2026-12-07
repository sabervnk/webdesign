'use client';
import {readJson,localizedApiMessage} from '@/lib/client-json';
import {overviewResponse} from '@/lib/client-response-schemas';
import {displayDate as formatSiteDate} from '@/lib/date-display';
import {useEffect,useState} from 'react';
import {Users,GraduationCap,Inbox,ShieldCheck,ArrowUpRight,UserPlus,Wallet} from 'lucide-react';
import {AdminFinanceSummary} from './admin-finance';
import type {StudentContactNotice} from '@/lib/student-contact-change';

type Recent={id:string;name:string;teacherName:string;status:string;kind:string;created_at:string};
type Overview={counts:Record<string,number>;recent:Recent[];newLearners?:{id:string;name:string;at:string}[];contactChanges?:StudentContactNotice[]};

export function AdminOverview({onNavigate,lang='fa'}:{onNavigate:(tab:string,filters?:Record<string,string>)=>void;lang?:'fa'|'en'}){
 const [data,setData]=useState<Overview|null>(null),[error,setError]=useState(''),[revision,setRevision]=useState(0);
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const number=new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB');
 useEffect(()=>{
  const abort=new AbortController();
  fetch('/api/admin/overview',{cache:'no-store',signal:abort.signal})
   .then(response=>readJson(response,overviewResponse))
   .then(result=>{if(!abort.signal.aborted)setData(result)})
   .catch(reason=>{if(!abort.signal.aborted)setError(reason.message)});
  return()=>abort.abort();
 },[revision]);
 const pending=data?.counts.pending??0;
 const stats=[
  ['users','users',t('کل کاربران','Total users'),Users,'blue'],
  ['teachers','teachers',t('معلم‌ها','Teachers'),GraduationCap,'teal'],
  ['students','users',t('حساب زبان‌آموزان','Learner accounts'),UserPlus,'violet'],
 ] as const;
 return <div className="admin-overview">
  <section className="admin-priority" aria-labelledby="admin-priority-title">
   <div className="admin-priority-copy">
    <span className="admin-priority-icon"><Inbox size={24} aria-hidden="true"/></span>
    <div>
     <h2 id="admin-priority-title">{t('پیگیری درخواست‌ها','Request follow-up')}</h2>
     <p>{error?t('شمارش درخواست‌ها در دسترس نیست.','Request count unavailable.'):
      !data?t('در حال دریافت درخواست‌ها…','Loading requests…'):
      pending?number.format(pending)+' '+(pending===1?t('درخواست در انتظار بررسی','request awaiting review'):t('درخواست در انتظار بررسی','requests awaiting review')):
      t('درخواست تازه‌ای در انتظار بررسی نیست.','No new requests awaiting review.')}</p>
    </div>
   </div>
   <button type="button" className="btn" onClick={()=>onNavigate('requests',pending?{status:'new'}:undefined)}>
    {pending?t('بررسی درخواست‌ها','Review requests'):t('باز کردن صندوق درخواست‌ها','Open request inbox')}<ArrowUpRight size={16} aria-hidden="true"/>
   </button>
  </section>
  {error&&<div className="save-error" role="alert">{localizedApiMessage(error,lang)} <button className="btn" onClick={()=>{setError('');setRevision(value=>value+1)}}>{t('تلاش دوباره','Retry')}</button></div>}
  <div className="admin-kpi-grid">{stats.map(([key,tab,label,Icon,tone])=><button type="button" className={'admin-kpi tone-'+tone} key={key} onClick={()=>onNavigate(tab,key==='students'?{role:'student'}:undefined)}>
   <div><span>{label}</span><Icon size={20} aria-hidden="true"/></div><strong>{data?number.format(data.counts[key]??0):'—'}</strong>
  </button>)}</div>
  <div className="admin-overview-columns">
   <section className="panel admin-recent">
    <div className="panel-head"><h2>{t('تازه‌ترین درخواست‌ها','Latest requests')}</h2><button className="btn compact" onClick={()=>onNavigate('requests')}>{t('مشاهده همه','View all')}</button></div>
    {data?.recent.map(request=><button type="button" className="admin-recent-row" key={request.id} onClick={()=>onNavigate('requests',{q:request.id})}>
     <span className="admin-person-initial" aria-hidden="true">{request.name.slice(0,1)}</span>
     <span><strong dir="auto">{request.name}</strong><small dir="auto">{request.kind==='class'?request.teacherName:t('پیام تماس','Contact message')}</small></span>
     <span className={'request-state state-'+request.status}>{request.status==='new'?t('جدید','New'):request.status==='reviewing'?t('در حال پیگیری','In progress'):t('بسته‌شده','Closed')}</span>
     <time dateTime={request.created_at}>{formatSiteDate(request.created_at,lang,{day:'numeric',month:'short',timeZone:'Asia/Tehran'})}</time>
    </button>)}
    {data&&!data.recent.length&&<p className="admin-empty">{t('هنوز درخواستی ثبت نشده است.','No requests yet.')}</p>}
    {!data&&!error&&<p className="admin-empty" role="status">{t('در حال دریافت درخواست‌ها…','Loading requests…')}</p>}
   </section>
   <section className="panel admin-attention">
    <div className="panel-head"><h2>{t('حساب‌ها و تسویه','Accounts & settlements')}</h2></div>
    <button type="button" onClick={()=>onNavigate('users')}>
     <ShieldCheck size={18} aria-hidden="true"/><span><strong>{t('تغییر رمز اولیهٔ کاربران','Initial password changes')}</strong>
      <small>{data?number.format(data.counts.temporary??0):'—'} {t('حساب در انتظار تغییر رمز','accounts awaiting password change')}</small></span><ArrowUpRight size={15} aria-hidden="true"/>
    </button>
    <button type="button" onClick={()=>onNavigate('finance')}>
     <Wallet size={18} aria-hidden="true"/><span><strong>{t('شهریه و سهم‌ها','Fees & commissions')}</strong>
      <small>{t('مشاهدهٔ وضعیت تسویه و سهم‌ها','View payment status and shares')}</small></span><ArrowUpRight size={15} aria-hidden="true"/>
    </button>
   </section>
  </div>
  {!!data?.newLearners?.length&&<section className="panel admin-contact-notices">
   <div className="panel-head"><h2>{t('ثبت‌نام‌های تازهٔ زبان‌آموزان','New learner registrations')}</h2></div>
   <ul>{data.newLearners.map(item=><li key={item.id}><a dir="auto" href={'/admin?section=users&account='+encodeURIComponent(item.id)}>{item.name}</a>
    <time dateTime={item.at}>{formatSiteDate(item.at,lang,{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Tehran'})}</time></li>)}</ul>
  </section>}
  {!!data?.contactChanges?.length&&<section className="panel admin-contact-notices">
   <div className="panel-head"><div><h2>{t('تغییر اطلاعات تماس شاگردان','Student contact changes')}</h2>
    <p>{t('تغییراتی که زبان‌آموزان تأیید کرده‌اند.','Contact changes verified by learners.')}</p></div><ShieldCheck size={20} aria-hidden="true"/></div>
   <ul>{data.contactChanges.map(change=><li key={change.id}><strong dir="auto">{change.name}</strong>
    <span>{change.field==='email'?t('ایمیل تغییر کرد','Email changed'):t('شماره همراه تغییر کرد','Mobile changed')}</span>
    <time dateTime={change.at}>{formatSiteDate(change.at,lang,{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tehran'})}</time>
   </li>)}</ul>
  </section>}
  <AdminFinanceSummary lang={lang}/>
 </div>;
}
