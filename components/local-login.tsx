'use client';
import '@/app/messaging-security.css';
import {DocumentLink} from '@/components/document-link';
import {useCurrentTime} from '@/hooks/use-current-time';
import {useBrowserPreference} from '@/hooks/use-browser-preference';
import {AccountContactFields} from './account-contact-fields';
import {LoginCaptcha} from './login-captcha';
import {useState} from 'react';
import {CircleAlert, CircleCheck, Clock3, Info, LoaderCircle, TriangleAlert} from 'lucide-react';
import {PasswordField} from '@/components/password-field';
import {localizedApiMessage} from '@/lib/client-json';
import {isVeryWeakPassword, passwordValid} from '@/lib/password-policy';
import {normalizeRecoveryCode} from '@/lib/recovery-policy';

type Step='signup'|'login'|'request'|'verify'|'new-password'|'change'|'manual';
type Reply={next?:string;reset?:boolean;error?:string;code?:string;message?:string;challenge?:string;grant?:string;resendAfter?:number};
type Notice={tone:'error'|'warning'|'success'|'info';title:string;detail:string};
type FieldErrors=Partial<Record<string,string>>;
const noticeIcon={error:CircleAlert,warning:TriangleAlert,success:CircleCheck,info:Info};
const captchaSteps:readonly Step[]=['signup','request','manual'];

class AccountRequestError extends Error {
 constructor(message:string, readonly status:number, readonly code?:string){
  super(message);
 }
}

function FieldError({name,errors}:{name:string;errors:FieldErrors}){
 return errors[name]&&<small id={'auth-error-'+name} className="auth-field-error">
  <CircleAlert size={15} aria-hidden="true"/>{errors[name]}
 </small>;
}

function validateFields(step:Step,form:HTMLFormElement,values:FormData,captchaReady:boolean,usesCaptcha:boolean){
 const errors:FieldErrors={};
 const value=(name:string)=>String(values.get(name)??'');
 if(step==='signup'&&value('name').trim().length<2)errors.name='نام و نام خانوادگی را با حداقل ۲ نویسه وارد کنید.';
 if((step==='login'||step==='manual')&&!value('username').trim())errors.username='نام کاربری را وارد کنید.';
 if(step==='signup'&&!/^[a-z0-9][a-z0-9_.-]{2,39}$/i.test(value('username').trim()))
  errors.username='نام کاربری باید ۳ تا ۴۰ نویسه باشد، با حرف انگلیسی یا عدد شروع شود و فقط نقطه، خط تیره و زیرخط هم می‌پذیرد.';
 if(step==='request'&&(form.elements.namedItem('email') as HTMLInputElement).matches(':invalid'))
  errors.email='نشانی ایمیل ثبت‌شده را کامل وارد کنید.';
 if(step==='verify'&&!/^[0-9]{6}$/.test(value('code')))errors.code='هر ۶ رقم کد ایمیل را وارد کنید.';
 if(step==='manual'&&!/^[a-f0-9]{64}$/i.test(value('code').trim()))errors.code='کد ۶۴ نویسه‌ای را که مدیر داده است، کامل وارد کنید.';
 if(form.elements.namedItem('current')&&!value('current'))errors.current='رمز فعلی را وارد کنید.';
 if(step==='login'&&!value('password'))errors.password='رمز عبور را وارد کنید.';
 if(step==='signup'||step==='new-password'||step==='change'||step==='manual'){
  if(!passwordValid(value('password')))errors.password='رمز عبور باید ۸ تا ۱۲۸ نویسه داشته باشد.';
  else if(isVeryWeakPassword(value('password')))errors.password='این رمز به‌راحتی حدس زده می‌شود. یک رمز قوی‌تر انتخاب کنید.';
 }
 if(usesCaptcha&&(!captchaReady||value('captchaAnswer').length!==6))
  errors.captchaAnswer=captchaReady?'هر ۶ رقم داخل تصویر را وارد کنید.':'برای وارد کردن کد، تصویر امنیتی را دریافت کنید.';
 return errors;
}
export default function LocalLogin({initial,forced,allowSitesOwner=true}:{initial:'login'|'reset'|'change',forced:boolean,allowSitesOwner?:boolean}){
 const [captcha,setCaptcha]=useState({captchaId:'',captchaCode:''}),[captchaReset,setCaptchaReset]=useState(0);
 const [step,setStep]=useState<Step>(initial==='reset'?'request':initial);
 const [lang]=useBrowserPreference<'fa'|'en'>('mahela-language','fa','en');
 const [submitted,setSubmitted]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState<Notice|null>(null),[email,setEmail]=useState(''),[code,setCode]=useState('');
 const [errors,setErrors]=useState<FieldErrors>({});
 const [challenge,setChallenge]=useState(''),[grant,setGrant]=useState(''),[deadline,setDeadline]=useState(0);
 const now=useCurrentTime(1000);
 const remaining=deadline?Math.max(0,Math.ceil((deadline-now)/1000)):0;
 const NoticeIcon=notice?noticeIcon[notice.tone]:null;
 const [loginCheck,setLoginCheck]=useState(false);
 const usesCaptcha=captchaSteps.includes(step)||(step==='login'&&loginCheck);
 const fieldA11y=(name:string)=>({
  'aria-invalid':Boolean(errors[name])||undefined,
  'aria-describedby':errors[name]?'auth-error-'+name:undefined,
 });
 const titles:Record<Step,string>={signup:'ساخت حساب زبان‌آموز',login:'ورود به حساب Classer',request:'بازیابی رمز عبور',verify:'تأیید کد بازیابی','new-password':'تعیین رمز جدید',change:'تغییر رمز عبور',manual:'بازیابی با کد مدیر'};
 const help=step==='signup'?'پس از ساخت حساب می‌توانید از صفحهٔ معلم درخواست کلاس بدهید.':step==='request'?'ایمیلی را وارد کنید که هنگام ساخت حساب در سایت ثبت شده است.':step==='verify'?'کد ۶رقمی ایمیل را وارد کنید. کد تا ۱۰ دقیقه معتبر است و حداکثر ۵ بار می‌توانید آن را امتحان کنید.':step==='new-password'?'ایمیل تأیید شد. تا ۵ دقیقه فرصت دارید رمز تازه تعیین کنید.':step==='manual'?'این بخش فقط برای کد بلند بازیابی است که مدیر شخصاً به شما داده است.':forced?'پیش از ورود به پنل، رمز موقت خود را تغییر دهید.':'برای ورود، نام کاربری و رمز عبور خود را وارد کنید.';
 async function call(action:string,body:Record<string,unknown>){
  const r=await fetch('/api/auth/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,...(['login','reset','recovery-request','signup'].includes(action)?captcha:{})})});
  const j=await r.json().catch(()=>null) as Reply|null;
  if(!r.ok)throw new AccountRequestError(localizedApiMessage(j?.error||'دوباره تلاش کنید. اگر خطا تکرار شد با مدیر سایت تماس بگیرید.',lang),r.status,j?.code);
  if(!j)throw Error('پاسخ سرور دریافت نشد. دوباره تلاش کنید.');
  return j;
 }
 async function requestCode(){
  const j=await call('recovery-request',{email});
  if(!j.challenge)throw Error('پاسخ بازیابی معتبر نیست. دوباره تلاش کنید.');
  setChallenge(j.challenge);setGrant('');setCode('');
  setDeadline(Date.now()+(j.resendAfter??60)*1000);setStep('verify');
  setNotice({tone:'info',title:'ایمیل را بررسی کنید',detail:j.message??'ایمیل و پوشهٔ هرزنامه را بررسی کنید.'});
 }
 function moveTo(next:Step){setStep(next);setNotice(null);setErrors({});setSubmitted(false);setCaptcha({captchaId:'',captchaCode:''})}
 function begin(){setChallenge('');setGrant('');setCode('');moveTo('request')}
 function resend(){moveTo('request');setNotice({tone:'info',title:'ارسال دوبارهٔ کد بازیابی',detail:'برای ارسال دوباره، کد تصویر تازه را وارد کنید.'})}

 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(busy||(step==='request'&&remaining>0))return;
  const formElement=e.currentTarget;
  const values=new FormData(formElement);
  const validation=validateFields(step,formElement,values,Boolean(captcha.captchaId),usesCaptcha);
  const invalidContact=step==='signup'&&(!values.get('contactEmailValid')||!values.get('contactPhoneValid'));
  setErrors(validation);
  setNotice(null);
  if(step==='signup')setSubmitted(true);
  if(Object.keys(validation).length||invalidContact){
   setNotice({tone:'error',title:'فرم را بررسی کنید',detail:'برای ادامه، قسمت‌های مشخص‌شده را اصلاح کنید.'});
   requestAnimationFrame(()=>{
    const firstInvalid=formElement.querySelector<HTMLElement>('input[aria-invalid="true"]:not(:disabled)');
    (firstInvalid??formElement.querySelector<HTMLElement>('.captcha-refresh:not(:disabled)'))?.focus();
   });
   return;
  }
  values.delete('captchaAnswer');
  const form=Object.fromEntries(values);
  setBusy(true);
  try{
   if(step==='request'){await requestCode();return}
   if(step==='verify'){
    const j=await call('recovery-verify',{challenge,code});
    if(!j.grant)throw Error('تأیید کد انجام نشد. دوباره تلاش کنید.');
    setGrant(j.grant);setCode('');setStep('new-password');return;
   }
   const action=step==='new-password'?'recovery-reset':step==='manual'?'reset':step;
   const j=await call(action,step==='new-password'?{grant,password:form.password}:form);
   if(j.reset){
    moveTo('login');setGrant('');setChallenge('');setCode('');setDeadline(0);
    setNotice({tone:'success',title:'رمز عبور تغییر کرد',detail:'با نام کاربری و رمز جدید وارد شوید.'});return;
   }
   if(j.next?.startsWith('/')&&!j.next.startsWith('//')){
    const bookingReturn=new URLSearchParams(window.location.search).get('booking');
    const learnerDestination=j.next==='/student'||step==='signup';
    window.location.assign(learnerDestination&&bookingReturn&&/^\/teachers\/[a-z0-9_-]+$/i.test(bookingReturn)?bookingReturn:j.next);
    return;
   }
   throw Error('پاسخ سرور کامل نبود. دوباره تلاش کنید.');
  }catch(cause){
   const fallback=step==='signup'?'ساخت حساب انجام نشد':step==='login'?'ورود انجام نشد':'عملیات انجام نشد';
   if(cause instanceof AccountRequestError&&cause.code==='captcha_required'){
    setLoginCheck(true);
    setNotice({tone:'warning',title:'بررسی امنیتی لازم است',detail:cause.message});
   }else if(cause instanceof AccountRequestError&&cause.code==='invalid_captcha'){
    if(step==='login')setLoginCheck(true);
    setErrors({captchaAnswer:'کد درست نبود یا اعتبارش تمام شد. کد تصویر تازه را وارد کنید.'});
   }else if(cause instanceof AccountRequestError&&cause.status===429){
    setNotice({tone:'warning',title:'تعداد تلاش‌ها بیش از حد مجاز است',detail:'مدتی صبر کنید و دوباره تلاش کنید.'});
   }else{
    setNotice({tone:'error',title:fallback,detail:cause instanceof TypeError?'اتصال به سرور برقرار نشد. اینترنت خود را بررسی کنید و دوباره تلاش کنید.':(cause as Error).message});
   }
  }finally{
   setBusy(false);
   if(usesCaptcha){setCaptcha({captchaId:'',captchaCode:''});setCaptchaReset(value=>value+1)}
  }
 }
 return <main className="classer-login local-account-login"><header className="local-login-brand"><DocumentLink href="/">Class<span>er</span>.</DocumentLink><p>ورود امن به حساب شما</p></header><section className="panel"><div className="panel-head"><div><h1>{titles[step]}</h1><p>{help}</p></div></div>
 <form className="panel-body account-fields auth-fields" key={step} noValidate onSubmit={submit} onChange={e=>{
  if(!(e.target instanceof HTMLInputElement))return;
  const {name}=e.target;
  if(errors[name])setErrors(previous=>({...previous,[name]:undefined}));
 }}>
 {notice&&NoticeIcon&&<div className="auth-notice" data-tone={notice.tone} role={notice.tone==='error'||notice.tone==='warning'?'alert':'status'}>
  <span className="auth-notice-icon"><NoticeIcon size={20} aria-hidden="true"/></span>
  <div><strong>{notice.title}</strong><p>{notice.detail}</p></div>
 </div>}
 {step==='request'&&<><label className="field">ایمیل ثبت‌شده<input name="email" type="email" dir="ltr" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} {...fieldA11y('email')}/><FieldError name="email" errors={errors}/></label><small>اگر ایمیلی برای حساب ثبت نشده یا به آن دسترسی ندارید، از مدیر سایت کمک بگیرید.</small></>}
 {step==='signup'&&<>
  <label className="field">نام و نام خانوادگی *<input name="name" autoComplete="name" required minLength={2} maxLength={100} {...fieldA11y('name')}/><FieldError name="name" errors={errors}/></label>
  <AccountContactFields lang={lang} submitted={submitted} markRequired/>
  <label className="field">نام کاربری *<input name="username" dir="ltr" autoComplete="username" required maxLength={40} {...fieldA11y('username')}/><FieldError name="username" errors={errors}/></label>
  <PasswordField label="رمز عبور *" error={errors.password}/>
 </>}
 {(step==='login'||step==='manual')&&<label className="field">نام کاربری<input name="username" dir="ltr" autoCapitalize="none" spellCheck={false} autoComplete="username" required maxLength={40} {...fieldA11y('username')}/><FieldError name="username" errors={errors}/></label>}
 {step==='verify'&&<><p className="small">ایمیل واردشده: <bdi>{email}</bdi></p><label className="field">کد ۶رقمی<input name="code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" minLength={6} maxLength={6} value={code} onChange={e=>setCode(normalizeRecoveryCode(e.target.value))} placeholder="000000" {...fieldA11y('code')}/><FieldError name="code" errors={errors}/></label></>}
 {step==='manual'&&<label className="field">کد بازیابی مدیر<input name="code" dir="ltr" autoComplete="one-time-code" required minLength={64} maxLength={64} {...fieldA11y('code')}/><FieldError name="code" errors={errors}/></label>}
 {step==='change'&&!forced&&<label className="field">رمز فعلی<input name="current" type="password" dir="ltr" autoComplete="current-password" required maxLength={128} {...fieldA11y('current')}/><FieldError name="current" errors={errors}/></label>}
 {step==='login'?<label className="field">رمز عبور<input name="password" dir="ltr" type="password" autoComplete="current-password" required minLength={1} maxLength={128} {...fieldA11y('password')}/><FieldError name="password" errors={errors}/></label>:(step==='new-password'||step==='change'||step==='manual')&&<PasswordField label="رمز جدید" error={errors.password}/>}
 {usesCaptcha&&<><div className="auth-honeypot" aria-hidden="true"><label>Website<input name="website" type="text" tabIndex={-1} autoComplete="off"/></label></div><LoginCaptcha reset={captchaReset} busy={busy} error={errors.captchaAnswer} onChange={setCaptcha}/></>}
 <button className="btn primary auth-submit" disabled={busy||(step==='request'&&remaining>0)} aria-busy={busy} data-action="save">
  {busy&&<LoaderCircle className="captcha-spinner" size={17} aria-hidden="true"/>}
  {step==='request'&&remaining>0&&<Clock3 size={16} aria-hidden="true"/>}
  {busy?'لطفاً صبر کنید…':step==='signup'?'ساخت حساب زبان‌آموز':step==='request'?(remaining>0?'ارسال دوباره تا '+remaining+' ثانیهٔ دیگر':'ارسال کد به ایمیل'):step==='verify'?'تأیید کد':step==='new-password'?'ذخیرهٔ رمز جدید':titles[step]}</button>
 {step==='verify'&&<div className="account-fields"><button type="button" className="btn" disabled={busy||remaining>0} onClick={()=>void resend()} data-action="save">{remaining>0?'ارسال مجدد تا '+remaining+' ثانیهٔ دیگر':'ارسال مجدد کد'}</button><button type="button" className="text-link" disabled={busy} onClick={begin}>اصلاح آدرس ایمیل</button></div>}
 {step==='new-password'&&<button type="button" className="text-link" disabled={busy} onClick={begin} data-action="warning">شروع دوبارهٔ بازیابی</button>}
 {step==='login'?<button type="button" className="text-link" disabled={busy} onClick={begin}>رمز عبور را فراموش کرده‌ام</button>:<DocumentLink className="text-link" href="/signin">بازگشت به ورود</DocumentLink>}
 {step==='request'&&<button type="button" className="text-link" disabled={busy} onClick={()=>moveTo('manual')}>کد بازیابی مدیر را دارم</button>}
 {step==='signup'&&<small>فیلدهای ستاره‌دار الزامی‌اند.</small>}
 {step==='login'&&<button className="btn" type="button" disabled={busy} onClick={()=>moveTo('signup')}>ساخت حساب زبان‌آموز</button>}
 {step==='login'&&allowSitesOwner&&<details className="owner-login-option"><summary>ورود اختیاری مالک سایت</summary><DocumentLink className="text-link" href="/signin-with-chatgpt?return_to=%2Fadmin" target="_top">ورود مالک با ChatGPT</DocumentLink></details>}
 <DocumentLink className="text-link" href="/">صفحهٔ اصلی</DocumentLink>
 </form></section></main>;
}

