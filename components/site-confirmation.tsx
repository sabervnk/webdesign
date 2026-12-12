'use client';
import {HoldConfirmButton} from './hold-confirm-button';

import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {CircleAlert} from 'lucide-react';
import {confirmationCopyKey,confirmationMessages,type ConfirmationReason} from '@/lib/form-validation';
import type {CopyValues} from '@/lib/site-copy';
import {AlertDialog,AlertDialogAction,AlertDialogCancel,AlertDialogContent,AlertDialogDescription,AlertDialogFooter,AlertDialogHeader,AlertDialogTitle} from './ui/alert-dialog';

type Question=Exclude<ConfirmationReason,'title'|'accept'|'cancel'>;
type Confirmation={key:Question;name?:string;danger?:boolean;lang:'fa'|'en'};
type Confirm=(key:Question,options?:{name?:string;danger?:boolean})=>Promise<boolean>;
const ConfirmContext=createContext<Confirm>(()=>Promise.resolve(false));
export const useSiteConfirmation=()=>useContext(ConfirmContext);

export function SiteConfirmation({copy,children}:{copy:CopyValues;children:ReactNode}){
 const [question,setQuestion]=useState<Confirmation|null>(null);
 const pending=useRef<(accepted:boolean)=>void>(null);
 const origin=useRef<HTMLElement|null>(null);
 useEffect(()=>()=>pending.current?.(false),[]);

 function ask(key:Question,options?:{name?:string;danger?:boolean}){
  if(pending.current)return Promise.resolve(false);
  origin.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  return new Promise<boolean>(resolve=>{
   pending.current=resolve;
   setQuestion({key,...options,lang:document.documentElement.lang.startsWith('en')?'en':'fa'});
  });
 }
 function close(accepted:boolean){
  pending.current?.(accepted);
  pending.current=null;
  setQuestion(null);
 }
 function text(key:ConfirmationReason){
  const lang=question?.lang??'fa';
  const message=copy[confirmationCopyKey(key)]?.[lang]?.trim()||confirmationMessages[key][lang==='en'?1:0];
  return message.replaceAll('{name}',()=>question?.name??'');
 }
 return <ConfirmContext.Provider value={ask}>{children}{question&&
  <AlertDialog open onOpenChange={open=>{if(!open)close(false)}}>
   <AlertDialogContent className="modal classer-confirmation" dir={question.lang==='fa'?'rtl':'ltr'} data-no-translate
    onCloseAutoFocus={event=>{event.preventDefault();origin.current?.focus()}}>
    <AlertDialogHeader>
     <span className="classer-confirmation-icon" aria-hidden="true"><CircleAlert size={22}/></span>
     <AlertDialogTitle>{text('title')}</AlertDialogTitle>
     <AlertDialogDescription>{text(question.key)}</AlertDialogDescription>
    </AlertDialogHeader>
    <AlertDialogFooter>
     <AlertDialogCancel>{text('cancel')}</AlertDialogCancel>
     {question.danger?<HoldConfirmButton data-action="danger" className="danger" onConfirm={()=>close(true)}
      holdLabel={question.lang==='fa'?'برای تأیید نگه دارید':'Hold to confirm'}>{question.lang==='fa'?'برای تأیید نگه دارید':'Hold to confirm'}</HoldConfirmButton>:
      <AlertDialogAction onClick={()=>close(true)}>{text('accept')}</AlertDialogAction>}
    </AlertDialogFooter>
   </AlertDialogContent>
  </AlertDialog>}</ConfirmContext.Provider>;
}
