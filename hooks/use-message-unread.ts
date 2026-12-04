'use client';
import {useEffect,useState} from 'react';
import {readJson} from '@/lib/client-json';
import {unreadResponse} from '@/lib/client-response-schemas';

const changed='classer-messages-changed';

export function notifyMessageChange(){
 window.dispatchEvent(new Event(changed));
}

export function useMessageUnread(enabled=true,teacherId?:string){
 const [counts,setCounts]=useState({messages:0,threads:0});
 useEffect(()=>{
  if(!enabled)return;
  const abort=new AbortController();
  const url='/api/messages?'+new URLSearchParams({unread:'1',...(teacherId?{teacherId}:{})});
  let sequence=0;
  async function load(){
   if(document.visibilityState!=='visible')return;
   const request=++sequence;
   try{
    const response=await fetch(url,{cache:'no-store',signal:abort.signal});
    const result=await readJson(response,unreadResponse);
    if(!abort.signal.aborted&&request===sequence)setCounts(result);
   }catch{}
  }
  void load();
  const timer=window.setInterval(load,10000);
  const events=[changed,'focus','pageshow'];
  events.forEach(event=>window.addEventListener(event,load));
  document.addEventListener('visibilitychange',load);
  return()=>{
   abort.abort();clearInterval(timer);
   events.forEach(event=>window.removeEventListener(event,load));
   document.removeEventListener('visibilitychange',load);
  };
 },[enabled,teacherId]);
 return counts;
}
