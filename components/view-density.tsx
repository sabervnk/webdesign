'use client';
import {useEffect,useState} from 'react';
import {LayoutGrid,List} from 'lucide-react';

type Density='regular'|'list';
export function useViewDensity(section:string){
 const key='classer-display-'+section;
 const [density,setDensity]=useState<Density>('regular');
 useEffect(()=>{try{setDensity(localStorage.getItem(key)==='list'?'list':'regular')}catch{}},[key]);
 const change=(value:Density)=>{
  setDensity(value);
  try{localStorage.setItem(key,value)}catch{}
 };
 return [density,change] as const;
}
export function ViewDensity({value,onChange,lang='fa'}:{value:Density;onChange:(value:Density)=>void;lang?:'fa'|'en'}){
 return <div className="view-density" role="group" aria-label={lang==='fa'?'نوع نمایش':'Display mode'}>
  <button type="button" className="btn compact" aria-pressed={value==='regular'} onClick={()=>onChange('regular')}><LayoutGrid size={15} aria-hidden="true"/>{lang==='fa'?'عادی':'Regular'}</button>
  <button type="button" className="btn compact" aria-pressed={value==='list'} onClick={()=>onChange('list')}><List size={16} aria-hidden="true"/>{lang==='fa'?'فهرستی':'List'}</button>
 </div>;
}
