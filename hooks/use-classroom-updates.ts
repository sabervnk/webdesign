'use client';
import {useEffect,useState} from 'react';
import type {classroomUpdates} from '@/lib/classroom';

const event='classer-classroom-updated';
export const notifyClassroomUpdate=()=>window.dispatchEvent(new Event(event));

export function useClassroomUpdates(enabled=true){
 const [updates,setUpdates]=useState<ReturnType<typeof classroomUpdates>>([]);
 useEffect(()=>{
  if(!enabled)return;
  let pending:AbortController|undefined;
  async function refresh(){
   if(document.visibilityState!=='visible')return;
   pending?.abort();
   const controller=new AbortController();
   pending=controller;
   try{
    const response=await fetch('/api/classroom?updates=1',{cache:'no-store',signal:controller.signal});
    if(response.ok){
     const next=await response.json() as {updates:ReturnType<typeof classroomUpdates>};
     if(!controller.signal.aborted)setUpdates(next.updates);
    }
   }catch{}
  }
  void refresh();
  const timer=setInterval(refresh,10000);
  window.addEventListener(event,refresh);window.addEventListener('focus',refresh);
  document.addEventListener('visibilitychange',refresh);
  return()=>{
   pending?.abort();clearInterval(timer);
   window.removeEventListener(event,refresh);window.removeEventListener('focus',refresh);
   document.removeEventListener('visibilitychange',refresh);
  };
 },[enabled]);
 return updates;
}
