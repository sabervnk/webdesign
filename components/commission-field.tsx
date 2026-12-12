'use client';
import {SearchableNativeSelect} from '@/components/searchable-select';
import {useState} from 'react';
export function CommissionField({label,value,onChange,inherit=false,inherited=0,disabled=false,lang='fa'}:{label:string;value:number|null;onChange:(value:number|null)=>void;inherit?:boolean;inherited?:number;disabled?:boolean;lang?:'fa'|'en'}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const percent=(n:number)=>new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB').format(n)+t('٪','%');
 const [draft,setDraft]=useState(''),mode=value===null?'inherit':value===0?'none':'percent';
 return <label className="field commission-field"><span>{label}</span><SearchableNativeSelect value={mode} disabled={disabled} onChange={e=>{setDraft('');onChange(e.target.value==='inherit'?null:e.target.value==='none'?0:NaN)}}>{inherit&&<option value="inherit">{t('طبق تنظیم معلم','Use teacher rate')} ({inherited>0?percent(inherited):t('بدون کمیسیون','No commission')})</option>}<option value="none">{t('بدون کمیسیون','No commission')}</option><option value="percent">{t('درصد مشخص','Specific percentage')}</option></SearchableNativeSelect>{mode==='percent'&&<input type="number" dir="ltr" min="0.01" max="100" step="0.01" disabled={disabled} required={!Number.isFinite(value)} placeholder={(Number.isFinite(value)?t('فعلی','Current')+' '+percent(Number(value))+' · ':'')+t('مثلاً ۲۰','e.g. 20')} value={draft} onChange={e=>{setDraft(e.target.value);onChange(e.target.value===''?NaN:Number(e.target.value))}}/>}</label>;
}
