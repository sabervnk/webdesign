'use client';
import {useState,type ComponentProps} from 'react';
import type {Currency} from '@/lib/model';

type AmountInputProps=Omit<ComponentProps<'input'>,'type'|'value'|'defaultValue'|'onChange'|'inputMode'|'min'|'max'|'step'> & {
 value:number|string;
 currency:Currency;
 onAmountChange:(unformatted:string)=>void;
 max?:number;
 showValue?:boolean;
};

const ungroup=(value:string)=>value.replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15)).replace(/٫/g,'.').replace(/[,٬\s]/g,'');
const group=(raw:string)=>raw.replace(/^\d+/,whole=>whole.replace(/\B(?=(\d{3})+(?!\d))/g,','));

export function amountExample(currency:Currency,lang:'fa'|'en'){
 return currency==='USD'?(lang==='fa'?'۲۵٫۰۰':'25.00'):(lang==='fa'?'۲۵۰٬۰۰۰':'250,000');
}

export function AmountInput({value,currency,onAmountChange,max=100000000,showValue=false,placeholder='0',...props}:AmountInputProps){
 const [edited,setEdited]=useState(false);const [draft,setDraft]=useState(String(value));
 const raw=draft===''&&(value===''||Number(value)===0)?'':typeof value==='string'?value:Number(draft)===value?draft:String(value);
 return <input {...props} placeholder={(!showValue&&Number(value)>0?'فعلی: '+group(String(value))+' · ':'')+placeholder} required={props.required&&(showValue||edited||!Number.isFinite(Number(value)))} type="text" dir="ltr" inputMode={currency==='USD'?'decimal':'numeric'} value={showValue||edited?group(raw):''} onChange={e=>{
  const input=e.currentTarget;
  const next=ungroup(input.value);
  const caret=ungroup(input.value.slice(0,input.selectionStart??input.value.length)).length;
  if(!(currency==='USD'?/^(?:\d{1,9}(?:\.\d{0,2})?)?$/:/^\d{0,9}$/).test(next)||Number(next)>max)return;
  setEdited(true);setDraft(next);onAmountChange(next);
  requestAnimationFrame(()=>{
   if(document.activeElement!==input)return;
   let pos=0,seen=0;
   while(pos<input.value.length&&seen<caret){if(input.value[pos]!==',')seen++;pos++}
   input.setSelectionRange(pos,pos);
  });
 }}/>;
}
