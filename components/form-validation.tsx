'use client';

import {useEffect} from 'react';
import type {CopyValues} from '@/lib/site-copy';
import {validationCopyKey,validationMessages,type ValidationReason} from '@/lib/form-validation';

type Field=HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement;
function isField(node:EventTarget|null):node is Field {
 return node instanceof HTMLInputElement||node instanceof HTMLSelectElement||node instanceof HTMLTextAreaElement;
}
function reasonFor(field:Field):ValidationReason{
 const v=field.validity;
 if(v.valueMissing)return 'required';
 if(v.typeMismatch)return field.type==='email'?'email':'url';
 if(v.patternMismatch)return 'format';
 if(v.tooShort)return 'short';
 if(v.tooLong)return 'long';
 if(v.rangeUnderflow)return 'minimum';
 if(v.rangeOverflow)return 'maximum';
 if(v.stepMismatch)return 'step';
 if(v.badInput&&field.type==='number')return 'number';
 return 'invalid';
}

export function FormValidation({copy}:{copy:CopyValues}){
 useEffect(()=>{
  let serial=0,frame=0,first:Field|undefined;
  const errors=new Map<Field,{message:HTMLElement;ariaInvalid:string|null}>();
  function clear(field:Field){
   const error=errors.get(field);
   if(!error)return;
   const {message,ariaInvalid}=error;
   message.remove();
   const described=field.getAttribute('aria-describedby')?.split(/\s+/).filter(id=>id!==message.id).join(' ');
   if(described)field.setAttribute('aria-describedby',described);
   else field.removeAttribute('aria-describedby');
   delete field.dataset.validationError;
   if(ariaInvalid===null)field.removeAttribute('aria-invalid');
   else field.setAttribute('aria-invalid',ariaInvalid);
   errors.delete(field);
  }
  function show(field:Field){
   const reason=reasonFor(field),lang=document.documentElement.lang.startsWith('en')?'en':'fa';
   const text=copy[validationCopyKey(reason)]?.[lang]?.trim()||validationMessages[reason][lang==='en'?1:0];
   let message=errors.get(field)?.message;
   if(!message){
    message=document.createElement('span');
    message.className='classer-validation-error';
    message.id='classer-field-error-'+ ++serial;
    message.setAttribute('data-no-translate','');
    message.setAttribute('role','alert');
    const anchor=field.closest('label')??field;
    anchor.parentNode?.insertBefore(message,anchor.nextSibling);
    errors.set(field,{message,ariaInvalid:field.getAttribute('aria-invalid')});
    field.dataset.validationError='';
    field.setAttribute('aria-invalid','true');
    field.setAttribute('aria-describedby',[field.getAttribute('aria-describedby'),message.id].filter(Boolean).join(' '));
   }
   message.dir=lang==='fa'?'rtl':'ltr';
   if(message.textContent!==text)message.textContent=text;
  }
  function onInvalid(event:Event){
   const field=event.target;
   if(!isField(field))return;
   event.preventDefault();
   for(const old of errors.keys())if(!old.isConnected)clear(old);
   show(field);
   first??=field;
   if(!frame)frame=requestAnimationFrame(()=>{
    frame=0;
    if(first?.isConnected)first.focus();
    first=undefined;
   });
  }
  function onChange(event:Event){
   const field=event.target;
   if(!isField(field))return;
   if(field.validity.valid){
    if(field.type==='radio'&&field.name){
     for(const old of errors.keys())if(old.form===field.form&&old.name===field.name&&old.validity.valid)clear(old);
    }else clear(field);
   }else if(errors.has(field))show(field);
  }
  function onReset(event:Event){for(const field of errors.keys())if(field.form===event.target)clear(field);}
  const observer=new MutationObserver(records=>{
   const localeChanged=records.some(record=>record.type==='attributes');
   for(const field of errors.keys())if(!field.isConnected)clear(field);else if(localeChanged)show(field);
  });
  observer.observe(document.documentElement,{attributeFilter:['lang']});
  observer.observe(document.body,{childList:true,subtree:true});
  document.addEventListener('invalid',onInvalid,true);
  document.addEventListener('input',onChange);
  document.addEventListener('change',onChange);
  document.addEventListener('reset',onReset);
  return ()=>{
   document.removeEventListener('invalid',onInvalid,true);
   document.removeEventListener('input',onChange);
   document.removeEventListener('change',onChange);
   document.removeEventListener('reset',onReset);
   observer.disconnect();
   cancelAnimationFrame(frame);
   for(const field of errors.keys())clear(field);
  };
 },[copy]);
 return null;
}
