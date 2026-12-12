'use client';
import {SearchableNativeSelect} from '@/components/searchable-select';
import {readJson,localizedApiMessage} from '@/lib/client-json';
import {financeResponse,type FinanceTeacher} from '@/lib/client-response-schemas';
import {displayDate as formatSiteDate} from '@/lib/date-display';
import {CommissionSettings} from './commission-settings';
import {SettlementBadge} from './settlement-badge';
import {Pagination,usePagination} from './pagination';
import {useState,useEffect,useCallback} from 'react';
import {FeeBreakdown,FeeSummary,FeeTotals} from './fee-breakdown';
import {billable} from '@/lib/model';
import type {splitTotals} from '@/lib/finance';
type Summary={due:ReturnType<typeof splitTotals>;paid:ReturnType<typeof splitTotals>};
export function AdminFinanceSummary({lang='fa'}:{lang?:string}){
 const [summary,setSummary]=useState<Summary>(),[error,setError]=useState(false);
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 useEffect(()=>{
  const abort=new AbortController();
  fetch('/api/admin/finance?view=summary',{cache:'no-store',signal:abort.signal}).then(async response=>{
   if(!response.ok)throw new Error('Finance summary unavailable.');
   if(!abort.signal.aborted)setSummary(await response.json() as Summary);
  }).catch(()=>{if(!abort.signal.aborted)setError(true);});
  return ()=>abort.abort();
 },[]);
 return <section className="panel"><div className="panel-head"><div><h2>{t('نمای مالی سایت','Site finance overview')}</h2>
  <p>{t('شهریه و سهم مدیر و معلم به تفکیک ارز','Fees and commission by currency')}</p></div></div>
  <div className="panel-body">{error?<p role="alert">{t('گزارش مالی در دسترس نیست.','Finance summary unavailable.')}</p>:summary?<>
  <h3>{t('تسویه‌نشده','Outstanding')}</h3><FeeTotals values={summary.due} lang={lang}/>
  <h3>{t('دریافت‌شده','Received')}</h3><FeeTotals values={summary.paid} lang={lang}/>
  </>:<p role="status">{t('در حال دریافت گزارش مالی…','Loading finance summary…')}</p>}</div>
 </section>;
}
export function AdminFinance({lang='fa'}:{lang?:'fa'|'en'}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const [directory,setDirectory]=useState<Pick<FinanceTeacher,'id'|'name'>[]>([]);
 const [teachers,setTeachers]=useState<FinanceTeacher[]>([]),[id,setId]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(true),[filter,setFilter]=useState('all');
 const [teacherPreview,setTeacherPreview]=useState<string[]|null>(null),[paymentPreview,setPaymentPreview]=useState<string[]|null>(null);
 const [revision,setRevision]=useState(0);
 const reload=useCallback(()=>{setBusy(true);setError('');setRevision(value=>value+1)},[]);
 useEffect(()=>{
  const abort=new AbortController();

  fetch('/api/admin/finance'+(id?'?ownerId='+encodeURIComponent(id):''),{cache:'no-store',signal:abort.signal})
   .then(r=>readJson(r,financeResponse)).then(j=>{
    if(abort.signal.aborted)return;
    setTeachers(j.teachers);if(!id)setDirectory(j.teachers.map(({id,name})=>({id,name})));
   }).catch(e=>{if(!abort.signal.aborted)setError((e as Error).message)})
   .finally(()=>{if(!abort.signal.aborted)setBusy(false)});
  return ()=>abort.abort();
 },[id,revision]);
 const owners=teacherPreview??[id],payments=paymentPreview??[filter];
 const teacher=teachers.find(x=>x.id===id),rows=teachers.filter(x=>owners.includes('')||owners.includes(x.id)).flatMap(t=>t.sessions.filter(billable).map(s=>({...s,ownerId:t.id,teacherName:t.name,studentName:t.students.find(x=>x.id===s.studentId)?.name}))).filter(s=>payments.includes('all')||payments.includes(s.paid?'paid':'due')).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
 const page=usePagination(rows.length,JSON.stringify([owners,payments]));
 return <section className="panel admin-finance"><div className="panel-head"><div><h2>{t('شهریه و سهم مدیر','Tuition and admin commission')}</h2><p>{t('کل شهریه، سهم معلم و سهم مدیر با تفکیک ارز و وضعیت تسویه.','Tuition and teacher and admin shares by currency and payment status.')}</p></div><button className="btn" disabled={busy} onClick={reload} data-action="info">{t('تازه‌سازی','Refresh')}</button></div><div className="panel-body"><div className="filters admin-finance-filters"><label className="field">{t('معلم','Teacher')}<SearchableNativeSelect value={id} onSearch={setTeacherPreview} onChange={e=>{setBusy(true);setError('');setId(e.target.value)}}><option value="">{t('همه معلم‌ها','All teachers')}</option>{directory.map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</SearchableNativeSelect></label><label className="field">{t('وضعیت تسویه','Payment status')}<SearchableNativeSelect value={filter} onSearch={setPaymentPreview} onChange={e=>setFilter(e.target.value)}><option value="all">{t('همه','All')}</option><option value="due">{t('تسویه‌نشده','Outstanding')}</option><option value="paid">{t('تسویه‌شده','Paid')}</option></SearchableNativeSelect></label></div>{error?<p role="alert" className="form-error">{localizedApiMessage(error,lang)}</p>:busy?<p role="status">{t('در حال دریافت گزارش مالی…','Loading finance…')}</p>:<><FeeSummary sessions={rows} lang={lang}/>{teacher&&<CommissionSettings key={teacher.id+':'+teacher.policy.version} ownerId={teacher.id} onSaved={reload} lang={lang}/>}<div className="admin-finance-rows">{rows.slice(page.start,page.end).map(s=><article key={s.ownerId+':'+s.id}><div><strong dir="auto">{s.studentName}</strong><span dir="auto">{s.teacherName}</span><small>{formatSiteDate(s.date,lang,{dateStyle:'medium'})} · {lang==='fa'?s.time.replace(/\d/g,digit=>'۰۱۲۳۴۵۶۷۸۹'[Number(digit)]):s.time} · {s.duration.toLocaleString(lang==='fa'?'fa-IR':'en-GB')} {t('دقیقه','min')}</small><SettlementBadge paid={s.paid} lang={lang}/></div><FeeBreakdown session={s} lang={lang}/></article>)}</div>
 {!rows.length&&<p className="admin-directory-empty">{t('برای این فیلترها جلسۀ قابل تسویه‌ای وجود ندارد.','No billable classes match these filters.')}</p>}
 <Pagination value={page} lang={lang}/></>}</div></section>;
}
