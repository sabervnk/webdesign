'use client';
import {useEffect,useState} from 'react';
import {Download,FileText,Image,Music,Video,Upload,CalendarPlus} from 'lucide-react';
import {ClassDatePicker} from './class-date-picker';
import {TimeSegments} from './time-segments';
import type {classroomData,classroomActionSchema} from '@/lib/classroom';
import {maxClassFileBytes} from '@/lib/classroom-file';
import {displayDate} from '@/lib/date-display';
import {tehranDay} from '@/lib/session-policy';
import {parseTimeParts} from '@/lib/class-form';
import type {z} from 'zod';

type Data=ReturnType<typeof classroomData>&{currency?:'TOMAN'|'USD'};
type Action=z.infer<typeof classroomActionSchema>;
const labels={pending:'در انتظار بررسی',approved:'تأییدشده',rejected:'ردشده',cancelled:'لغوشده'};
const english={pending:'Pending',approved:'Approved',rejected:'Declined',cancelled:'Cancelled'};
const actions={requested:'ثبت درخواست',resubmitted:'ارسال مجدد',approved:'تأیید',rejected:'رد درخواست',cancelled:'لغو درخواست'} as const;

export function ClassroomTools({role,owner,student,lang='fa',onChange}:{
 role:'student'|'teacher'|'admin';owner?:string;student?:string;lang?:'fa'|'en';onChange?:()=>void;
}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const base='/api/classroom?'+new URLSearchParams({...(owner?{owner}:{}),...(student?{student}:{})});
 const [data,setData]=useState<Data|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [tab,setTab]=useState<'requests'|'files'>('requests');
 const [today]=useState(tehranDay);
 const [draft,setDraft]=useState<{id:string;date:string;hour:string;minute:string;dh:string;dm:string;type:'online'|'in-person';note:string}|null>(null);
 const [review,setReview]=useState<{id:string;type:'approve'|'reject';value:string}|null>(null);
 const [playing,setPlaying]=useState('');
 const [removing,setRemoving]=useState('');
 useEffect(()=>{
  let active=true;setData(null);setError('');setDraft(null);setReview(null);
  fetch(base,{cache:'no-store'}).then(async response=>{
   const body=await response.json();if(!response.ok)throw Error(body.error||t('پرونده در دسترس نیست.','Classroom unavailable.'));
   if(active)setData(body);
  }).catch(e=>{if(active)setError(e.message)});
  return()=>{active=false};
 },[base]);
 async function post(url:string,options:RequestInit){
  if(busy)return false;
  setBusy(true);setError('');
  try{
   const response=await fetch(url,{...options,method:'POST'}),body=await response.json();
   if(!response.ok)throw Error(body.error||t('ذخیره انجام نشد.','Could not save.'));
   setData(body);onChange?.();return true;
  }catch(e){setError((e as Error).message);return false}
  finally{setBusy(false)}
 }
 async function download(url:string,name:string){
  if(busy)return;
  setBusy(true);setError('');
  try{
   const response=await fetch(url+'&download=1',{cache:'no-store'});
   if(!response.ok)throw Error(t('دریافت فایل انجام نشد.','Could not download the file.'));
   const href=URL.createObjectURL(await response.blob()),link=document.createElement('a');
   link.href=href;link.download=name;
   document.body.append(link);link.click();link.remove();
   window.setTimeout(()=>URL.revokeObjectURL(href),30000);
  }catch(error){setError((error as Error).message)}finally{setBusy(false)}
 }
 const act=(action:Action)=>post(base,{headers:{'Content-Type':'application/json'},body:JSON.stringify(action)});
 const date=(value:string)=>displayDate(value,lang,{day:'numeric',month:'long',year:'numeric'});
 function edit(item?:Data['requests'][number]){
  const duration=item?.duration??60;
  setDraft({id:item?.id??crypto.randomUUID(),date:item&&item.date>=today?item.date:today,
   hour:item?.time.slice(0,2)??'17',minute:item?.time.slice(3)??'00',
   dh:String(Math.floor(duration/60)).padStart(2,'0'),dm:String(duration%60).padStart(2,'0'),
   type:item?.type??'online',note:item?.note??''});
 }
 return <section className="panel classroom-tools">
  <div className="panel-head"><h2>{t('درخواست کلاس و فایل‌های آموزشی','Class requests & materials')}</h2></div>
  <div className="panel-body">
   <div className="actions classroom-tabs" role="group" aria-label={t('بخش‌های پرونده','Classroom sections')}>
    <button className="btn compact" type="button" aria-pressed={tab==='requests'} onClick={()=>setTab('requests')}><CalendarPlus size={16}/>{t('درخواست کلاس اضافه','Extra class requests')}</button>
    <button className="btn compact" type="button" aria-pressed={tab==='files'} onClick={()=>setTab('files')}><FileText size={16}/>{t('فایل‌های آموزشی','Materials')}</button>
   </div>
   {error&&<p className="form-error" role="alert">{error}</p>}
   {!data&&!error&&<p role="status">{t('در حال دریافت…','Loading…')}</p>}
   {data&&tab==='requests'&&<>
    {role==='student'&&!draft&&<button className="btn primary" type="button" disabled={data.paused} onClick={()=>edit()}><CalendarPlus size={16}/>{t('درخواست جلسهٔ جدید','Request a class')}</button>}
    {draft&&<form className="classroom-request-form" onSubmit={async event=>{
     event.preventDefault();
     const time=parseTimeParts(draft.hour,draft.minute),duration=parseTimeParts(draft.dh,draft.dm,5);
     if(!time||!duration||duration.total<15||duration.total>300){setError(t('ساعت و مدت کلاس را بررسی کنید.','Check the start time and duration.'));return}
     if(await act({action:'request',id:draft.id,schedule:{date:draft.date,time:String(time.hours).padStart(2,'0')+':'+String(time.minutes).padStart(2,'0'),duration:duration.total,type:draft.type,note:draft.note}}))setDraft(null);
    }}>
     <ClassDatePicker value={draft.date} onChange={date=>setDraft({...draft,date})} today={today} editing={false} calendar={lang==='fa'?'persian':'gregory'} lang={lang}/>
     <div className="class-time-grid">
      <TimeSegments id="request-start" hours={draft.hour} minutes={draft.minute} lang={lang} label={t('ساعت شروع','Start time')} onChange={(hour,minute)=>setDraft(previous=>previous&&({...previous,hour,minute}))}/>
      <TimeSegments id="request-duration" hours={draft.dh} minutes={draft.dm} maxHours={5} lang={lang} label={t('مدت جلسه','Duration')} onChange={(dh,dm)=>setDraft(previous=>previous&&({...previous,dh,dm}))}/>
     </div>
     <label className="field">{t('نوع کلاس','Class format')}<select value={draft.type} onChange={event=>setDraft({...draft,type:event.target.value==='online'?'online':'in-person'})}><option value="online">{t('آنلاین','Online')}</option><option value="in-person">{t('حضوری','In person')}</option></select></label>
     <label className="field">{t('توضیح درخواست','Request details')}<textarea value={draft.note} maxLength={1200} onChange={event=>setDraft({...draft,note:event.target.value})}/></label>
     <div className="actions"><button type="submit" className="btn primary" disabled={busy}>{t('ارسال برای معلم','Send to teacher')}</button><button type="button" className="btn" onClick={()=>setDraft(null)}>{t('انصراف','Cancel')}</button></div>
    </form>}
    <h3 className="classroom-heading">{t('آرشیو درخواست‌ها','Request archive')}</h3>
    {!data.requests.length&&<p className="small muted">{t('درخواستی ثبت نشده است.','No requests yet.')}</p>}
    {[...data.requests].reverse().map(item=><article className="classroom-item" key={item.id}>
     <header><strong>{date(item.date)} · <bdi>{item.time}</bdi></strong><span className="badge">{(lang==='fa'?labels:english)[item.status]}{item.hidden?' · '+t('پنهان','Hidden'):''}</span></header>
     <p>{item.duration} {t('دقیقه','minutes')} · {item.type==='online'?t('آنلاین','Online'):t('حضوری','In person')}</p>
     {item.note&&<p dir="auto">{item.note}</p>}
     <details><summary>{t('تاریخچه','History')}</summary><ul>{item.events.map((event,i)=><li key={i}>
      {(lang==='fa'?actions[event.action as keyof typeof actions]:event.action)??event.action} · {date(event.at)}
      {event.action==='rejected'&&<p dir="auto">{event.note}</p>}
      {(event.action==='requested'||event.action==='resubmitted')&&(()=>{try{const old=JSON.parse(event.note);return <p>{date(old.date)} · <bdi>{old.time}</bdi> · {old.duration} {t('دقیقه','min')}</p>}catch{return null}})()}
     </li>)}</ul></details>
     <div className="actions">
      {role==='student'&&item.status==='rejected'&&<button type="button" className="btn compact" disabled={data.paused||busy} onClick={()=>edit(item)}>{t('ویرایش و ارسال دوباره','Edit and resubmit')}</button>}
      {role==='student'&&['pending','rejected'].includes(item.status)&&<button type="button" className="btn compact" disabled={busy} onClick={()=>void act({action:'cancel',id:item.id})}>{t('لغو درخواست','Cancel request')}</button>}
      {role!=='student'&&item.status==='pending'&&<>
       <button type="button" className="btn compact primary" disabled={busy||data.paused} onClick={()=>setReview({id:item.id,type:'approve',value:''})}>{t('تعیین هزینه و تأیید','Set fee and approve')}</button>
       <button type="button" className="btn compact" disabled={busy} onClick={()=>setReview({id:item.id,type:'reject',value:''})}>{t('رد با دلیل','Decline with reason')}</button>
      </>}
      {role==='admin'&&<>
       <button type="button" className="btn compact" disabled={busy} onClick={()=>void act({action:'requestVisibility',id:item.id,hidden:!item.hidden})}>{item.hidden?t('نمایش','Show'):t('پنهان‌کردن','Hide')}</button>
       <button type="button" className="btn compact" disabled={busy} onClick={()=>setRemoving(item.id)}>{t('حذف درخواست','Delete request')}</button>
      </>}
     </div>
     {removing===item.id&&<div className="actions"><button className="btn compact" type="button" disabled={busy} onClick={async()=>{if(await act({action:'removeRequest',id:item.id}))setRemoving('')}}>{t('تأیید حذف','Confirm deletion')}</button><button className="btn compact" type="button" onClick={()=>setRemoving('')}>{t('انصراف','Cancel')}</button></div>}
     {review?.id===item.id&&<form className="classroom-request-form" onSubmit={async event=>{
      event.preventDefault();
      const action=review.type==='approve'?{action:'approve' as const,id:item.id,rate:Number(review.value)}:{action:'reject' as const,id:item.id,reason:review.value};
      if(await act(action))setReview(null);
     }}>
      {review.type==='approve'?<label className="field">{t('شهریهٔ جلسه','Class fee')} · {data.currency==='USD'?t('دلار','USD'):t('تومان','Toman')}<input type="number" placeholder="0" required min={0} max={100000000} step={data.currency==='USD'?0.01:1} value={review.value} onChange={event=>setReview({...review,value:event.target.value})}/></label>:
       <label className="field">{t('دلیل رد و زمان پیشنهادی','Reason and suggested time')}<textarea required maxLength={2000} value={review.value} onChange={event=>setReview({...review,value:event.target.value})}/></label>}
      <div className="actions"><button className="btn primary" type="submit" disabled={busy}>{t('ثبت پاسخ','Save response')}</button><button className="btn" type="button" onClick={()=>setReview(null)}>{t('انصراف','Cancel')}</button></div>
     </form>}
    </article>)}
   </>}
   {data&&tab==='files'&&<>
    {role!=='student'&&<label className="classroom-upload"><Upload size={19}/><span><strong>{t('بارگذاری فایل آموزشی','Upload material')}</strong><small>{t('تصویر، PDF، صدا، ویدئو و آفیس بدون ماکرو · حداکثر ۵۰ مگابایت','Images, PDF, audio, video and macro-free Office · up to 50 MB')}</small></span><input type="file" disabled={busy} accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.mp3,.wav,.ogg,.m4a,.mp4,.webm,.docx,.xlsx,.pptx" onChange={event=>{
     const file=event.target.files?.[0];event.target.value='';
     if(!file)return;
     if(file.size>maxClassFileBytes){setError(t('حداکثر حجم ۵۰ مگابایت است.','The file limit is 50 MB.'));return}
     void post(base+'&upload=1',{headers:{'Content-Type':'application/octet-stream','X-File-Name':encodeURIComponent(file.name)},body:file});
    }}/></label>}
    {!data.files.length&&<p className="small muted">{t('فایلی بارگذاری نشده است.','No files yet.')}</p>}
    {data.files.map(file=>{
     const url=base+'&file='+encodeURIComponent(file.id);
     const kind=file.type.split('/')[0],Icon=kind==='image'?Image:kind==='audio'?Music:kind==='video'?Video:FileText;
     return <article className="classroom-item classroom-file" key={file.id}>
      <header><Icon size={20}/><strong dir="auto">{file.name}</strong><span className="badge">{(file.size/1048576).toFixed(2)} MB</span>{file.hidden&&<span className="badge">{t('پنهان','Hidden')}</span>}</header>
      <div className="actions">
       {kind!=='application'&&<button className="btn compact" type="button" aria-expanded={playing===file.id} onClick={()=>setPlaying(playing===file.id?'':file.id)}><Icon size={16}/>{kind==='image'?t('نمایش تصویر','View image'):t('پخش','Play')}</button>}
       <button className="btn compact" type="button" disabled={busy} onClick={()=>void download(url,file.name)}><Download size={16}/>{t('دانلود','Download')}</button>
       {role!=='student'&&<><button className="btn compact" type="button" disabled={busy} onClick={()=>void act({action:'fileVisibility',id:file.id,hidden:!file.hidden})}>{file.hidden?t('نمایش','Show'):t('پنهان‌کردن','Hide')}</button>
        <button className="btn compact" type="button" onClick={()=>setRemoving(file.id)}>{t('حذف فایل','Delete file')}</button></>}
      </div>
      {removing===file.id&&<div className="actions"><button className="btn compact" type="button" disabled={busy} onClick={async()=>{if(await act({action:'removeFile',id:file.id}))setRemoving('')}}>{t('تأیید حذف','Confirm deletion')}</button><button className="btn compact" type="button" onClick={()=>setRemoving('')}>{t('انصراف','Cancel')}</button></div>}
      {playing===file.id&&(kind==='image'?<img src={url} alt={file.name}/>:kind==='audio'?<audio src={url} controls preload="metadata"/>:<video src={url} controls playsInline preload="metadata"/>)}
     </article>;
    })}
   </>}
  </div>
 </section>;
}
