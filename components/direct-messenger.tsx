'use client';
import {readJson} from '@/lib/client-json';
import {RichTextEditor} from '@/components/rich-text-editor';
import {SearchInput} from '@/components/search-input';
import {threadResponse,sentResponse,editedResponse} from '@/lib/client-response-schemas';
import {notifyMessageChange,useMessageActivity,type ConversationCounts} from '@/hooks/use-message-unread';
import {useEffectEvent,useEffect,useRef,useState} from 'react';
import {Send,RefreshCw,MessageSquare,Check,CheckCheck,Pencil,Paperclip,Maximize2,Minimize2} from 'lucide-react';
import {chatEditorText,chatPayload,chatTextLimit,isFormattedChat,validChatText} from '@/lib/chat-text';
import {BlogContent} from './blog-content';
import {ClassroomFileCard} from './classroom-file-card';
import {TeacherClassMaterials} from './teacher-class-materials';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from './ui/dialog';
import {displayDate} from '@/lib/date-display';
import type {Student,Message} from '@/lib/model';
import type {z} from 'zod';

type Thread=z.infer<typeof threadResponse>;
type ChatMessage=Thread['messages'][number];
type Lang='fa'|'en';
const merge=(a:ChatMessage[],b:ChatMessage[])=>[...new Map([...a,...b].map(m=>[m.id,m])).values()].sort((a,b)=>(a.sentAt+a.id).localeCompare(b.sentAt+b.id));

export function DirectConversation({studentId,teacherId,lang='fa',onActivity,onWorkspaceChange}:{studentId?:string;teacherId?:string;lang?:Lang;onActivity?:()=>void;onWorkspaceChange?:()=>void}){
 const [data,setData]=useState<Thread|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[older,setOlder]=useState(false);
 const [editing,setEditing]=useState<string>();
 const [expanded,setExpanded]=useState(false);
 const [playing,setPlaying]=useState('');
 const [library,setLibrary]=useState(false),[sharing,setSharing]=useState(false);
 const pendingFiles=useRef<{key:string;id:string}|undefined>(undefined);
 const box=useRef<HTMLDivElement>(null),follow=useRef(true),readInFlight=useRef(false),sequence=useRef(0);
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const query=new URLSearchParams({...studentId?{studentId}:{},...teacherId?{teacherId}:{}}).toString();
 const url='/api/messages'+(query?'?'+query:'');

 function changed(){notifyMessageChange();onActivity?.()}
 async function load(before?:string,signal?:AbortSignal){
  const request=before?0:++sequence.current;
  try{
   const requestUrl=url+(before?(query?'&':'?')+'before='+encodeURIComponent(before):'');
   const j=await readJson(await fetch(requestUrl,{cache:'no-store',signal}),threadResponse,t('دریافت پیام‌ها انجام نشد.','Could not load messages.'));
   if(signal?.aborted||(!before&&request!==sequence.current))return;
   setData(old=>{
    if(!old||old.studentId!==j.studentId)return j;
    const incoming=new Set(j.messages.map(message=>message.id));
    const boundary=j.messages[0];
    const prior=before?old.messages:old.messages.filter(message=>!incoming.has(message.id)&&(!boundary||(message.sentAt+message.id)<(boundary.sentAt+boundary.id)));
    const retainCursor=!before&&prior.length>0;
    return {...j,messages:merge(prior,j.messages),...(retainCursor?{hasMore:old.hasMore,olderCursor:old.olderCursor}:{})};
   });
   setError('');
  }catch(e){if(!signal?.aborted)setError((e as Error).message)}
  finally{if(!signal?.aborted)setLoading(false)}
 }
 const poll=useEffectEvent((signal:AbortSignal)=>load(undefined,signal));
 useEffect(()=>{
  const abort=new AbortController();
  const refresh=()=>{if(document.visibilityState==='visible')void poll(abort.signal)};
  refresh();
  const timer=setInterval(refresh,8000);
  window.addEventListener('focus',refresh);
  document.addEventListener('visibilitychange',refresh);
  return()=>{abort.abort();clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)};
 },[url]);

 function noticeRead(){
  if(!data||data.role==='admin'||!follow.current||readInFlight.current||document.visibilityState!=='visible')return;
  const last=data.messages.findLast(message=>message.sender!==data.role&&!message.readAt);
  if(!last)return;
  readInFlight.current=true;
  fetch('/api/messages',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({action:'read',studentId:data.studentId,teacherId:data.teacherId,throughId:last.id})})
   .then(response=>{
    if(!response.ok)return;
    const readAt=new Date().toISOString();
    setData(old=>old&&({...old,messages:old.messages.map(message=>message.sender!==old.role&&!message.readAt&&
     message.sentAt+message.id<=last.sentAt+last.id?{...message,readAt}:message)}));
    changed();
   }).catch(()=>{}).finally(()=>{readInFlight.current=false});
 }
 const markVisibleAsRead=useEffectEvent(noticeRead);
 useEffect(()=>{
  if(follow.current&&box.current)box.current.scrollTop=box.current.scrollHeight;
  markVisibleAsRead();
 },[data?.messages]);

 async function send(id:string,text:string,libraryIds?:string[]){
  if(!data)return;
  const r=await fetch('/api/messages',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({action:'send',id,text,libraryIds,studentId:data.studentId,teacherId:data.teacherId})});
  await readJson(r,sentResponse,t('پیام ارسال نشد.','Message was not sent.'));
  follow.current=true;await load();changed();
 }
 function closeLibrary(){setLibrary(false);onWorkspaceChange?.()}
 async function share(ids:string[]){
  const key=[...ids].sort().join(',');
  if(pendingFiles.current?.key!==key)pendingFiles.current={key,id:crypto.randomUUID()};
  setSharing(true);
  try{await send(pendingFiles.current.id,'',ids);pendingFiles.current=undefined;closeLibrary()}
  finally{setSharing(false)}
 }
 async function edit(id:string,text:string){
  if(!data)return;
  const r=await fetch('/api/messages',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({action:'edit',id,text,studentId:data.studentId,teacherId:data.teacherId})});
  const {editedAt}=await readJson(r,editedResponse,t('ویرایش پیام ذخیره نشد.','Message was not edited.'));
  setData(old=>old&&({...old,messages:old.messages.map(message=>message.id===id?{...message,text,editedAt}:message)}));
  setEditing(undefined);await load();changed();
 }
 async function previous(){
  if(!data?.olderCursor||older)return;
  setOlder(true);const height=box.current?.scrollHeight??0;
  follow.current=false;await load(data.olderCursor);
  requestAnimationFrame(()=>{if(box.current)box.current.scrollTop+=box.current.scrollHeight-height});
  setOlder(false);
 }
 return <div className="direct-thread" data-expanded={expanded}>
  <header className="direct-thread-header"><span className="direct-person-icon"><MessageSquare size={20}/></span>
   <div><h3>{data?(data.role==='student'?data.teacherName:data.studentName):t('گفتگو','Conversation')}</h3>
    <small>{data?.role==='admin'?t('مشاهدهٔ مدیر','Administrator view'):t('گفتگوی مستقیم و خصوصی','Direct private conversation')}</small></div>
   <button className="icon-button" type="button" aria-pressed={expanded} title={expanded?t('اندازهٔ عادی گفتگو','Restore conversation size'):t('بزرگ‌کردن گفتگو','Expand conversation')}
    aria-label={expanded?t('اندازهٔ عادی گفتگو','Restore conversation size'):t('بزرگ‌کردن گفتگو','Expand conversation')}
    onClick={()=>{setExpanded(value=>!value);requestAnimationFrame(()=>{if(follow.current&&box.current)box.current.scrollTop=box.current.scrollHeight})}}>
    {expanded?<Minimize2 size={16}/>:<Maximize2 size={16}/>}
   </button>
   <button className="icon-button" type="button" onClick={()=>void load()} aria-label={t('تازه‌سازی گفتگو','Refresh conversation')} data-action="info"><RefreshCw size={16}/></button>
  </header>
  {error&&<p className="chat-error" role="alert">{error}</p>}
  <div className="direct-chat-log" ref={box} onScroll={()=>{
   if(box.current){follow.current=box.current.scrollHeight-box.current.scrollTop-box.current.clientHeight<120;noticeRead()}
  }} role="log" aria-label={t('پیام‌های گفتگو','Conversation messages')} aria-live="polite">
   {data?.hasMore&&<button type="button" className="btn compact chat-older" disabled={older} onClick={()=>void previous()}>{older?t('در حال دریافت…','Loading…'):t('پیام‌های قدیمی‌تر','Older messages')}</button>}
   {loading&&!data&&<p className="chat-empty">{t('در حال دریافت پیام‌ها…','Loading messages…')}</p>}
   {data&&!data.messages.length&&<div className="chat-empty"><MessageSquare size={30}/><strong>{t('گفتگو از اینجا شروع می‌شود','Start your conversation here')}</strong></div>}
   {data?.messages.map(m=><article className={'direct-bubble '+(m.sender===data.role?'mine':'theirs')} key={m.id}>
    <small className="direct-sender">{m.sender==='teacher'?data.teacherName:data.studentName}</small>
    {editing===m.id?<MessageEditor initial={m.text} lang={lang} onSave={text=>edit(m.id,text)} onCancel={()=>setEditing(undefined)}/>:m.text&&(isFormattedChat(m.text)&&validChatText(m.text)?<BlogContent content={chatEditorText(m.text)}/>:<p className="chat-plain-text" dir="auto">{chatEditorText(m.text)}</p>)}
    {m.attachments.map(file=>{
     const key=m.id+':'+file.id;
     const fileUrl='/api/classroom?'+new URLSearchParams({file:file.id,...(data.role==='student'?{}:{student:data.studentId}),...(data.role==='admin'?{owner:data.teacherId}:{})});
     return <ClassroomFileCard key={key} file={file} url={fileUrl} lang={lang} playing={playing===key}
      onPreview={()=>setPlaying(current=>current===key?'':key)} onError={setError}/>;
    })}
    {m.attachmentCount>m.attachments.length&&<small className="chat-attachment-unavailable">{t('یک یا چند پیوست دیگر در دسترس نیستند.','Some attachments are no longer available.')}</small>}
    <footer><time dateTime={m.sentAt}>{displayDate(m.sentAt,lang,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</time>
     {m.editedAt&&<small>{t('ویرایش‌شده','Edited')}</small>}
     {m.sender===data.role&&<span title={m.readAt?t('خوانده شد','Read'):t('ارسال شد','Sent')}>{m.readAt?<CheckCheck size={14}/>:<Check size={14}/>}</span>}
     {m.sender===data.role&&data.available&&(m.text||m.attachmentCount>0)&&editing!==m.id&&<button className="chat-edit-message" type="button" onClick={()=>{follow.current=false;setEditing(m.id)}} aria-label={t('ویرایش پیام','Edit message')}><Pencil size={14}/></button>}
    </footer>
   </article>)}
  </div>
  {data?.role!=='admin'&&(data?.available?<MessageComposer key={data.actorId+':'+data.teacherId+':'+data.studentId}
   storageKey={'classer-unsent:'+data.actorId+':'+data.teacherId+':'+data.studentId} lang={lang} onSend={send}
   onAttach={data.role==='teacher'?()=>setLibrary(true):undefined}/>:!loading&&<p className="chat-account-required">{t('برای ارسال پیام، مدیر باید حساب فعال زبان‌آموز را به این پرونده متصل کند.','An administrator must link an active learner account to this record before messaging.')}</p>)}
  {library&&data&&<Dialog open onOpenChange={open=>{if(!open&&!sharing)closeLibrary()}}>
   <DialogContent className="session-material-dialog library-dialog" dir={lang==='fa'?'rtl':'ltr'}>
    <DialogHeader><DialogTitle>{t('ارسال فایل در گفتگو','Send a file in chat')}</DialogTitle>
     <DialogDescription>{data.studentName}</DialogDescription></DialogHeader>
    <TeacherClassMaterials lang={lang} target={{studentId:data.studentId}} onChange={()=>{}} onCancel={closeLibrary} onChatShare={share}/>
   </DialogContent>
  </Dialog>}
 </div>;
}

function MessageEditor({initial,lang,onSave,onCancel}:{initial:string;lang:Lang;onSave:(text:string)=>Promise<void>;onCancel:()=>void}){
 const [text,setText]=useState(()=>chatEditorText(initial)),[saving,setSaving]=useState(false),[error,setError]=useState('');
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 return <form className="chat-inline-editor" onSubmit={async event=>{
  event.preventDefault();
  if(saving||!validChatText(chatPayload(text.trim()))||text.trim()===chatEditorText(initial))return;
  setSaving(true);setError('');
  try{await onSave(chatPayload(text.trim()))}catch(e){setError((e as Error).message)}finally{setSaving(false)}
 }}>
  <RichTextEditor compact value={text} onChange={setText} maxLength={chatTextLimit} lang={lang} disabled={saving} label={t("متن پیام","Message text")}/>
  {error&&<p className="chat-error" role="alert">{error}</p>}
  <div className="actions"><button type="submit" className="btn compact primary" disabled={saving||!validChatText(chatPayload(text.trim()))||text.trim()===chatEditorText(initial)}>{t('ذخیرهٔ ویرایش','Save edit')}</button>
   <button type="button" className="btn compact" disabled={saving} onClick={onCancel}>{t('انصراف','Cancel')}</button></div>
 </form>;
}

function MessageComposer({storageKey,lang,onSend,onAttach}:{storageKey:string;lang:Lang;onSend:(id:string,text:string)=>Promise<void>;onAttach?:()=>void}){
 const [text,setText]=useState(()=>{try{return sessionStorage.getItem(storageKey)??''}catch{return ''}}),[sending,setSending]=useState(false),[error,setError]=useState('');
 const pending=useRef<{id:string;text:string}|null>(null);
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 function update(value:string){setText(value);try{if(value)sessionStorage.setItem(storageKey,value);else sessionStorage.removeItem(storageKey)}catch{}}
 async function submit(e:React.FormEvent){
  e.preventDefault();if(sending||!validChatText(chatPayload(text.trim())))return;
  const value=chatPayload(text.trim());if(pending.current?.text!==value)pending.current={id:crypto.randomUUID(),text:value};
  setSending(true);setError('');
  try{await onSend(pending.current.id,value);update('');pending.current=null}catch(e){setError((e as Error).message)}finally{setSending(false)}
 }
 return <form className="direct-composer" onSubmit={submit} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();if(!sending&&text.trim())e.currentTarget.requestSubmit()}}}>
  <RichTextEditor compact value={text} onChange={update} maxLength={chatTextLimit} lang={lang} disabled={sending} label={t("متن پیام","Message text")} placeholder={t("پیامتان را بنویسید…","Write a message…")}/>
  {error&&<p className="chat-error" role="alert">{error}</p>}
  <div className="direct-composer-actions">
   {onAttach?<button className="btn" type="button" disabled={sending} onClick={onAttach}><Paperclip size={16}/>{t('ارسال فایل','Attach files')}</button>:
    <small>{t('Ctrl + Enter برای ارسال','Ctrl + Enter to send')}</small>}
   <button className="btn primary" type="submit" disabled={sending||!validChatText(chatPayload(text.trim()))} data-action="save"><Send size={16}/>{sending?t('در حال ارسال…','Sending…'):t('ارسال پیام','Send message')}</button>
  </div>
 </form>;
}

const searchName=(name:string)=>name.toLowerCase().trim().replaceAll('ي','ی').replaceAll('ك','ک').replace(/[\s\u200c\u200d]+/g,' ');

export function TeacherMessenger({students,initialStudentId,legacy=[],teacherId,lang='fa',onWorkspaceChange,counts:sharedCounts}:{
 students:Pick<Student,'id'|'name'>[];initialStudentId?:string;legacy?:Message[];teacherId?:string;lang?:Lang;onWorkspaceChange?:()=>void;counts?:ConversationCounts;
}){
 const [selected,setSelected]=useState(initialStudentId??''),[query,setQuery]=useState('');
 const active=students.some(student=>student.id===selected)?selected:students[0]?.id;
 const activity=useMessageActivity(!sharedCounts&&!initialStudentId&&!!active,teacherId,true);
 const counts=sharedCounts??activity.conversations??{};
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 if(!active)return <section className="panel"><p className="chat-empty">{t('ابتدا یک زبان‌آموز به فهرست اضافه کنید.','Add a student first.')}</p></section>;
 const visible=students.filter(student=>searchName(student.name).includes(searchName(query)));
 return <div className="direct-messaging-layout" dir={lang==='fa'?'rtl':'ltr'}>
  {!initialStudentId&&<aside className="direct-conversations" aria-label={t('فهرست گفتگوها','Conversations')}>
   <div className="chat-list-header"><h3>{t('زبان‌آموزان','Students')}</h3>
    <label className="chat-search"><SearchInput value={query} onChange={e=>setQuery(e.target.value)}
     aria-label={t('جست‌وجوی نام شاگرد','Search students by name')} placeholder={t('جست‌وجوی نام شاگرد','Search students by name')}/></label></div>
   <div className="chat-student-list">
    {visible.map(s=><button type="button" key={s.id} aria-pressed={active===s.id} className={active===s.id?'active':''} onClick={()=>setSelected(s.id)}>
     <span className="direct-person-initial">{[...s.name][0]}</span><span><strong>{s.name}</strong>
      {counts[s.id]&&!counts[s.id].available&&<small>{t('نیازمند حساب زبان‌آموز','Learner account needed')}</small>}</span>
     {!!counts[s.id]?.unread&&<b aria-label={t('پیام‌های خوانده‌نشده','Unread messages')}>{counts[s.id].unread.toLocaleString(lang==='fa'?'fa-IR':'en-GB')}</b>}
    </button>)}
    {!visible.length&&<p className="chat-empty">{t('شاگردی با این نام پیدا نشد.','No student matches this name.')}</p>}
   </div>
  </aside>}
  <section className="direct-conversation-panel">
   <DirectConversation key={(teacherId??'own')+':'+active} studentId={active} teacherId={teacherId} lang={lang} onWorkspaceChange={onWorkspaceChange}/>
   {legacy.some(m=>m.studentId===active)&&<details className="legacy-message-notes">
    <summary>{t('یادداشت‌ها و پیش‌نویس‌های قبلی — ارسال نشده‌اند','Previous notes & drafts — not sent')}</summary>
    {legacy.filter(m=>m.studentId===active).map(m=><article key={m.id}><BlogContent content={m.text}/><time>{displayDate(m.date,lang,{day:'numeric',month:'short',year:'numeric'})}</time></article>)}
   </details>}
  </section>
 </div>;
}
