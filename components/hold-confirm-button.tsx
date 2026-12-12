'use client';

import {useEffect,useRef,useState,type ComponentProps} from 'react';

const holdTime=1200;
export function HoldConfirmButton({onConfirm,children,holdLabel,className,...props}:Omit<ComponentProps<'button'>,'onClick'>&{
 onConfirm:()=>void;holdLabel:string;
}){
 const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const pointer=useRef<number|undefined>(undefined);
 const [holding,setHolding]=useState(false);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 function cancel(){
  clearTimeout(timer.current);
  pointer.current=undefined;
  setHolding(false);
 }
 return <button {...props} type="button" className={`btn motion-hold ${className??''}`}
  data-holding={holding||undefined} aria-label={holdLabel}
  onPointerDown={event=>{
   if(event.button!==0||pointer.current!==undefined)return;
   pointer.current=event.pointerId;
   event.currentTarget.setPointerCapture(event.pointerId);
   setHolding(true);
   timer.current=setTimeout(()=>{cancel();onConfirm()},holdTime);
  }}
  onPointerMove={event=>{
   if(event.pointerId!==pointer.current)return;
   const box=event.currentTarget.getBoundingClientRect();
   if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)cancel();
  }}
  onPointerUp={cancel} onPointerCancel={cancel} onLostPointerCapture={cancel} onBlur={cancel}
  onKeyDown={event=>{if(event.key==='Escape')cancel()}}
  onClick={event=>{if(event.detail===0)onConfirm()}}>
  <span aria-hidden="true">{children}</span>
 </button>;
}
