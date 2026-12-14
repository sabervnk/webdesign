'use client';
import {LessonWork} from './lesson-work';
import {SearchableNativeSelect} from '@/components/searchable-select';
import {SessionNotebook} from './session-notebook';
import {AmountInput} from './amount-input';
import {LocalizedIntegerInput} from './number-input';
import {extraClassDurationSchema,extraClassFeeSchema,extraClassRate} from '@/lib/classroom-schemas';
import {FeeBreakdown} from './fee-breakdown';
import {sessionNotes,withSessionNotes} from '@/lib/session-notes';
import {useLayoutEffect,useEffectEvent,useEffect,useMemo,useRef,useState} from 'react';
import {CalendarDays,Wallet,NotebookPen,Check,Trash2,RotateCcw,UserRound,Pause,Play} from 'lucide-react';
import {useSiteText} from './site-copy-provider';
import {ClassFormatFields,ClassTimeFields} from './class-schedule-fields';
import {ClassDatePicker} from './class-date-picker';
import {AlertDialog,AlertDialogContent,AlertDialogHeader,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogCancel,AlertDialogAction} from './ui/alert-dialog';
import {validateWorkspace,sessionSchema,formatMoney,type Workspace,type Session,type Student} from '@/lib/model';
import {pricingFor,proportionalFee,changeSessionStatus,type SessionPricing} from '@/lib/session-policy';
import {classDraftKey,parseTimeParts,shiftDay,validClassDate} from '@/lib/class-form';
import {recurringSessions,weeklyClassDates} from '@/lib/class-recurrence';
import {courseEditTargets,editCourse} from '@/lib/class-course-edit';
import {courseLookahead,type OpenCourse} from '@/lib/open-courses';
import {displayDate} from '@/lib/date-display';
type Props={session?:Session;student?:Student;w:Workspace;today:string;defaultDate:string;busy:boolean;lang:'fa'|'en';calendar:'persian'|'gregory';ownerId:string;availabilityEnabled?:boolean;onSave:(sessions:Session[],recurring:boolean,plan?:OpenCourse)=>Promise<boolean>;onCancel:()=>void;onDelete:()=>Promise<boolean>};
export function ClassSessionForm({session,student,w,today,defaultDate,busy,lang,calendar,ownerId,availabilityEnabled=true,onSave,onCancel,onDelete}:Props){
 const t=useSiteText(lang),chosen=student??w.students.find(x=>x.id===session?.studentId)??w.students.find(x=>!x.suspended);
 const [initial]=useState<Session>(()=>session??{id:crypto.randomUUID(),studentId:chosen?.id??'',date:defaultDate,time:'09:00',duration:chosen?.duration??60,type:'online',status:'scheduled',cancelReason:'student',charge:false,note:'',rate:chosen?.rate??0,currency:chosen?.currency??'TOMAN',paid:false,paidAt:''});
 const original=JSON.stringify(session??'new'),key=classDraftKey(ownerId,session?.id,student?.id,defaultDate);
 const [s,setS]=useState<Session>(initial),[pricing,setPricing]=useState<SessionPricing>(()=>chosen?pricingFor(session,chosen):{baseRate:0,baseDuration:60,currency:'TOMAN'});
 const [hour,setHour]=useState(initial.time.slice(0,2)),[minute,setMinute]=useState(initial.time.slice(3)),[dh,setDh]=useState(String(Math.floor(initial.duration/60)).padStart(2,'0')),[dm,setDm]=useState(String(initial.duration%60).padStart(2,'0'));
 const [pauseConfirm,setPauseConfirm]=useState(false);
 const [noteDraft,setNoteDraft]=useState('');
 const [recurring,setRecurring]=useState(false);
 const [activeStep,setActiveStep]=useState('student');
 const form=useRef<HTMLFormElement>(null);
 const [manualRate,setManualRate]=useState(''),[manualDuration,setManualDuration]=useState('60');
 const [scope,setScope]=useState<'one'|'course'>('one');
 const courseCount=session?.seriesId&&!session.paid?courseEditTargets(w.sessions,session,today).length:0;
 const studentPaused=Boolean(w.students.find(person=>person.id===s.studentId)?.suspended);
 const [repeat,setRepeat]=useState<{weekdays:number[]}>({weekdays:[]});
 const dates=useMemo(()=>recurring?weeklyClassDates(s.date,{...repeat,endDate:shiftDay(s.date,courseLookahead)}):[],[recurring,s.date,repeat]);
 const weekdays=lang==='fa'?['یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه','شنبه']:['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
 const localNumber=(value:number)=>value.toLocaleString(lang==='fa'?'fa-IR':'en-GB');
 const dateLabel=(date:string)=>displayDate(date,lang,{calendar,timeZone:'UTC',day:'numeric',month:'long',year:'numeric'});
 function changeStart(date:string){
  setS(current=>({...current,date}));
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
 const snapshot=useRef({s,pricing,hour,minute,dh,dm,noteDraft,recurring,repeat,scope,manualRate,manualDuration});useLayoutEffect(()=>{snapshot.current={s,pricing,hour,minute,dh,dm,noteDraft,recurring,repeat,scope,manualRate,manualDuration}},[s,pricing,hour,minute,dh,dm,noteDraft,recurring,repeat,scope,manualRate,manualDuration]);
 function persist(show=false,storageKey=key,baseline=original){if(finished.current||!ownerId)return;try{sessionStorage.setItem(storageKey,JSON.stringify({...snapshot.current,original:baseline}));if(show)setDraftSaved(true)}catch{if(show)setDraftSaved(false)}}
 const restore=useEffectEvent(()=>{try{const value=JSON.parse(sessionStorage.getItem(key)??'null');if(value?.original===original){const saved=sessionSchema.safeParse(value.s),base=sessionSchema.shape.pricing.safeParse(value.pricing);if(saved.success&&base.success&&base.data&&validClassDate(saved.data.date)&&(session||saved.data.date>=today)&&w.students.some(x=>x.id===saved.data.studentId)){setS(saved.data);setPricing(base.data);if(typeof value.manualRate==='string')setManualRate(value.manualRate);if(typeof value.manualDuration==='string')setManualDuration(value.manualDuration);if(typeof value.noteDraft==='string')setNoteDraft(value.noteDraft.slice(0,4000));for(const [name,setter] of [['hour',setHour],['minute',setMinute],['dh',setDh],['dm',setDm]] as const)if(typeof value[name]==='string'&&/^\d{0,2}$/.test(value[name]))setter(value[name]);if(!session&&value.recurring===true&&Array.isArray(value.repeat?.weekdays)){
  setRecurring(true);
  setRepeat({weekdays:value.repeat.weekdays.filter((day:unknown)=>typeof day==='number'&&Number.isInteger(day)&&day>=0&&day<=6)});
 }if(session?.seriesId&&value.scope==='course')setScope('course');setRestored(true)}}}catch{}hydrated.current=true});
 const storeDraft=useEffectEvent(persist);
 useEffect(()=>{
  const timer=setTimeout(restore,0);
  return()=>{clearTimeout(timer);if(hydrated.current)storeDraft(false,key,original);hydrated.current=false};
 },[key,original]);
 useEffect(()=>{if(!hydrated.current)return;const timer=setTimeout(()=>storeDraft(true),400);return()=>clearTimeout(timer)},[s,pricing,hour,minute,dh,dm,noteDraft,recurring,repeat,scope,manualRate,manualDuration,key]);
 const duration=parseTimeParts(dh,dm,5),validDuration=duration&&extraClassDurationSchema.safeParse(duration.total).success?duration.total:null;
 const single=!session&&!recurring;
 const configuredRate=single?extraClassRate(w.extraClassPricing,s.date,s.type):undefined;
 const manual=single&&!configuredRate;
 const manualBase=Number(manualDuration);
 const validManual=manualRate.length>0&&extraClassFeeSchema.safeParse({rate:Number(manualRate),currency:pricing.currency,baseDuration:manualBase}).success;
 const appliedPricing:SessionPricing=configuredRate?{source:'extra',baseRate:configuredRate.rate,baseDuration:configuredRate.baseDuration??validDuration??pricing.baseDuration,currency:configuredRate.currency}:
  manual&&validManual?{source:'extra',baseRate:Number(manualRate),baseDuration:manualBase,currency:pricing.currency}:pricing;
 const fee=validDuration&&(!manual||validManual)?proportionalFee(appliedPricing.baseRate,appliedPricing.baseDuration,validDuration,appliedPricing.currency):null;
 function reset(){finished.current=false;sessionStorage.removeItem(key);const value=initial;setS({...value});setPricing(chosen?pricingFor(session,chosen):pricing);setHour(value.time.slice(0,2));setMinute(value.time.slice(3));setDh(String(Math.floor(value.duration/60)).padStart(2,'0'));setDm(String(value.duration%60).padStart(2,'0'));setRestored(false);setManualRate('');setManualDuration('60');setNoteDraft('');setRecurring(false);setScope('one');setRepeat({weekdays:[]});setError('')}
 async function save(e:React.FormEvent){e.preventDefault();if(busy)return;setError('');const start=parseTimeParts(hour,minute);if(!start){setError(t('ساعت شروع بین ۰۰:۰۰ تا ۲۳:۵۹ باشد.','Start time must be between 00:00 and 23:59.'));return}if(!validDuration){setError(t('مدت کلاس بین ۱۵ دقیقه و ۵ ساعت باشد.','Class duration must be between 15 minutes and 5 hours.'));return}if(!session&&s.date<today){setError(t('کلاس جدید باید برای امروز یا آینده باشد.','New classes must be today or later.'));return}if(!w.students.some(x=>x.id===s.studentId)){setError(t('یک زبان‌آموز انتخاب کنید.','Choose a student.'));return}
 if(manual&&!validManual){setError(t('مبلغ و مدت مبنای تک‌جلسه را وارد کنید.','Enter the single-session fee and base duration.'));return}
 if(fee!==null&&fee>100000000){setError(t('مبلغ محاسبه‌شده از سقف مجاز بیشتر است.','The calculated fee exceeds the allowed maximum.'));return}
 const newNote=noteDraft.trim()?{id:crypto.randomUUID(),text:noteDraft.trim(),createdAt:new Date().toISOString(),status:s.status}:undefined;
 const withNotes=newNote?withSessionNotes(s,[...sessionNotes(s),newNote]):s;
 const next:Session={...withNotes,time:String(start.hours).padStart(2,'0')+':'+String(start.minutes).padStart(2,'0'),duration:validDuration,rate:session?.paid?s.rate:fee!,currency:appliedPricing.currency,pricing:session?.paid?s.pricing:appliedPricing,charge:s.status==='cancelled'&&s.cancelReason==='teacher'?false:s.charge};
 if(recurring&&!dates.length){setError(t('حداقل یک روز از هفته را انتخاب کنید.','Choose at least one weekday.'));return}
 let batch: Session[];
 try{
  batch=session&&scope==='course'&&courseCount?editCourse(w,session,next,today,newNote):
   recurring?recurringSessions(next,dates):[next];
  const changed=new Map(batch.map(item=>[item.id,item]));
  validateWorkspace({...w,sessions:session?w.sessions.map(item=>changed.get(item.id)??item):[...w.sessions,...batch]},w);
 }catch(error){setError((error as Error).message);return}
 persist();if(await onSave(batch,recurring,recurring?{id:next.id,template:next,weekdays:repeat.weekdays,generatedThrough:shiftDay(s.date,courseLookahead)}:undefined)){finished.current=true;sessionStorage.removeItem(key)}else setError(t('ذخیره انجام نشد؛ پیش‌نویس شما حفظ شده است.','Could not save. Your draft is preserved.'));
 }
 const steps=[['student',UserRound,t('زبان‌آموز','Student')],['date',CalendarDays,t('زمان و مدت','Time & duration')],['fee',Wallet,t('شهریه','Fee')],['notes',NotebookPen,t('یادداشت','Notes')]] as const;
 const stepIndex=steps.findIndex(([id])=>id===activeStep);
 function goToStep(id:string){
  setActiveStep(id);
  const section=form.current?.querySelector<HTMLElement>('[data-single-step="'+id+'"]');
  section?.focus({preventScroll:true});
  section?.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
 return <><form ref={form} className="class-booking-form" onSubmit={e=>void save(e)} onFocusCapture={event=>{
  const step=(event.target as HTMLElement).closest<HTMLElement>('[data-single-step]')?.dataset.singleStep;
  if(single&&step)setActiveStep(step);
 }}><div className="class-draft-strip"><span>{restored?t('پیش‌نویس قبلی بازیابی شد.','Your previous draft was restored.'):draftSaved?t('پیش‌نویس در این برگهٔ مرورگر حفظ می‌شود.','Draft preserved in this browser tab.'):t('با کلیک بیرون، اطلاعات فرم پاک نمی‌شود.','Clicking outside keeps your form intact.')}</span><button type="button" onClick={reset} disabled={busy}><RotateCcw size={13}/>{t('شروع دوباره','Start over')}</button></div>
 {single&&<ol className="extra-rate-steps single-class-steps" aria-label={t('مراحل تعریف تک‌جلسه','Single-session setup steps')}>
  {steps.map(([id,Icon,label],index)=><li key={id} aria-current={activeStep===id?'step':undefined} data-completed={stepIndex>index}>
   <button type="button" onClick={()=>goToStep(id)}><span className="extra-step-icon">{stepIndex>index?<Check size={17} aria-hidden="true"/>:<Icon size={17} aria-hidden="true"/>}</span>{label}</button>
  </li>)}
 </ol>}
 {session?.paid&&<p className="status-help">{t('اطلاعات مالی این جلسه تسویه‌شده قفل است؛ یادداشت قابل ویرایش است.','Payment details are locked; notes remain editable.')}</p>}
 <fieldset className="class-booking-fields" disabled={busy||!!session?.paid||!!session?.courseEnded}><section className="class-form-section class-people" data-single-step="student" tabIndex={single?-1:undefined}><header><span className="class-section-icon"><UserRound size={20}/></span><div><small>{t('۰۱','01')}</small><h3>{t('زبان‌آموز و نوع کلاس','Student & class format')}</h3></div></header><label className="field"><span>{t('زبان‌آموز','Student')}</span><SearchableNativeSelect required value={s.studentId} onChange={e=>{const value=w.students.find(x=>x.id===e.target.value);if(!value)return;setS({...s,studentId:value.id,rate:value.rate,currency:value.currency,duration:value.duration});setPricing({baseRate:value.rate,baseDuration:value.duration,currency:value.currency});setDh(String(Math.floor(value.duration/60)).padStart(2,'0'));setDm(String(value.duration%60).padStart(2,'0'))}}>{w.students.filter(x=>!x.suspended||x.id===session?.studentId).map(x=><option key={x.id} value={x.id}>{x.name}{x.suspended?' · '+t('معلق','Paused'):''}</option>)}</SearchableNativeSelect></label><ClassFormatFields type={s.type} onChange={type=>setS({...s,type})} lang={lang}/>
 {session&&<label className="field"><span>{t('وضعیت جلسه','Class status')}</span><SearchableNativeSelect value={s.status} onChange={e=>setS(changeSessionStatus(s,e.target.value as Session['status']))}><option value="scheduled">{t('برنامه‌ریزی‌شده','Scheduled')}</option><option value="held">{t('برگزارشده','Completed')}</option><option value="cancelled">{t('لغوشده / برگزارنشده','Cancelled / not held')}</option></SearchableNativeSelect></label>}

 {session&&s.status==='held'&&<LessonWork teacher lang={lang} session={session.id} online={s.type==='online'} label={t('ثبت خلاصه و تمرین پایان جلسه','Add class summary and practice')}/>}
 {s.status==='cancelled'&&<div className="class-cancellation"><label className="field"><span>{t('دلیل لغو','Cancellation reason')}</span><SearchableNativeSelect value={s.cancelReason} onChange={e=>setS({...s,cancelReason:e.target.value as Session['cancelReason'],charge:e.target.value==='teacher'?false:s.charge})}><option value="teacher">{t('لغو از طرف معلم','Teacher cancelled')}</option><option value="student">{t('لغو از طرف زبان‌آموز','Student cancelled')}</option><option value="no-show">{t('غیبت زبان‌آموز','Student did not attend')}</option></SearchableNativeSelect></label>{s.cancelReason!=='teacher'?<label className="checkbox-line"><input type="checkbox" checked={s.charge} onChange={e=>setS({...s,charge:e.target.checked})}/>{t('شهریه محاسبه شود','Charge for this class')}</label>:<small>{t('لغو از طرف معلم بدون شهریه است.','Teacher cancellations have no fee.')}</small>}</div>}</section>
 <section className="class-form-section class-when" data-single-step="date" tabIndex={single?-1:undefined}><header><span className="class-section-icon"><CalendarDays size={20}/></span><div><small>{t('۰۲','02')}</small><h3>{t('روز و زمان برگزاری','Class date & time')}</h3></div></header>
 {!session&&<div className="class-mode-cards" role="group" aria-label={t('نوع برنامه‌ریزی','Schedule type')}>
  <button type="button" aria-pressed={!recurring} onClick={()=>changeMode(false)}><span>{t('تک‌جلسه','Single class')}</span><Check size={15}/></button>
  <button type="button" aria-pressed={recurring} onClick={()=>changeMode(true)}><span>{t('دورهٔ هفتگی','Weekly course')}</span><Check size={15}/></button>
 </div>}
 {session?.seriesId&&<p className="class-input-help">{t('این جلسه بخشی از یک دورهٔ هفتگی است.','This class is part of a weekly course.')}</p>}
 {recurring&&<h4 className="class-recurrence-label">{t('تاریخ شروع دوره','Course start date')}</h4>}
 <ClassDatePicker value={s.date} onChange={changeStart} today={today} editing={!!session} calendar={calendar} lang={lang}/>
 {recurring&&<>
  <p className="class-input-help">{t('جلسه‌ها به‌صورت هفتگی ادامه دارند تا از بخش دوره‌ها روی «پایان دوره» بزنید.','Classes repeat weekly until you end the course from the courses section.')}</p>
  <fieldset className="class-weekdays">
   <legend>{t('روزهای برگزاری در هر هفته','Weekly class days')}</legend>
   <div>{[6,0,1,2,3,4,5].map(day=><label key={day}>
    <input type="checkbox" checked={repeat.weekdays.includes(day)} onChange={()=>toggleWeekday(day)}/><span>{weekdays[day]}</span>
   </label>)}</div>
  </fieldset>
  <div className="class-course-summary" role="status">
   {dates.length?<><strong>{localNumber(dates.length)} {t('جلسه','classes')}</strong><span>{dateLabel(dates[0])} — {dateLabel(dates[dates.length-1])}</span></>:<span>{t('برای ساخت دوره، روزهای هفته را انتخاب کنید.','Choose weekly class days.')}</span>}
  </div>
 </>}
 <ClassTimeFields id="session" hour={hour} minute={minute} dh={dh} dm={dm} lang={lang}
  onStart={(h,m)=>{setHour(h);setMinute(m)}} onDuration={(h,m)=>{setDh(h);setDm(m)}}/><p className="class-input-help">{t('پس از دو رقم ساعت، ورود به دقیقه می‌رود؛ نمونهٔ مدت: ۰۱:۳۰ برای ۹۰ دقیقه.','After two hour digits, focus moves to minutes. Duration example: 01:30 means 90 minutes.')}</p></section></fieldset>
 {manual&&<section className="class-form-section class-manual-pricing" data-single-step="fee" tabIndex={-1}><header><span className="class-section-icon"><Wallet size={20}/></span><div><h3>{t('تعرفهٔ دستی تک‌جلسه','Manual single-session fee')}</h3><p className="small muted">{t('برای این روز و نوع کلاس تعرفه‌ای ثبت نشده است.','There is no saved rate for this day and class format.')}</p></div></header>
  <div className="form-grid"><label className="field"><span>{t('مبلغ پایه','Base fee')}</span><AmountInput required showValue currency={pricing.currency} value={manualRate} lang={lang} onAmountChange={setManualRate}/></label>
   <label className="field"><span>{t('مدت مبنا (دقیقه)','Base duration (minutes)')}</span><LocalizedIntegerInput lang={lang} min={15} max={300} required value={manualDuration} onValueChange={setManualDuration}/></label></div>
 </section>}
 <section className="class-fee-preview" data-single-step={manual?undefined:'fee'} tabIndex={single&&!manual?-1:undefined} aria-live="polite"><span className="class-section-icon"><Wallet size={21}/></span><div><small>{recurring?t('شهریهٔ هر جلسه','Fee per class'):t('مبلغ این جلسه','Fee for this class')}</small><strong>{fee===null?'—':formatMoney(session?.paid?s.rate:fee,appliedPricing.currency,lang)}</strong><p>{t('نرخ پایه: ','Base rate: ')}{manual&&!validManual?t('مبلغ و مدت مبنا را وارد کنید.','Enter the base fee and duration.'):formatMoney(appliedPricing.baseRate,appliedPricing.currency,lang)+' / '+localNumber(appliedPricing.baseDuration)+' '+t('دقیقه','minutes')}</p></div><span className="class-duration-pill">{validDuration??'—'} {t('دقیقه','min')}</span></section>
 {fee!==null&&<FeeBreakdown session={{...s,rate:fee,currency:appliedPricing.currency,duration:validDuration??s.duration,pricing:appliedPricing,commissionPercent:session?.paid?session.commissionPercent:(w.students.find(x=>x.id===s.studentId)?.commissionPercent??0)}} lang={lang}/>}<section className="class-form-section class-notes" data-single-step="notes" tabIndex={single?-1:undefined}><header><span className="class-section-icon"><NotebookPen size={20}/></span><div><small>{t('۰۳','03')}</small><h3>{recurring?t('یادداشت اولیهٔ همهٔ جلسات','Initial note for each class'):t('یادداشت و برنامهٔ جلسه','Class notes & plan')}</h3></div></header><SessionNotebook session={s} onChange={setS} lang={lang} disabled={busy} draft={noteDraft} onDraft={setNoteDraft}/></section>
 {courseCount>0&&<fieldset className="course-edit-scope" disabled={busy}>
  <legend>{t('تغییرات کجا اعمال شود؟','Apply changes to')}</legend>
  <label><input type="radio" name="course-scope" checked={scope==='one'} onChange={()=>setScope('one')}/>{t('فقط همین جلسه','This class only')}</label>
  <label><input type="radio" name="course-scope" checked={scope==='course'} onChange={()=>setScope('course')}/>{t('همهٔ جلسات برنامه‌ریزی‌شدهٔ دوره','All upcoming scheduled classes')} · {localNumber(courseCount+1)}</label>
  {scope==='course'&&<p>{t('تغییر تاریخ، جلسه‌های دوره را به همان تعداد روز جابه‌جا می‌کند. یادداشت تازه به همه اضافه می‌شود و تغییر یادداشت‌های قبلی فقط برای همین جلسه است.','A date change moves the course classes by the same number of days. New notes are added to each class. Edits to existing notes stay on this class.')}</p>}
 </fieldset>}
 {availabilityEnabled&&session&&!session.paid&&s.status==='scheduled'&&<div className="class-pause-control classroom-danger-zone">
  <div><strong>{t('وضعیت برگزاری','Class availability')}</strong><p>{studentPaused?t('به‌دلیل تعلیق زبان‌آموز، برگزاری این جلسه متوقف است.','This class is paused while the student is paused.'):s.suspended?t('این جلسه موقتاً از برنامهٔ فعال خارج شده است.','This class is temporarily out of the active schedule.'):t('می‌توانید جلسه را موقتاً از برنامهٔ فعال خارج کنید.','You can temporarily pause this class.')}</p></div>
  <button type="button" className={'btn compact pause-action '+(s.suspended?'resume':'')} disabled={busy} onClick={()=>setPauseConfirm(true)}>
   {s.suspended?<Play size={16}/>:<Pause size={16}/>}
   {s.suspended?t('فعال‌کردن جلسه','Resume class'):t('تعلیق جلسه','Pause class')}
  </button>
 </div>}
 {error&&<p className="form-error" role="alert">{error}</p>}<footer className="class-form-footer"><div>{session&&!session.paid&&!session.sourceRequestId&&!session.courseEnded&&!w.openCourses?.some(plan=>plan.closedAt&&plan.id===session.seriesId)&&<button className="class-delete-button" type="button" disabled={busy} onClick={()=>setRemove(true)}><Trash2 size={15}/>{t('حذف جلسه','Delete class')}</button>}</div><div className="actions"><button className="btn" type="button" disabled={busy} onClick={()=>{persist();onCancel()}} data-action="neutral">{t('بستن و حفظ پیش‌نویس','Close & keep draft')}</button><button className="btn primary" disabled={busy} data-action="save"><Check size={16}/>{busy?t('در حال ذخیره…','Saving…'):recurring?t('ثبت دوره','Save course'):t('ذخیرهٔ کلاس','Save class')}</button></div></footer></form>
 <AlertDialog open={pauseConfirm} onOpenChange={setPauseConfirm}>
  <AlertDialogContent dir={lang==='fa'?'rtl':'ltr'}>
   <AlertDialogHeader>
    <AlertDialogTitle>{s.suspended?t('از فعال‌کردن جلسه مطمئنید؟','Resume this class?'):t('از تعلیق این جلسه مطمئنید؟','Pause this class?')}</AlertDialogTitle>
    <AlertDialogDescription>{t('تغییر پس از ذخیرهٔ کلاس اعمال می‌شود و سابقهٔ جلسه حفظ خواهد شد.','Save the class to apply this change and keep the class history.')}</AlertDialogDescription>
   </AlertDialogHeader>
   <AlertDialogFooter><AlertDialogCancel>{t('انصراف','Cancel')}</AlertDialogCancel>
    <AlertDialogAction type="button" onClick={()=>setS(current=>({...current,suspended:current.suspended?undefined:true}))}>{t('تأیید','Confirm')}</AlertDialogAction>
   </AlertDialogFooter>
  </AlertDialogContent>
 </AlertDialog>
 <AlertDialog open={remove} onOpenChange={setRemove}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t('این کلاس حذف شود؟','Delete this class?')}</AlertDialogTitle><AlertDialogDescription>{t('برای حفظ سابقه، می‌توانید به‌جای حذف، وضعیت را لغوشده قرار دهید.','To keep the class history, you can mark it cancelled instead.')}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t('انصراف','Cancel')}</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={async e=>{e.preventDefault();if(await onDelete()){finished.current=true;sessionStorage.removeItem(key)}}}>{t('حذف جلسه','Delete class')}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></>;
}
