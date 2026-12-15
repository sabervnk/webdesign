'use client';
import {SearchableNativeSelect} from '@/components/searchable-select';
import {TeachingLanguageBadge} from '@/components/teaching-language';
import {isTeachingLanguage} from '@/lib/teaching-languages';
import {readJson,localizedApiMessage} from '@/lib/client-json';
import {inquiryResponse} from '@/lib/client-response-schemas';
import {displayDate as formatSiteDate} from '@/lib/date-display';
import {useLayoutEffect,useEffect,useRef,useState} from 'react';
import {Mail,Phone,Send,Plus} from 'lucide-react';
import {CommissionField} from './commission-field';
import {RichTextEditor} from './rich-text-editor';
import {describeBooking} from './booking-slot-description';
import {BlogContent} from './blog-content';
import {feeSplit} from '@/lib/finance';
import {formatMoney} from '@/lib/model';
import {type Inquiry} from '@/lib/catalogue';
export function InquiryDetail({request:r,lang,onSaved}:{request:Inquiry;lang:'fa'|'en';onSaved:(v:Inquiry)=>void}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const draftKey='classer-inquiry-draft:'+r.id,saved=useRef(false),ready=useRef(false);
 const [initial]=useState(()=>{
  const fallback={status:r.status,note:'',percent:r.commissionPercent??(r.learnerId?null:0)};
  try{
   const stored=JSON.parse(sessionStorage.getItem(draftKey)??'null');
   if(stored?.version!==r.version)return fallback;
   return {
    status:['new','reviewing','closed'].includes(stored.status)?stored.status as Inquiry['status']:fallback.status,
    note:typeof stored.note==='string'?stored.note.slice(0,4000):fallback.note,
    percent:(typeof stored.percent==='string'||typeof stored.percent==='number')&&Number.isFinite(Number(stored.percent))?Number(stored.percent):fallback.percent,
   };
  }catch{return fallback}
 });
 const [status,setStatus]=useState(initial.status),[note,setNote]=useState(initial.note),[percent,setPercent]=useState(initial.percent),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{ready.current=true},[]);
 useEffect(()=>{if(!ready.current||saved.current)return;const timer=setTimeout(()=>{try{sessionStorage.setItem(draftKey,JSON.stringify({version:r.version,note,status,percent}))}catch{}},250);return()=>clearTimeout(timer)},[note,status,percent,draftKey,r.version]);
 const split=feeSplit({rate:r.rate??0,currency:r.currency??'TOMAN',commissionPercent:Math.max(0,Math.min(100,Number(percent)||0))});
 const draftSnapshot=useRef({note,status,percent});useLayoutEffect(()=>{draftSnapshot.current={note,status,percent}},[note,status,percent]);useEffect(()=>()=>{if(!saved.current&&ready.current)try{sessionStorage.setItem(draftKey,JSON.stringify({version:r.version,...draftSnapshot.current}))}catch{}},[draftKey,r.version]);
 const date=(s:string)=>formatSiteDate(s,lang,{dateStyle:'medium',timeStyle:'short'});
 async function save(action:'save'|'forward'){if(action==='forward'&&(percent===null||!Number.isFinite(percent)||percent<0||percent>100)){setError(t('درصد سهم باید بین صفر و صد باشد.','Commission must be between 0 and 100.'));return}setBusy(true);setError('');try{const response=await fetch('/api/admin/requests',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:r.id,version:r.version,status,adminNote:note,action,commissionPercent:Number(percent)})}),j=await readJson(response,inquiryResponse);saved.current=true;sessionStorage.removeItem(draftKey);setNote('');onSaved(j.request)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 const notes=r.notes?.length?r.notes:r.adminNote?[{id:'legacy',text:r.adminNote,at:r.createdAt,author:t('مدیر','Administrator'),dateUnknown:true}]:[];
 return <section className="inbox-detail"><header className="request-detail-header"><span className="pub-kicker">{t('شماره درخواست','REQUEST')} <bdi>{r.id.slice(0,8).toUpperCase()}</bdi></span><h2>{r.name}</h2>{r.purpose&&<span className="badge">{r.purpose==="registration"?t("ثبت‌نام","Registration"):t("پشتیبانی","Support")}</span>}<div className="inbox-contact-data"><a href={'mailto:'+encodeURIComponent(r.email)}><Mail size={15}/><bdi>{r.email}</bdi></a><a href={'tel:'+r.phone.replace(/[^+\d]/g,'')}><Phone size={15}/><bdi>{r.phone||'—'}</bdi></a></div></header>{r.kind==='class'&&<div className="inbox-request-meta"><div><span>{t('معلم انتخابی','Selected teacher')}</span><strong>{r.teacherName}</strong></div><div><span>{t('زبان','Language')}</span><strong>{isTeachingLanguage(r.language)?<TeachingLanguageBadge code={r.language} lang={lang}/>:r.language}</strong></div><div><span>{t('نوع کلاس','Format')}</span><strong>{r.format==='online'?t('آنلاین','Online'):t('حضوری','In person')}</strong></div><div><span>{t('قیمت هنگام درخواست','Price when requested')}</span><strong>{r.rate!==null&&r.currency?formatMoney(r.rate,r.currency,lang):'—'} / {r.duration} {t('دقیقه','min')}</strong></div></div>}{r.schedule&&<p className="booking-timing">{t('زمان درخواستی · وقت تهران','Requested time · Tehran')}: {describeBooking(r.schedule,lang)}</p>}<div className="inbox-message-body"><h3>{t('متن درخواست','Request message')}</h3><BlogContent content={r.message} allowMedia={false}/></div>
 <section className="inquiry-timeline"><h3>{t('تاریخچه پیگیری و یادداشت‌ها','Follow-up history & notes')}</h3>{[...notes.map(n=>({...n,kind:'note' as const})),...(r.events??[]).map(n=>({...n,kind:'event' as const}))].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)).map(n=>n.kind==='note'?<article key={'note-'+n.id}><header><strong>{n.author}</strong><time>{'dateUnknown' in n&&n.dateUnknown?t('زمان یادداشت قبلی ثبت نشده','Original timestamp unavailable'):date(n.at)}</time></header><BlogContent content={n.text}/></article>:<p key={'event-'+n.id}><time>{date(n.at)}</time> · {n.author} · {n.type==='forwarded'?t('تأیید و ارجاع به معلم','Approved & referred to teacher'):t('تغییر وضعیت: ','Status changed: ')+(n.type.split(':')[1]==='closed'?t('بسته‌شده','Closed'):n.type.split(':')[1]==='reviewing'?t('در حال پیگیری','In progress'):t('جدید','New'))}</p>)}{!notes.length&&!r.events?.length&&<p>{t('اولین یادداشت پیگیری را از بخش زیر اضافه کنید.','Add the first follow-up note below.')}</p>}</section>
 <section className="request-follow-up"><h3>{t('ثبت پیگیری جدید','Record a follow-up')}</h3><label className="field">{t('وضعیت پیگیری','Follow-up status')}<SearchableNativeSelect value={status} onChange={e=>setStatus(e.target.value as Inquiry['status'])}><option value="new">{t('جدید','New')}</option><option value="reviewing">{t('در حال پیگیری','In progress')}</option><option value="closed">{t('بسته‌شده','Closed')}</option></SearchableNativeSelect></label><div className="field"><span>{t('یادداشت داخلی جدید','New internal note')}</span><RichTextEditor value={note} onChange={setNote} lang={lang} compact maxLength={4000} label={t('یادداشت داخلی جدید','New internal note')}/></div><small>{t('یادداشت‌های داخلی فقط برای مدیران قابل مشاهده‌اند.','Internal notes are visible only to administrators.')}</small>{error&&<p className="form-error" role="alert">{localizedApiMessage(error,lang)}</p>}<div className="form-actions"><button className="btn primary" disabled={busy} type="button" onClick={()=>void save('save')} data-action="save">{status==='closed'&&r.status!=='closed'
 ?t('بستن درخواست','Close request')
 :<><Plus size={16}/>{t('ذخیره وضعیت و افزودن یادداشت','Save status & add note')}</>}</button></div></section>
 {r.kind==='class'&&status!=='closed'&&!r.convertedStudentId&&<section className="inquiry-referral"><h3>{t('تأیید و ارسال به معلم انتخابی','Approve & send to selected teacher')}</h3><p>{r.teacherName} · {t('پس از ارجاع در پنل معلم نمایش داده می‌شود.','Appears in the selected teacher’s panel after approval.')}</p><CommissionField label={t('سهم مالک سایت','Site owner commission')} value={percent} onChange={setPercent}/><div className="commission-preview"><div><small>{t('سهم مدیر','Admin share')} · {split.percent}٪</small><strong>{formatMoney(split.admin,r.currency??'TOMAN',lang)}</strong></div><div><small>{t('سهم معلم','Teacher share')} · {split.teacherPercent}٪</small><strong>{formatMoney(split.teacher,r.currency??'TOMAN',lang)}</strong></div></div>{r.forwardedAt&&<p>{t('آخرین ارجاع: ','Last referral: ')}{date(r.forwardedAt)}</p>}<button className="btn primary" type="button" disabled={busy} onClick={()=>void save('forward')} data-action="save"><Send size={16}/>{t('تأیید و ارجاع درخواست','Approve & refer request')}</button></section>}{r.convertedStudentId&&<p className="status-help">{t('این درخواست به پرونده زبان‌آموز تبدیل شده است.','This request has been added to the teacher’s roster.')}</p>}</section>;
}
