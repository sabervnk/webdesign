'use client';
import {useState,useSyncExternalStore,type ComponentProps} from 'react';
import {englishDigits,persianDigits} from '@/lib/translation';
import type {Currency} from '@/lib/model';

type AmountInputProps=Omit<ComponentProps<'input'>,'type'|'value'|'defaultValue'|'onChange'|'inputMode'|'min'|'max'|'step'> & {
 value:number|string;
 currency:Currency;
 onAmountChange:(unformatted:string)=>void;
 max?:number;
 showValue?:boolean;
 lang?:'fa'|'en';
};

const ungroup=(value:string)=>englishDigits(value).replace(/٫/g,'.').replace(/[,٬\s]/g,'');
const group=(raw:string)=>raw.replace(/^\d+/,whole=>whole.replace(/\B(?=(\d{3})+(?!\d))/g,','));
const currentLanguage=()=>document.documentElement.lang.startsWith('fa')?'fa':'en';
function subscribeLanguage(listener:()=>void){
 const observer=new MutationObserver(listener);
 observer.observe(document.documentElement,{attributeFilter:['lang']});
 return ()=>observer.disconnect();
}
const serverLanguage=()=>'fa';
const localAmount=(text:string,lang:string)=>lang==='fa'?persianDigits(text).replace(/,/g,'٬').replace(/\./g,'٫'):text;

export function amountExample(currency:Currency,lang:'fa'|'en'){
 return currency==='USD'?(lang==='fa'?'۲۵٫۰۰':'25.00'):(lang==='fa'?'۲۵۰٬۰۰۰':'250,000');
}

export function AmountInput({value,currency,onAmountChange,max=100000000,showValue=false,placeholder='0',lang,...props}:AmountInputProps){
 const documentLanguage=useSyncExternalStore(subscribeLanguage,currentLanguage,serverLanguage);
 const locale=lang??documentLanguage;
 const [edited,setEdited]=useState(false);const [draft,setDraft]=useState(String(value));
 const raw=draft===''&&(value===''||Number(value)===0)?'':typeof value==='string'?value:Number(draft)===value?draft:String(value);
 return <input {...props} placeholder={(!showValue&&Number(value)>0?(locale==='fa'?'فعلی: ':'Current: ')+localAmount(group(String(value)),locale)+' · ':'')+(locale==='fa'?persianDigits(placeholder):englishDigits(placeholder))} required={props.required&&(showValue||edited||!Number.isFinite(Number(value)))} type="text" dir="ltr" inputMode={currency==='USD'?'decimal':'numeric'} value={showValue||edited?localAmount(group(raw),locale):''} onChange={e=>{
  const input=e.currentTarget;
  const next=ungroup(input.value);
  const caret=ungroup(input.value.slice(0,input.selectionStart??input.value.length)).length;
  if(!(currency==='USD'?/^(?:\d{1,9}(?:\.\d{0,2})?)?$/:/^\d{0,9}$/).test(next)||Number(next)>max)return;
  setEdited(true);setDraft(next);onAmountChange(next);
  requestAnimationFrame(()=>{
   if(document.activeElement!==input)return;
   let pos=0,seen=0;
   while(pos<input.value.length&&seen<caret){if(input.value[pos]!==','&&input.value[pos]!=='٬')seen++;pos++}
   input.setSelectionRange(pos,pos);
  });
 }}/>;
}
