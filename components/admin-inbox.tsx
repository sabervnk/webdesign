'use client';
import {ElasticList,SwipeReveal} from './interaction-list';
import {SearchInput} from '@/components/search-input';
import {SearchableNativeSelect} from '@/components/searchable-select';
import {readJson,localizedApiMessage} from '@/lib/client-json';
import {inboxResponse} from '@/lib/client-response-schemas';
import {displayDate as formatSiteDate} from '@/lib/date-display';
import {useCallback,useEffect,useRef,useState} from 'react';
import {RefreshCw,Inbox,Send,CheckCircle2,MessageCircle} from 'lucide-react';
import {InquiryDetail} from './inquiry-detail';
import {inquiryPageSize} from '@/lib/inquiry-list';
import type {Inquiry} from '@/lib/catalogue';
export function AdminInbox({lang='fa',initialStatus='all',initialSearch=''}:{lang?:'fa'|'en';initialStatus?:'all'|'new';initialSearch?:string}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en,[requests,setRequests]=useState<Inquiry[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[active,setActive]=useState(''),[status,setStatus]=useState<string>(initialStatus),[kind,setKind]=useState('all'),[search,setSearch]=useState(initialSearch);
 const [page,setPage]=useState(1),[total,setTotal]=useState(0),[counts,setCounts]=useState<Record<string,number>>({}),[revision,setRevision]=useState(0);
 const reload=useCallback(()=>setRevision(value=>value+1),[]);
 useEffect(()=>{
  const abort=new AbortController();
  const timer=setTimeout(async()=>{
   setLoading(true);setError('');
   try{
    const params=new URLSearchParams({page:String(page),status,kind,q:search});
    const r=await fetch('/api/admin/requests?'+params,{cache:'no-store',signal:abort.signal});
    const j=await readJson(r,inboxResponse);
    if(abort.signal.aborted)return;
    setRequests(j.requests);setTotal(j.total??j.requests.length);setCounts(j.counts??{});
    if(page>1&&j.total!=null&&j.total<=(page-1)*inquiryPageSize)setPage(Math.max(1,Math.ceil(j.total/inquiryPageSize)));
   }catch(e){if(!abort.signal.aborted)setError((e as Error).message)}
   finally{if(!abort.signal.aborted)setLoading(false)}
  },search?250:0);
  return ()=>{clearTimeout(timer);abort.abort()};
 },[page,status,kind,search,revision]);
 const visible=requests,selected=visible.find(r=>r.id===active)??visible[0];
 const reader=useRef<HTMLElement>(null);
 const filtered=status!=='all'||kind!=='all'||Boolean(search.trim());
 function selectRequest(id:string){
  setActive(id);
  if(window.matchMedia('(max-width:680px)').matches)requestAnimationFrame(()=>reader.current?.focus());
 }
 function resetFilters(){setStatus('all');setKind('all');setSearch('');setPage(1)}
 const stats=[['all',t('تمام درخواست‌ها','All requests'),Object.values(counts).reduce((sum,count)=>sum+count,0),Inbox],['new',t('نیازمند بررسی','Awaiting review'),counts.new??0,MessageCircle],['reviewing',t('در حال پیگیری','In progress'),counts.reviewing??0,Send],['closed',t('بسته‌شده','Closed'),counts.closed??0,CheckCircle2]] as const;
 return <div className="request-center"><div className="request-kpi-grid" role="group" aria-label={t("وضعیت درخواست‌ها","Request status")}>{stats.map(([key,label,count,Icon])=><button type="button" key={key} aria-pressed={status===key} className={'request-kpi'+(status===key?' selected':'')} onClick={()=>{setStatus(key);setPage(1)}}><span><Icon size={17}/>{label}</span><strong>{count.toLocaleString(lang==='fa'?'fa-IR':'en-GB')}</strong></button>)}</div><section className="request-toolbar list-sticky-tools"><label className="request-search"><SearchInput aria-label={t('جست‌وجوی درخواست','Search requests')} placeholder={t('نام، تلفن، معلم یا شمارهٔ درخواست…','Name, phone, teacher or request reference…')} value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/></label><label className="request-kind"><span>{t('نوع درخواست','Request type')}</span><SearchableNativeSelect value={kind} onChange={e=>{setKind(e.target.value);setPage(1)}}><option value="all">{t('همهٔ موارد','All types')}</option><option value="class">{t('درخواست کلاس','Class requests')}</option><option value="contact">{t('پیام تماس','Contact messages')}</option><option value="forwarded">{t('ارجاع‌شده به معلم','Referred to teachers')}</option></SearchableNativeSelect></label><button className="btn" disabled={loading} onClick={reload} data-action="info"><RefreshCw size={15} className={loading?'animate-spin':''}/>{t('تازه‌سازی','Refresh')}</button></section>{error&&<p className="save-error" role="alert">{localizedApiMessage(error,lang)}</p>}{loading&&!requests.length?<div className="request-loading" role="status">{t('در حال دریافت درخواست‌ها…','Loading requests…')}</div>:<div className="request-workbench" data-empty={!selected}><aside className="request-list-panel"><header><strong>{t('صندوق ورودی','Inbox')}</strong><span>{total.toLocaleString(lang==='fa'?'fa-IR':'en-GB')} {t('مورد','items')}</span></header><ElasticList className="request-list-scroll" empty={!visible.length}>{visible.map(r=><SwipeReveal key={r.id} rtl={lang==='fa'} action={t('باز کردن','Open')} label={t('باز کردن درخواست ','Open request for ')+r.name} onAction={()=>selectRequest(r.id)}><button type="button" aria-pressed={selected?.id===r.id} className={'request-preview'+(selected?.id===r.id?' active':'')} onClick={()=>selectRequest(r.id)}><div className="request-preview-top"><span className="admin-person-initial">{r.name.slice(0,1)}</span><span><strong dir="auto">{r.name}</strong><small>{r.kind==='class'?t('درخواست کلاس','Class request'):t('پیام تماس','Contact message')}</small></span><span className={'request-state state-'+r.status}>{r.status==='new'?t('جدید','New'):r.status==='reviewing'?t('پیگیری','In progress'):t('بسته','Closed')}</span></div><p dir="auto">{r.teacherName||r.message.replace(/[#*_[\]]/g,'').slice(0,75)}</p><footer><bdi>#{r.id.slice(0,8).toUpperCase()}</bdi><time>{formatSiteDate(r.createdAt,lang,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</time></footer>{r.forwardedAt&&<small className="request-referral-stamp"><Send size={12}/>{r.convertedStudentId?t('به زبان‌آموز تبدیل شده','Added to roster'):t('ارجاع‌شده به معلم','Referred to teacher')}</small>}</button></SwipeReveal>)}{!visible.length&&!error&&<div className="admin-empty" data-motion-empty><Inbox size={28} aria-hidden="true"/><strong>{filtered?t("درخواستی با این فیلترها پیدا نشد","No matching requests"):t("صندوق درخواست‌ها خالی است","Your request inbox is empty")}</strong>{filtered&&<button type="button" className="btn" onClick={resetFilters}>{t("پاک‌کردن فیلترها","Clear filters")}</button>}</div>}</ElasticList>{total>inquiryPageSize&&<nav className="actions booking-pagination" aria-label={t('صفحه‌بندی درخواست‌ها','Request pages')}><button className="btn compact" disabled={loading||page<=1} onClick={()=>setPage(page-1)}>{t('قبلی','Previous')}</button><span aria-current="page">{page.toLocaleString(lang==='fa'?'fa-IR':'en-GB')}</span><button className="btn compact" disabled={loading||page*inquiryPageSize>=total} onClick={()=>setPage(page+1)}>{t('بعدی','Next')}</button></nav>}</aside>{selected&&<section className="request-reading-panel" ref={reader} tabIndex={-1} aria-label={t("جزئیات درخواست","Request details")}><InquiryDetail key={selected.id+':'+selected.version} request={selected} lang={lang} onSaved={value=>{setRequests(rows=>rows.map(r=>r.id===value.id?value:r));reload()}}/></section>}</div>}</div>;
}
