'use client';

import {useRef,useState,type ComponentProps} from 'react';
import {List,Maximize2,Minimize2,Redo2,TextCursorInput,TextSelect,Undo2} from 'lucide-react';
import {useBrowserPreference} from '@/hooks/use-browser-preference';

type Props=ComponentProps<'textarea'>;

export function PlainTextEditor({value,defaultValue,maxLength,rows=4,className,disabled,readOnly,...props}:Props){
 const [lang]=useBrowserPreference<'fa'|'en'>('mahela-language','fa','en');
 const [expanded,setExpanded]=useState(false);
 const textarea=useRef<HTMLTextAreaElement>(null);
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const size=new Intl.NumberFormat(lang).format;
 const length=String(value??defaultValue??'').length;
 function edit(command:'undo'|'redo'|'insertText'){
  const field=textarea.current;
  if(!field||disabled||readOnly)return;
  field.focus();
  if(command==='insertText'){
   const start=field.selectionStart===0?0:field.value.lastIndexOf('\n',field.selectionStart-1)+1;
   field.setSelectionRange(start,start);
   document.execCommand(command,false,'- ');
  }else document.execCommand(command);
 }
 const control=expanded?t('جمع‌کردن ویرایشگر','Collapse editor'):t('بزرگ‌کردن ویرایشگر','Expand editor');
 return <span className='plain-text-editor' data-expanded={expanded||undefined}>
  <span className='plain-editor-toolbar' role='group' aria-label={t('ابزارهای ویرایش متن','Text editing tools')}>
   <span><TextCursorInput size={15} aria-hidden='true'/>{t('ویرایشگر متن','Text editor')}</span>
   <span className='plain-editor-tools'>
    <button type="button" className="plain-editor-tool" aria-label={t('واگرد','Undo')} title={t('واگرد','Undo')} disabled={disabled||readOnly} onClick={()=>edit('undo')}><Undo2 size={16} aria-hidden="true"/></button>
    <button type="button" className="plain-editor-tool" aria-label={t('انجام دوباره','Redo')} title={t('انجام دوباره','Redo')} disabled={disabled||readOnly} onClick={()=>edit('redo')}><Redo2 size={16} aria-hidden="true"/></button>
    <button type="button" className="plain-editor-tool" aria-label={t('افزودن نشانهٔ فهرست','Insert a list marker')} title={t('افزودن نشانهٔ فهرست','Insert a list marker')} disabled={disabled||readOnly} onClick={()=>edit('insertText')}><List size={16} aria-hidden="true"/></button>
    <button type='button' className='plain-editor-tool' disabled={disabled||!length} aria-label={t('انتخاب همهٔ متن','Select all text')} title={t('انتخاب همهٔ متن','Select all text')}
     onClick={()=>{textarea.current?.focus();textarea.current?.select();}}><TextSelect size={16} aria-hidden='true'/></button>
    <button type='button' className='plain-editor-tool' aria-label={control} title={control} aria-expanded={expanded} disabled={disabled} onClick={()=>setExpanded(open=>!open)}>
    {expanded?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button>
   </span>
  </span>
  <textarea {...props} ref={textarea} className={['plain-message-input',className].filter(Boolean).join(' ')} dir={props.dir??'auto'} value={value} defaultValue={defaultValue}
   maxLength={maxLength} rows={expanded?Math.max(9,rows):rows} disabled={disabled} readOnly={readOnly}/>
  {maxLength!==undefined&&<span className='plain-editor-count' aria-label={t('تعداد نویسه‌ها','Character count')} dir='ltr'>{size(length)} / {size(maxLength)}</span>}
 </span>;
}
