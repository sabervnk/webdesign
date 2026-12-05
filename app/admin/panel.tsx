'use client';
import {SearchInput} from '@/components/search-input';
import {useRouter,useSearchParams} from 'next/navigation';
import {LayoutDashboard,Users,GraduationCap,Inbox,Wallet,ShieldCheck,Crown,Globe,Menu,X,ArrowUpRight,Palette,BookOpen} from 'lucide-react';
import React,{useEffect,useState,useRef} from 'react';
import {useCopyValue} from '@/components/site-copy-provider';
import {PasswordField} from '@/components/password-field';
import {AdminFinance} from '@/components/admin-finance';
import {AdminOverview} from '@/components/admin-overview';
import {DashboardClock} from '@/components/dashboard-clock';
import {AccountLinks} from '@/components/account-links';
import {ClassroomSettings} from '@/components/classroom-settings';
import {AdminInbox} from '@/components/admin-inbox';
import {AdminDirectory,type DirectoryTeacher} from './directory';

type Account={id:string;username:string;name:string;email:string;phone:string;role:'admin'|'teacher'|'student';active:number;teacher_id:string|null;student_id:string|null;must_change:number;legacy?:number};
const roles={admin:'مدیر',teacher:'معلم',student:'شاگرد'};
async function api<T>(url:string,method='GET',body?:unknown):Promise<T>{
 const response=await fetch(url,{method,cache:'no-store',...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
 const data=await response.json() as {error?:string};
 if(!response.ok)throw Error(data.error||(response.status===403?'اجازهٔ این عملیات را ندارید. دوباره وارد حساب مدیر شوید.':response.status===404?'این حساب پیدا نشد؛ فهرست را تازه کنید.':'ذخیره انجام نشد؛ اطلاعات و تداخل تغییرات را بررسی کنید.'));
 return data as T;
}
function Feedback({value}:{value:string}){return value?<p role="status" className="status-help">{value}</p>:null}
function useTeachers(){
 const [items,setItems]=useState<DirectoryTeacher[]>([]),[error,setError]=useState('');
 useEffect(()=>{const refresh=()=>api<{teachers:DirectoryTeacher[]}>('/api/admin/teachers').then(j=>{setItems(j.teachers);setError('')}).catch(e=>setError(e.message));void refresh();window.addEventListener('classer-accounts-updated',refresh);return()=>window.removeEventListener('classer-accounts-updated',refresh)},[]);
 return {items,error};
}

function Accounts({me,superAdmin,teachers,error}:{me:string;superAdmin:boolean;teachers:DirectoryTeacher[];error:string}){
 const [rows,setRows]=useState<Account[]>([]),[editing,setEditing]=useState<Account|null>(null),[role,setRole]=useState<Account['role']>('teacher'),[teacher,setTeacher]=useState(''),[roster,setRoster]=useState<{id:string;name:string}[]>([]),[selectedStudent,setSelectedStudent]=useState(''),[note,setNote]=useState(''),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[search,setSearch]=useState('');
 const url='/api/admin/accounts';const [accountRole,setAccountRole]=useState('');
 function reload(){return api<{accounts:Account[]}>(url).then(j=>setRows(j.accounts.filter(account=>!account.legacy))).catch(e=>setNote(e.message))}
 useEffect(()=>{void reload()},[]);
 useEffect(()=>{
  let active=true;setRoster([]);
  if(role==='student'&&teacher)api<{teachers:{students:{id:string;name:string}[]}[]}>('/api/admin/finance?ownerId='+encodeURIComponent(teacher)).then(j=>{if(active)setRoster(j.teachers[0]?.students??[])}).catch(e=>{if(active)setNote(e.message)});
  return ()=>{active=false};
 },[role,teacher]);
 function select(a:Account|null){setEditing(a);setRole(a?.role??'teacher');setTeacher(a?.teacher_id??'');setSelectedStudent(a?.student_id??'');setCode('');setNote('')}
 async function mutate(method:string,b:unknown){
  setBusy(true);setNote('');setCode('');
  try{const saved=await api<{code?:string}>(url,method,b);if(saved.code){setCode(saved.code);setNote('کد بازیابی فقط یک بار و تا ۳۰ دقیقه معتبر است. آن را از مسیر امن به کاربر بدهید.')}else{select(null);setNote('تغییر ذخیره شد.');await reload();window.dispatchEvent(new Event('classer-accounts-updated'))}}
  catch(e){setNote((e as Error).message)}finally{setBusy(false)}
 }
 return <section className="panel list-sticky-panel"><div className="panel-head"><div><h2>کاربران و دسترسی‌ها</h2><p>نام کاربری، رمز موقت، نقش، فعال‌سازی و بازیابی حساب.</p></div><button className="btn" type="button" onClick={()=>select(null)}>کاربر جدید</button></div><div className="panel-body admin-split">
  <div className="account-fields"><div className="list-sticky-tools account-list-filters"><label className="field">جست‌وجوی کاربر<SearchInput value={search} onChange={e=>setSearch(e.target.value)}/></label><label className="field">نقش حساب<select value={accountRole} onChange={e=>setAccountRole(e.target.value)}><option value="">همه نقش‌ها</option>{Object.entries(roles).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label></div><ul className="admin-list">{rows.filter(a=>(!accountRole||a.role===accountRole)&&(a.name+' '+a.username+' '+a.email).toLowerCase().includes(search.toLowerCase())).map(a=><li key={a.id}><button type="button" aria-pressed={editing?.id===a.id} onClick={()=>select(a)}><strong>{a.name}</strong> · <bdi>{a.username}</bdi><small>{roles[a.role]} · {a.active?'فعال':'غیرفعال'}</small></button></li>)}</ul></div>
  <div className="account-fields"><h3>{editing?'ویرایش '+editing.name:'ایجاد کاربر'}</h3>
  {editing?.id===me||editing?.role==='admin'&&!superAdmin?<div className="account-fields"><p>{editing?.id===me?'برای تغییر رمز حساب خود، از دکمهٔ تغییر رمز بالای پنل استفاده کنید.':'اطلاعات این حساب قابل مشاهده است؛ تغییر دسترسی و رمز مدیران با سوپرادمین است.'}</p><dl className="admin-account-facts"><div><dt>نام نمایشی</dt><dd>{editing?.name}</dd></div><div><dt>نام کاربری</dt><dd><bdi>{editing?.username}</bdi></dd></div><div><dt>ایمیل</dt><dd><bdi>{editing?.email}</bdi></dd></div><div><dt>شماره تماس</dt><dd><bdi>{editing?.phone}</bdi></dd></div></dl></div>:<form className="account-fields" key={editing?.id??'new'} onSubmit={e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget));void mutate(editing?'PATCH':'POST',{...v,id:editing?.id,role,teacherId:teacher,studentId:selectedStudent,active:v.active==='on'})}}>
   <div className="form-grid"><label className="field">نام نمایشی<input name="name" required minLength={2} maxLength={100} defaultValue={editing?.name}/></label><label className="field">نام کاربری<input name="username" required minLength={3} maxLength={40} pattern="[a-zA-Z0-9][a-zA-Z0-9_.\-]{2,39}" dir="ltr" defaultValue={editing?.username}/></label><label className="field">ایمیل<input name="email" type="email" dir="ltr" required maxLength={200} defaultValue={editing?.email}/></label><label className="field">شمارهٔ تلفن همراه<input name="phone" type="tel" dir="ltr" required maxLength={30} placeholder="+989121234567" defaultValue={editing?.phone}/></label><label className="field">نقش<select value={role} onChange={e=>{setRole(e.target.value as Account['role']);setTeacher('');setSelectedStudent('')}}>{Object.entries(roles).filter(([id])=>superAdmin||id!=='admin').map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label></div>
   {!editing&&<PasswordField label="رمز موقت"/>}
   {!editing&&role==='teacher'&&<label className="field">اتصال اختیاری به فضای معلم قبلی<select name="existingTeacher"><option value="">فضای تازه</option>{teachers.filter(t=>!t.hasAccount).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
   {role==='student'&&<div className="form-grid"><label className="field">معلم<select required value={teacher} onChange={e=>{setTeacher(e.target.value);setSelectedStudent('')}}><option value="">انتخاب معلم</option>{teachers.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label><label className="field">زبان‌آموز<select required value={selectedStudent} onChange={e=>setSelectedStudent(e.target.value)}><option value="">انتخاب از پروندهٔ معلم</option>{roster.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label></div>}
   <label><input type="checkbox" name="active" defaultChecked={editing?!!editing.active:true}/> حساب فعال باشد</label><button className="btn primary" disabled={busy} data-action="save">{editing?'ذخیرهٔ تغییرات':'ایجاد حساب'}</button><p className="password-hint">ایمیل و تلفن همراه الزامی‌اند. کاربر پس از اولین ورود باید رمز موقت را تغییر دهد.</p>
  </form>}
  {editing&&editing.id!==me&&(superAdmin||editing.role!=='admin')&&<div className="account-fields"><div className="actions"><button className="btn" type="button" disabled={busy||!editing.active} onClick={()=>void mutate('PATCH',{id:editing.id,action:'recovery'})}>ساخت کد بازیابی</button><button className="btn danger" type="button" disabled={busy||!editing.active} onClick={()=>void mutate('PATCH',{id:editing.id,action:'deactivate'})} data-action="warning">غیرفعال‌کردن حساب</button>{superAdmin&&editing.role!=='teacher'&&<button className="btn danger" type="button" disabled={busy} onClick={()=>{if(window.confirm('حذف دائمی «'+editing.name+'» و تمام اطلاعات وابسته؟'))void mutate('DELETE',{id:editing.id})}} data-action="danger">حذف دائمی کاربر</button>}</div><form className="account-fields" onSubmit={e=>{e.preventDefault();void mutate('PATCH',{id:editing.id,action:'password',password:new FormData(e.currentTarget).get('password')})}}><PasswordField key={editing.id} label="تنظیم رمز موقت جدید"/><button className="btn" disabled={busy} data-action="save">ثبت رمز موقت</button></form></div>}
  {code&&<label className="field">کد بازیابی یک‌بارمصرف<input dir="ltr" readOnly value={code}/></label>}
  <Feedback value={note||error}/></div>
 </div></section>;
}
export default function AdminPanel({local,me,superAdmin,displayName}:{local:boolean;me:string;superAdmin:boolean;displayName:string}){
 const [lang,setLang]=useState<'fa'|'en'>('fa'),[mobile,setMobile]=useState(false);const router=useRouter(),params=useSearchParams(),requested=params.get('section');
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const directory=useTeachers();
 const topbar=useRef<HTMLElement>(null);
 useEffect(()=>{
  const header=topbar.current;
  if(!header)return;
  const measure=()=>header.parentElement?.style.setProperty('--list-header-height',header.getBoundingClientRect().height+'px');
  measure();
  const observer=new ResizeObserver(measure);
  observer.observe(header);
  return()=>observer.disconnect();
 },[]);
 const sections=[['overview',LayoutDashboard,t('پیشخوان مدیریت','Overview')],['users',Users,t('کاربران و دسترسی‌ها','Users & access')],['learners',BookOpen,t('پروندهٔ زبان‌آموزان','Learner records')],['teachers',GraduationCap,t('معلم‌ها','Teachers')],['requests',Inbox,t('صندوق درخواست‌ها','Request inbox')],['finance',Wallet,t('شهریه و سهم‌ها','Fees & commissions')]] as const;
 const tab=sections.some(([key])=>key===requested)?requested!:'overview';const navigate=(key:string)=>{setMobile(false);router.replace('/admin?section='+key,{scroll:false})};
 useEffect(()=>{setLang(localStorage.getItem('mahela-language')==='en'?'en':'fa')},[]);useEffect(()=>{document.documentElement.lang=lang;document.documentElement.dir=lang==='fa'?'rtl':'ltr';localStorage.setItem('mahela-language',lang)},[lang]);
 const brand=useCopyValue('site.brand',lang,'Classer');
 return <main className={'admin-shell'+(mobile?' admin-menu-open':'')}><button className="admin-menu-backdrop" aria-label={t('بستن فهرست','Close menu')} onClick={()=>setMobile(false)}/><aside className="admin-navigation"><a target="_blank" rel="noopener noreferrer" className="admin-brand" href="/admin"><span><ShieldCheck size={24}/></span><div><strong>{brand}</strong><small>{t('مرکز مدیریت','ADMINISTRATION')}</small></div></a><span className="admin-navigation-label">{t('مدیریت مجموعه','WORKSPACE')}</span><nav aria-label={t('بخش‌های مدیریت','Administration sections')}>{sections.map(([key,Icon,label])=><button type="button" key={key} aria-current={tab===key?'page':undefined} onClick={()=>navigate(key)}><Icon size={18}/><span>{label}</span></button>)}</nav><div className="admin-navigation-content"><Palette size={20}/><strong>{t('استودیوی محتوای سایت','Site content studio')}</strong><p>{t('صفحهٔ اصلی، متن‌ها و هویت سایت','Homepage, copy and site identity')}</p><a href="/admin/content">{t('ورود به استودیو','Open studio')}<ArrowUpRight size={15}/></a></div><footer><span className="admin-avatar">{superAdmin?<Crown size={20}/>:<ShieldCheck size={20}/>}</span><div><strong>{displayName}</strong><small>{superAdmin?t('مالک و سوپرادمین','Owner & super admin'):t('مدیر سایت','Site administrator')}</small></div></footer></aside><div className="admin-main"><header className="admin-topbar" ref={topbar}><div className="admin-breadcrumb"><button className="icon-button admin-menu-trigger" onClick={()=>setMobile(!mobile)} aria-label={t('فهرست مدیریت','Admin menu')}>{mobile?<X/>:<Menu/>}</button><a href="/admin">{t('مدیریت سایت','Administration')}</a><b>/</b><strong>{sections.find(([key])=>key===tab)?.[2]}</strong></div><div className="admin-topbar-actions"><button type="button" className="btn compact" onClick={()=>setLang(lang==='fa'?'en':'fa')}><Globe size={14}/>{lang==='fa'?'EN':'فارسی'}</button><a className="btn compact" href="/" target="_blank" rel="noopener noreferrer">{t('دیدن سایت','View site')}<ArrowUpRight size={14}/></a><AccountLinks local={local}/></div></header><div className="admin-page-content"><div className="admin-page-title"><div><span className="admin-eyebrow">{t('کنترل، هماهنگی و رشد','ORGANIZE · CONNECT · GROW')}</span><h1>{sections.find(([key])=>key===tab)?.[2]}</h1><p>{t('مدیریت یکپارچهٔ کاربران، کلاس‌ها، درخواست‌ها و امور مالی مجموعه.','Manage your users, teaching records, incoming requests and finances.')}</p></div><DashboardClock/></div>{tab==='overview'?<><AdminOverview lang={lang} superAdmin={superAdmin} onNavigate={navigate}/><ClassroomSettings/></>:tab==='users'?<Accounts me={me} superAdmin={superAdmin} teachers={directory.items} error={directory.error}/>:tab==='teachers'||tab==='learners'?<AdminDirectory key={tab} view={tab} teachers={directory.items} teacherError={directory.error} initialTeacher={params.get('teacher')??''} initialLearner={params.get('student')??''} superAdmin={superAdmin}/>:tab==='finance'?<AdminFinance/>:<AdminInbox lang={lang}/>}</div></div></main>;
}
