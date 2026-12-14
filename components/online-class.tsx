'use client';

import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Check,Link2,Plus,UserRound,Video,X} from 'lucide-react';
import {Dialog,DialogClose,DialogContent,DialogDescription,DialogHeader,DialogTitle,DialogTrigger} from '@/components/ui/dialog';
import {normalizeMeetLink,type MeetingSettings} from '@/lib/online-class';
import './online-class.css';

type Language='fa'|'en';
type Choice='default'|'session'|'new';

async function meeting(endpoint:string,body?:{mode?:'default'|'session';url?:string|null},signal?:AbortSignal){
 const response=await fetch(endpoint,{signal,cache:'no-store',
  ...(body?{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 const result=await response.json() as MeetingSettings&{error?:string};
 if(!response.ok)throw Error(result.error);
 return result;
}

function MeetingLink({url,label}:{url:string;label:string}){
 return <a className="meet-link" href={url} target="_blank" rel="noopener noreferrer" aria-label={label}>
  <Link2 aria-hidden="true"/><bdi dir="ltr">{url.replace('https://','')}</bdi><ArrowUpRight aria-hidden="true"/>
 </a>;
}

export function OnlineClassDialog({sessionId,studentId,studentName,lang}:{sessionId?:string;studentId:string;studentName:string;lang:Language}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const isSession=Boolean(sessionId);
 const endpoint='/api/classroom/online?'+new URLSearchParams(sessionId?{session:sessionId}:{student:studentId});
 const [open,setOpen]=useState(false),[settings,setSettings]=useState<MeetingSettings|null>(null);
 const [choice,setChoice]=useState<Choice>('new'),[value,setValue]=useState(''),[dirty,setDirty]=useState(false);
 const draftDirty=useRef(false);
 const [loading,setLoading]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 useEffect(()=>{
  if(!open)return;
  const controller=new AbortController();
  meeting(endpoint,undefined,controller.signal).then(result=>{
   if(controller.signal.aborted)return;
   setSettings(result);
   if(!draftDirty.current){
    setChoice(result.url||result.defaultUrl?result.mode:'new');
    setValue(isSession?'':result.defaultUrl??'');
   }
  }).catch(()=>{
   if(!controller.signal.aborted)setError(lang==='fa'?'لینک دریافت نشد. فرم را دوباره باز کنید.':'Could not load the link. Reopen this form to retry.');
  }).finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return ()=>controller.abort();
 },[open,endpoint,isSession,lang]);
 function edited(){draftDirty.current=true;setDirty(true);setError('');setSaved(false);}
 async function save(remove=false){
  const needsInput=!isSession||choice==='new';
  const normalized=normalizeMeetLink(value);
  if(!remove&&needsInput&&!normalized){setError(t('لینک یا کد Google Meet را وارد کنید.','Enter a Google Meet link or code.'));return;}
  setSaving(true);setError('');setSaved(false);
  try{
   const body=isSession?(choice==='new'?{mode:'session' as const,url:normalized}:{mode:choice}):{url:remove?null:normalized};
   const result=await meeting(endpoint,body);
   setSettings(result);setChoice(result.url||result.defaultUrl?result.mode:'new');
   setValue(isSession?'':result.defaultUrl??'');draftDirty.current=false;setDirty(false);setSaved(true);
  }catch{setError(t('ذخیرهٔ لینک انجام نشد. دوباره تلاش کنید.','Could not save the link. Try again.'));}
  finally{setSaving(false);}
 }
 const options=[
  {id:'default' as const,Icon:UserRound,label:t('لینک ثابت شاگرد','Learner’s default link'),url:settings?.defaultUrl,empty:t('در پروندهٔ شاگرد تنظیم می‌شود.','Set this in the learner’s profile.')},
  {id:'session' as const,Icon:Link2,label:t('لینک قبلی این جلسه','Previously saved link'),url:settings?.sessionUrl,empty:t('هنوز لینکی برای این جلسه ثبت نشده.','This session has no previously saved link.')},
  {id:'new' as const,Icon:Plus,label:t('لینک جدید برای این جلسه','New link for this session'),url:null,empty:t('لینک اختصاصی همین جلسه','A link for this session only')},
 ];
 const title=isSession?t('لینک کلاس آنلاین','Online class link'):t('لینک ثابت شاگرد','Learner’s default link');
 return <Dialog open={open} onOpenChange={next=>{
  if(saving)return;
  if(next){setLoading(true);setError('');setSaved(false);}
  setOpen(next);
 }}>
  <DialogTrigger asChild><button type="button" className="btn compact meet-trigger"><Video size={16} aria-hidden="true"/>{title}</button></DialogTrigger>
  <DialogContent showCloseButton={false} className="meet-dialog" dir={lang==='fa'?'rtl':'ltr'} onInteractOutside={event=>event.preventDefault()}>
   <DialogHeader className="meet-header">
    <span className="meet-symbol"><Video aria-hidden="true"/></span>
    <div><DialogTitle>{title}</DialogTitle><DialogDescription dir="auto">{studentName} <span aria-hidden="true">·</span> Google Meet</DialogDescription></div>
    <DialogClose asChild><button type="button" className="meet-close" aria-label={t('بستن','Close')} disabled={saving}><X aria-hidden="true"/></button></DialogClose>
   </DialogHeader>
   <form onSubmit={event=>{event.preventDefault();void save();}} className="meet-form">
    {loading?<p className="meet-status" role="status">{t('در حال دریافت لینک…','Loading meeting link…')}</p>:settings&&<>
     {isSession?<fieldset className="meet-options" disabled={saving}>
      <legend>{t('لینک این جلسه را انتخاب کنید','Choose the link for this session')}</legend>
      {options.map(({id,Icon,label,url,empty})=><div key={id} className="meet-option" data-selected={choice===id}>
       <label className="meet-option-label"><Icon aria-hidden="true"/><span>{label}</span>
        <input type="radio" name="meet-choice" checked={choice===id} disabled={id==='session'&&!url} onChange={()=>{setChoice(id);edited();}}/>
       </label>
       {url?<MeetingLink url={url} label={t('باز کردن '+label+' در تب جدید','Open '+label+' in a new tab')}/>:<p>{empty}</p>}
      </div>)}
     </fieldset>:<p className="meet-hint">{t('جلسه‌های آنلاین این شاگرد از این لینک استفاده می‌کنند، مگر اینکه برای جلسه لینک جداگانه‌ای انتخاب کرده باشید.','This learner’s online sessions use this link unless you choose a separate link for a session.')}</p>}
     {!isSession&&settings.defaultUrl&&<MeetingLink url={settings.defaultUrl} label={t('باز کردن لینک ثابت در تب جدید','Open the default link in a new tab')}/>}
     {(!isSession||choice==='new')&&<label className="meet-field">
      <span>{t('لینک یا کد Google Meet','Google Meet link or code')}</span>
      <div><Link2 aria-hidden="true"/><input type="text" inputMode="url" dir="ltr" data-validation-managed aria-invalid={Boolean(error&&value.trim()&&!normalizeMeetLink(value))} value={value} disabled={saving} maxLength={2048} placeholder="https://meet.google.com/abc-defg-hij" onChange={event=>{setValue(event.target.value);edited();}} onBlur={()=>{
       if(value.trim()&&!normalizeMeetLink(value))setError(t('لینک یا کد Google Meet معتبر نیست.','Enter a valid Google Meet link or code.'));
      }}/></div>
     </label>}
    </>}
    {error&&<p className="meet-status" role="alert">{error}</p>}
    {saved&&<p className="meet-status" role="status"><Check size={16} aria-hidden="true"/>{t('تغییرات ذخیره شد.','Changes saved.')}</p>}
    <footer className="meet-actions">
     {!isSession&&settings?.defaultUrl&&<button type="button" className="btn" disabled={loading||saving} onClick={()=>void save(true)}>{t('برداشتن لینک ثابت','Remove default link')}</button>}
     <button type="submit" className="btn primary" disabled={!settings||loading||saving||!dirty}>{saving?t('در حال ذخیره…','Saving…'):(isSession?t('ذخیره برای این جلسه','Save for this session'):t('ذخیره به‌عنوان لینک ثابت','Save as default link'))}</button>
    </footer>
   </form>
  </DialogContent>
 </Dialog>;
}

export function TeacherJoinClass({session,lang}:{session:string;lang:Language}){
 const [url,setUrl]=useState<string|null>(null);
 useEffect(()=>{
  const controller=new AbortController();
  meeting('/api/classroom/online?session='+encodeURIComponent(session),undefined,controller.signal)
   .then(result=>{if(!controller.signal.aborted)setUrl(result.url)}).catch(()=>{});
  return ()=>controller.abort();
 },[session]);
 return url?<a className="btn primary" target="_blank" rel="noopener noreferrer" href={url}><Video size={16}/>{lang==='fa'?'شروع کلاس':'Start class'}</a>:null;
}

export function LearnerOnlineClass({url,lang}:{url:string|null;lang:Language}){
 if(!url)return <p className="meet-learner-empty">{lang==='fa'?'معلم هنوز لینک این جلسه را ثبت نکرده است.':'Your teacher has not added a link for this session yet.'}</p>;
 return <div className="meet-learner">
  <span><Video aria-hidden="true"/>{lang==='fa'?'ورود به کلاس آنلاین':'Join online class'}</span>
  <MeetingLink url={url} label={lang==='fa'?'ورود به کلاس در تب جدید':'Join class in a new tab'}/>
 </div>;
}
