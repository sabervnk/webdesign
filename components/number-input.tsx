'use client';
import {useState,type ComponentProps} from 'react';
import {englishDigits,persianDigits} from '@/lib/translation';
// Existing data stays unchanged until the user types; examples/current values are hints.
export function NumberInput({value,defaultValue,placeholder='مثلاً ۶۰',required,...props}:ComponentProps<'input'>){
 const [edited,setEdited]=useState(false),[draft,setDraft]=useState('');
 const current=value??defaultValue,known=current!==undefined&&current!==''&&Number.isFinite(Number(current));
 return <input {...props} type="number" value={edited?draft:''} required={required&&(!known||edited)} placeholder={(known?'فعلی: '+current+' · ':'')+placeholder} onChange={e=>{setEdited(true);setDraft(e.target.value);props.onChange?.(e)}}/>;
}

export function LocalizedIntegerInput({lang,value,onValueChange,min,max,required}:{
 lang:string;value:string;onValueChange:(value:string)=>void;min:number;max:number;required?:boolean;
}){
 const local=(text:string)=>lang==='fa'?persianDigits(text):text;
 const maxLength=String(max).length;
 const outOfRange=value!==''&&(Number(value)<min||Number(value)>max);
 const error=outOfRange?(lang==='fa'?`عددی بین ${local(String(min))} و ${local(String(max))} وارد کنید.`:`Enter a number between ${min} and ${max}.`):'';
 return <input type="text" inputMode="numeric" dir="ltr" required={required} maxLength={maxLength} value={local(value)}
  ref={input=>{input?.setCustomValidity(error)}} onChange={event=>{
   const digits=englishDigits(event.currentTarget.value.trim());
   if(/^\d*$/.test(digits)&&digits.length<=maxLength)onValueChange(digits);
  }}/>;
}
