'use client';
import {SessionNotebook} from './session-notebook';
import {FeeBreakdown} from './fee-breakdown';
import {sessionNotes,withSessionNotes} from '@/lib/session-notes';
import {useEffect,useMemo,useRef,useState} from 'react';
import {CalendarDays,Clock,Video,MapPin,Wallet,NotebookPen,Check,Trash2,RotateCcw,UserRound,Pause,Play} from 'lucide-react';
import {useSiteText} from './site-copy-provider';
import {TimeSegments} from './time-segments';
import {ClassDatePicker} from './class-date-picker';
import {AlertDialog,AlertDialogContent,AlertDialogHeader,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogCancel,AlertDialogAction} from './ui/alert-dialog';
import {validateWorkspace,sessionSchema,formatMoney,type Workspace,type Session,type Student} from '@/lib/model';
import {pricingFor,proportionalFee,changeSessionStatus,type SessionPricing} from '@/lib/session-policy';
import {classDraftKey,parseTimeParts,shiftDay,validClassDate} from '@/lib/class-form';
import {maxCourseDays,recurringSessions,weeklyClassDates,type ClassRecurrence} from '@/lib/class-recurrence';
import {courseEditTargets,editCourse} from '@/lib/class-course-edit';
import {displayDate} from '@/lib/date-display';
type Props={session?:Session;student?:Student;w:Workspace;today:string;defaultDate:string;busy:boolean;lang:'fa'|'en';calendar:'persian'|'gregory';ownerId:string;onSave:(sessions:Session[],recurring:boolean)=>Promise<boolean>;onCancel:()=>void;onDelete:()=>Promise<boolean>};
export function ClassSessionForm({session,student,w,today,defaultDate,busy,lang,calendar,ownerId,onSave,onCancel,onDelete}:Props){
 const t=useSiteText(lang),chosen=student??w.students.find(x=>x.id===session?.studentId)??w.students.find(x=>!x.suspended);
 const initial=useRef<Session|null>(null);if(!initial.current)initial.current=session??{id:crypto.randomUUID(),studentId:chosen?.id??'',date:defaultDate,time:'09:00',duration:chosen?.duration??60,type:'online',status:'scheduled',cancelReason:'student',charge:false,note:'',rate:chosen?.rate??0,currency:chosen?.currency??'TOMAN',paid:false,paidAt:''};
 const original=JSON.stringify(session??'new'),key=classDraftKey(ownerId,session?.id,student?.id,defaultDate);
 const [s,setS]=useState<Session>(initial.current),[pricing,setPricing]=useState<SessionPricing>(()=>chosen?pricingFor(session,chosen):{baseRate:0,baseDuration:60,currency:'TOMAN'});
 const [hour,setHour]=useState(initial.current.time.slice(0,2)),[minute,setMinute]=useState(initial.current.time.slice(3)),[dh,setDh]=useState(String(Math.floor(initial.current.duration/60)).padStart(2,'0')),[dm,setDm]=useState(String(initial.current.duration%60).padStart(2,'0'));
 const [noteDraft,setNoteDraft]=useState('');
 const [recurring,setRecurring]=useState(false);
 const [scope,setScope]=useState<'one'|'course'>('one');
 const courseCount=session?.seriesId&&!session.paid?courseEditTargets(w.sessions,session,today).length:0;
 const studentPaused=Boolean(w.students.find(person=>person.id===s.studentId)?.suspended);
 const [repeat,setRepeat]=useState<ClassRecurrence>(()=>({endDate:shiftDay(defaultDate,27),weekdays:[]}));
 const dates=useMemo(()=>recurring?weeklyClassDates(s.date,repeat):[],[recurring,s.date,repeat]);
 const weekdays=lang==='fa'?['یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه','شنبه']:['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
 const localNumber=(value:number)=>value.toLocaleString(lang==='fa'?'fa-IR':'en-GB');
 const dateLabel=(date:string)=>displayDate(date,lang,{calendar,timeZone:'UTC',day:'numeric',month:'long',year:'numeric'});
 function changeStart(date:string){
  setS(current=>({...current,date}));
  setRepeat(current=>current.endDate<date||current.endDate>shiftDay(date,maxCourseDays-1)
   ?{...current,endDate:shiftDay(date,27)}:current);
 }
 function changeMode(value:boolean){
  if(value&&!repeat.weekdays.length)setRepeat(current=>({...current,weekdays:[new Date(s.date+'T12:00:00Z').getUTCDay()]}));
  setRecurring(value);
  setError('');
 }
 function toggleWeekday(day:number){
  setRepeat(current=>({...current,weekdays:current.weekdays.includes(day)
   ?current.weekdays.filter(value=>value!==day):[...current.weekdays,day]}));
 }
 const [error,setError]=useState(''),[remove,setRemove]=useState(false),[restored,setRestored]=useState(false),[draftSaved,setDraftSaved]=useState(false);const finished=useRef(false),hydrated=useRef(false);
 const snapshot=useRef({s,pricing,hour,minute,dh,dm,noteDraft,recurring,repeat,scope});snapshot.current={s,pricing,hour,minute,dh,dm,noteDraft,recurring,repeat,scope};
 function persist(show=false){if(finished.current||!ownerId)return;try{sessionStorage.setItem(key,JSON.stringify({...snapshot.current,original}));if(show)setDraftSaved(true)}catch{if(show)setDraftSaved(false)}}
 useEffect(()=>{try{const value=JSON.parse(sessionStorage.getItem(key)??'null');if(value?.original===original){const saved=sessionSchema.safeParse(value.s),base=sessionSchema.shape.pricing.safeParse(value.pricing);if(saved.success&&base.success&&base.data&&validClassDate(saved.data.date)&&(session||saved.data.date>=today)&&w.students.some(x=>x.id===saved.data.studentId)){setS(saved.data);setPricing(base.data);if(typeof value.noteDraft==='string')setNoteDraft(value.noteDraft.slice(0,4000));for(const [name,setter] of [['hour',setHour],['minute',setMinute],['dh',setDh],['dm',setDm]] as const)if(typeof value[name]==='string'&&/^\d{0,2}$/.test(value[name]))setter(value[name]);if(!session&&value.recurring===true&&validClassDate(value.repeat?.endDate??'')&&Array.isArray(value.repeat?.weekdays)){
  setRecurring(true);
  setRepeat({endDate:value.repeat.endDate,weekdays:value.repeat.weekdays.filter((day:unknown)=>typeof day==='number'&&Number.isInteger(day)&&day>=0&&day<=6)});
 }if(session?.seriesId&&value.scope==='course')setScope('course');setRestored(true)}}}catch{}hydrated.current=true;return()=>persist(false)},[key]);
 useEffect(()=>{if(!hydrated.current)return;const timer=setTimeout(()=>persist(true),400);return()=>clearTimeout(timer)},[s,pricing,hour,minute,dh,dm,noteDraft,recurring,repeat,scope,key]);
 const duration=parseTimeParts(dh,dm,5),validDuration=duration&&duration.total>=15&&duration.total<=300?duration.total:null,fee=validDuration?proportionalFee(pricing.baseRate,pricing.baseDuration,validDuration,pricing.currency):null;
 function reset(){finished.current=false;sessionStorage.removeItem(key);const value=initial.current!;setS({...value});setPricing(chosen?pricingFor(session,chosen):pricing);setHour(value.time.slice(0,2));setMinute(value.time.slice(3));setDh(String(Math.floor(value.duration/60)).padStart(2,'0'));setDm(String(value.duration%60).padStart(2,'0'));setRestored(false);setNoteDraft('');setRecurring(false);setScope('one');setRepeat({endDate:shiftDay(defaultDate,27),weekdays:[]});setError('')}
 async function save(e:React.FormEvent){e.preventDefault();if(busy)return;setError('');const start=parseTimeParts(hour,minute);if(!start){setError(t('ساعت شروع بین ۰۰:۰۰ تا ۲۳:۵۹ باشد.','Start time must be between 00:00 and 23:59.'));return}if(!validDuration){setError(t('مدت کلاس بین ۱۵ دقیقه و ۵ ساعت باشد.','Class duration must be between 15 minutes and 5 hours.'));return}if(!session&&s.date<today){setError(t('کلاس جدید باید برای امروز یا آینده باشد.','New classes must be today or later.'));return}if(!w.students.some(x=>x.id===s.studentId)){setError(t('یک زبان‌آموز انتخاب کنید.','Choose a student.'));return}
 const newNote=noteDraft.trim()?{id:crypto.randomUUID(),text:noteDraft.trim(),createdAt:new Date().toISOString(),status:s.status}:undefined;
 const withNotes=newNote?withSessionNotes(s,[...sessionNotes(s),newNote]):s;
 const next:Session={...withNotes,time:String(start.hours).padStart(2,'0')+':'+String(start.minutes).padStart(2,'0'),duration:validDuration,rate:session?.paid?s.rate:fee!,currency:pricing.currency,pricing:session?.paid?s.pricing:pricing,charge:s.status==='cancelled'&&s.cancelReason==='teacher'?false:s.charge};
 if(recurring&&!dates.length){setError(t('روزهای هفته و بازه‌ای با حداقل یک جلسه انتخاب کنید. طول دوره حداکثر یک سال است.','Choose weekdays and a date range with at least one class. The course can span up to one year.'));return}
 let batch: Session[];
 try{
  batch=session&&scope==='course'&&courseCount?editCourse(w,session,next,today,newNote):
   recurring?recurringSessions(next,dates):[next];
  const changed=new Map(batch.map(item=>[item.id,item]));
  validateWorkspace({...w,sessions:session?w.sessions.map(item=>changed.get(item.id)??item):[...w.sessions,...batch]},w);
 }catch(error){setError((error as Error).message);return}
 persist();if(await onSave(batch,recurring)){finished.current=true;sessionStorage.removeItem(key)}else setError(t('ذخیره انجام نشد؛ پیش‌نویس شما حفظ شده است.','Could not save. Your draft is preserved.'));
 }
 return <><form className="class-booking-form" onSubmit={e=>void save(e)}><div className="class-draft-strip"><span>{restored?t('پیش‌نویس قبلی بازیابی شد.','Your previous draft was restored.'):draftSaved?t('پیش‌نویس در این برگهٔ مرورگر حفظ می‌شود.','Draft preserved in this browser tab.'):t('با کلیک بیرون، اطلاعات فرم پاک نمی‌شود.','Clicking outside keeps your form intact.')}</span><button type="button" onClick={reset} disabled={busy}><RotateCcw size={13}/>{t('شروع دوباره','Start over')}</button></div>
 {session?.paid&&<p className="status-help">{t('اطلاعات مالی این جلسه تسویه‌شده قفل است؛ یادداشت قابل ویرایش است.','Payment details are locked; notes remain editable.')}</p>}
 <fieldset className="class-booking-fields" disabled={busy||!!session?.paid}><section className="class-form-section class-people"><header><span className="class-section-icon"><UserRound size={20}/></span><div><small>01</small><h3>{t('زبان‌آموز و نوع کلاس','Student & class format')}</h3></div></header><label className="field"><span>{t('زبان‌آموز','Student')}</span><select required value={s.studentId} onChange={e=>{const value=w.students.find(x=>x.id===e.target.value);if(!value)return;setS({...s,studentId:value.id,rate:value.rate,currency:value.currency,duration:value.duration});setPricing({baseRate:value.rate,baseDuration:value.duration,currency:value.currency});setDh(String(Math.floor(value.duration/60)).padStart(2,'0'));setDm(String(value.duration%60).padStart(2,'0'))}}>{w.students.filter(x=>!x.suspended||x.id===session?.studentId).map(x=><option key={x.id} value={x.id}>{x.name}{x.suspended?' · '+t('معلق','Paused'):''}</option>)}</select></label><div className="class-mode-cards" role="group" aria-label={t('نوع کلاس','Class format')}>{(['online','in-person'] as const).map(type=><button type="button" aria-pressed={s.type===type} key={type} onClick={()=>setS({...s,type})}>{type==='online'?<Video size={19}/>:<MapPin size={19}/>}<span>{type==='online'?t('آنلاین','Online'):t('حضوری','In person')}</span><Check size={15}/></button>)}</div>
 {session&&<label className="field"><span>{t('وضعیت جلسه','Class status')}</span><select value={s.status} onChange={e=>setS(changeSessionStatus(s,e.target.value as Session['status']))}><option value="scheduled">{t('برنامه‌ریزی‌شده','Scheduled')}</option><option value="held">{t('برگزارشده','Completed')}</option><option value="cancelled">{t('لغوشده / برگزارنشده','Cancelled / not held')}</option></select></label>}

 {session&&s.status==='scheduled'&&<div className="class-pause-control">
  <div><strong>{t('وضعیت برگزاری','Class availability')}</strong><p>{studentPaused?t('به‌دلیل تعلیق زبان‌آموز، برگزاری این جلسه متوقف است.','This class is paused while the student is paused.'):s.suspended?t('این جلسه موقتاً از برنامهٔ فعال خارج شده است.','This class is temporarily out of the active schedule.'):t('می‌توانید جلسه را موقتاً از برنامهٔ فعال خارج کنید.','You can temporarily pause this class.')}</p></div>
  <button type="button" className={'btn compact pause-action '+(s.suspended?'resume':'')} onClick={()=>setS(current=>({...current,suspended:current.suspended?undefined:true}))}>
   {s.suspended?<Play size={16}/>:<Pause size={16}/>}
   {s.suspended?t('فعال‌کردن جلسه','Resume class'):t('تعلیق جلسه','Pause class')}
  </button>
 </div>}
 {s.status==='cancelled'&&<div className="class-cancellation"><label className="field"><span>{t('دلیل لغو','Cancellation reason')}</span><select value={s.cancelReason} onChange={e=>setS({...s,cancelReason:e.target.value as Session['cancelReason'],charge:e.target.value==='teacher'?false:s.charge})}><option value="teacher">{t('لغو از طرف معلم','Teacher cancelled')}</option><option value="student">{t('لغو از طرف زبان‌آموز','Student cancelled')}</option><option value="no-show">{t('غیبت زبان‌آموز','Student did not attend')}</option></select></label>{s.cancelReason!=='teacher'?<label className="checkbox-line"><input type="checkbox" checked={s.charge} onChange={e=>setS({...s,charge:e.target.checked})}/>{t('شهریه محاسبه شود','Charge for this class')}</label>:<small>{t('لغو از طرف معلم بدون شهریه است.','Teacher cancellations have no fee.')}</small>}</div>}</section>
 <section className="class-form-section class-when"><header><span className="class-section-icon"><CalendarDays size={20}/></span><div><small>02</small><h3>{t('روز و زمان برگزاری','Class date & time')}</h3></div></header>
 {!session&&<div className="class-mode-cards" role="group" aria-label={t('نوع برنامه‌ریزی','Schedule type')}>
  <button type="button" aria-pressed={!recurring} onClick={()=>changeMode(false)}><span>{t('تک‌جلسه','Single class')}</span><Check size={15}/></button>
  <button type="button" aria-pressed={recurring} onClick={()=>changeMode(true)}><span>{t('دورهٔ هفتگی','Weekly course')}</span><Check size={15}/></button>
 </div>}
 {session?.seriesId&&<p className="class-input-help">{t('این جلسه بخشی از یک دورهٔ هفتگی است.','This class is part of a weekly course.')}</p>}
 {recurring&&<h4 className="class-recurrence-label">{t('شروع بازه','Start date')}</h4>}
 <ClassDatePicker value={s.date} onChange={changeStart} today={today} editing={!!session} calendar={calendar} lang={lang}/>
 {recurring&&<>
  <details className="class-course-end">
   <summary><strong>{t('پایان بازه','End date')}</strong><span>{dateLabel(repeat.endDate)}</span></summary>
   <ClassDatePicker value={repeat.endDate} onChange={endDate=>setRepeat(current=>({...current,endDate}))} today={s.date} editing={false} calendar={calendar} lang={lang} latest={shiftDay(s.date,maxCourseDays-1)}/>
  </details>
  <fieldset className="class-weekdays">
   <legend>{t('روزهای برگزاری در هر هفته','Weekly class days')}</legend>
   <div>{[6,0,1,2,3,4,5].map(day=><label key={day}>
    <input type="checkbox" checked={repeat.weekdays.includes(day)} onChange={()=>toggleWeekday(day)}/><span>{weekdays[day]}</span>
   </label>)}</div>
  </fieldset>
  <div className="class-course-summary" role="status">
   {dates.length?<><strong>{localNumber(dates.length)} {t('جلسه','classes')}</strong><span>{dateLabel(dates[0])} — {dateLabel(dates[dates.length-1])}</span></>:<span>{t('در بازهٔ انتخابی جلسه‌ای نیست. روزهای هفته یا تاریخ‌ها را تغییر دهید.','No classes fall within this range. Adjust the dates or weekdays.')}</span>}
  </div>
 </>}
 <div className="class-time-grid"><div><h4><Clock size={15}/>{t('ساعت شروع','Start time')}</h4><TimeSegments id="session-start" hours={hour} minutes={minute} onChange={(h,m)=>{setHour(h);setMinute(m)}} label={t('ساعت شروع','Start time')} lang={lang}/></div><div><h4><Clock size={15}/>{t('مدت کلاس','Class duration')}</h4><TimeSegments id="session-duration" hours={dh} minutes={dm} onChange={(h,m)=>{setDh(h);setDm(m)}} label={t('مدت کلاس','Class duration')} lang={lang} maxHours={5}/></div></div><p className="class-input-help">{t('پس از دو رقم ساعت، ورود به دقیقه می‌رود؛ نمونهٔ مدت: ۰۱:۳۰ برای ۹۰ دقیقه.','After two hour digits, focus moves to minutes. Duration example: 01:30 means 90 minutes.')}</p></section></fieldset>
 <section className="class-fee-preview" aria-live="polite"><span className="class-section-icon"><Wallet size={21}/></span><div><small>{recurring?t('شهریهٔ هر جلسه','Fee per class'):t('مبلغ این جلسه','Fee for this class')}</small><strong>{fee===null?'—':formatMoney(session?.paid?s.rate:fee,pricing.currency,lang)}</strong><p>{t('نرخ پایه: ','Base rate: ')}{formatMoney(pricing.baseRate,pricing.currency,lang)} / {pricing.baseDuration} {t('دقیقه','minutes')}</p></div><span className="class-duration-pill">{validDuration??'—'} {t('دقیقه','min')}</span></section>
 <FeeBreakdown session={{...s,rate:fee??s.rate,duration:validDuration??s.duration,pricing,commissionPercent:session?.paid?session.commissionPercent:(w.students.find(x=>x.id===s.studentId)?.commissionPercent??0)}} lang={lang}/><section className="class-form-section class-notes"><header><span className="class-section-icon"><NotebookPen size={20}/></span><div><small>03</small><h3>{recurring?t('یادداشت اولیهٔ همهٔ جلسات','Initial note for each class'):t('یادداشت و برنامهٔ جلسه','Class notes & plan')}</h3></div></header><SessionNotebook session={s} onChange={setS} lang={lang} disabled={busy} draft={noteDraft} onDraft={setNoteDraft}/></section>
 {courseCount>0&&<fieldset className="course-edit-scope" disabled={busy}>
  <legend>{t('تغییرات کجا اعمال شود؟','Apply changes to')}</legend>
  <label><input type="radio" name="course-scope" checked={scope==='one'} onChange={()=>setScope('one')}/>{t('فقط همین جلسه','This class only')}</label>
  <label><input type="radio" name="course-scope" checked={scope==='course'} onChange={()=>setScope('course')}/>{t('همهٔ جلسات برنامه‌ریزی‌شدهٔ دوره','All upcoming scheduled classes')} · {localNumber(courseCount+1)}</label>
  {scope==='course'&&<p>{t('تغییر تاریخ، جلسه‌های دوره را به همان تعداد روز جابه‌جا می‌کند. یادداشت تازه به همه اضافه می‌شود و تغییر یادداشت‌های قبلی فقط برای همین جلسه است.','A date change moves the course classes by the same number of days. New notes are added to each class. Edits to existing notes stay on this class.')}</p>}
 </fieldset>}
 {error&&<p className="form-error" role="alert">{error}</p>}<footer className="class-form-footer"><div>{session&&!session.paid&&<button className="class-delete-button" type="button" disabled={busy} onClick={()=>setRemove(true)}><Trash2 size={15}/>{t('حذف جلسه','Delete class')}</button>}</div><div className="actions"><button className="btn" type="button" disabled={busy} onClick={()=>{persist();onCancel()}} data-action="neutral">{t('بستن و حفظ پیش‌نویس','Close & keep draft')}</button><button className="btn primary" disabled={busy} data-action="save"><Check size={16}/>{busy?t('در حال ذخیره…','Saving…'):recurring?t('ثبت دوره','Save course'):t('ذخیرهٔ کلاس','Save class')}</button></div></footer></form>
 <AlertDialog open={remove} onOpenChange={setRemove}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t('این کلاس حذف شود؟','Delete this class?')}</AlertDialogTitle><AlertDialogDescription>{t('برای حفظ سابقه، می‌توانید به‌جای حذف، وضعیت را لغوشده قرار دهید.','To keep the class history, you can mark it cancelled instead.')}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t('انصراف','Cancel')}</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={async e=>{e.preventDefault();if(await onDelete()){finished.current=true;sessionStorage.removeItem(key)}}}>{t('حذف جلسه','Delete class')}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></>;
}
