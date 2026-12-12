'use client';

import {Children, Fragment, isValidElement, useId, useRef, useState, type ComponentProps, type ReactNode} from 'react';
import {Combobox} from '@base-ui/react';
import {Check, ChevronDown} from 'lucide-react';
import {useBrowserPreference} from '@/hooks/use-browser-preference';
import {isTeachingLanguage, languages} from '@/lib/teaching-languages';
import {cn} from '@/lib/utils';

type SearchOption = {value: string; label: string; content?: ReactNode; disabled?: boolean};
type SearchPreview = (values: string[] | null) => void;

function searchKey(text: string) {
 return text.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'')
  .replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/ـ/g,'')
  .replace(/[۰-۹٠-٩]/g,digit=>String(digit.charCodeAt(0)&15))
  .replace(/[\s\u200c\u200d]+/g,'');
}

function matchesOption(option: SearchOption, query: string) {
 const aliases=isTeachingLanguage(option.value)?languages[option.value]:[];
 const key=searchKey(query);
 return [option.label,...aliases].some(text=>searchKey(text).includes(key))
  || (aliases.length>0&&searchKey(option.value)===key);
}

export function SearchableSelect({options,value,onValueChange,onSearch,id,label,labelledBy,disabled,required,dir,className,style,validationId}:{
 options: readonly SearchOption[]; value: string; onValueChange: (value:string)=>void; onSearch?: SearchPreview;
 id?: string; label?: string; labelledBy?: string; disabled?: boolean; required?: boolean;
 dir?: string; className?: string; style?: ComponentProps<'button'>['style']; validationId?: string;
}) {
 const [lang]=useBrowserPreference('mahela-language','fa','en');
 const [container,setContainer]=useState<HTMLElement>();
 const trigger=useRef<HTMLButtonElement>(null);
 const selected=options.find(option=>option.value===value)??null;
 const english=dir?dir==='ltr':lang==='en';
 const searchLabel=english?'Search options':'جست‌وجوی گزینه‌ها';
 return <Combobox.Root items={options} value={selected} disabled={disabled} modal={false} autoHighlight
  itemToStringLabel={option=>option.label} itemToStringValue={option=>option.value}
  isItemEqualToValue={(option,current)=>option.value===current.value} filter={matchesOption}
  onValueChange={option=>{if(option&&option.value!==value)onValueChange(option.value)}}
  onOpenChange={open=>{
   if(open)setContainer(trigger.current?.closest<HTMLElement>('[role="dialog"], dialog')??undefined);
   else onSearch?.(null);
  }}
  onInputValueChange={(query,details)=>{
   if(details.reason==='input-change'||details.reason==='input-clear')onSearch?.(searchKey(query)?options.filter(option=>!option.disabled&&matchesOption(option,query)).map(option=>option.value):null);
  }}
 >
  <Combobox.Trigger ref={trigger} id={id} type="button" dir={dir}
   aria-label={label} aria-labelledby={labelledBy} aria-required={required||undefined}
   data-validation-anchor={validationId} className={cn('searchable-select',className)} style={style}>
   <span className="searchable-select-value">{selected?.content??selected?.label??(english?'Select an option':'انتخاب کنید')}</span>
   <ChevronDown size={16} aria-hidden="true"/>
  </Combobox.Trigger>
  <Combobox.Portal container={container}>
   <Combobox.Positioner align="start" positionMethod="fixed" sideOffset={6} className="searchable-select-positioner"
    dir={dir??(english?'ltr':'rtl')}>
    <Combobox.Popup className="searchable-select-popup" aria-label={label??searchLabel}
     onKeyDown={event=>{if(event.key==='Enter')event.preventDefault()}}>
     <Combobox.Input placeholder={searchLabel+'…'} aria-label={searchLabel} autoComplete="off"
      dir="auto" className="searchable-select-query" data-no-translate/>
     <Combobox.Empty className="searchable-select-empty">{english?'No matching options':'گزینه‌ای پیدا نشد'}</Combobox.Empty>
     <Combobox.List className="searchable-select-list">
      {(option: SearchOption)=><Combobox.Item key={option.value} value={option} disabled={option.disabled} className="searchable-select-option">
       <span>{option.content??option.label}</span>
       <Combobox.ItemIndicator><Check size={16} aria-hidden="true"/></Combobox.ItemIndicator>
      </Combobox.Item>}
     </Combobox.List>
    </Combobox.Popup>
   </Combobox.Positioner>
  </Combobox.Portal>
 </Combobox.Root>;
}

function optionText(children: ReactNode): string {
 return Children.toArray(children).map(child=>typeof child==='string'||typeof child==='number'?String(child):'').join('').trim();
}

function readOptions(children: ReactNode): SearchOption[] {
 return Children.toArray(children).flatMap(child=>{
  if(!isValidElement<ComponentProps<'option'>>(child))return [];
  if(child.type===Fragment)return readOptions(child.props.children);
  if(child.type!=='option')return [];
  const label=child.props.label??optionText(child.props.children);
  return [{value:String(child.props.value??label),label,disabled:child.props.disabled}];
 });
}

export function SearchableNativeSelect({children,value,defaultValue,id,className,style,dir,disabled,required,onChange,onSearch,'aria-label':label,'aria-labelledby':labelledBy,...props}:ComponentProps<'select'>&{onSearch?:SearchPreview}) {
 const generatedId=useId();
 const native=useRef<HTMLSelectElement>(null);
 const options=readOptions(children);
 const [uncontrolled,setUncontrolled]=useState(()=>String(defaultValue??options[0]?.value??''));
 const actualValue=String(value??uncontrolled);
 const selected=options.some(option=>option.value===actualValue)?actualValue:options.find(option=>!option.disabled)?.value??'';
 const validationId=required?generatedId:undefined;
 return <>
  <SearchableSelect options={options} value={selected} id={id} label={label} labelledBy={labelledBy}
   className={className} style={style} dir={dir} disabled={disabled} required={required} validationId={validationId} onSearch={onSearch}
   onValueChange={next=>{
    const select=native.current;
    if(!select)return;
    select.value=next;
    select.dispatchEvent(new Event('change',{bubbles:true}));
   }}/>
  <select {...props} ref={native} value={selected} onChange={event=>{
    if(value===undefined)setUncontrolled(event.target.value);
    onChange?.(event);
   }} disabled={disabled} required={required} hidden tabIndex={-1} aria-hidden="true"
   data-validation-proxy={validationId} style={{display:'none'}}>
   {children}
  </select>
 </>;
}
