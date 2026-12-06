'use client';
import {DocumentLink} from '@/components/document-link';
import {useCurrentTime} from '@/hooks/use-current-time';
import {useBrowserPreference} from '@/hooks/use-browser-preference';
import {AccountContactFields} from './account-contact-fields';
import {LoginCaptcha} from './login-captcha';
import {useState} from 'react';
import {PasswordField} from '@/components/password-field';
import {normalizeRecoveryCode} from '@/lib/recovery-policy';

type Step='signup'|'login'|'request'|'verify'|'new-password'|'change'|'manual';
type Reply={next?:string;reset?:boolean;error?:string;message?:string;challenge?:string;grant?:string;resendAfter?:number};
export default function LocalLogin({initial,forced}:{initial:'login'|'reset'|'change',forced:boolean}){
 const [captcha,setCaptcha]=useState({captchaId:'',captchaCode:''}),[captchaReset,setCaptchaReset]=useState(0);
 const [step,setStep]=useState<Step>(initial==='reset'?'request':initial);
 const [lang]=useBrowserPreference<'fa'|'en'>('mahela-language','fa','en');
 const [submitted,setSubmitted]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[email,setEmail]=useState(''),[code,setCode]=useState('');
 const [challenge,setChallenge]=useState(''),[grant,setGrant]=useState(''),[deadline,setDeadline]=useState(0);
 const now=useCurrentTime(1000);
 const remaining=deadline?Math.max(0,Math.ceil((deadline-now)/1000)):0;
 const titles:Record<Step,string>={signup:'ساخت حساب زبان‌آموز',login:'ورود به حساب Classer',request:'بازیابی رمز عبور',verify:'تأیید کد بازیابی','new-password':'تعیین رمز جدید',change:'تغییر رمز عبور',manual:'بازیابی با کد مدیر'};
 const help=step==='signup'?'پس از ساخت حساب می‌توانید از صفحهٔ معلم درخواست کلاس بدهید.':step==='request'?'ایمیلی را وارد کنید که هنگام ساخت حساب در سایت ثبت شده است.':step==='verify'?'کد ۶رقمی ایمیل را وارد کنید. کد تا ۱۰ دقیقه معتبر است و حداکثر ۵ بار می‌توانید آن را امتحان کنید.':step==='new-password'?'ایمیل تأیید شد. تا ۵ دقیقه فرصت دارید رمز تازه تعیین کنید.':step==='manual'?'این بخش فقط برای کد بلند بازیابی است که مدیر شخصاً به شما داده است.':forced?'پیش از ورود به پنل، رمز موقت خود را تغییر دهید.':'با نام کاربری و رمزی که مدیر سایت ساخته وارد شوید؛ حساب ChatGPT لازم نیست.';
 async function call(action:string,body:Record<string,unknown>){
  const r=await fetch('/api/auth/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,...(['login','reset','recovery-request','signup'].includes(action)?captcha:{})})});
  const j=await r.json() as Reply;
  if(!r.ok)throw Error(j.error||'عملیات انجام نشد.');
  return j;
 }
 async function requestCode(){
  const j=await call('recovery-request',{email});
  if(!j.challenge)throw Error('پاسخ بازیابی معتبر نیست. دوباره تلاش کنید.');
  setChallenge(j.challenge);setGrant('');setCode('');
  setDeadline(Date.now()+(j.resendAfter??60)*1000);setStep('verify');setMessage(j.message??'ایمیل و پوشهٔ هرزنامه را بررسی کنید.');
 }
 function begin(){setChallenge('');setGrant('');setCode('');setStep('request');setMessage('')}
 function resend(){setStep('request');setMessage('برای ارسال دوباره، تصویر امنیتی تازه را وارد کنید.');setCaptchaReset(v=>v+1)}

 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setMessage('');
  try{
   if(step==='signup')setSubmitted(true);
   const form=Object.fromEntries(new FormData(e.currentTarget));
   if(step==='signup'&&(!form.name||!form.contactEmailValid||!form.contactPhoneValid||!form.username||!form.password)){
    if(!form.name||!form.username||!form.password)setMessage('فیلدهای ستاره‌دار را تکمیل کنید.');
    return;
   }
   if(step==='request'){await requestCode();return}
   if(step==='verify'){
    const j=await call('recovery-verify',{challenge,code});
    if(!j.grant)throw Error('تأیید کد انجام نشد. دوباره تلاش کنید.');
    setGrant(j.grant);setCode('');setStep('new-password');return;
   }
   const action=step==='new-password'?'recovery-reset':step==='manual'?'reset':step;
   const j=await call(action,step==='new-password'?{grant,password:form.password}:form);
   if(j.reset){
    setStep('login');setGrant('');setChallenge('');setCode('');setDeadline(0);
    setMessage('رمز تغییر کرد و ورودهای قبلی پایان یافتند. با نام کاربری و رمز جدید وارد شوید.');return;
   }
   if(j.next?.startsWith('/')&&!j.next.startsWith('//')){
    const bookingReturn=new URLSearchParams(window.location.search).get('booking');
    const learnerDestination=j.next==='/student'||step==='signup';
    window.location.assign(learnerDestination&&bookingReturn&&/^\/teachers\/[a-z0-9_-]+$/i.test(bookingReturn)?bookingReturn:j.next);
   }
  }catch(e){setMessage((e as Error).message)}finally{setBusy(false);if(step==='signup'||step==='login'||step==='manual'||step==='request')setCaptchaReset(v=>v+1)}
 }
 return <main className="classer-login local-account-login"><header className="local-login-brand"><DocumentLink href="/">Class<span>er</span>.</DocumentLink><p>ورود امن به حساب شما</p></header><section className="panel"><div className="panel-head"><div><h1>{titles[step]}</h1><p>{help}</p></div></div>
 <form className="panel-body account-fields" key={step} noValidate={step==='signup'} onSubmit={submit}>
 {step==='request'&&<><label className="field">ایمیل ثبت‌شده<input name="email" type="email" dir="ltr" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label><small>اگر ایمیلی برای حساب ثبت نشده یا به آن دسترسی ندارید، از مدیر سایت کمک بگیرید.</small></>}
 {step==='signup'&&<>
  <label className="field">نام و نام خانوادگی *<input name="name" autoComplete="name" required minLength={2} maxLength={100}/></label>
  <AccountContactFields lang={lang} submitted={submitted} markRequired/>
  <label className="field">نام کاربری *<input name="username" dir="ltr" autoComplete="username" required maxLength={40}/></label>
  <PasswordField label="رمز عبور *"/>
 </>}
 {(step==='login'||step==='manual')&&<label className="field">نام کاربری<input name="username" dir="ltr" autoCapitalize="none" spellCheck={false} autoComplete="username" required maxLength={40}/></label>}
 {step==='verify'&&<><p className="small">ایمیل واردشده: <bdi>{email}</bdi></p><label className="field">کد ۶رقمی<input name="code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" minLength={6} maxLength={6} value={code} onChange={e=>setCode(normalizeRecoveryCode(e.target.value))} placeholder="000000"/></label></>}
 {step==='manual'&&<label className="field">کد بازیابی مدیر<input name="code" dir="ltr" autoComplete="one-time-code" required minLength={64} maxLength={64}/></label>}
 {step==='change'&&!forced&&<label className="field">رمز فعلی<input name="current" type="password" dir="ltr" autoComplete="current-password" required maxLength={128}/></label>}
 {step==='login'?<label className="field">رمز عبور<input name="password" dir="ltr" type="password" autoComplete="current-password" required minLength={1} maxLength={128}/></label>:(step==='new-password'||step==='change'||step==='manual')&&<PasswordField label="رمز جدید"/>}
 {(step==='signup'||step==='login'||step==='manual'||step==='request')&&<><div className="auth-honeypot" aria-hidden="true"><label>Website<input name="website" type="text" tabIndex={-1} autoComplete="off"/></label></div><LoginCaptcha key={step} reset={captchaReset} onChange={setCaptcha}/></>}
 {message&&<p role="status" className="status-help">{message}</p>}
 <button className="btn primary" disabled={busy||(step==='request'&&remaining>0)||((step==='signup'||step==='login'||step==='request'||step==='manual')&&(!captcha.captchaId||captcha.captchaCode.length!==6))} data-action="save">{busy?'لطفاً صبر کنید…':step==='signup'?'ساخت حساب زبان‌آموز':step==='request'?(remaining>0?'ارسال دوباره تا '+remaining+' ثانیهٔ دیگر':'ارسال کد به ایمیل'):step==='verify'?'تأیید کد':step==='new-password'?'ذخیرهٔ رمز جدید':titles[step]}</button>
 {step==='verify'&&<div className="account-fields"><button type="button" className="btn" disabled={busy||remaining>0} onClick={()=>void resend()} data-action="save">{remaining>0?'ارسال مجدد تا '+remaining+' ثانیهٔ دیگر':'ارسال مجدد کد'}</button><button type="button" className="text-link" disabled={busy} onClick={begin}>اصلاح آدرس ایمیل</button></div>}
 {step==='new-password'&&<button type="button" className="text-link" disabled={busy} onClick={begin} data-action="warning">شروع دوبارهٔ بازیابی</button>}
 {step==='login'?<button type="button" className="text-link" disabled={busy} onClick={begin}>رمز عبور را فراموش کرده‌ام</button>:<DocumentLink className="text-link" href="/signin">بازگشت به ورود</DocumentLink>}
 {step==='request'&&<button type="button" className="text-link" disabled={busy} onClick={()=>{setStep('manual');setMessage('')}}>کد بازیابی مدیر را دارم</button>}
 {step==='login'&&<button className="btn" type="button" onClick={()=>{setStep('signup');setMessage('');setCaptchaReset(v=>v+1)}}>ساخت حساب زبان‌آموز</button>}
 {step==='login'&&<details className="owner-login-option"><summary>ورود اختیاری مالک سایت</summary><DocumentLink className="text-link" href="/signin-with-chatgpt?return_to=%2Fadmin" target="_top">ورود مالک با ChatGPT</DocumentLink></details>}
 <DocumentLink className="text-link" href="/">صفحهٔ اصلی</DocumentLink>
 </form></section></main>;
}

