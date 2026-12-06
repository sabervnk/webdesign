'use client';

import {ProfileAvatar} from '@/components/profile-avatar';
import {useEffect,useState} from 'react';
import {Camera,KeyRound,LogOut,Mail,Phone,ShieldCheck,UserRound} from 'lucide-react';
import {PhotoCrop} from '@/components/profile-media';
import {responseError} from '@/lib/client-json';
import {DashboardNotice} from '@/components/dashboard-notice';
import {AlertDialog,AlertDialogAction,AlertDialogCancel,AlertDialogContent,AlertDialogDescription,AlertDialogFooter,AlertDialogHeader,AlertDialogTitle} from '@/components/ui/alert-dialog';

type Profile={name:string;email:string;phone:string;photo:string};
type ContactField='email'|'phone';
const path='/api/student/profile';
const t=(fa:string)=>fa;
const normalizeCode=(value:string)=>value.replace(/[۰-۹٠-٩]/g,digit=>String(digit.charCodeAt(0)&15)).replace(/\D/g,'').slice(0,6);

export function StudentProfile({gender}:{gender?:string}){
 const [profile,setProfile]=useState<Profile>();
 const [crop,setCrop]=useState<File>();
 const [contact,setContact]=useState<{field:ContactField;value:string;challenge?:string;demo?:boolean}>();
 const [emailCode,setEmailCode]=useState(''),[phoneCode,setPhoneCode]=useState('');
 const [passwordOpen,setPasswordOpen]=useState(false),[logoutOpen,setLogoutOpen]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 useEffect(()=>{
  const abort=new AbortController();
  fetch(path,{cache:'no-store',signal:abort.signal}).then(async response=>{
   if(!response.ok)throw await responseError(response,'دریافت پروفایل ممکن نشد.');
   const result=await response.json() as Profile;
   if(!abort.signal.aborted)setProfile(result);
  }).catch(reason=>{if(!abort.signal.aborted)setError(reason.message)});
  return()=>abort.abort();
 },[]);
 async function post<TResult>(url:string,value?:object){
  const response=await fetch(url,{method:'POST',...(value?{headers:{'Content-Type':'application/json'},body:JSON.stringify(value)}:{})});
  if(!response.ok)throw await responseError(response,'عملیات انجام نشد. دوباره تلاش کنید.');
  return await response.json() as TResult;
 }
 async function action(work:()=>Promise<void>){
  if(busy)return;
  setBusy(true);setError('');setMessage('');
  try{await work()}catch(error){setError((error as Error).message)}
  finally{setBusy(false)}
 }
 const contactLabel=contact?.field==='email'?'آدرس ایمیل':'شمارهٔ موبایل';
 return <section className="learner-profile">
  <header className="learner-section-heading"><div><h2>پروفایل من</h2><p>عکس، اطلاعات تماس و دسترسی به حساب</p></div><UserRound size={22}/></header>
  {message&&<DashboardNotice tone="success" title={message}/>}
  {error&&<p className="form-error" role="alert">{error}</p>}
  {!profile&&!error&&<p role="status">در حال دریافت پروفایل…</p>}
  {profile&&<>
   <div className="learner-profile-photo">
    <div className="learner-profile-avatar"><ProfileAvatar photo={profile.photo} gender={gender} size={72} eager/></div>
    <div><strong dir="auto">{profile.name}</strong><p className="small muted">عکس حساب زبان‌آموز</p></div>
    <label className="btn compact"><Camera size={17}/>تغییر عکس
     <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" aria-label="تغییر عکس پروفایل" onChange={event=>{
      const file=event.target.files?.[0];event.target.value='';
      if(!file)return;
      if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10*1024*1024){
       setError('تصویر PNG، JPG یا WebP تا ۱۰ مگابایت انتخاب کنید.');return;
      }
      setError('');setCrop(file);
     }}/>
    </label>
   </div>
   {crop&&<PhotoCrop file={crop} t={t} onClose={()=>setCrop(undefined)} onSave={async blob=>{
    const response=await fetch('/api/student/photo',{method:'POST',headers:{'Content-Type':'image/webp'},body:blob});
    if(!response.ok)throw await responseError(response,'ذخیرهٔ عکس ممکن نشد.');
    const result=await response.json() as {url:string};
    setProfile({...profile,photo:result.url});setMessage('عکس پروفایل ذخیره شد.');
   }}/>}
   <div className="learner-profile-contacts">
    {([['email','آدرس ایمیل',Mail],['phone','شمارهٔ موبایل',Phone]] as const).map(([field,label,Icon])=>
     <div className="learner-profile-contact" key={field}><Icon size={19} aria-hidden="true"/><div><span>{label}</span><bdi dir="ltr">{profile[field]||'—'}</bdi></div>
      <button type="button" className="btn compact" disabled={busy} onClick={()=>{setError('');setMessage('');setEmailCode('');setPhoneCode('');setContact({field,value:''})}}>تغییر<span className="sr-only"> {label}</span></button>
     </div>)}
   </div>
   {contact&&<form className="learner-profile-form" onSubmit={event=>{
    event.preventDefault();
    void action(async()=>{
     if(!contact.challenge){
      const result=await post<{challenge:string;demo?:boolean}>(path,{action:'request',field:contact.field,value:contact.value});
      setContact({...contact,...result});
     }else{
      const result=await post<Pick<Profile,'email'|'phone'>>(path,{action:'verify',challenge:contact.challenge,emailCode,phoneCode});
      setProfile({...profile,...result});setContact(undefined);setEmailCode('');setPhoneCode('');
      setMessage('اطلاعات تماس تغییر کرد و به مدیر سایت اطلاع داده شد.');
     }
    });
   }}>
    <h3><ShieldCheck size={19}/> تغییر {contactLabel}</h3>
    <p className="small muted">{contact.challenge?'دو کد ارسال‌شده به ایمیل و موبایل قبلی را وارد کنید.':'برای ثبت تغییر، به ایمیل و شمارهٔ موبایل فعلی یک کد جداگانه ارسال می‌شود.'}</p>
    <label className="field">{contactLabel} جدید
     <input type={contact.field==='email'?'email':'tel'} dir="ltr" required maxLength={contact.field==='email'?254:40}
      readOnly={!!contact.challenge||busy} value={contact.value} onChange={event=>setContact({...contact,value:event.target.value})}/>
    </label>
    {contact.challenge&&<div className="learner-profile-code-grid">
     {contact.demo&&<p className="small muted">در دمو، کد نمونهٔ ایمیل ۱۲۳۴۵۶ و کد نمونهٔ پیامک ۶۵۴۳۲۱ است.</p>}
     <label className="field">کد ایمیل قبلی<input required dir="ltr" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" value={emailCode} onChange={event=>setEmailCode(normalizeCode(event.target.value))}/></label>
     <label className="field">کد پیامک شمارهٔ قبلی<input required dir="ltr" inputMode="numeric" pattern="[0-9]{6}" value={phoneCode} onChange={event=>setPhoneCode(normalizeCode(event.target.value))}/></label>
    </div>}
    <div className="actions"><button className="btn primary" type="submit" disabled={busy}>{contact.challenge?'تأیید و ثبت تغییر':'ارسال کدهای تأیید'}</button>
     <button className="btn" type="button" disabled={busy} onClick={()=>{setContact(undefined);setError('')}}>انصراف</button></div>
   </form>}
   <div className="actions learner-profile-access">
    <button className="btn" type="button" onClick={()=>{setError('');setPasswordOpen(value=>!value)}}><KeyRound size={17}/>تغییر رمز عبور</button>
    <button className="btn" type="button" onClick={()=>setLogoutOpen(true)}><LogOut size={17}/>خروج از حساب</button>
   </div>
   {passwordOpen&&<form className="learner-profile-form" onSubmit={event=>{
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    if(form.get('password')!==form.get('confirm')){setError('رمز عبور جدید با تکرار آن یکسان نیست.');return}
    void action(async()=>{
     const result=await post<{message?:string}>('/api/auth/change',{current:form.get('current'),password:form.get('password')});
     setPasswordOpen(false);setMessage(result.message??'رمز عبور تغییر کرد.');
    });
   }}>
    <label className="field">رمز عبور فعلی<input name="current" type="password" dir="ltr" autoComplete="current-password" required maxLength={128}/></label>
    <label className="field">رمز عبور جدید<input name="password" type="password" dir="ltr" autoComplete="new-password" required minLength={8} maxLength={128}/></label>
    <label className="field">تکرار رمز عبور جدید<input name="confirm" type="password" dir="ltr" autoComplete="new-password" required minLength={8} maxLength={128}/></label>
    <button className="btn primary" type="submit" disabled={busy}>ذخیرهٔ رمز عبور</button>
   </form>}
  </>}
  <AlertDialog open={logoutOpen} onOpenChange={value=>{if(!busy)setLogoutOpen(value)}}>
   <AlertDialogContent dir="rtl"><AlertDialogHeader><AlertDialogTitle>از حساب خارج می‌شوید؟</AlertDialogTitle>
    <AlertDialogDescription>برای دسترسی دوباره به پنل باید وارد حساب شوید.</AlertDialogDescription></AlertDialogHeader>
    <AlertDialogFooter><AlertDialogCancel disabled={busy}>بازگشت</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={event=>{
     event.preventDefault();void action(async()=>{try{await post('/api/auth/logout');window.location.assign('/signin')}catch(error){setLogoutOpen(false);throw error}});
    }}>تأیید خروج</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
  </AlertDialog>
 </section>;
}
