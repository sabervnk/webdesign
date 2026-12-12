'use client';

import {SearchableNativeSelect} from '@/components/searchable-select';
import {useId,useState} from 'react';

const sizes=[5,10,20,50];
export function usePagination(total:number,scope:unknown,focusIndex=-1){
 const [size,setSize]=useState(10);
 const [position,setPosition]=useState({scope,focusIndex,page:0});
 const pages=Math.max(1,Math.ceil(total/size));
 const page=Math.min(pages-1,position.scope===scope&&position.focusIndex===focusIndex
  ?position.page:Math.max(0,Math.floor(focusIndex/size)));
 return {page,pages,size,total,start:page*size,end:(page+1)*size,
  go:(next:number)=>setPosition({scope,focusIndex,page:next}),
  resize:(next:number)=>{setSize(next);setPosition({scope,focusIndex,page:focusIndex<0?0:Math.floor(focusIndex/next)})}};
}

export function Pagination({value,lang='fa'}:{value:ReturnType<typeof usePagination>;lang?:'fa'|'en'}){
 const id=useId();
 const {page,pages,size,total,go,resize}=value;
 if(total<=sizes[0])return null;
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const n=new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-US');
 return <nav className="panel-pagination" aria-label={t('صفحه‌بندی','Pagination')}>
  <label htmlFor={id}>{t('تعداد در هر صفحه','Per page')}
   <SearchableNativeSelect id={id} value={size} onChange={event=>resize(Number(event.target.value))}>
    {sizes.map(option=><option key={option} value={option}>{n.format(option)}</option>)}
   </SearchableNativeSelect>
  </label>
  <div className="actions">
   <button type="button" className="btn compact" disabled={page===0} onClick={()=>go(page-1)}>{t('قبلی','Previous')}</button>
   <span role="status">{t('صفحه','Page')} {n.format(page+1)} {t('از','of')} {n.format(pages)}</span>
   <button type="button" className="btn compact" disabled={page>=pages-1} onClick={()=>go(page+1)}>{t('بعدی','Next')}</button>
  </div>
 </nav>;
}
