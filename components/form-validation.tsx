'use client';

import {useEffect} from 'react';
import type {CopyValues} from '@/lib/site-copy';
import {validationCopyKey,validationMessages,type ValidationReason} from '@/lib/form-validation';

type Field=HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement;
function isField(node:EventTarget|null):node is Field {
 return node instanceof HTMLInputElement||node instanceof HTMLSelectElement||node instanceof HTMLTextAreaElement;
}
function validationAnchor(field:Field) {
 const id=field.dataset.validationProxy;
 return id?document.querySelector<HTMLElement>('[data-validation-anchor="'+CSS.escape(id)+'"]')??field:field;
}
function reasonFor(field:Field):ValidationReason{
 const reason=field.dataset.validationReason as ValidationReason|undefined;
 if(reason)return reason;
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
  const message=document.createElement('div');
  message.className='classer-validation-error';
  message.id='classer-field-warning';
  message.setAttribute('data-no-translate','');
  message.setAttribute('role','alert');
  const topLayer=typeof message.showPopover==='function';
  if(topLayer)message.setAttribute('popover','manual');
  let frame=0,first:Field|undefined;
  let successTimer=0,feedback:HTMLDivElement|undefined;
  const edited=new WeakSet<Field>();
  const accepted=new WeakMap<Field,string>();
  let active:{field:Field;ariaInvalid:string|null}|undefined;

  function clear(){
   if(!active)return;
   const {field,ariaInvalid}=active;
   const anchor=validationAnchor(field);
   active=undefined;
   message.remove();
   const described=anchor.getAttribute('aria-describedby')?.split(/\s+/).filter(id=>id!==message.id).join(' ');
   if(described)anchor.setAttribute('aria-describedby',described);
   else anchor.removeAttribute('aria-describedby');
   delete anchor.dataset.validationError;
   if(ariaInvalid===null)anchor.removeAttribute('aria-invalid');
   else anchor.setAttribute('aria-invalid',ariaInvalid);
  }
  function position(){
   if(!active)return;
   if(!active.field.isConnected){clear();return;}
   const rect=validationAnchor(active.field).getBoundingClientRect();
   const viewport=window.visualViewport;
   const startX=viewport?.offsetLeft??0,startY=viewport?.offsetTop??0;
   const endX=startX+(viewport?.width??document.documentElement.clientWidth);
   const endY=startY+(viewport?.height??document.documentElement.clientHeight);
   if(rect.bottom<=startY||rect.top>=endY){message.style.visibility='hidden';return;}
   message.style.visibility='';
   const box=message.getBoundingClientRect();
   const center=rect.left+rect.width/2;
   const left=Math.max(startX+10,Math.min(center-box.width/2,endX-box.width-10));
   const above=rect.bottom+box.height+12>endY&&rect.top>startY+box.height+12;
   message.style.left=left+'px';
   message.style.top=(above?rect.top-box.height-9:rect.bottom+9)+'px';
   message.dataset.side=above?'above':'below';
   message.style.setProperty('--validation-arrow',Math.max(12,Math.min(box.width-12,center-left))+'px');
  }
  function update(){
   if(!active)return;
   const reason=reasonFor(active.field),lang=document.documentElement.lang.startsWith('en')?'en':'fa';
   const text=copy[validationCopyKey(reason)]?.[lang]?.trim()||validationMessages[reason][lang==='en'?1:0];
   message.dir=lang==='fa'?'rtl':'ltr';
   if(message.textContent!==text)message.textContent=text;
   position();
  }
  function show(field:Field){
   if(active?.field!==field){
    clear();
    const anchor=validationAnchor(field);
    active={field,ariaInvalid:anchor.getAttribute('aria-invalid')};
    document.body.appendChild(message);
    if(topLayer)message.showPopover();
    anchor.dataset.validationError='';
    anchor.setAttribute('aria-invalid','true');
    anchor.setAttribute('aria-describedby',[anchor.getAttribute('aria-describedby'),message.id].filter(Boolean).join(' '));
   }
   update();
  }
  function clearSuccess(){window.clearTimeout(successTimer);feedback?.remove();feedback=undefined;}
  function celebrate(field:Field){
   const anchor=validationAnchor(field),rect=anchor.getBoundingClientRect();
   if(!rect.width||!rect.height)return;
   clearSuccess();
   const en=document.documentElement.lang.startsWith("en");
   const labels=field.type==="tel"?["شمارهٔ تلفن درست وارد شد","Phone number looks good"]:field.type==="email"?["نشانی ایمیل درست وارد شد","Email address looks good"]:field.type==="url"?["نشانی وب درست وارد شد","Web address looks good"]:["درست وارد شد","Looks good"];
   feedback=document.createElement("div");feedback.className="classer-validation-celebration";feedback.dir=en?"ltr":"rtl";
   feedback.setAttribute("data-no-translate","");
   Object.assign(feedback.style,{left:rect.left+"px",top:rect.top+"px",width:rect.width+"px",height:rect.height+"px",borderRadius:getComputedStyle(anchor as HTMLElement).borderRadius});
   const status=document.createElement("span");status.setAttribute("role","status");status.className="classer-validation-success";
   if(rect.bottom+42>window.innerHeight)status.dataset.above="";
   feedback.appendChild(status);document.body.appendChild(feedback);status.textContent="✓ "+labels[en?1:0];
   for(let index=0;index<4;index++)feedback.appendChild(document.createElement("i"));
   successTimer=window.setTimeout(clearSuccess,2600);
  }
  function onBlur(event:FocusEvent){
   const field=event.target;
   if(!isField(field)||field.hasAttribute("data-validation-managed")||(!field.form&&!field.closest(".field")&&!field.hasAttribute("data-validation-reason"))||!edited.has(field)||!field.value.trim()||field.disabled||!field.willValidate||["checkbox","radio","range","file","color","search"].includes(field.type))return;
   if(!field.validity.valid||field.dataset.validationReason){clearSuccess();show(field);return;}
   if(active?.field===field)clear();
   if(accepted.get(field)===field.value)return;
   accepted.set(field,field.value);celebrate(field);
  }
  function onInvalid(event:Event){
   const field=event.target;
   if(!isField(field))return;
   event.preventDefault();
   first??=field;
   if(!frame)frame=requestAnimationFrame(()=>{
    frame=0;
    const target=first;
    first=undefined;
    if(!target?.isConnected)return;
    validationAnchor(target).focus();
    show(target);
   });
  }
  function onChange(event:Event){
   const target=event.target;
   if(isField(target)){edited.add(target);if(accepted.get(target)!==target.value)accepted.delete(target);}
   const field=active?.field;
   if(!field)return;
   if(target!==field&&!(field.type==='radio'&&isField(target)&&field.form===target.form&&field.name===target.name))return;
   clear();
  }
  function onFocus(event:FocusEvent){if(active&&event.target===validationAnchor(active.field))clear();}
  function onReset(event:Event){if(active?.field.form===event.target)clear();clearSuccess();}
  function onKey(event:KeyboardEvent){
   if(event.key!=='Escape'||!active)return;
   event.preventDefault();event.stopPropagation();clear();
  }
  const observer=new MutationObserver(records=>{
   if(!active)return;
   if(!active.field.isConnected)clear();
   else if(records.some(record=>record.type==='attributes'))update();
  });
  observer.observe(document.documentElement,{attributeFilter:['lang']});
  observer.observe(document.body,{childList:true,subtree:true});
  document.addEventListener('invalid',onInvalid,true);
  document.addEventListener('input',onChange);
  document.addEventListener('change',onChange);
  document.addEventListener('focusin',onFocus);
  document.addEventListener('focusout',onBlur);
  document.addEventListener('reset',onReset);
  document.addEventListener('keydown',onKey,true);
  window.addEventListener('scroll',position,true);
  window.addEventListener('resize',position);
  window.visualViewport?.addEventListener('resize',position);
  window.visualViewport?.addEventListener('scroll',position);
  return ()=>{
   document.removeEventListener('invalid',onInvalid,true);
   document.removeEventListener('input',onChange);
   document.removeEventListener('change',onChange);
   document.removeEventListener('focusin',onFocus);
   document.removeEventListener('focusout',onBlur);
   document.removeEventListener('reset',onReset);
   document.removeEventListener('keydown',onKey,true);
   window.removeEventListener('scroll',position,true);
   window.removeEventListener('resize',position);
   window.visualViewport?.removeEventListener('resize',position);
   window.visualViewport?.removeEventListener('scroll',position);
   observer.disconnect();
   cancelAnimationFrame(frame);
   clear();clearSuccess();
  };
 },[copy]);
 return null;
}
