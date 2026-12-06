'use client';
import {readJson,localizedApiMessage} from '@/lib/client-json';
import {inboxResponse} from '@/lib/client-response-schemas';
import {displayDate as formatSiteDate} from '@/lib/date-display';
import {useCallback,useEffect,useState} from 'react';
import {Search,RefreshCw,Inbox,Send,CheckCircle2,MessageCircle,ArrowUpRight} from 'lucide-react';
import {InquiryDetail} from './inquiry-detail';
import {inquiryPageSize} from '@/lib/inquiry-list';
import type {Inquiry} from '@/lib/catalogue';
export function AdminInbox({lang='fa'}:{lang?:'fa'|'en'}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en,[requests,setRequests]=useState<Inquiry[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[active,setActive]=useState(''),[status,setStatus]=useState('all'),[kind,setKind]=useState('all'),[search,setSearch]=useState('');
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
 const stats=[['all',t('تمام درخواست‌ها','All requests'),Object.values(counts).reduce((sum,count)=>sum+count,0),Inbox],['new',t('نیازمند بررسی','Awaiting review'),counts.new??0,MessageCircle],['reviewing',t('در حال پیگیری','In progress'),counts.reviewing??0,Send],['closed',t('بسته‌شده','Closed'),counts.closed??0,CheckCircle2]] as const;
 return <div className="request-center"><div className="request-kpi-grid">{stats.map(([key,label,count,Icon])=><button key={key} className={'request-kpi'+(status===key?' selected':'')} onClick={()=>{setStatus(key);setPage(1)}}><span><Icon size={17}/>{label}</span><strong>{count.toLocaleString(lang==='fa'?'fa-IR':'en-GB')}</strong></button>)}</div><section className="request-toolbar list-sticky-tools"><label className="request-search"><Search size={17} aria-hidden="true"/><input type="search" aria-label={t('جست‌وجوی درخواست','Search requests')} placeholder={t('نام، تلفن، معلم یا شمارهٔ درخواست…','Name, phone, teacher or request reference…')} value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/></label><label className="request-kind"><span>{t('نوع درخواست','Request type')}</span><select value={kind} onChange={e=>{setKind(e.target.value);setPage(1)}}><option value="all">{t('همهٔ موارد','All types')}</option><option value="class">{t('درخواست کلاس','Class requests')}</option><option value="contact">{t('پیام تماس','Contact messages')}</option><option value="forwarded">{t('ارجاع‌شده به معلم','Referred to teachers')}</option></select></label><button className="btn" disabled={loading} onClick={reload} data-action="info"><RefreshCw size={15} className={loading?'animate-spin':''}/>{t('تازه‌سازی','Refresh')}</button></section>{error&&<p className="save-error" role="alert">{localizedApiMessage(error,lang)}</p>}{loading&&!requests.length?<div className="request-loading">{t('در حال دریافت درخواست‌ها…','Loading requests…')}</div>:<div className="request-workbench"><aside className="request-list-panel"><header><strong>{t('صندوق ورودی','Inbox')}</strong><span>{total.toLocaleString(lang==='fa'?'fa-IR':'en-GB')} {t('مورد','items')}</span></header><div className="request-list-scroll">{visible.map(r=><button className={'request-preview'+(selected?.id===r.id?' active':'')} key={r.id} onClick={()=>setActive(r.id)}><div className="request-preview-top"><span className="admin-person-initial">{r.name.slice(0,1)}</span><span><strong>{r.name}</strong><small>{r.kind==='class'?t('درخواست کلاس','Class request'):t('پیام تماس','Contact message')}</small></span><span className={'request-state state-'+r.status}>{r.status==='new'?t('جدید','New'):r.status==='reviewing'?t('پیگیری','In progress'):t('بسته','Closed')}</span></div><p>{r.teacherName||r.message.replace(/[#*_[\]]/g,'').slice(0,75)}</p><footer><bdi>#{r.id.slice(0,8).toUpperCase()}</bdi><time>{formatSiteDate(r.createdAt,lang,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</time></footer>{r.forwardedAt&&<small className="request-referral-stamp"><Send size={12}/>{r.convertedStudentId?t('به زبان‌آموز تبدیل شده','Added to roster'):t('ارجاع‌شده به معلم','Referred to teacher')}</small>}</button>)}{!visible.length&&<div className="admin-empty"><Inbox size={28}/><strong>{t('درخواستی پیدا نشد','No requests found')}</strong><span>{t('فیلترها یا عبارت جست‌وجو را تغییر دهید.','Try another filter or search.')}</span></div>}</div>{total>inquiryPageSize&&<nav className="actions booking-pagination" aria-label={t('صفحه‌بندی درخواست‌ها','Request pages')}><button className="btn compact" disabled={loading||page<=1} onClick={()=>setPage(page-1)}>{t('قبلی','Previous')}</button><span aria-current="page">{page.toLocaleString(lang==='fa'?'fa-IR':'en-GB')}</span><button className="btn compact" disabled={loading||page*inquiryPageSize>=total} onClick={()=>setPage(page+1)}>{t('بعدی','Next')}</button></nav>}</aside><div className="request-reading-panel">{selected?<InquiryDetail key={selected.id+':'+selected.version} request={selected} lang={lang} onSaved={value=>{setRequests(rows=>rows.map(r=>r.id===value.id?value:r));reload()}}/>:<div className="admin-empty"><ArrowUpRight size={30}/><strong>{t('یک درخواست انتخاب کنید','Select a request')}</strong></div>}</div></div>}</div>;
}
