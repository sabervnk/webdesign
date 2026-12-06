'use client';
import {useBrowserPreference} from '@/hooks/use-browser-preference';
import {LayoutGrid,List} from 'lucide-react';

type Density='regular'|'list';
export function useViewDensity(section:string){
 return useBrowserPreference<Density>('classer-display-'+section,'regular','list');
}
export function ViewDensity({value,onChange,lang='fa'}:{value:Density;onChange:(value:Density)=>void;lang?:'fa'|'en'}){
 return <div className="view-density" role="group" aria-label={lang==='fa'?'نوع نمایش':'Display mode'}>
  <button type="button" className="btn compact" aria-pressed={value==='regular'} onClick={()=>onChange('regular')}><LayoutGrid size={15} aria-hidden="true"/>{lang==='fa'?'عادی':'Regular'}</button>
  <button type="button" className="btn compact" aria-pressed={value==='list'} onClick={()=>onChange('list')}><List size={16} aria-hidden="true"/>{lang==='fa'?'فهرستی':'List'}</button>
 </div>;
}
