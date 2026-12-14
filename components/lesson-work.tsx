'use client';
import {useEffect,useState,useRef} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle,DialogTrigger} from './ui/dialog';
import {RichTextEditor} from '@/components/rich-text-editor';
import {BlogContent} from '@/components/blog-content';
import {richPlain} from '@/lib/rich-text';
import {SearchableNativeSelect} from './searchable-select';
import {ClassDatePicker} from './class-date-picker';
import {tehranDay} from '@/lib/session-policy';
import {displayDate} from '@/lib/date-display';
import type {Lesson,Plan,Template} from '@/demo/src/lessons';
import './lesson-work.css';

type Props={session:string;teacher?:boolean;lang:'fa'|'en';online?:boolean;label?:string;triggerClassName?:string};
type ResponseData=Lesson&{templates:Template[]};
const enabled=process.env.NEXT_PUBLIC_HOSTING_TARGET==='demo';
const labels={goal:['هدف جلسه','Lesson goal'],venue:['نشانی کلاس حضوری','Class address'],summary:['خلاصهٔ مشترک جلسه','Shared class summary'],practice:['تمرین تا جلسهٔ بعد','Practice before next class'],feedback:['بازخورد معلم','Teacher feedback']} as const;
const skills={speaking:['گفتار','Speaking'],listening:['شنیدن','Listening'],reading:['خواندن','Reading'],writing:['نوشتن','Writing']} as const;

function LessonForm({session,teacher,lang,online}:Props){
 const fa=lang==='fa',t=(a:string,b:string)=>fa?a:b;
 const endpoint='/api/lessons?session='+encodeURIComponent(session);
 const [data,setData]=useState<ResponseData>(),[plan,setPlan]=useState<Plan>(),[answer,setAnswer]=useState(''),[file,setFile]=useState<File|null>(null);
 const [error,setError]=useState(''),[saved,setSaved]=useState(false),[busy,setBusy]=useState(false),[template,setTemplate]=useState(false),[reload,setReload]=useState(0);
 const attempt=useRef(crypto.randomUUID()),fileInput=useRef<HTMLInputElement>(null);
 useEffect(()=>{
  const controller=new AbortController();
  fetch(endpoint,{signal:controller.signal}).then(async r=>{if(!r.ok)throw Error();return r.json() as Promise<ResponseData>}).then(row=>{setData(row);setPlan(row.plan);setError('')}).catch(()=>{if(!controller.signal.aborted)setError(fa?'دریافت جلسه ممکن نشد.':'Could not load lesson.')});
  return ()=>controller.abort();
 },[endpoint,reload,fa]);
 async function save(){
  if(busy||!data||!plan)return;
  setBusy(true);setSaved(false);setError('');
  try{
   const form=new FormData();form.set('text',answer);form.set('attempt',attempt.current);if(file)form.set('file',file);
   const response=await fetch(endpoint,teacher?{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({plan,revision:data.revision,template})}:{method:'POST',body:form});
   if(!response.ok)throw Error(response.status===409?t('جلسه تغییر کرده است. آخرین اطلاعات را دریافت کنید.','Lesson changed. Reload the latest details.'):response.status===413?t('حجم فایل یا تعداد پاسخ‌ها بیش از حد مجاز است.','File size or attempt limit exceeded.'):t('ذخیره انجام نشد. دوباره تلاش کنید.','Could not save. Try again.'));
   const row=await response.json() as ResponseData;setData(row);setPlan(row.plan);setAnswer('');setFile(null);setSaved(true);setTemplate(false);
   if(fileInput.current)fileInput.current.value='';
   attempt.current=crypto.randomUUID();window.dispatchEvent(new Event('lesson-updated'));
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 function edit(key:keyof Plan,value:string){setSaved(false);setPlan(old=>old&&({...old,[key]:value}));}
 return <div className="lesson-work">
 {error&&<p role="alert">{error} <button className="btn compact" onClick={()=>setReload(x=>x+1)}>{t('دریافت دوباره','Reload')}</button></p>}
 {!plan||!data?<p role="status">{t('در حال دریافت جلسه…','Loading lesson…')}</p>:<>
 {teacher?<label>{t('پیوند فایل آموزشی','Learning material URL')}<input type="url" dir="ltr" value={plan.resource} onChange={e=>edit('resource',e.target.value)} placeholder="https://…"/></label>:plan.resource&&<a href={plan.resource} target="_blank" rel="noopener noreferrer">{t('باز کردن فایل آموزشی','Open learning material')}</a>}
 {teacher&&data.templates.length>0&&<label>{t('استفاده از الگوی معلم','Use a teaching template')}<SearchableNativeSelect value="" onChange={e=>{if(e.target.value!==''){setPlan({...plan,...data.templates[Number(e.target.value)]});setSaved(false)}}}><option value="">{t('انتخاب الگو','Choose template')}</option>{data.templates.map((item,i)=><option key={item.goal} value={i}>{richPlain(item.goal)}</option>)}</SearchableNativeSelect></label>}
 {Object.entries(labels).map(([key,pair])=>{
  const name=key as keyof typeof labels,value=plan[name];
  if((online&&name==='venue')||(!teacher&&!value))return null;
  return teacher?<label key={key}>{pair[fa?0:1]}{name==="venue"?<input type="text" value={value} maxLength={3000} onChange={e=>edit(name,e.target.value)}/>:<RichTextEditor compact lang={lang} label={pair[fa?0:1]} value={value} maxLength={3000} onChange={next=>edit(name,next)}/>}</label>:<section key={key}><strong>{pair[fa?0:1]}</strong>{name==="venue"?<p dir="auto">{value}</p>:<BlogContent content={value} allowMedia={false}/>}{name==='venue'&&<a href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(value)} target="_blank" rel="noopener noreferrer">{t('نمایش روی نقشه','Open map')}</a>}</section>
 })}
 {teacher?<><label>{t('مهارت هدف','Target skill')}<SearchableNativeSelect value={plan.skill} onChange={e=>edit('skill',e.target.value)}><option value="">{t('انتخاب مهارت','Choose skill')}</option>{Object.entries(skills).map(([k,v])=><option key={k} value={k}>{v[fa?0:1]}</option>)}</SearchableNativeSelect></label>
 <details><summary>{t('موعد تمرین','Practice deadline')}{plan.due&&' · '+displayDate(plan.due,lang,{month:'long',day:'numeric'})}</summary><ClassDatePicker value={plan.due||tehranDay()} today={tehranDay()} editing calendar={fa?'persian':'gregory'} lang={lang} onChange={v=>edit('due',v)}/><button type="button" className="btn compact" onClick={()=>edit('due','')}>{t('برداشتن موعد','Clear deadline')}</button></details>
 <label><span><input type="checkbox" checked={template} disabled={!plan.goal.trim()} onChange={e=>setTemplate(e.target.checked)}/> {t('هدف، مهارت و تمرین را برای کلاس‌های دیگر الگو کن','Reuse goal, skill and practice as a template')}</span></label></>:plan.due&&<p>{t('موعد تمرین','Due')} · {displayDate(plan.due,lang,{day:'numeric',month:'long'})}</p>}
 {!teacher&&!Object.values(plan).some(Boolean)&&<p>{t('معلم هنوز برنامه‌ای برای این جلسه ثبت نکرده است.','Your teacher has not posted a plan yet.')}</p>}
 {data.attempts.map((item,i)=>{
  const href=endpoint+'&file='+encodeURIComponent(item.id);
  return <section key={item.id}><strong>{t('پاسخ','Attempt')} {new Intl.NumberFormat(lang).format(i+1)}</strong><BlogContent content={item.text} allowMedia={false}/>{item.feedback&&<p>{t('بازخورد این پاسخ','Feedback on this attempt')} </p>}{item.feedback&&<BlogContent content={item.feedback} allowMedia={false}/>}{item.name&&(item.audio?<audio controls preload="none" src={href}/>:<a href={href} download={item.name}>{item.name}</a>)}</section>;
 })}
 {!teacher&&plan.practice&&<><label>{t('پاسخ تمرین','Practice response')}<RichTextEditor compact lang={lang} label={t("پاسخ تمرین","Practice response")} value={answer} maxLength={3000} onChange={next=>{setAnswer(next);setSaved(false)}}/></label><label>{t('پیوست فایل یا صوت، حداکثر ۱۰ مگابایت','Attach a file or audio, up to 10 MB')}<input type="file" ref={fileInput} onChange={e=>{setFile(e.target.files?.[0]??null);setSaved(false)}}/></label></>}
 {(teacher||plan.practice)&&<button type="button" className="btn primary" disabled={busy||(!teacher&&!answer.trim()&&!file)} onClick={save}>{teacher?t('ذخیره برای این جلسه','Save lesson'):t('تحویل تمرین','Submit practice')}</button>}
 {saved&&<span role="status">{t('ثبت شد','Saved')}</span>}
 </>}</div>
}
export function LessonWork(props:Props){
 const [open,setOpen]=useState(false);
 if(!enabled)return null;
 const fa=props.lang==='fa',title=props.label||(props.teacher?(fa?'برنامه و بازخورد جلسه':'Lesson plan and feedback'):(fa?'تمرین و خلاصهٔ جلسه':'Practice and class summary'));
 return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><button type="button" className={props.triggerClassName??"btn compact"}>{title}</button></DialogTrigger><DialogContent className="lesson-dialog" dir={fa?'rtl':'ltr'} onInteractOutside={e=>e.preventDefault()}><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{fa?'فضای مشترک معلم و شاگرد همین جلسه':'Shared with the learner and teacher of this session'}</DialogDescription></DialogHeader>{open&&<LessonForm {...props}/>}</DialogContent></Dialog>
}
type Item=Pick<Plan,'goal'|'practice'|'skill'|'due'|'feedback'>&{student:string;name:string;session:string;date:string;attempts:number;reviewedAttempts:number};
export function LessonQueue({lang,teacher=false,history=false}:{lang:'fa'|'en';teacher?:boolean;history?:boolean}){
 const [items,setItems]=useState<Item[]>([]);
 useEffect(()=>{if(!enabled)return;let active=true;const load=()=>fetch('/api/lessons').then(r=>r.ok?r.json() as Promise<{items:Item[]}>:{items:[]}).then(v=>{if(active)setItems(v.items)}).catch(()=>{});void load();window.addEventListener('lesson-updated',load);return()=>{active=false;window.removeEventListener('lesson-updated',load)}},[]);
 const visible=items.filter(x=>history?x.skill&&x.goal:teacher?x.attempts>x.reviewedAttempts:x.practice&&!x.attempts).sort((a,b)=>history?b.date.localeCompare(a.date):(a.due||'9999').localeCompare(b.due||'9999'));
 if(!visible.length)return null;
 const fa=lang==='fa';
 return <section className="lesson-queue"><h2>{history?(fa?'هدف‌ها و نمونه‌کارها':'Goals and work samples'):teacher?(fa?'تمرین‌های آمادهٔ بررسی':'Practice to review'):(fa?'تمرین‌های پیش رو':'Upcoming practice')}</h2>{visible.map(x=><div key={x.session}><span>{teacher&&<bdi>{x.name} · </bdi>}<strong>{history?skills[x.skill as keyof typeof skills]?.[fa?0:1]:richPlain(x.goal)}</strong> {richPlain(history?x.goal:x.practice)} · {displayDate(x.due&&!history?x.due:x.date,lang,{month:'long',day:'numeric'})}</span><LessonWork session={x.session} lang={lang} teacher={teacher}/></div>)}</section>;
}
