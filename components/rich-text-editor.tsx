'use client';
import {useLayoutEffect,useEffectEvent,useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Smile} from 'lucide-react';
import type QuillType from 'quill';
import type {Delta} from 'quill';
import {richDelta,richStorage,type MediaValue} from '@/lib/rich-text';
import {safeLink} from '@/lib/blog';
type Props={value:string;onChange:(value:string)=>void;lang?:string;maxLength?:number;disabled?:boolean;required?:boolean;placeholder?:string;label?:string;id?:string;compact?:boolean;onMedia?:()=>void};
export function RichTextEditor({value,onChange,lang='fa',maxLength=50000,disabled=false,required=false,placeholder,label,id,compact=false,onMedia}:Props){
 const host=useRef<HTMLDivElement>(null),quill=useRef<QuillType|null>(null),last=useRef(value),latest=useRef(value),change=useRef(onChange),media=useRef(onMedia);useLayoutEffect(()=>{latest.current=value;change.current=onChange;media.current=onMedia},[value,onChange,onMedia]);
 const delta=useRef<typeof Delta|null>(null);
 const [emojiHost,setEmojiHost]=useState<HTMLElement|null>(null);
 const emojiButton=useRef<HTMLButtonElement>(null),emojiOptions=useRef<HTMLDivElement>(null),emojiRange=useRef<{index:number;length:number}|null>(null);
 const emojiId=useId();
 const [ready,setReady]=useState(false),[error,setError]=useState(''),[emojiOpen,setEmojiOpen]=useState(false);const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const number=new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB');
 const install=useEffectEvent(()=>{let alive=true;const wrapper=host.current;if(!wrapper)return;setReady(false);
 import('quill').then(({default:Quill,Delta})=>{if(!alive)return;
 if(!Quill.imports['formats/lessonImage']){
 const Block=Quill.import('blots/block/embed') as typeof import('quill/blots/block')['BlockEmbed'];
 class LessonImage extends Block{static blotName='lessonImage';static tagName='IMG';static create(v:MediaValue){const node=super.create() as HTMLImageElement;node.src=safeLink(v?.src)??'';node.alt=v?.caption??'';return node}static value(node:HTMLImageElement){return {src:node.getAttribute('src')??'',caption:node.alt}}}
 class LessonVideo extends Block{static blotName='lessonVideo';static tagName='VIDEO';static create(v:MediaValue){const node=super.create() as HTMLVideoElement;node.src=safeLink(v?.src)??'';node.controls=true;node.playsInline=true;node.preload='metadata';node.setAttribute('aria-label',v?.caption??'Video');return node}static value(node:HTMLVideoElement){return {src:node.getAttribute('src')??'',caption:node.getAttribute('aria-label')??''}}}
 Quill.register({'formats/lessonImage':LessonImage,'formats/lessonVideo':LessonVideo},true);
 const icons=Quill.import('ui/icons') as Record<string,unknown>;icons.lessonImage=icons.image;icons.lessonVideo=icons.video;
 }
 wrapper.replaceChildren();const editor=document.createElement('div');wrapper.appendChild(editor);
 const toolbar=[['bold','italic'],[{header:[2,false]}],[{list:'ordered'},{list:'bullet'}],['blockquote','link'],['clean'],...(media.current?[['lessonImage','lessonVideo']]:[])];
 const q=new Quill(editor,{theme:'snow',bounds:wrapper,readOnly:disabled,placeholder:placeholder??t('اینجا بنویسید…','Write here…'),formats:['bold','italic','header','list','blockquote','link','lessonImage','lessonVideo'],modules:{toolbar:{container:toolbar,handlers:{lessonImage:()=>media.current?.(),lessonVideo:()=>media.current?.()}},history:{userOnly:true}}});
 quill.current=q;q.root.dir='auto';q.root.setAttribute('aria-label',label??t('ویرایشگر متن','Text editor'));q.root.setAttribute('aria-required',String(required));if(id)q.root.id=id;
 q.setContents(new Delta(richDelta(latest.current).ops),'silent');last.current=latest.current;
 q.on('text-change',(_delta,_old,source)=>{if(source!=='user')return;const next=richStorage(q.getContents());if(next.length>maxLength){q.setContents(new Delta(richDelta(last.current).ops),'silent');setError(t('متن از حد مجاز طولانی‌تر است.','Text exceeds the allowed length.'));return}last.current=next;setError('');change.current(next)});
 for(const button of wrapper.querySelectorAll('button')){button.type='button';const key=button.className.replace('ql-','');const names:Record<string,string>={bold:'پررنگ',italic:'مورب',header:'عنوان',list:'فهرست',blockquote:'نقل قول',link:'پیوند',clean:'پاک‌کردن قالب',lessonImage:'افزودن عکس',lessonVideo:'افزودن ویدئو'};const name=lang==='fa'?(names[key]??key):key;button.setAttribute('aria-label',name);button.title=name}
 delta.current=Delta;
 emojiRange.current=null;
 const toolbarModule=q.getModule('toolbar') as {container:HTMLElement};
 const slot=document.createElement('span');
 slot.className='ql-formats editor-emoji-tools';
 toolbarModule.container.appendChild(slot);
 for(const heading of wrapper.querySelectorAll<HTMLElement>('.ql-header .ql-picker-label,.ql-header .ql-picker-item')){
  heading.dataset.normalLabel=t('متن عادی','Normal');
  heading.dataset.headingLabel=t('عنوان','Heading');
 }
 setEmojiHost(slot);
 q.on('selection-change',range=>{if(range)emojiRange.current=range});
 setReady(true);
 }).catch(()=>{if(alive)setError(t('ویرایشگر بارگیری نشد؛ صفحه را تازه کنید.','Editor could not load. Refresh the page.'))});
 return()=>{alive=false;quill.current?.disable();quill.current=null;wrapper.replaceChildren()};
 });
 useEffect(()=>install(),[lang,compact]);
 useEffect(()=>{const q=quill.current;if(q&&delta.current&&last.current!==value){const range=q.getSelection();q.setContents(new delta.current(richDelta(value).ops),'silent');last.current=value;if(range)q.setSelection(Math.min(range.index,Math.max(0,q.getLength()-1)),0,'silent')}},[value,ready]);
 useEffect(()=>{quill.current?.enable(!disabled&&!host.current?.closest('fieldset[disabled]'))},[disabled,ready,value]);
 useEffect(()=>{
  if(!emojiOpen)return;
  function closeOutside(event:PointerEvent){
   const target=event.target;
   if(target instanceof Node&&!emojiButton.current?.contains(target)&&!emojiOptions.current?.contains(target))setEmojiOpen(false);
  }
  function closeOnEscape(event:KeyboardEvent){
   if(event.key==='Escape'){event.preventDefault();setEmojiOpen(false);emojiButton.current?.focus()}
  }
  document.addEventListener('pointerdown',closeOutside);
  document.addEventListener('keydown',closeOnEscape);
  return()=>{document.removeEventListener('pointerdown',closeOutside);document.removeEventListener('keydown',closeOnEscape)};
 },[emojiOpen]);
 function insertEmoji(value:string){
  const q=quill.current;
  if(!q||disabled||!delta.current)return;
  const selection=q.getSelection()??emojiRange.current;
  const index=Math.min(selection?.index??q.getLength()-1,q.getLength()-1);
  const length=Math.min(selection?.length??0,q.getLength()-index-1);
  q.updateContents(new delta.current().retain(index).delete(length).insert(value),'user');
  q.setSelection(Math.min(index+value.length,Math.max(0,q.getLength()-1)),0,'user');
  setEmojiOpen(false);
 }
 return <div className={'standard-rich-editor'+(compact?' compact':'')} aria-busy={!ready}>
  {!ready&&!error&&<div className="editor-loading">{t('آماده‌سازی ویرایشگر…','Loading editor…')}</div>}
  <div ref={host}/>
  {ready&&emojiHost&&createPortal(<>
   <button type="button" className="editor-emoji-toggle" ref={emojiButton} disabled={disabled}
    aria-label={t('ایموجی','Emoji')} title={t('ایموجی','Emoji')} aria-controls={emojiId} aria-expanded={emojiOpen}
    onPointerDown={event=>{if(quill.current?.hasFocus())event.preventDefault()}}
    onClick={()=>setEmojiOpen(open=>!open)}><Smile size={17} aria-hidden="true"/></button>
   {emojiOpen&&<div id={emojiId} className="editor-emoji-options" ref={emojiOptions} role="group" aria-label={t('انتخاب ایموجی','Choose emoji')}>
    {['😊','😂','👍','❤️','🙏','👏','🎉','🤔','🙂','✅','📚','✨'].map(value=><button type="button" key={value} onClick={()=>insertEmoji(value)}>{value}</button>)}
   </div>}
  </>,emojiHost)}
  {error&&<p role="alert" className="form-error">{error}</p>}
  <small className="rich-editor-count">{number.format(value.length)} / {number.format(maxLength)}</small>
 </div>;
}
