'use client';
import {useEffect,useState} from 'react';
import type {classroomUpdates} from '@/lib/classroom';

const event='classer-classroom-updated';
export const notifyClassroomUpdate=()=>window.dispatchEvent(new Event(event));

type ClassroomActivity={
 updates:ReturnType<typeof classroomUpdates>;
 count?:number;
 referrals?:number;
 version?:number;
};
const emptyActivity:ClassroomActivity={updates:[]};

export function useClassroomUpdates(enabled=true){
 return useClassroomActivity(enabled).updates;
}

export function useTeacherClassroomActivity(enabled:boolean){
 return useClassroomActivity(enabled,true);
}

function useClassroomActivity(enabled:boolean,teacher=false){
 const [activity,setActivity]=useState<ClassroomActivity>(emptyActivity);
 useEffect(()=>{
  if(!enabled)return;
  let pending:AbortController|undefined;
  const url=teacher?'/api/classroom?updates=1&pending=1&referrals=1':'/api/classroom?updates=1';
  async function refresh(){
   if(document.visibilityState!=='visible')return;
   pending?.abort();
   const controller=new AbortController();
   pending=controller;
   try{
    const response=await fetch(url,{cache:'no-store',signal:controller.signal});
    if(!response.ok)return;
    const next=await response.json() as ClassroomActivity;
    if(!controller.signal.aborted)setActivity(next);
   }catch{}
  }
  void refresh();
  const timer=setInterval(refresh,10000);
  window.addEventListener(event,refresh);
  window.addEventListener('focus',refresh);
  document.addEventListener('visibilitychange',refresh);
  return()=>{
   pending?.abort();clearInterval(timer);
   window.removeEventListener(event,refresh);
   window.removeEventListener('focus',refresh);
   document.removeEventListener('visibilitychange',refresh);
  };
 },[enabled,teacher]);
 return activity;
}
