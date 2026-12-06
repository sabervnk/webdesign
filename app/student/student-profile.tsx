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
const normalizeCode=(value:string)=>value.replace(/[۰-۹٠-٩]/g,digit=>String(digit.charCodeAt(0)&15)).replace(/\D/g,'').slice(0,6);

export function StudentProfile({gender,lang='fa'}:{gender?:string;lang?:'fa'|'en'}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const [profile,setProfile]=useState<Profile>();
 const [crop,setCrop]=useState<File>();
 const [contact,setContact]=useState<{field:ContactField;value:string;challenge?:string;demo?:boolean}>();
 const [emailCode,setEmailCode]=useState(''),[phoneCode,setPhoneCode]=useState('');
 const [passwordOpen,setPasswordOpen]=useState(false),[logoutOpen,setLogoutOpen]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 useEffect(()=>{
  const abort=new AbortController();
  fetch(path,{cache:'no-store',signal:abort.signal}).then(async response=>{
   if(!response.ok)throw await responseError(response,lang==='fa'?'دریافت پروفایل ممکن نشد.':'Could not load the profile.');
   const result=await response.json() as Profile;
   if(!abort.signal.aborted)setProfile(result);
  }).catch(reason=>{if(!abort.signal.aborted)setError(reason.message)});
  return()=>abort.abort();
 },[lang]);
 async function post<TResult>(url:string,value?:object){
  const response=await fetch(url,{method:'POST',...(value?{headers:{'Content-Type':'application/json'},body:JSON.stringify(value)}:{})});
  if(!response.ok)throw await responseError(response,t('عملیات انجام نشد. دوباره تلاش کنید.','The action failed. Try again.'));
  return await response.json() as TResult;
 }
 async function action(work:()=>Promise<void>){
  if(busy)return;
  setBusy(true);setError('');setMessage('');
  try{await work()}catch(error){setError((error as Error).message)}
  finally{setBusy(false)}
 }
 const contactLabel=contact?.field==='email'?t('آدرس ایمیل','Email address'):t('شمارهٔ موبایل','Mobile number');
 return <section className="learner-profile">
  <header className="learner-section-heading"><div><h2>{t('پروفایل من','My profile')}</h2><p>{t('عکس، اطلاعات تماس و دسترسی به حساب','Photo, contact details, and account access')}</p></div><UserRound size={22}/></header>
  {message&&<DashboardNotice tone="success" title={message}/>}
  {error&&<p className="form-error" role="alert">{error}</p>}
  {!profile&&!error&&<p role="status">{t('در حال دریافت پروفایل…','Loading your profile…')}</p>}
  {profile&&<>
   <div className="learner-profile-photo">
    <div className="learner-profile-avatar"><ProfileAvatar photo={profile.photo} gender={gender} size={72} eager/></div>
    <div><strong dir="auto">{profile.name}</strong><p className="small muted">{t('عکس حساب زبان‌آموز','Student account photo')}</p></div>
    <label className="btn compact"><Camera size={17}/>{t('تغییر عکس','Change photo')}
     <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" aria-label={t('تغییر عکس پروفایل','Change profile photo')} onChange={event=>{
      const file=event.target.files?.[0];event.target.value='';
      if(!file)return;
      if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10*1024*1024){
       setError(t('تصویر PNG، JPG یا WebP تا ۱۰ مگابایت انتخاب کنید.','Select a PNG, JPG or WebP image up to 10 MB.'));return;
      }
      setError('');setCrop(file);
     }}/>
    </label>
   </div>
   {crop&&<PhotoCrop file={crop} t={t} onClose={()=>setCrop(undefined)} onSave={async blob=>{
    const response=await fetch('/api/student/photo',{method:'POST',headers:{'Content-Type':'image/webp'},body:blob});
    if(!response.ok)throw await responseError(response,t('ذخیرهٔ عکس ممکن نشد.','Could not save the photo.'));
    const result=await response.json() as {url:string};
    setProfile({...profile,photo:result.url});setMessage(t('عکس پروفایل ذخیره شد.','Profile photo saved.'));
   }}/>}
   <div className="learner-profile-contacts">
    {([['email',t('آدرس ایمیل','Email address'),Mail],['phone',t('شمارهٔ موبایل','Mobile number'),Phone]] as const).map(([field,label,Icon])=>
     <div className="learner-profile-contact" key={field}><Icon size={19} aria-hidden="true"/><div><span>{label}</span><bdi dir="ltr">{profile[field]||'—'}</bdi></div>
      <button type="button" className="btn compact" disabled={busy} onClick={()=>{setError('');setMessage('');setEmailCode('');setPhoneCode('');setContact({field,value:''})}}>{t('تغییر','Change')}<span className="sr-only"> {label}</span></button>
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
      setMessage(t('اطلاعات تماس تغییر کرد و به مدیر سایت اطلاع داده شد.','Contact details updated and the administrator was notified.'));
     }
    });
   }}>
    <h3><ShieldCheck size={19}/> {t('تغییر '+contactLabel,'Change '+contactLabel.toLowerCase())}</h3>
    <p className="small muted">{contact.challenge?t('دو کد ارسال‌شده به ایمیل و موبایل قبلی را وارد کنید.','Enter the two codes sent to your current email and mobile.'):t('برای ثبت تغییر، به ایمیل و شمارهٔ موبایل فعلی یک کد جداگانه ارسال می‌شود.','A separate code will be sent to your current email and mobile.')}</p>
    <label className="field">{t(contactLabel+' جدید','New '+contactLabel.toLowerCase())}
     <input type={contact.field==='email'?'email':'tel'} dir="ltr" required maxLength={contact.field==='email'?254:40}
      readOnly={!!contact.challenge||busy} value={contact.value} onChange={event=>setContact({...contact,value:event.target.value})}/>
    </label>
    {contact.challenge&&<div className="learner-profile-code-grid">
     {contact.demo&&<p className="small muted">{t('در دمو، کد نمونهٔ ایمیل ۱۲۳۴۵۶ و کد نمونهٔ پیامک ۶۵۴۳۲۱ است.','Demo codes are 123456 for email and 654321 for SMS.')}</p>}
     <label className="field">{t('کد ایمیل قبلی','Code sent to your current email')}<input required dir="ltr" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" value={emailCode} onChange={event=>setEmailCode(normalizeCode(event.target.value))}/></label>
     <label className="field">{t('کد پیامک شمارهٔ قبلی','Code sent to your current mobile')}<input required dir="ltr" inputMode="numeric" pattern="[0-9]{6}" value={phoneCode} onChange={event=>setPhoneCode(normalizeCode(event.target.value))}/></label>
    </div>}
    <div className="actions"><button className="btn primary" type="submit" disabled={busy}>{contact.challenge?t('تأیید و ثبت تغییر','Verify and save'):t('ارسال کدهای تأیید','Send verification codes')}</button>
     <button className="btn" type="button" disabled={busy} onClick={()=>{setContact(undefined);setError('')}}>{t('انصراف','Cancel')}</button></div>
   </form>}
   <div className="learner-profile-access"><h3>{t('امنیت حساب','Account security')}</h3><div className="actions">
    <button className="btn" type="button" aria-expanded={passwordOpen} aria-controls="learner-password-form" onClick={()=>{setError('');setPasswordOpen(value=>!value)}}><KeyRound size={17}/>{t('تغییر رمز عبور','Change password')}</button>
    <button className="btn" type="button" onClick={()=>setLogoutOpen(true)}><LogOut size={17}/>{t('خروج از حساب','Sign out')}</button>
   </div></div>
   {passwordOpen&&<form className="learner-profile-form" id="learner-password-form" onSubmit={event=>{
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    if(form.get('password')!==form.get('confirm')){setError(t('رمز عبور جدید با تکرار آن یکسان نیست.','The new passwords do not match.'));return}
    void action(async()=>{
     const result=await post<{message?:string}>('/api/auth/change',{current:form.get('current'),password:form.get('password')});
     setPasswordOpen(false);setMessage(result.message??t('رمز عبور تغییر کرد.','Password changed.'));
    });
   }}>
    <label className="field">{t('رمز عبور فعلی','Current password')}<input name="current" type="password" dir="ltr" autoComplete="current-password" required maxLength={128}/></label>
    <label className="field">{t('رمز عبور جدید','New password')}<input name="password" type="password" dir="ltr" autoComplete="new-password" required minLength={8} maxLength={128}/></label>
    <label className="field">{t('تکرار رمز عبور جدید','Confirm new password')}<input name="confirm" type="password" dir="ltr" autoComplete="new-password" required minLength={8} maxLength={128}/></label>
    <button className="btn primary" type="submit" disabled={busy}>{t('ذخیرهٔ رمز عبور','Save password')}</button>
   </form>}
  </>}
  <AlertDialog open={logoutOpen} onOpenChange={value=>{if(!busy)setLogoutOpen(value)}}>
   <AlertDialogContent dir={lang==='fa'?'rtl':'ltr'}><AlertDialogHeader><AlertDialogTitle>{t('از حساب خارج می‌شوید؟','Sign out?')}</AlertDialogTitle>
    <AlertDialogDescription>{t('برای دسترسی دوباره به پنل باید وارد حساب شوید.','Sign in again to open your student portal.')}</AlertDialogDescription></AlertDialogHeader>
    <AlertDialogFooter><AlertDialogCancel disabled={busy}>{t('بازگشت','Go back')}</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={event=>{
     event.preventDefault();void action(async()=>{try{await post('/api/auth/logout');window.location.assign(new URL('/signin',window.location.origin))}catch(error){setLogoutOpen(false);throw error}});
    }}>{t('تأیید خروج','Confirm sign-out')}</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
  </AlertDialog>
 </section>;
}
