'use client';
import {BlogContent} from '@/components/blog-content';

import {useCurrentTime} from '@/hooks/use-current-time';
import {RichTextEditor} from '@/components/rich-text-editor';
import {useEffectEvent,useEffect,useRef,useState} from 'react';
import {FileText,CalendarPlus,ChevronDown} from 'lucide-react';
import {ClassroomProposalFields,type ProposalTime} from './classroom-proposal-fields';
import {StudentCancelClass} from './student-cancel-class';
import {notifyClassroomUpdate} from '@/hooks/use-classroom-updates';
import {extraClassFee,extraClassRate,extraClassDurationSchema} from '@/lib/classroom-schemas';
import {shiftDay} from '@/lib/class-form';
import {classroomRequestDays} from '@/lib/classroom-conflicts';
import {Pagination,usePagination} from './pagination';
import {ViewDensity,useViewDensity} from './view-density';
import {lastClassroomResponse,classroomUpdate} from '@/lib/classroom';
import {ClassroomConflictNotice} from './classroom-conflict-notice';
import {AmountInput} from './amount-input';
import {LocalizedIntegerInput} from './number-input';
import {ClassDatePicker} from './class-date-picker';
import {ClassFormatFields,ClassTimeFields} from './class-schedule-fields';
import type {classroomData,classroomActionSchema} from '@/lib/classroom';
import type {ClassroomSettings} from '@/lib/classroom-settings';
import {formatMoney} from '@/lib/model';
import {ClassroomMaterials} from './classroom-materials';
import {displayDate} from '@/lib/date-display';
import {sessionEndTimestamp,tehranDay,proportionalFee} from '@/lib/session-policy';
import {parseTimeParts} from '@/lib/class-form';
import type {z} from 'zod';

type Data=ReturnType<typeof classroomData>&{currency:'TOMAN'|'USD';duration:number;calendar:'auto'|'persian'|'gregory';settings:ClassroomSettings};
type Action=z.infer<typeof classroomActionSchema>;
const labels={pending:'در انتظار بررسی',approved:'تأییدشده',rejected:'ردشده',cancelled:'لغوشده'};
const english={pending:'Pending',approved:'Approved',rejected:'Declined',cancelled:'Cancelled'};
const actions:Record<string,[string,string]> = {
 requested:['ثبت درخواست','Request submitted'],resubmitted:['ارسال مجدد','Request resubmitted'],
 requestEdited:['ویرایش درخواست','Request edited'],approved:['تأیید','Approved'],
 rejected:['رد درخواست','Declined'],responseEdited:['ویرایش پاسخ','Response edited'],
 proposalAccepted:['پذیرش زمان','Time accepted'],feeEdited:['ویرایش شهریه','Fee edited'],cancelled:['لغو درخواست','Cancelled'],
};

export function ClassroomTools({role,owner,student,lang='fa',onChange,trackSession=false,initialTab='requests',requestId,section,highlightId,refreshKey}:{
 role:'student'|'teacher'|'admin';owner?:string;student?:string;lang?:'fa'|'en';onChange?:()=>void;trackSession?:boolean;initialTab?:'requests'|'files';requestId?:string;section?:'requests';highlightId?:string;refreshKey?:string;
}){
 const now=useCurrentTime();
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const base='/api/classroom?'+new URLSearchParams({...(owner?{owner}:{}),...(student?{student}:{})});
 const [data,setData]=useState<Data|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [requestView,setRequestView]=useState<'pending'|'archive'>('pending');
 const [tab,setTab]=useState<'requests'|'files'>(initialTab);
 const highlightedCard=useRef<HTMLElement|null>(null);
 const [density,setDensity]=useViewDensity(role+'-requests');
 const [today]=useState(tehranDay);
 const [expanded,setExpanded]=useState('');
 const [draft,setDraft]=useState<{id:string;revision?:string;date:string;hour:string;minute:string;dh:string;dm:string;type:'online'|'in-person';note:string}|null>(null);
 const [review,setReview]=useState<{id:string;type:'approve'|'reject';value:string;revision:string;currency:Data['currency'];baseDuration:string;proposal?:ProposalTime}|null>(null);
 const [proposalReady,setProposalReady]=useState(false);
 const [removing,setRemoving]=useState('');
 const openClassroom=useEffectEvent((url:string,signal:AbortSignal)=>{
  setData(null);setError('');setDraft(null);setReview(null);
  fetch(url,{cache:'no-store',signal}).then(async response=>{
   const body=await response.json() as Data&{error?:string};if(!response.ok)throw Error(body.error||t('پرونده در دسترس نیست.','Classroom unavailable.'));
   if(!signal.aborted)setData(body);
  }).catch(e=>{if(!signal.aborted)setError(e.message)});
 });
 useEffect(()=>{
  const abort=new AbortController();
  const timer=setTimeout(()=>openClassroom(base,abort.signal),0);
  return()=>{clearTimeout(timer);abort.abort()};
 },[base]);
 useEffect(()=>{
  if(!refreshKey)return;
  const abort=new AbortController();
  fetch(base,{cache:'no-store',signal:abort.signal}).then(async response=>{
   if(response.ok){
    const next=await response.json() as Data;
    if(!abort.signal.aborted)setData(next);
   }
  }).catch(()=>{});
  return()=>abort.abort();
 },[base,refreshKey]);
 async function post(url:string,options:RequestInit){
  if(busy)return false;
  setBusy(true);setError('');
  try{
   const response=await fetch(url,{...options,method:'POST'}),body=await response.json() as Data&{error?:string};
   if(!response.ok)throw Error(body.error||t('ذخیره انجام نشد.','Could not save.'));
   setData(body);notifyClassroomUpdate();onChange?.();return true;
  }catch(e){setError((e as Error).message);return false}
  finally{setBusy(false)}
 }
 const act=(action:Action)=>post(base,{headers:{'Content-Type':'application/json'},body:JSON.stringify(action)});
 const date=(value:string)=>displayDate(value,lang,{day:'numeric',month:'long',year:'numeric'});
 function edit(item?:Data['requests'][number],proposal?:ProposalTime){
  const duration=item?.duration??data?.duration??60;
  setReview(null);
  setRequestView('pending');
  const slot=proposal??item;
  const pricing=data?.extraClassPricing;
  const type=item?.type??(pricing&&!pricing.days.some(day=>day.online!==null)?'in-person':'online');
  const availableDays=Array.from({length:8},(_,i)=>shiftDay(today,i));
  const selected=slot&&slot.date>=today?slot.date:today;
  const date=pricing&&!extraClassRate(pricing,selected,type)?availableDays.find(day=>extraClassRate(pricing,day,type))??today:selected;
  setDraft({id:item?.id??crypto.randomUUID(),revision:item?.events.at(-1)?.at,date,
   hour:slot?.time.slice(0,2)??'17',minute:slot?.time.slice(3)??'00',
   dh:String(Math.floor(duration/60)).padStart(2,'0'),dm:String(duration%60).padStart(2,'0'),
   type,note:item?.note??''});
 }
 function openReview(item:Data['requests'][number],type:'approve'|'reject'|'propose',value='',currency=data!.currency){
  const existing=lastClassroomResponse(item)?.proposal;
  if(type==='approve'&&item.status==='pending'&&item.quote){
   value=String(item.quote.rate);currency=item.quote.currency;
  }
  const proposal=type==='propose'?(existing&&existing.date>=today?existing:{date:item.date>=today?item.date:today,time:''}):undefined;
  setProposalReady(false);
  setReview({id:item.id,type:type==='propose'?'reject':type,value,currency,revision:item.events.at(-1)?.at??'',proposal,baseDuration:'60'});
 }
 const requests=data?.requests??[];
 const viewFor=(item:Data['requests'][number])=>{
  const proposed=item.status==='rejected'&&lastClassroomResponse(item)?.proposal;
  const active=item.status==='pending'||(trackSession&&(!!proposed||item.session?.status==='scheduled'));
  return active?'pending':'archive';
 };
 const unread={pending:0,archive:0};
 if(role!=='admin')for(const item of requests){
  if(classroomUpdate(item,role,item.session?.status==='cancelled'))unread[viewFor(item)]++;
 }
 const focusItem=requests.find(item=>item.id===highlightId);
 const highlightView=focusItem?viewFor(focusItem):undefined;
 const highlightKey=highlightId&&highlightView?highlightId+':'+highlightView:'';
 const [previousHighlight,setPreviousHighlight]=useState('');
 if(highlightKey!==previousHighlight){
  setPreviousHighlight(highlightKey);
  if(highlightView){setRequestView(highlightView);setExpanded(highlightId??'')}
 }
 const visibleRequests=[...requests].reverse().filter(item=>requestId?item.id===requestId:viewFor(item)===requestView);
 const unreadLabel=(count:number)=>count+' '+t('اعلان خوانده‌نشده','unread updates');
 const number=new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-US');
 const page=usePagination(visibleRequests.length,base+'|'+requestView,visibleRequests.findIndex(item=>item.id===highlightId));
 const pageRequests=visibleRequests.slice(page.start,page.end);
 const highlightedVisible=pageRequests.some(item=>item.id===highlightId);
 const pricing=data?.extraClassPricing;
 const requestedDuration=draft?parseTimeParts(draft.dh,draft.dm,5)?.total:undefined;
 const baseRate=draft?extraClassRate(pricing,draft.date,draft.type):undefined;
 const quote=draft&&extraClassDurationSchema.safeParse(requestedDuration).success?extraClassFee(pricing,draft.date,draft.type,requestedDuration!):undefined;
 const acceptsRequests=!pricing||pricing.days.some(day=>day.online!==null||day['in-person']!==null);
 useEffect(()=>{
  if(highlightedVisible)highlightedCard.current?.scrollIntoView({block:'nearest'});
 },[highlightId,highlightedVisible]);
 const learnerRequests=role==='student'&&section==='requests'&&!requestId;
 const requestButton=role==='student'&&data&&tab==='requests'&&!draft&&
  <button className="btn primary" type="button" disabled={data.paused||!data.settings.requests||!acceptsRequests} onClick={()=>edit()}>
   <CalendarPlus size={16} aria-hidden="true"/>{t('درخواست جلسهٔ جدید','Request a class')}
  </button>;
 return <section data-density={density} className={requestId?'classroom-tools classroom-review-inline':'panel classroom-tools'+(learnerRequests?' learner-extra-requests':'')}>
  {!requestId&&<div className="panel-head">
   <div><h2>{section?t('درخواست تک‌جلسه','Extra class requests'):t('درخواست کلاس و فایل‌های آموزشی','Class requests & materials')}</h2>
    {learnerRequests&&<p>{t('برای یک جلسهٔ اضافه با مدرس فعلی‌تان درخواست بدهید.','Request an extra session with your current teacher.')}</p>}
   </div>
   {learnerRequests&&requestButton}
  </div>}
  <div className={requestId?undefined:"panel-body"}>
   {!requestId&&!section&&<div className="actions classroom-tabs" role="group" aria-label={t('بخش‌های پرونده','Classroom sections')}>
    <button className="btn compact" type="button" aria-pressed={tab==='requests'} onClick={()=>setTab('requests')}><CalendarPlus size={16}/>{t('درخواست کلاس اضافه','Extra class requests')}</button>
    <button className="btn compact" type="button" aria-pressed={tab==='files'} onClick={()=>setTab('files')}><FileText size={16}/>{t('فایل‌های آموزشی','Materials')}</button>
   </div>}
   {tab==='requests'&&error&&<p className="form-error" role="alert">{error}</p>}
   {tab==='requests'&&!data&&!error&&<p role="status">{t('در حال دریافت…','Loading…')}</p>}
   {data&&tab==='requests'&&<>
    {!learnerRequests&&requestButton}
    {!data.settings.requests&&role!=='admin'&&<p className="status-help">{t('ثبت و بررسی درخواست جلسه موقتاً غیرفعال است.','New requests and reviews are temporarily disabled.')}</p>}
    {role==='student'&&!draft&&!acceptsRequests&&<p className="status-help">{t('معلم فعلاً درخواست تک‌جلسه نمی‌پذیرد.','The teacher is not accepting extra class requests right now.')}</p>}
    {draft&&<form className="classroom-request-form" onSubmit={async event=>{
     event.preventDefault();
     const time=parseTimeParts(draft.hour,draft.minute),duration=parseTimeParts(draft.dh,draft.dm,5);
     if(!time||!duration||duration.total<15||duration.total>300){setError(t('ساعت و مدت کلاس را بررسی کنید.','Check the start time and duration.'));return}
     if(pricing&&!quote)return;
     if(await act({action:'request',id:draft.id,revision:draft.revision,quote,schedule:{date:draft.date,time:String(time.hours).padStart(2,'0')+':'+String(time.minutes).padStart(2,'0'),duration:duration.total,type:draft.type,note:draft.note}}))setDraft(null);
    }}>
     <ClassFormatFields type={draft.type} lang={lang} onChange={type=>{
      const date=!pricing||extraClassRate(pricing,draft.date,type)?draft.date:
       Array.from({length:8},(_,i)=>shiftDay(today,i)).find(day=>extraClassRate(pricing,day,type))??draft.date;
      setDraft({...draft,type,date});
     }}/>
     <ClassDatePicker value={draft.date} onChange={date=>setDraft({...draft,date})} today={today} editing={false} latest={shiftDay(today,classroomRequestDays)}
      isDayAvailable={pricing?day=>!!extraClassRate(pricing,day,draft.type):undefined} calendar={data.calendar==='auto'?(lang==='fa'?'persian':'gregory'):data.calendar} lang={lang}/>
     <p className="classroom-quote">
      {quote?<>{t('هزینهٔ این تک‌جلسه','Fee for this class')} <strong>{formatMoney(quote.rate,quote.currency,lang)}</strong></>:
       baseRate?t('مدت کلاس را وارد کنید تا هزینه محاسبه شود.','Enter the duration to calculate the fee.'):
       pricing?t('این روز برای نوع کلاس انتخاب‌شده در دسترس نیست.','This date is unavailable for the selected format.'):
        t('معلم هزینهٔ این درخواست را هنگام بررسی مشخص می‌کند.','The teacher will set the fee during review.')}
     </p>
     <ClassTimeFields id="request" hour={draft.hour} minute={draft.minute} dh={draft.dh} dm={draft.dm} lang={lang}
      onStart={(hour,minute)=>setDraft({...draft,hour,minute})} onDuration={(dh,dm)=>setDraft({...draft,dh,dm})}/>
     <label className="field">{t('توضیح درخواست','Request details')}<RichTextEditor compact lang={lang} label={t("توضیح درخواست","Request details")} value={draft.note} maxLength={1200} onChange={note=>setDraft({...draft,note})}/></label>
     <div className="actions"><button type="submit" className="btn primary" disabled={busy||!data.settings.requests||!!(pricing&&!baseRate)}>{draft.revision?t('ذخیره و ارسال تغییرات','Save and send changes'):t('ارسال برای معلم','Send to teacher')}</button><button type="button" className="btn" onClick={()=>setDraft(null)}>{t('انصراف','Cancel')}</button></div>
    </form>}
    {!requestId&&<div className="actions classroom-tabs classroom-request-group" role="group" aria-label={t('وضعیت درخواست‌ها','Request status')}>
     <button type="button" className="btn compact" aria-pressed={requestView==='pending'} onClick={()=>setRequestView('pending')}>{trackSession?t('در جریان','In progress'):t('در انتظار بررسی','Pending')}{unread.pending>0&&<span className="unread-badge" aria-label={unreadLabel(unread.pending)}>{number.format(unread.pending)}</span>}</button>
     <button type="button" className="btn compact" aria-pressed={requestView==='archive'} onClick={()=>setRequestView('archive')}>{t('آرشیو درخواست‌ها','Request archive')}{unread.archive>0&&<span className="unread-badge" aria-label={unreadLabel(unread.archive)}>{number.format(unread.archive)}</span>}</button>
    </div>}
    {!requestId&&visibleRequests.length>0&&<ViewDensity value={density} onChange={setDensity} lang={lang}/>}
    {!visibleRequests.length&&!draft&&<p className={learnerRequests?'learner-empty':'small muted'}>{t('درخواستی در این بخش نیست.','No requests in this view.')}</p>}
    {pageRequests.map(item=>{
     const lastResponse=lastClassroomResponse(item);
     const latest=item.events.at(-1),accepted=latest?.action==='proposalAccepted';
     const update=role==='admin'?undefined:classroomUpdate(item,role,item.session?.status==='cancelled');
     const proposal=item.status==='rejected'?lastResponse?.proposal:undefined;
     const usableProposal=proposal&&sessionEndTimestamp({...proposal,duration:0})>(now||Infinity);
     const approvedFee=item.events.findLast(event=>event.fee)?.fee;
     const editableFee=data.editableFees[item.id];
     const canReview=role!=='student'&&(role==='admin'||data.settings.requests);
     const session=trackSession?item.session:undefined;
     const schedule=session??item;
     const status=session?.paused?t('معلق','Paused'):session?.status==='held'?t('برگزارشده','Completed'):session?.status==='cancelled'?t('لغوشده','Cancelled'):session?.status==='scheduled'?t('برنامه‌ریزی‌شده','Scheduled'):proposal?t('زمان دیگری پیشنهاد شد','New time proposed'):accepted?t('پذیرفته‌شده، منتظر تأیید معلم','Accepted, awaiting teacher confirmation'):(lang==='fa'?labels:english)[item.status];
     const compact=!requestId&&density==='list';
     const isExpanded=!compact||expanded===item.id||review?.id===item.id;
     return <article className="classroom-item" data-highlight={highlightId===item.id} key={item.id}
       ref={highlightId===item.id?highlightedCard:undefined}>
     {compact?<button type="button" className="classroom-request-summary" aria-expanded={isExpanded} aria-controls={'request-details-'+item.id}
      onClick={()=>setExpanded(isExpanded?'':item.id)}>
      <strong>{date(schedule.date)} · <bdi>{schedule.time}</bdi></strong>
      <span>{schedule.type==='online'?t('آنلاین','Online'):t('حضوری','In person')}</span>
      <span className="badge">{status}</span><ChevronDown size={16} aria-hidden="true"/>
     </button>:!requestId&&<header><strong>{date(schedule.date)} · <bdi>{schedule.time}</bdi></strong><span className="badge">{status}{item.hidden?' · '+t('پنهان','Hidden'):''}</span></header>}
     <div className="classroom-request-details" id={'request-details-'+item.id} hidden={!isExpanded}>
     {!requestId&&<><p>{schedule.duration} {t('دقیقه','minutes')} · {schedule.type==='online'?t('آنلاین','Online'):t('حضوری','In person')}</p>
     {item.note&&<BlogContent content={item.note} allowMedia={false}/>}</>}
     {update&&<div className="actions"><span className="badge request-update-badge">{t('به‌روزرسانی جدید','New update')}</span>
      <button type="button" className="btn compact" disabled={busy} onClick={()=>void act({action:'markRequestSeen',id:item.id,revision:update.revision})}>{t('خوانده شد','Mark as read')}</button></div>}
     {requestId&&accepted&&<p className="classroom-proposed-time">{t('شاگرد زمان پیشنهادی را پذیرفته است. برای ثبت کلاس تأیید نهایی کنید.','The student has accepted the proposed slot. Confirm to schedule the class.')}</p>}
     {item.conflicts&&<ClassroomConflictNotice conflicts={item.conflicts} lang={lang}/>}
     {item.quote&&item.status==='pending'&&<p className="classroom-quote">{t('هزینهٔ تک‌جلسه','Extra class fee')} <strong>{formatMoney(item.quote.rate,item.quote.currency,lang)}</strong></p>}
     {proposal&&<div className="classroom-proposed-time">
      <strong>{t('زمان پیشنهادی معلم','Teacher’s proposed time')}</strong>
      <span>{date(proposal.date)} · <bdi dir="ltr">{proposal.time}</bdi></span>
      {lastResponse?.quote&&<span>{t('هزینهٔ زمان پیشنهادی','Proposed fee')} · {formatMoney(lastResponse.quote.rate,lastResponse.quote.currency,lang)}</span>}
     </div>}
     {item.status==='rejected'&&lastResponse?.note&&<div className="status-help"><strong>{t('پاسخ معلم','Teacher response')}</strong><BlogContent content={lastResponse.note} allowMedia={false}/></div>}
     {session?<p>{t('شهریهٔ جلسه','Class fee')} · {formatMoney(session.rate,session.currency,lang)}</p>:item.status==='approved'&&approvedFee&&<p>{t('شهریهٔ تأییدشده','Approved fee')} · {formatMoney(approvedFee.rate,approvedFee.currency,lang)}</p>}
     <details><summary>{t('تاریخچه','History')}</summary><ul>{item.events.map((event,i)=><li key={i}>
      {event.proposal?t('پیشنهاد زمان','Time proposed'):actions[event.action]?t(...actions[event.action]):event.action} · {date(event.at)}
      {event.proposal&&<p>{date(event.proposal.date)} · <bdi dir="ltr">{event.proposal.time}</bdi></p>}
      {['rejected','responseEdited','cancelled'].includes(event.action)&&event.note&&<BlogContent content={event.note} allowMedia={false}/>}
      {(event.fee??event.quote)&&<p>{formatMoney((event.fee??event.quote)!.rate,(event.fee??event.quote)!.currency,lang)}</p>}
      {['requested','resubmitted','requestEdited'].includes(event.action)&&(()=>{try{const old=event.schedule??JSON.parse(event.note);return <><p>{date(old.date)} · <bdi>{old.time}</bdi> · {old.duration} {t('دقیقه','min')}</p>{old.note&&<BlogContent content={old.note} allowMedia={false}/>}</>}catch{return null}})()}
     </li>)}</ul></details>
     <div className="actions">
      {role==='student'&&!accepted&&['pending','rejected'].includes(item.status)&&<button type="button" className="btn compact" disabled={data.paused||busy||!data.settings.requests} onClick={()=>edit(item)}>{item.status==='pending'?t('ویرایش درخواست','Edit request'):t('ویرایش و ارسال دوباره','Edit and resubmit')}</button>}
      {role==='student'&&usableProposal&&latest&&<button type="button" className="btn compact primary" disabled={data.paused||busy||!data.settings.requests} onClick={()=>void act({action:'acceptProposal',id:item.id,revision:latest.at})}>{t('پذیرش زمان پیشنهادی','Accept proposed time')}</button>}
      {canReview&&item.status==='rejected'&&<button type="button" className="btn compact" disabled={busy} onClick={()=>openReview(item,proposal?'propose':'reject',lastResponse?.note??'')}>{proposal?t('ویرایش پیشنهاد','Edit proposal'):t('ویرایش پاسخ','Edit response')}</button>}
      {canReview&&editableFee&&<button type="button" className="btn compact" disabled={busy||data.paused} onClick={()=>openReview(item,'approve',String(editableFee.rate),editableFee.currency)}>{t('ویرایش شهریه','Edit fee')}</button>}
      {role==='student'&&['pending','rejected'].includes(item.status)&&<button type="button" className="btn compact" disabled={busy} onClick={()=>void act({action:'cancel',id:item.id})}>{t('لغو درخواست','Cancel request')}</button>}
      {role==='student'&&session&&<StudentCancelClass request id={item.id} session={session} lang={lang} onComplete={()=>{
       setRequestView('archive');onChange?.();
       fetch(base,{cache:'no-store'}).then(response=>response.ok?response.json() as Promise<Data>:null).then(next=>{if(next)setData(next)}).catch(()=>{});
      }}/>}
      {role!=='student'&&item.status==='pending'&&<>
       <button type="button" className="btn compact primary" disabled={busy||data.paused||!!item.conflicts?.length||(role!=='admin'&&!data.settings.requests)} onClick={()=>openReview(item,'approve')}>{item.quote?t('تأیید نهایی','Confirm class'):t('تعیین هزینه و تأیید','Set fee and approve')}</button>
       <button type="button" className="btn compact" disabled={busy||(role!=='admin'&&!data.settings.requests)} onClick={()=>openReview(item,'propose')}>{t('پیشنهاد زمان دیگر','Suggest another time')}</button>
       <button type="button" className="btn compact" disabled={busy||!canReview} onClick={()=>openReview(item,'reject')}>{t('رد با دلیل','Decline with reason')}</button>
      </>}
      {role==='admin'&&<>
       <button type="button" className="btn compact" disabled={busy} onClick={()=>void act({action:'requestVisibility',id:item.id,hidden:!item.hidden})}>{item.hidden?t('نمایش','Show'):t('پنهان‌کردن','Hide')}</button>
       <button type="button" className="btn compact" disabled={busy} onClick={()=>setRemoving(item.id)}>{t('حذف درخواست','Delete request')}</button>
      </>}
     </div>

     {removing===item.id&&<div className="actions"><button className="btn compact" type="button" disabled={busy} onClick={async()=>{if(await act({action:'removeRequest',id:item.id}))setRemoving('')}}>{t('تأیید حذف','Confirm deletion')}</button><button className="btn compact" type="button" onClick={()=>setRemoving('')}>{t('انصراف','Cancel')}</button></div>}
     {review?.id===item.id&&<form className="classroom-request-form" onSubmit={async event=>{
      event.preventDefault();
      const {revision,proposal}=review;
      if(proposal&&!proposalReady)return;
      const action=review.type==='approve'?{action:'approve' as const,id:item.id,rate:Number(review.value),baseDuration:item.status==='pending'&&!item.quote?Number(review.baseDuration):undefined,revision}:{action:'reject' as const,id:item.id,reason:review.value,revision,proposal};
      if(await act(action)){setReview(null);setRequestView('archive')}
     }}>
      {review.type==='approve'&&item.status==='pending'&&item.quote?
       <p className="classroom-quote">{t('هزینهٔ توافق‌شده','Agreed fee')} <strong>{formatMoney(item.quote.rate,item.quote.currency,lang)}</strong></p>:
       review.type==='approve'?<>
        <label className="field">{item.status==='pending'?t('مبلغ پایه','Base fee'):t('شهریهٔ جلسه','Class fee')} · {review.currency==='USD'?t('دلار آمریکا','US dollar (USD)'):t('تومان','Toman')}<AmountInput key={item.id} required showValue currency={review.currency} value={review.value} onAmountChange={value=>setReview({...review,value})}/></label>
        {item.status==='pending'&&<><label className="field">{t('مدت مبنا (دقیقه)','Base duration (minutes)')}<LocalizedIntegerInput lang={lang} min={15} max={300} required value={review.baseDuration} onValueChange={value=>setReview({...review,baseDuration:value})}/></label>
         {review.value&&extraClassDurationSchema.safeParse(Number(review.baseDuration)).success&&<p className="classroom-quote">{t('مبلغ این جلسه','Fee for this class')} <strong>{formatMoney(proportionalFee(Number(review.value),Number(review.baseDuration),item.duration,review.currency),review.currency,lang)}</strong></p>}</>}
       </>:
       <>
        {review.proposal&&<ClassroomProposalFields base={base} value={review.proposal} duration={item.duration} today={today}
         calendar={data.calendar==='auto'?(lang==='fa'?'persian':'gregory'):data.calendar} lang={lang} onValid={setProposalReady}
         onChange={proposal=>{
          setProposalReady(false);
          setReview({...review,proposal});
         }}/>}
        <label className="field">{review.proposal?t('توضیح برای شاگرد (اختیاری)','Message for the student (optional)'):t('دلیل رد درخواست','Reason for declining')}
         <RichTextEditor compact lang={lang} label={t("پاسخ معلم","Teacher response")} required={!review.proposal} maxLength={2000} value={review.value} onChange={value=>setReview({...review,value})}/>
        </label>
       </>}
      <div className="actions"><button className="btn primary" type="submit" disabled={busy||(review.type==='approve'&&!!item.conflicts?.length)||(!!review.proposal&&!proposalReady)}>{review.proposal?t('ارسال زمان پیشنهادی','Send proposed time'):t('ثبت پاسخ','Save response')}</button><button className="btn" type="button" onClick={()=>setReview(null)}>{t('انصراف','Cancel')}</button></div>
     </form>}
    </div></article>})}
    {!requestId&&<Pagination value={page} lang={lang}/>}
   </>}
   {tab==='files'&&<ClassroomMaterials role={role} owner={owner} student={student} lang={lang} onChange={onChange}/>}
  </div>
 </section>;
}
