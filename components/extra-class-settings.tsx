'use client';

import {useState} from 'react';
import {CalendarPlus} from 'lucide-react';
import {AmountInput} from './amount-input';
import {extraClassPricingSchema,type ExtraClassPricing} from '@/lib/classroom-schemas';

const weekdays=[['یکشنبه','Sunday'],['دوشنبه','Monday'],['سه‌شنبه','Tuesday'],
 ['چهارشنبه','Wednesday'],['پنجشنبه','Thursday'],['جمعه','Friday'],['شنبه','Saturday']] as const;
const dayOrder=[6,0,1,2,3,4,5];
const formats=[['online','آنلاین','Online'],['in-person','حضوری','In person']] as const;

export function ExtraClassSettings({pricing,currency,lang,busy,onSave}:{
 pricing?:ExtraClassPricing;currency:ExtraClassPricing['currency'];lang:'fa'|'en';busy:boolean;
 onSave:(pricing:ExtraClassPricing)=>Promise<boolean>;
}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const [unit,setUnit]=useState(pricing?.currency??currency);
 const [rows,setRows]=useState(()=>weekdays.map((_,day)=>Object.fromEntries(formats.map(([format])=>{
  const rate=pricing?.days[day]?.[format];
  return [format,rate==null?null:String(rate)];
 }))));
 const [error,setError]=useState('');
 return <section id="extra-class-settings" className="extra-class-settings">
  <div className="extra-class-heading"><span className="class-option-number"><CalendarPlus size={19} aria-hidden="true"/></span><div><h3>{t('تعرفه و روزهای تک‌جلسه','Extra class rates & availability')}</h3>
   <p>{t('برای هر روز و نوع کلاس، پذیرش و مبلغ ثابت هر تک‌جلسه را تعیین کنید. شاگرد مبلغ را پیش از ثبت درخواست می‌بیند.','Set availability and a flat per-class fee for each weekday and format. Learners see the fee before submitting.')}</p></div></div>
  <form className="extra-class-form" onSubmit={async event=>{
   event.preventDefault();
   const days=rows.map(row=>Object.fromEntries(Object.entries(row).map(([format,rate])=>[format,rate===null?null:rate===''?NaN:Number(rate)])));
   const validated=extraClassPricingSchema.safeParse({currency:unit,days});
   if(!validated.success){setError(t('برای هر گزینهٔ فعال مبلغ معتبر وارد کنید.','Enter a valid fee for every enabled option.'));return}
   setError('');
   await onSave(validated.data);
  }}>
   <fieldset disabled={busy}>
    <label className="field extra-class-currency">{t('واحد پول تک‌جلسه','Extra class currency')}
     <select className="class-currency-select" required value={unit} onChange={event=>setUnit(event.target.value as typeof unit)}>
      <option value="TOMAN">{t('تومان','Toman')}</option><option value="USD">{t('دلار آمریکا','US dollar')}</option>
     </select>
    </label>
    <div className="extra-class-days">{dayOrder.map(day=><fieldset className="extra-class-day studio-fee-row" key={day}>
     <legend>{t(weekdays[day][0],weekdays[day][1])}</legend>
     {formats.map(([format,fa,en])=>{
      const rate=rows[day][format];
      const change=(next:string|null)=>setRows(list=>list.map((row,index)=>index===day?{...row,[format]:next}:row));
      return <div className="extra-class-format" key={format}>
       <label><input type="checkbox" checked={rate!==null} onChange={event=>change(event.target.checked?'':null)}/> {t(fa,en)}</label>
       {rate!==null&&<div className="extra-class-amount">
        <AmountInput aria-label={t(weekdays[day][0],weekdays[day][1])+' · '+t(fa,en)+' · '+(unit==='USD'?t('دلار','USD'):t('تومان','Toman'))}
         className="class-fee-input" required showValue currency={unit} value={rate} placeholder="" onAmountChange={change}/>
        <span aria-hidden="true">{unit==='USD'?t('دلار','USD'):t('تومان','Toman')}</span>
       </div>}
      </div>;
     })}
    </fieldset>)}</div>
    <p className="small muted">{t('گزینه‌های غیرفعال برای درخواست بسته‌اند. برای جلسهٔ رایگان مبلغ صفر وارد کنید.','Disabled options are closed to requests. Enter zero for a free class.')}</p>
    {error&&<p className="form-error" role="alert">{error}</p>}
    <button type="submit" className="btn primary">{t('ذخیره تنظیمات تک‌جلسه','Save extra class settings')}</button>
   </fieldset>
  </form>
 </section>;
}
