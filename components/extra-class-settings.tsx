'use client';

import {useEffect,useRef,useState} from 'react';
import {CalendarDays, CalendarPlus, Check, ChevronLeft, ChevronRight, Clock3, MapPin, Pencil, Trash2, Video, Wallet} from 'lucide-react';
import {AmountInput} from './amount-input';
import {LocalizedIntegerInput} from './number-input';
import {extraClassDays,extraClassFeeSchema,type ExtraClassDay,type ExtraClassFee,type ExtraClassPricing} from '@/lib/classroom-schemas';
import {proportionalFee} from '@/lib/session-policy';
import {formatMoney,type Currency} from '@/lib/model';
import {useSiteText} from './site-copy-provider';

const weekdays=[
 ['یکشنبه','Sunday'],['دوشنبه','Monday'],['سه‌شنبه','Tuesday'],['چهارشنبه','Wednesday'],
 ['پنجشنبه','Thursday'],['جمعه','Friday'],['شنبه','Saturday'],
] as const;
const dayOrder=[6,0,1,2,3,4,5];
const formats=[['online','آنلاین','Online',Video],['in-person','حضوری','In person',MapPin]] as const;
type Format=keyof ExtraClassDay;
type Draft={step:1|2|3;format:Format|'';days:number[];currency:Currency|'';rate:string;baseDuration:string};
const newDraft:Draft={step:1,format:'',days:[],currency:'',rate:'',baseDuration:'60'};

export function ExtraClassSettings({pricing,lang,busy,onSave}:{
 pricing?:ExtraClassPricing;lang:'fa'|'en';busy:boolean;
 onSave:(pricing:ExtraClassPricing)=>Promise<boolean>;
}){
 const t=useSiteText(lang);
 const [draft,setDraft]=useState<Draft>();
 const step=draft?.step;
 const stepContent=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(step)stepContent.current?.focus({preventScroll:true})},[step]);
 const number=new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB');
 const Next=lang==='fa'?ChevronLeft:ChevronRight;
 const rows=extraClassDays(pricing);
 const anyRate=rows.some(row=>row.online||row['in-person']);
 const dayName=(day:number)=>t(weekdays[day][0],weekdays[day][1]);
 const rawRate=draft?.rate;
 const selectedFormat=formats.find(([format])=>format===draft?.format);
 const fee=extraClassFeeSchema.safeParse({rate:rawRate?Number(rawRate):NaN,currency:draft?.currency,baseDuration:Number(draft?.baseDuration)});
 function edit(day:number,format:Format,value:ExtraClassFee){
  setDraft({step:3,format,days:[day],currency:value.currency,rate:String(value.rate),baseDuration:String(value.baseDuration??60)});
 }
 async function save(format:Format,days:number[],value:ExtraClassFee|null){
  const updated=rows.map((row,day)=>days.includes(day)?{...row,[format]:value}:row);
  return onSave({days:updated});
 }
 return <section id="extra-class-settings" className="extra-class-settings">
  <div className="extra-class-heading">
   <span className="class-option-number"><CalendarPlus size={19} aria-hidden="true"/></span>
   <div><h3>{t('تعرفه و روزهای تک‌جلسه','Extra class rates & availability')}</h3>
    <p>{t('برای هر نوع کلاس و روز، مبلغ و مدت مبنا را تعیین کنید.','Set a base fee and duration for each format and day.')}</p></div>
  </div>
  {draft?<form className="extra-rate-wizard" onSubmit={async event=>{
   event.preventDefault();
   if(draft.step===1&&draft.format)setDraft({...draft,step:2});
   if(draft.step===2&&draft.days.length)setDraft({...draft,step:3});
   if(draft.step===3&&draft.format&&draft.days.length&&fee.success&&await save(draft.format,draft.days,fee.data))setDraft(undefined);
  }}>
   <fieldset disabled={busy}>
    <ol className="extra-rate-steps" aria-label={t('مراحل تنظیم تعرفه','Rate setup steps')}>
     {([[Video,t('نوع کلاس','Format')],[CalendarDays,t('روزها','Days')],[Wallet,t('مدت و مبلغ','Duration & fee')]] as const).map(([StepIcon,label],i)=><li key={i} aria-current={draft.step===i+1?'step':undefined} data-completed={draft.step>i+1}>
       <span className="extra-step-icon">{draft.step>i+1?<Check size={17}/>:<StepIcon size={17}/>}</span><span>{label}</span>
      </li>)}
    </ol>
    <div key={draft.step} className="extra-rate-stage" ref={stepContent} tabIndex={-1} aria-label={t('مرحله','Step')+' '+number.format(draft.step)}>
    {draft.step===1&&<fieldset className="extra-rate-options">
     <legend>{t('نوع کلاس را انتخاب کنید','Choose a class format')}</legend>
     {formats.map(([format,fa,en,Icon])=><label className="extra-rate-choice" key={format}>
      <input type="radio" name="extra-class-format" value={format} checked={draft.format===format}
       onChange={()=>setDraft({...newDraft,format})}/>
      <span className="extra-choice-icon"><Icon size={19} aria-hidden="true"/></span>
      <strong>{t(fa,en)}</strong>
      <Check className="extra-choice-check" size={17} aria-hidden="true"/>
     </label>)}
    </fieldset>}
    {draft.step===2&&<fieldset className="extra-rate-weekdays">
     <legend>{t('یک یا چند روز را انتخاب کنید','Choose one or more days')}</legend>
     {dayOrder.map(day=><label key={day}>
      <input type="checkbox" checked={draft.days.includes(day)} onChange={event=>setDraft({...draft,
       days:event.target.checked?[...draft.days,day]:draft.days.filter(item=>item!==day)})}/>{dayName(day)}
     </label>)}
    </fieldset>}
    {draft.step===3&&<>
     <p className="extra-rate-selection">{selectedFormat&&<strong>{t(selectedFormat[1],selectedFormat[2])} · </strong>}{dayOrder.filter(day=>draft.days.includes(day)).map(dayName).join(t('، ', ', '))}</p>
     <div className="extra-rate-fields">
      <fieldset className="extra-rate-options">
       <legend>{t('واحد پول تک‌جلسه','Extra class currency')}</legend>
       {([['TOMAN',t('تومان','Toman')],['USD',t('دلار آمریکا','US dollar')]] as const).map(([currency,name])=>
        <label className="extra-rate-choice" key={currency}>
         <input type="radio" name="extra-class-currency" value={currency} checked={draft.currency===currency}
          onChange={()=>setDraft({...draft,currency,rate:''})}/>
         <strong>{name}</strong><Check className="extra-choice-check" size={17} aria-hidden="true"/>
        </label>)}
      </fieldset>
      <label className="field extra-rate-duration"><span><Clock3 size={16} aria-hidden="true"/>{t('مدت مبنا (دقیقه)','Base duration (minutes)')}</span>
       <LocalizedIntegerInput lang={lang} min={15} max={300} required value={draft.baseDuration} onValueChange={value=>setDraft({...draft,baseDuration:value})}/>
      </label>
      {draft.currency&&<label className="field"><span>{t('مبلغ پایه','Base fee')}</span>
       <AmountInput key={draft.currency} className="class-fee-input" lang={lang} required showValue currency={draft.currency} value={draft.rate}
        placeholder="" onAmountChange={rate=>setDraft({...draft,rate})}/>
      </label>}
     </div>
     {fee.success&&<div className="extra-rate-examples" aria-live="polite">
      {[45,60,90].map(minutes=><div key={minutes}><span>{number.format(minutes)} {t('دقیقه','minutes')}</span><strong>{formatMoney(proportionalFee(fee.data.rate,fee.data.baseDuration!,minutes,fee.data.currency),fee.data.currency,lang)}</strong></div>)}
     </div>}
     {draft.format&&draft.days.some(day=>rows[day][draft.format as Format])&&<p className="small muted">
      {t('با ذخیره، تعرفهٔ فعلی فقط برای همین روزها و نوع کلاس جایگزین می‌شود.','Saving replaces existing rates only for these days and this format.')}
     </p>}
    </>}
    </div>
    <div className="actions extra-rate-actions">
     <button className="btn" type="button" onClick={()=>setDraft(undefined)}>{t('انصراف','Cancel')}</button>
     {draft.step>1&&<button className="btn" type="button" onClick={()=>setDraft({...draft,step:draft.step===3?2:1})}>{t('بازگشت','Back')}</button>}
     <button className="btn primary" type="submit" disabled={draft.step===1?!draft.format:draft.step===2?!draft.days.length:!fee.success}>
      {draft.step===3?<><Check size={16} aria-hidden="true"/>{t('ذخیره تعرفه','Save rate')}</>:<>{t('ادامه','Continue')}<Next size={16} aria-hidden="true"/></>}
     </button>
    </div>
   </fieldset>
  </form>:<button className="btn primary" type="button" disabled={busy} onClick={()=>setDraft(newDraft)}>
   <CalendarPlus size={16} aria-hidden="true"/>{t('افزودن تعرفه','Add rate')}
  </button>}
  {anyRate?<div className="extra-rate-list">
   {formats.map(([format,fa,en])=>rows.some(row=>row[format])&&<section key={format}>
    <h4>{t(fa,en)}</h4>
    <ul>{dayOrder.map(day=>{
     const value=rows[day][format];if(!value)return null;
     return <li key={day}><div><strong>{dayName(day)}</strong><span>{formatMoney(value.rate,value.currency,lang)} · {value.baseDuration===undefined?t('مبلغ ثابت','Flat fee'):number.format(value.baseDuration)+' '+t('دقیقه','min')}</span></div>
      <div className="actions">
       <button className="btn icon-button" type="button" disabled={busy||!!draft} onClick={()=>edit(day,format,value)}
        aria-label={t('ویرایش تعرفه','Edit rate')+' · '+dayName(day)+' · '+t(fa,en)}><Pencil size={16} aria-hidden="true"/></button>
       <button className="btn icon-button danger" type="button" disabled={busy||!!draft} onClick={()=>void save(format,[day],null)}
        aria-label={t('حذف تعرفه','Remove rate')+' · '+dayName(day)+' · '+t(fa,en)}><Trash2 size={16} aria-hidden="true"/></button>
      </div>
     </li>;
    })}</ul>
   </section>)}
  </div>:!draft&&<p className="small muted">{t('هنوز تعرفه‌ای برای تک‌جلسه ثبت نشده است.','No extra class rates have been set yet.')}</p>}
 </section>;
}
