'use client';
import {Check,Clock,MapPin,Video} from 'lucide-react';
import {TimeSegments} from './time-segments';
import {useSiteText} from './site-copy-provider';
import type {Session} from '@/lib/model';

type Lang='fa'|'en';
export function ClassFormatFields({type,onChange,lang}:{type:Session['type'];onChange:(type:Session['type'])=>void;lang:Lang}){
 const t=useSiteText(lang);
 return <div className="class-mode-cards" role="group" aria-label={t('نوع کلاس','Class format')}>
  {(['online','in-person'] as const).map(value=><button type="button" aria-pressed={type===value} key={value} onClick={()=>onChange(value)}>
   {value==='online'?<Video size={19}/>:<MapPin size={19}/>}
   <span>{value==='online'?t('آنلاین','Online'):t('حضوری','In person')}</span><Check size={15}/>
  </button>)}
 </div>;
}
export function ClassTimeFields({id,hour,minute,dh,dm,onStart,onDuration,lang}:{
 id:string;hour:string;minute:string;dh:string;dm:string;onStart:(hour:string,minute:string)=>void;onDuration:(hour:string,minute:string)=>void;lang:Lang;
}){
 const t=useSiteText(lang);
 return <div className="class-time-grid">
  <div><h4><Clock size={15}/>{t('ساعت شروع','Start time')}</h4>
   <TimeSegments id={id+'-start'} hours={hour} minutes={minute} onChange={onStart} label={t('ساعت شروع','Start time')} lang={lang}/></div>
  <div><h4><Clock size={15}/>{t('مدت کلاس','Class duration')}</h4>
   <TimeSegments id={id+'-duration'} hours={dh} minutes={dm} onChange={onDuration} label={t('مدت کلاس','Class duration')} lang={lang} maxHours={5}/></div>
 </div>;
}
