'use client';

import {useEffect,useState,type PointerEvent} from 'react';
import {RichTextEditor} from '@/components/rich-text-editor';
import {BlogContent} from '@/components/blog-content';
import {isFormattedReview,reviewEditorText,reviewPayload} from '@/lib/chat-text';
import Link from 'next/link';
import {Check,Clock3,MessageSquare,Star} from 'lucide-react';
import {reviewTextLimit} from '@/lib/plain-message';
import {ProfileAvatar} from './profile-avatar';
import {SearchInput} from './search-input';
import {AlertDialog,AlertDialogAction,AlertDialogCancel,AlertDialogContent,AlertDialogDescription,AlertDialogFooter,AlertDialogHeader,AlertDialogTitle} from './ui/alert-dialog';
import {validReviewText,type ReviewCourse,type TeacherReview} from '@/lib/teacher-reviews';
import {languages} from '@/lib/teaching-languages';
import {displayDate} from '@/lib/date-display';

type Lang='fa'|'en';
type Mode='public'|'student'|'teacher'|'admin';
const tr=(lang:Lang)=>(fa:string,en:string)=>lang==='fa'?fa:en;
const emptyReviews:TeacherReview[]=[];
const api='/api/teacher-reviews';
const localizedNumber=(number:number,lang:Lang)=>new Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(number);

export function ReviewStars({value,lang,onChange}:{value:number;lang:Lang;onChange?:(rating:number)=>void}){
 const [preview,setPreview]=useState<number|null>(null),[celebration,celebrate]=useState(0);
 const t=tr(lang),rating=preview??value,rtl=lang==="fa";
 function pointer(event:PointerEvent<HTMLDivElement>){
  const box=event.currentTarget.getBoundingClientRect();
  const offset=rtl?box.right-event.clientX:event.clientX-box.left;
  return Math.round(Math.min(1,Math.max(0,offset/box.width))*50)/10;
 }
 function commit(next:number){onChange?.(next);setPreview(null);celebrate(previous=>previous+1);}
 return <div className="review-rating" dir={rtl?"rtl":"ltr"}>
  <div className="review-stars" aria-hidden="true" data-editable={!!onChange}
   onPointerDown={onChange?event=>{if(event.button!==0)return;event.currentTarget.setPointerCapture(event.pointerId);setPreview(pointer(event));}:undefined}
   onPointerMove={onChange?event=>setPreview(pointer(event)):undefined}
   onPointerUp={onChange?event=>{if(event.button===0&&event.currentTarget.hasPointerCapture(event.pointerId))commit(pointer(event));}:undefined}
   onPointerCancel={()=>setPreview(null)} onPointerLeave={()=>setPreview(null)}>
   {[0,1,2,3,4].map(index=>{
    const fraction=Math.min(1,Math.max(0,rating-index));
    const hidden=fraction===0?100:fraction===1?0:85-fraction*70;
    const clipPath=rtl?"inset(0 0 0 "+hidden+"%)":"inset(0 "+hidden+"% 0 0)";
    return <span className="review-star" key={index}><Star className="review-star-outline"/><Star className="review-star-fill" style={{clipPath}}/></span>;
   })}
   {onChange&&celebration>0&&<span className="review-star-burst" key={celebration}><i/><i/><i/><i/><i/><i/></span>}
  </div>
  {onChange&&<input type="range" className="sr-only review-rating-keyboard" min={0} max={5} step={0.1}
   aria-label={t("امتیاز معلم از صفر تا پنج","Teacher rating from zero to five")} value={value}
   aria-valuetext={localizedNumber(value,lang)} onChange={event=>commit(Number(event.target.value))}/>}
  <span className="review-rating-number"><bdi><b>{localizedNumber(rating,lang)}</b><span aria-hidden="true"> / </span><span className="sr-only">{t("از","of")} </span>{localizedNumber(5,lang)}</bdi></span>
  {onChange&&<><button className="text-link review-zero" type="button" onClick={()=>commit(0)}>{t("صفر","Zero")}</button>
   <span className="sr-only" role="status">{celebration>0&&t("امتیاز انتخاب شد ","Rating selected ")+localizedNumber(value,lang)}</span></>}
 </div>;
}
function courseTitle(course:ReviewCourse,lang:Lang){
 const t=tr(lang),name=course.language?languages[course.language]?.[lang==='fa'?0:1]:undefined;
 return name?(lang==="fa"?"کلاس "+name:name+" class"):t("کلاس زبان","Language class");
}
function statusLabel(status:string|undefined,lang:Lang){
 const t=tr(lang);
 return status==='approved'?t('تأیید شده','Approved'):status==='rejected'?t('رد شده','Rejected'):t('در انتظار تأیید','Awaiting approval');
}
function ReviewWriting({value}:{value:string}){
 const text=reviewEditorText(value);
 return <div className="review-body" dir="auto">{isFormattedReview(value)&&validReviewText(value)?<BlogContent content={text}/>:text}</div>;
}
function ReviewCard({review,lang,mode,children}:{review:TeacherReview;lang:Lang;mode:Mode;children?:React.ReactNode}){
 const t=tr(lang),c=review.course;
 const format=c.format==='online'?t('آنلاین','Online'):c.format==='in-person'?t('حضوری','In person'):t('آنلاین و حضوری','Online and in person');
 const hours=Math.floor(c.minutes/60),minutes=c.minutes%60;
 const duration=[hours?localizedNumber(hours,lang)+' '+t('ساعت','hr'):'',minutes?localizedNumber(minutes,lang)+' '+t('دقیقه','min'):''].filter(Boolean).join(' ');
 return <article className="teacher-review-card" id={'review-'+review.id}>
  <header className="review-card-head">
   <span className="review-avatar"><ProfileAvatar size={52} photo={review.photo}/></span>
   <div className="review-identity"><strong>{review.studentName}</strong><span>{mode!=='public'&&review.teacherName?review.teacherName+' · ':''}{displayDate(review.created,lang,{day:'numeric',month:'short',year:'numeric'})}</span></div>
   <ReviewStars value={review.rating} lang={lang}/>
  </header>
  <div className="review-metadata">
   <span className="review-course-tag" data-ongoing={c.ongoing}>{c.ongoing?<Clock3 size={13}/>:<Check size={13}/>}
    {c.ongoing?t('در حال آموزش','Currently learning'):t('دوره تمام شده','Course completed')}</span>
   <strong>{courseTitle(c,lang)}</strong>{c.level&&<span dir="auto">{c.level}</span>}<span>{format}</span>
   <span>{localizedNumber(c.sessions,lang)} {t('جلسه','sessions')}</span>{duration&&<span>{duration}</span>}
   <span>{displayDate(c.start,lang,{day:'numeric',month:'short'})}{c.start!==c.end?' – '+displayDate(c.end,lang,{day:'numeric',month:'short'}):''}</span>
  </div>
  <ReviewWriting value={review.body}/>
  <div className="review-card-status">
   {review.edited&&<span className="review-edit-tag">{t('ویرایش شده','Edited')}</span>}
   {(mode==='student'||mode==='admin')&&<span>{statusLabel(review.status,lang)}{review.active===false?' · '+t('غیرفعال','Hidden'):''}</span>}
  </div>
  {review.reply&&<div className="review-reply"><div><MessageSquare size={16}/><strong>{t('پاسخ معلم','Teacher reply')}</strong>
   {review.replyEdited&&<small className="review-edit-tag">{t('ویرایش شده','Edited')}</small>}
   {review.replyStatus&&<small>{statusLabel(review.replyStatus,lang)}</small>}</div>
   <ReviewWriting value={review.reply}/>
  </div>}
  {children}
 </article>;
}

function Composer({lang,action,review,courses=[],busy,onSave,onCancel}:{lang:Lang;action:'create'|'edit'|'reply'|'editReply';review?:TeacherReview;courses?:ReviewCourse[];busy:boolean;onSave:(fields:Record<string,unknown>)=>void;onCancel?:()=>void}){
 const replying=action==="reply"||action==="editReply";
 const t=tr(lang),[rating,setRating]=useState(review?.rating??0),[body,setBody]=useState(action==="edit"?reviewEditorText(review?.body??""):action==="editReply"?reviewEditorText(review?.reply??""):"");
 const payload=reviewPayload(body.trim(),reviewTextLimit);
 const [selected,setSelected]=useState(action!=="create");
 const label=action==='editReply'?t('ویرایش پاسخ','Edit reply'):replying?t('پاسخ به نظر','Reply to review'):action==='edit'?t('ویرایش نظر','Edit review'):t("تجربه‌ات با این معلم چطور بود؟","How was your experience with this teacher?");
 return <form className="review-composer" onSubmit={e=>{e.preventDefault();if(busy||!validReviewText(payload)||(action==="create"&&(!courses.length||!selected)))return;onSave({action,body:payload,...(!replying?{rating}:{}),...(action==='create'?{}:{id:review?.id,revision:review?.revision})})}}>
  <h3>{label}</h3>
  {!replying&&<div className="review-composer-rating"><strong>{t('امتیاز تو','Your rating')}</strong><ReviewStars value={rating} lang={lang} onChange={next=>{setRating(next);setSelected(true)}}/>{!selected&&<small className="review-rating-tip">{t("برای انتخاب امتیاز کلیک کن.","Click to select a rating.")}</small>}</div>}
  <div className="review-editor"><span>{replying?t("متن پاسخ","Reply text"):t("متن نظر","Review text")}</span>
   <RichTextEditor compact value={body} onChange={setBody} lang={lang} maxLength={reviewTextLimit} required disabled={busy}
    label={replying?t("متن پاسخ","Reply text"):t("متن نظر","Review text")}/>
  </div>
  <p>{action==='create'?t('پس از تأیید مدیر، نام، عکس پروفایل و مشخصات کلاس همراه نظر نمایش داده می‌شوند.','After approval, your name, profile photo, and class details appear with the review.'):
   action==='edit'?t('نظر ویرایش‌شده دوباره برای تأیید ارسال می‌شود. تا قبل از پاسخ معلم می‌توانید دوباره ویرایش کنید.','An edited review returns for approval. You can edit until the teacher replies.'):
   t('مدیر پاسخ را پیش از انتشار بررسی می‌کند.','An administrator reviews your reply before publication.')}</p>
  <div className="review-actions">{onCancel&&<button type="button" className="btn" onClick={onCancel}>{t('انصراف','Cancel')}</button>}
   <button type="submit" className="btn primary" data-action="save" disabled={busy||!validReviewText(payload)||(action==='create'&&(!courses.length||!selected))}>{t('ارسال برای تأیید','Send for approval')}</button></div>
 </form>;
}

type PanelData={reviews:TeacherReview[];courses?:ReviewCourse[];teacherId?:string|null;canManage?:boolean};
export function TeacherReviews({lang,mode,teacherId}:{lang:Lang;mode:Mode;teacherId?:string}){
 const t=tr(lang),[data,setData]=useState<PanelData>(),[options,setOptions]=useState<PanelData>(),
  [search,setSearch]=useState(''),[revision,refresh]=useState(0),[compose,setCompose]=useState(''),
  [pendingDelete,setPendingDelete]=useState<TeacherReview>(),[busy,setBusy]=useState(false),
  [message,setMessage]=useState(''),[error,setError]=useState(false),[loadingError,setLoadingError]=useState(false);
 useEffect(()=>{
  const ctrl=new AbortController(),url=new URLSearchParams({mode,...(teacherId?{teacher:teacherId}:{})});
  void fetch(api+'?'+url,{signal:ctrl.signal}).then(async response=>{
   if(!response.ok)throw Error();
   const result:PanelData=await response.json();setData(result);setLoadingError(false);
  }).catch(()=>{if(!ctrl.signal.aborted)setLoadingError(true)});
  if(mode==='public'&&teacherId)void fetch(api+'?'+new URLSearchParams({mode:'student',teacher:teacherId}),{signal:ctrl.signal})
   .then(response=>response.ok?response.json() as Promise<PanelData>:null).then(value=>{if(!ctrl.signal.aborted)setOptions(value??undefined)}).catch(()=>{});
  return ()=>ctrl.abort();
 },[mode,teacherId,revision]);
 const reviews=data?.reviews??emptyReviews;
 const query=search.trim().toLocaleLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک');
 const visible=reviews.filter(review=>[review.studentName,review.teacherName,reviewEditorText(review.body),review.reply&&reviewEditorText(review.reply),courseTitle(review.course,lang)]
  .some(part=>part?.toLocaleLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').includes(query)));
 const write=async(command:Record<string,unknown>)=>{
  if(busy)return;
  setBusy(true);setMessage('');setError(false);
  try{
   const response=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)});
   const result=await response.json().catch(()=>({})) as {error?:string};
   if(!response.ok)throw Error(result.error??t('عملیات انجام نشد.','The action failed.'));
   setCompose('');setPendingDelete(undefined);refresh(current=>current+1);
   setMessage(command.action==='create'||command.action==='edit'||command.action==='reply'||command.action==='editReply'?
    t('برای بررسی مدیر ارسال شد.','Sent for moderation.'):t('تغییر ذخیره شد.','Change saved.'));
  }catch(reason){setError(true);setMessage(reason instanceof Error?reason.message:t('ذخیره انجام نشد.','Could not save.'))}
  finally{setBusy(false)}
 };
 const title=mode==='student'?t('نظرها و امتیازهای من','My reviews and ratings'):
  mode==='admin'?t('تأیید نظرها و پاسخ‌ها','Moderate reviews and replies'):t('نظر زبان‌آموزان','Learner reviews');
 const average=reviews.length?reviews.reduce((sum,review)=>sum+review.rating,0)/reviews.length:0;
 return <section className={'teacher-reviews review-mode-'+mode} id="teacher-reviews" aria-label={title}>
  <header className="review-section-head"><div>{mode!=="teacher"&&<h2>{title}</h2>}
   {(mode==='public'||mode==='teacher')&&reviews.length>0&&<p>{localizedNumber(average,lang)} {t('از ۵','out of 5')} · {localizedNumber(reviews.length,lang)} {t('نظر','reviews')}</p>}</div>
   {reviews.length>0&&<SearchInput value={search} onChange={event=>setSearch(event.target.value)} aria-label={t('جست‌وجو در نظرات','Search reviews')} placeholder={t('جست‌وجو در نظرات…','Search reviews…')}/>}
  </header>
  {message&&<p role={error?'alert':'status'} className="review-feedback">{message}</p>}
  {mode==='public'&&!!options?.courses?.length&&teacherId&&<Composer key={teacherId+'-'+revision} lang={lang} action="create"
   courses={options.courses} busy={busy} onSave={fields=>void write({...fields,teacherId})}/>}
  {mode==='public'&&data?.canManage&&<Link className="btn" href="/reviews">{t('مدیریت نظرات در پنل معلم','Manage reviews in teacher panel')}</Link>}
  {mode==='student'&&data?.teacherId&&!!data.courses?.length&&<Link className="btn" href={'/teachers/'+encodeURIComponent(data.teacherId)+'#teacher-reviews'}>{t('ثبت نظر در پروفایل معلم','Review your teacher')}</Link>}
  {loadingError?<p role="alert">{t('دریافت نظرات ممکن نشد.','Could not load reviews.')} <button type="button" className="text-link" onClick={()=>refresh(value=>value+1)}>{t('تلاش دوباره','Retry')}</button></p>:
   !data?<p role="status">{t('در حال دریافت نظرات…','Loading reviews…')}</p>:
   !visible.length?<p className="review-empty">{search?t('نظری با این جست‌وجو پیدا نشد.','No matching reviews.'):mode==='public'?
    t('هنوز نظری برای این معلم منتشر نشده است.','No reviews have been published for this teacher yet.'):t('نظری برای نمایش وجود ندارد.','There are no reviews to display.')}</p>:null}
  <div className="review-stack">
   {visible.map(review=>{
    const send=(action:string,fields:Record<string,unknown>={})=>void write({action,id:review.id,revision:review.revision,...fields});
    return <ReviewCard key={review.id} review={review} lang={lang} mode={mode}>
     {mode==='student'&&<div className="review-actions">
      {!review.replyLocked&&<button className="btn compact" data-action="info" type="button" disabled={busy} onClick={()=>setCompose(review.id)}>{t('ویرایش','Edit')}</button>}
      <button className="btn compact" data-action={review.active?'warning':'save'} type="button" disabled={busy} onClick={()=>send('toggle',{active:!review.active})}>{review.active?t('غیرفعال‌کردن','Hide'):t('فعال‌کردن','Show')}</button>
      {review.replyLocked&&<small className="review-locked">{t('پس از پاسخ معلم امکان ویرایش نظر وجود ندارد.','This review is locked after the teacher replies.')}</small>}
      <button className="btn compact" data-action="danger" type="button" disabled={busy} onClick={()=>setPendingDelete(review)}>{t('حذف','Delete')}</button>
     </div>}
     {mode==='teacher'&&compose!==review.id&&<div className="review-actions">
      <button className="btn compact" data-action={review.reply?'info':'save'} type="button" disabled={busy} onClick={()=>setCompose(review.id)}>{review.reply?t('ویرایش پاسخ','Edit reply'):t('پاسخ به نظر','Reply')}</button>
      {review.reply&&<button className="btn compact" data-action="danger" type="button" disabled={busy} onClick={()=>setPendingDelete(review)}>{t('حذف پاسخ','Delete reply')}</button>}
     </div>}
     {compose===review.id&&(mode==='student'||mode==='teacher')&&
      <Composer lang={lang} action={mode==='student'?'edit':review.reply?'editReply':'reply'} review={review} busy={busy} onSave={fields=>void write(fields)} onCancel={()=>setCompose('')}/>}
     {mode==='admin'&&(['review','reply'] as const).map(target=>
      (target==='review'?review.status==='pending':review.status==='approved'&&review.replyStatus==='pending')&&
      <div className="review-actions" key={target}>
       <button type="button" disabled={busy} className="btn primary compact" onClick={()=>send('moderate',{target,approve:true})}>{target==='review'?t('تأیید نظر','Approve review'):t('تأیید پاسخ','Approve reply')}</button>
       <button type="button" disabled={busy} className="btn compact" onClick={()=>send('moderate',{target,approve:false})}>{target==='review'?t('رد نظر','Reject review'):t('رد پاسخ','Reject reply')}</button>
      </div>)}
    </ReviewCard>
   })}
  </div>
  <AlertDialog open={!!pendingDelete} onOpenChange={open=>{if(!open)setPendingDelete(undefined)}}>
   <AlertDialogContent dir={lang==='fa'?'rtl':'ltr'}><AlertDialogHeader>
    <AlertDialogTitle>{mode==='teacher'?t('پاسخ حذف شود؟','Delete this reply?'):t('این نظر حذف شود؟','Delete this review?')}</AlertDialogTitle>
    <AlertDialogDescription>{mode==='teacher'?t('پاسخ از پروفایل معلم برداشته می‌شود.','The reply is removed from the teacher profile.'):t('نظر، امتیاز و پاسخ آن حذف می‌شوند.','The review, rating, and reply will be deleted.')}</AlertDialogDescription>
   </AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t('انصراف','Cancel')}</AlertDialogCancel>
    <AlertDialogAction onClick={e=>{e.preventDefault();if(pendingDelete)void write({action:mode==='teacher'?'deleteReply':'delete',id:pendingDelete.id,revision:pendingDelete.revision});}} disabled={busy}>{mode==='teacher'?t('حذف پاسخ','Delete reply'):t('حذف نظر','Delete review')}</AlertDialogAction>
   </AlertDialogFooter></AlertDialogContent>
  </AlertDialog>
 </section>;
}
