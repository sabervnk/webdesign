'use client';
import {useEffect,useState} from 'react';
import {readJson} from '@/lib/client-json';
import {conversationsResponse,unreadResponse} from '@/lib/client-response-schemas';

const changed='classer-messages-changed';

export function notifyMessageChange(){
 window.dispatchEvent(new Event(changed));
}

export type ConversationCounts=Record<string,{unread:number;available:boolean}>;
type MessageActivity={messages:number;threads:number;conversations?:ConversationCounts};

export function useMessageUnread(enabled=true,teacherId?:string){
 return useMessageActivity(enabled,teacherId);
}

export function useMessageActivity(enabled:boolean,teacherId?:string,includeConversations=false){
 const [counts,setCounts]=useState<MessageActivity>({messages:0,threads:0});
 useEffect(()=>{
  if(!enabled)return;
  const abort=new AbortController();
  const params=new URLSearchParams(teacherId?{teacherId}:{});
  if(!includeConversations)params.set('unread','1');
  const url='/api/messages'+(params.size?'?'+params:'');
  let sequence=0;
  async function load(){
   if(document.visibilityState!=='visible')return;
   const request=++sequence;
   try{
    const response=await fetch(url,{cache:'no-store',signal:abort.signal});
    if(includeConversations){
     const {conversations}=await readJson(response,conversationsResponse);
     if(abort.signal.aborted||request!==sequence)return;
     setCounts({
      messages:conversations.reduce((total,item)=>total+item.unread,0),
      threads:conversations.filter(item=>item.unread>0).length,
      conversations:Object.fromEntries(conversations.map(item=>[item.id,item])),
     });
    }else{
     const result=await readJson(response,unreadResponse);
     if(!abort.signal.aborted&&request===sequence)setCounts(result);
    }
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
 },[enabled,teacherId,includeConversations]);
 return counts;
}
