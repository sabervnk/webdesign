'use client';

import {useEffect,useState} from 'react';
import {ArrowUp} from 'lucide-react';

export function BackToTop(){
 const [visible,setVisible]=useState(false);
 const [english,setEnglish]=useState(false);
 useEffect(()=>{
  const trackPosition=()=>setVisible(window.scrollY>96);
  const trackLanguage=()=>setEnglish(document.documentElement.lang==='en');
  trackPosition();
  trackLanguage();
  const languageObserver=new MutationObserver(trackLanguage);
  languageObserver.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  window.addEventListener('scroll',trackPosition,{passive:true});
  return()=>{languageObserver.disconnect();window.removeEventListener('scroll',trackPosition)};
 },[]);
 if(!visible)return null;
 return <button type="button" className="btn site-back-to-top" data-no-translate
  onClick={()=>window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}>
  <ArrowUp size={18} aria-hidden="true"/>{english?'Back to top':'ابتدای صفحه'}
 </button>;
}
