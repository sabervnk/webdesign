'use client';

import {useEffect,useState} from 'react';

export function useCurrentTime(interval=30000) {
 const [now,setNow]=useState(0);
 useEffect(()=>{
  const tick=()=>setNow(Date.now());
  tick();
  const timer=window.setInterval(tick,interval);
  return ()=>window.clearInterval(timer);
 },[interval]);
 return now;
}
