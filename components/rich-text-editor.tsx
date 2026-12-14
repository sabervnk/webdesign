'use client';
import {useLayoutEffect,useEffectEvent,useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Bold,Italic,Link2,Maximize2,Minimize2,Redo2,Smile,Undo2} from 'lucide-react';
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
 const floatingToolbar=useRef<HTMLDivElement>(null);
 const textRange=useRef<{index:number;length:number}|null>(null);
 const [toolbarPosition,setToolbarPosition]=useState<{left:number;top:number}|null>(null);
 const emojiId=useId();
 const [expanded,setExpanded]=useState(false);
 const [ready,setReady]=useState(false),[error,setError]=useState(''),[emojiOpen,setEmojiOpen]=useState(false);const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const number=new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB');
 const install=useEffectEvent(()=>{let alive=true;const wrapper=host.current;if(!wrapper)return;setReady(false);
 Promise.all([import('quill'),import('dompurify'),import('quill/dist/quill.snow.css')]).then(([{default:Quill,Delta},{default:purifier}])=>{if(!alive)return;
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
 // Quill also exports HTML when copying or cutting. Sanitize before it leaves the editor.
 const exportHtml=q.getSemanticHTML.bind(q);
 q.getSemanticHTML=(index?:number|{index:number;length:number},length?:number)=>purifier.sanitize(
  typeof index==='object'?exportHtml(index):exportHtml(index,length),{USE_PROFILES:{html:true},FORBID_ATTR:['style']});
 quill.current=q;q.root.dir='auto';q.root.setAttribute('role','textbox');q.root.setAttribute('aria-multiline','true');q.root.setAttribute('aria-label',label??t('ویرایشگر متن','Text editor'));q.root.setAttribute('aria-required',String(required));if(id)q.root.id=id;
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
 q.on('selection-change',range=>{
  if(range)emojiRange.current=range;
  if(!range?.length){
   if(!floatingToolbar.current?.contains(document.activeElement))setToolbarPosition(null);
   return;
  }
  textRange.current=range;
  const selection=q.getBounds(range.index,range.length);
  if(!selection)return;
  const box=q.container.getBoundingClientRect(),frame=wrapper.getBoundingClientRect();
  const center=box.left-frame.left+selection.left+selection.width/2;
  setToolbarPosition({left:Math.min(Math.max(66,center),Math.max(66,frame.width-66)),
   top:Math.max(0,box.top-frame.top+selection.top-39)});
 });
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
 function formatSelection(format:'bold'|'italic'|'link'){
  const q=quill.current,range=textRange.current;
  if(!q||!range||disabled)return;
  q.setSelection(range.index,range.length,'silent');
  if(format==='link'){
   host.current?.querySelector<HTMLButtonElement>('button.ql-link')?.click();
   setToolbarPosition(null);
  }else q.formatText(range.index,range.length,format,!q.getFormat(range.index,range.length)[format],'user');
 }
 return <div className={'standard-rich-editor'+(compact?' compact':'')} aria-busy={!ready} data-expanded={expanded||undefined}>
  {!ready&&!error&&<div className="editor-loading">{t('آماده‌سازی ویرایشگر…','Loading editor…')}</div>}
  <div className="motion-editor" data-editor-ready={ready||undefined}><div ref={host}/>
  {ready&&!disabled&&toolbarPosition&&<div ref={floatingToolbar} className="motion-selection-toolbar"
   style={toolbarPosition} role="group" aria-label={t('قالب‌بندی انتخاب','Format selected text')}
   onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget)&&!quill.current?.hasFocus())setToolbarPosition(null)}}
   onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();setToolbarPosition(null);quill.current?.focus()}}}>
   {([[Bold,'bold',t('پررنگ‌کردن متن انتخاب‌شده','Bold selected text')],
    [Italic,'italic',t('مورب‌کردن متن انتخاب‌شده','Italicize selected text')],
    [Link2,'link',t('افزودن پیوند به متن انتخاب‌شده','Link selected text')]] as const).map(([Icon,format,name])=>
    <button key={format} type="button" aria-label={name} title={name} onPointerDown={event=>event.preventDefault()}
     onClick={()=>formatSelection(format)}><Icon size={16} aria-hidden="true"/></button>)}
  </div>}</div>
  {ready&&emojiHost&&createPortal(<>
   <button type="button" className="editor-emoji-toggle" aria-expanded={expanded} aria-label={expanded?t('جمع‌کردن ویرایشگر','Collapse editor'):t('بزرگ‌کردن ویرایشگر','Expand editor')}
    title={expanded?t('جمع‌کردن ویرایشگر','Collapse editor'):t('بزرگ‌کردن ویرایشگر','Expand editor')}
    onPointerDown={event=>event.preventDefault()} onClick={()=>setExpanded(value=>!value)}>
    {expanded?<Minimize2 size={16} aria-hidden="true"/>:<Maximize2 size={16} aria-hidden="true"/>}
   </button>
   <button type="button" className="editor-emoji-toggle" disabled={disabled} aria-label={t('واگرد','Undo')} title={t('واگرد','Undo')}
    onPointerDown={event=>event.preventDefault()} onClick={()=>quill.current?.history.undo()}><Undo2 size={16} aria-hidden="true"/></button>
   <button type="button" className="editor-emoji-toggle" disabled={disabled} aria-label={t('انجام دوباره','Redo')} title={t('انجام دوباره','Redo')}
    onPointerDown={event=>event.preventDefault()} onClick={()=>quill.current?.history.redo()}><Redo2 size={16} aria-hidden="true"/></button>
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
