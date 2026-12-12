'use client';
import {Moon,Sun} from 'lucide-react';
import {useBrowserPreference} from '@/hooks/use-browser-preference';
import {switchTheme} from '@/lib/interface-motion';

export function ThemeToggle({lang,className='icon-button'}:{lang:'fa'|'en';className?:string}){
 const [theme,setTheme]=useBrowserPreference('mahela-theme','light','dark');
 const dark=theme==='dark';
 const label=lang==='fa'?(dark?'حالت روشن':'حالت تیره'):(dark?'Light mode':'Dark mode');
 return <button type="button" className={className} aria-label={label} title={label}
  onClick={event=>switchTheme(event.currentTarget,!dark,()=>setTheme(dark?'light':'dark'))}>
  {dark?<Sun size={17} aria-hidden="true"/>:<Moon size={17} aria-hidden="true"/>}
 </button>;
}
