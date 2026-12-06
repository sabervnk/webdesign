'use client';
import {useBrowserPreference} from '@/hooks/use-browser-preference';
import {localizedApiMessage} from '@/lib/client-json';
import Link from 'next/link';
import '../private-panel.css';
import {ProfileAvatar} from '@/components/profile-avatar';
import {useSiteConfirmation} from '@/components/site-confirmation';
import {AccountContactFields} from '@/components/account-contact-fields';
import {financeResponse,type FinanceTeacher} from '@/lib/client-response-schemas';
import {learnerKey} from '@/lib/admin-learner';
import {Pagination,usePagination} from '@/components/pagination';
import {SearchInput} from '@/components/search-input';
import {useRouter,useSearchParams} from 'next/navigation';
import {LayoutDashboard,Users,GraduationCap,Inbox,Wallet,ShieldCheck,Globe,Menu,X,ArrowUpRight,Palette,BookOpen} from 'lucide-react';
import React,{useEffectEvent,useEffect,useState,useRef} from 'react';
import {useCopyValue} from '@/components/site-copy-provider';
import {PasswordField} from '@/components/password-field';
import {AdminFinance} from '@/components/admin-finance';
import {AdminOverview} from '@/components/admin-overview';
import {DashboardClock} from '@/components/dashboard-clock';
import {AccountLinks} from '@/components/account-links';
import {ClassroomSettings} from '@/components/classroom-settings';
import {AdminInbox} from '@/components/admin-inbox';
import {AdminDirectory,type DirectoryTeacher} from './directory';

type Account={id:string;username:string;name:string;email:string;phone:string;role:'admin'|'teacher'|'student';active:number;teacher_id:string|null;student_id:string|null;must_change:number;legacy?:number;recordOnly?:boolean};
const roles=['admin','teacher','student'] as const;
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

function Accounts({me,superAdmin,teachers,error,lang,initialAccount,initialTeacher,initialStudent,profileOnly}:{me:string;superAdmin:boolean;teachers:DirectoryTeacher[];error:string;lang:'fa'|'en';initialAccount:string;initialTeacher:string;initialStudent:string;profileOnly:boolean}){
 const confirmAction=useSiteConfirmation();
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const [profiles,setProfiles]=useState<FinanceTeacher[]>([]);
 const [contactSubmitted,setContactSubmitted]=useState(false);
 const [rows,setRows]=useState<Account[]>([]),[editing,setEditing]=useState<Account|null>(null),[role,setRole]=useState<Account['role']>('teacher'),[teacher,setTeacher]=useState(''),[selectedStudent,setSelectedStudent]=useState(''),[note,setNote]=useState(''),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[search,setSearch]=useState('');
 const url='/api/admin/accounts';const [accountRole,setAccountRole]=useState('');
 async function reload(){
  const [accounts,finance]=await Promise.allSettled([
   api<{accounts:Account[]}>(url),
   api<unknown>('/api/admin/finance?view=roster').then(payload=>financeResponse.parse(payload)),
  ]);
  if(accounts.status==='fulfilled')setRows(accounts.value.accounts);
  else setNote(String(accounts.reason));
  const directory=finance.status==='fulfilled'?finance.value.teachers:[];
  setProfiles(directory);
  if(finance.status==='rejected')setNote(t('پرونده‌های زبان‌آموزان بارگیری نشدند.','Learner records could not be loaded.'));
  return {accounts:accounts.status==='fulfilled'?accounts.value.accounts:[],directory};
 }
 function select(a:Account|null){
  setEditing(a);setRole(a?.role??'teacher');setTeacher(a?.teacher_id??'');setSelectedStudent(a?.student_id??'');
  setCode('');setNote('');setContactSubmitted(false);
 }
 function learnerRow(profile:FinanceTeacher,student:FinanceTeacher['students'][number]):Account{
  return {id:'learner:'+learnerKey(profile.id,student.id),name:student.name,email:student.email??'',phone:student.phone??'',
   role:'student',username:'',active:1,must_change:0,teacher_id:profile.id,student_id:student.id,recordOnly:true};
 }
 const loadInitial=useEffectEvent(async (isCurrent:()=>boolean)=>{
   const {accounts,directory}=await reload();
   if(!isCurrent())return;
   const matching=initialAccount?accounts.find(account=>account.id===initialAccount):
    accounts.find(account=>initialTeacher&&initialStudent&&account.teacher_id===initialTeacher&&account.student_id===initialStudent);
   const profile=directory.find(item=>item.id===initialTeacher);
   const student=profile?.students.find(item=>item.id===initialStudent);
   if(matching)select(matching);
   else if(profile&&student)select(learnerRow(profile,student));
 });
 useEffect(()=>{
  let current=true;
  const timer=setTimeout(()=>void loadInitial(()=>current),0);
  return()=>{current=false;clearTimeout(timer)};
 },[initialAccount,initialTeacher,initialStudent]);
 const roster=role==='student'?profiles.find(profile=>profile.id===teacher)?.students??[]:[];
 const linked=new Map(rows.filter(row=>row.role==='student'&&row.teacher_id&&row.student_id).map(row=>[learnerKey(row.teacher_id!,row.student_id!),row]));
 const unlinked=profiles.flatMap(profile=>profile.students.filter(student=>!linked.has(learnerKey(profile.id,student.id))).map(student=>learnerRow(profile,student)));
 const learners=rows.filter(row=>row.role==='student').length;
 const creating=!!(editing?.recordOnly||editing?.legacy),editExisting=!!editing&&!creating;
 const teacherName=(id:string|null)=>teachers.find(teacher=>teacher.id===id)?.name;
 const accountGender=(account:Account)=>account.role==='teacher'?teachers.find(item=>item.id===account.id)?.gender:
  account.role==='student'?profiles.find(item=>item.id===account.teacher_id)?.students.find(item=>item.id===account.student_id)?.gender:undefined;
 const roleName=(value:Account['role'])=>({admin:t('مدیر','Administrator'),teacher:t('معلم','Teacher'),student:t('زبان‌آموز','Learner')})[value];
 const visible=[...rows,...unlinked].filter(account=>(!accountRole||account.role===accountRole)&&
  [account.name,account.username,account.email,account.phone,teacherName(account.teacher_id)].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
 const page=usePagination(visible.length,search+'|'+accountRole,visible.findIndex(account=>account.id===initialAccount||
  !!initialTeacher&&!!initialStudent&&account.teacher_id===initialTeacher&&account.student_id===initialStudent));
 const profileHref=(account:Account)=>{
  const params=new URLSearchParams(account.role==='teacher'?{section:'teachers',teacher:account.id}:account.role==='student'&&account.teacher_id&&account.student_id?
   {section:'learners',teacher:account.teacher_id,student:account.student_id}:{section:'users',account:account.id,profile:'1'});
  return '/admin?'+params.toString();
 };
 async function mutate(method:string,b:unknown){
  setBusy(true);setNote('');setCode('');
  try{const saved=await api<{code?:string}>(url,method,b);if(saved.code){setCode(saved.code);setNote(t("کد بازیابی فقط یک بار و تا ۳۰ دقیقه معتبر است. آن را از مسیر امن به کاربر بدهید.","The recovery code is valid once and expires in 30 minutes. Share it securely with the user."))}else{select(null);setNote(t("تغییر ذخیره شد.","Changes saved."));await reload();window.dispatchEvent(new Event('classer-accounts-updated'))}}
  catch(e){setNote((e as Error).message)}finally{setBusy(false)}
 }
 return <section className="panel list-sticky-panel"><div className="panel-head"><div><h2>{t("کاربران و دسترسی‌ها","Users & access")}</h2><p>{t('حساب‌ها و پرونده‌های متصل','Accounts and linked profiles')}</p><p role="status">{learners.toLocaleString(lang==='fa'?'fa-IR':'en-GB')} {t('حساب زبان‌آموز','learner accounts')} · {unlinked.length.toLocaleString(lang==='fa'?'fa-IR':'en-GB')} {t('پرونده بدون حساب ورود','learner records without login')}</p></div><button className="btn" type="button" onClick={()=>select(null)}>{t("کاربر جدید","New user")}</button></div><div className="panel-body admin-split">
  <div className="account-fields"><div className="list-sticky-tools account-list-filters"><label className="field">{t("جست‌وجوی کاربر","Search users")}<SearchInput value={search} onChange={e=>setSearch(e.target.value)}/></label><label className="field">{t("نقش حساب","Account role")}<select value={accountRole} onChange={e=>setAccountRole(e.target.value)}><option value="">{t("همه نقش‌ها","All roles")}</option>{roles.map(id=><option key={id} value={id}>{roleName(id)}</option>)}</select></label></div><ul className="admin-list">{visible.slice(page.start,page.end).map(a=><li key={a.id}><button type="button" aria-pressed={editing?.id===a.id} onClick={()=>select(a)}><span className="admin-account-avatar"><ProfileAvatar gender={accountGender(a)} size={36}/></span><strong>{a.name}</strong>{a.username&&<> · <bdi>{a.username}</bdi></>}<small>{roleName(a.role)}{teacherName(a.teacher_id)&&' · '+teacherName(a.teacher_id)} · {a.recordOnly||a.legacy?t('بدون حساب ورود','No login account'):a.active?t('فعال','Active'):t('غیرفعال','Inactive')}</small></button></li>)}</ul><Pagination value={page} lang={lang}/></div>
  <div className="account-fields"><h3>{editing?(profileOnly?t('پروندهٔ ','Profile for '):creating?t('ایجاد حساب برای ','Create account for '):t('ویرایش ','Edit '))+editing.name:t('ایجاد کاربر','Create account')}</h3>
  {editing&&!profileOnly&&<Link className="btn account-profile-link" href={profileHref(editing)}>{t('مشاهدهٔ پرونده','View profile')}<ArrowUpRight size={15} aria-hidden="true"/></Link>}
  {profileOnly&&editing&&<Link className="btn" href={'/admin?section=users&account='+encodeURIComponent(editing.id)}>{t('بازگشت به حساب','Back to account')}</Link>}
  {profileOnly&&!!editing||editing?.id===me||editing?.role==='admin'&&!superAdmin?<div className="account-fields"><p>{profileOnly?roleName(editing!.role):editing?.id===me?t("برای تغییر رمز حساب خود، از دکمهٔ تغییر رمز بالای پنل استفاده کنید.","Use Change password at the top of this panel to update your password."):t("اطلاعات این حساب قابل مشاهده است؛ تغییر دسترسی و رمز مدیران با سوپرادمین است.","You can view this account. Only the owner can change administrator access or passwords.")}</p><dl className="admin-account-facts"><div><dt>{t("نام نمایشی","Display name")}</dt><dd>{editing?.name}</dd></div><div><dt>{t("نام کاربری","Username")}</dt><dd><bdi>{editing?.username}</bdi></dd></div><div><dt>{t("ایمیل","Email")}</dt><dd><bdi>{editing?.email}</bdi></dd></div><div><dt>{t("شماره تماس","Phone")}</dt><dd><bdi>{editing?.phone}</bdi></dd></div></dl></div>:<form className="account-fields" key={editing?.id??'new'} noValidate onSubmit={event=>{
   event.preventDefault();setContactSubmitted(true);setNote('');
   const form=event.currentTarget,values=Object.fromEntries(new FormData(form));
   if(!values.contactEmailValid||!values.phone)return;
   if(!form.checkValidity()){setNote(t('فیلدهای الزامی و نام کاربری را بررسی کنید.','Check the required fields and username format.'));return;}
   const data={...values};delete data.contactEmailValid;
   void mutate(editExisting?'PATCH':'POST',{...data,id:editExisting?editing?.id:undefined,email:String(data.email).trim(),role,teacherId:teacher,studentId:selectedStudent,active:data.active==='on'});
  }}>
   <div className="form-grid"><label className="field">{t("نام نمایشی","Display name")}<input name="name" required minLength={2} maxLength={100} defaultValue={editing?.name}/></label><label className="field">{t("نام کاربری","Username")}<input name="username" required minLength={3} maxLength={40} pattern="[a-zA-Z0-9][a-zA-Z0-9_.\-]{2,39}" dir="ltr" defaultValue={editing?.username}/></label><AccountContactFields email={editing?.email} phone={editing?.phone} lang={lang} submitted={contactSubmitted}/><label className="field">{t("نقش","Role")}<select value={role} onChange={e=>{setRole(e.target.value as Account['role']);setTeacher('');setSelectedStudent('')}}>{roles.filter(id=>superAdmin||id!=='admin').map(id=><option key={id} value={id}>{roleName(id)}</option>)}</select></label></div>
   {!editExisting&&<PasswordField label={t("رمز موقت","Temporary password")}/>}
   {!editExisting&&role==='teacher'&&<label className="field">{t("اتصال اختیاری به فضای معلم قبلی","Link to an existing teacher workspace")}<select name="existingTeacher" defaultValue={editing?.legacy?editing.id:''}><option value="">{t("فضای تازه","New workspace")}</option>{teachers.filter(t=>!t.hasAccount).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
   {role==='student'&&<div className="form-grid"><label className="field">{t("معلم","Teacher")}<select required value={teacher} onChange={e=>{setTeacher(e.target.value);setSelectedStudent('')}}><option value="">{t("انتخاب معلم","Select a teacher")}</option>{teachers.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label><label className="field">{t("زبان‌آموز","Learner")}<select required value={selectedStudent} onChange={e=>setSelectedStudent(e.target.value)}><option value="">{t("انتخاب از پروندهٔ معلم","Select from the teacher’s roster")}</option>{roster.map(s=><option key={s.id} value={s.id} disabled={!!s.accountId&&editing?.id!==s.accountId}>{s.name}{s.accountId&&editing?.id!==s.accountId?' · '+t('حساب دارد','Has an account'):''}</option>)}</select></label></div>}
   <label><input type="checkbox" name="active" defaultChecked={editing?!!editing.active:true}/> {t("حساب فعال باشد","Account is active")}</label><button className="btn primary" disabled={busy} data-action="save">{editExisting?t('ذخیرهٔ تغییرات','Save changes'):t('ایجاد حساب','Create account')}</button><p className="password-hint">{t("ایمیل","Email")} و تلفن همراه الزامی‌اند. کاربر پس از اولین ورود باید رمز موقت را تغییر دهد.</p>
  </form>}
  {!profileOnly&&editExisting&&editing&&editing.id!==me&&(superAdmin||editing.role!=='admin')&&<div className="account-fields"><div className="actions"><button className="btn" type="button" disabled={busy||!editing.active} onClick={()=>void mutate('PATCH',{id:editing.id,action:'recovery'})}>{t("ساخت کد بازیابی","Generate recovery code")}</button><button className="btn danger" type="button" disabled={busy||!editing.active} onClick={()=>void mutate('PATCH',{id:editing.id,action:'deactivate'})} data-action="warning">{t("غیرفعال‌کردن حساب","Deactivate account")}</button>{superAdmin&&editing.role!=='teacher'&&<button className="btn danger" type="button" disabled={busy} onClick={async()=>{if(await confirmAction('accountDelete',{name:editing.name,danger:true}))void mutate('DELETE',{id:editing.id})}} data-action="danger">{t("حذف دائمی کاربر","Permanently delete user")}</button>}</div><form className="account-fields" onSubmit={e=>{e.preventDefault();void mutate('PATCH',{id:editing.id,action:'password',password:new FormData(e.currentTarget).get('password')})}}><PasswordField key={editing.id} label={t("تنظیم رمز موقت جدید","Set a new temporary password")}/><button className="btn" disabled={busy} data-action="save">{t("ثبت رمز موقت","Save temporary password")}</button></form></div>}
  {code&&<label className="field">{t("کد بازیابی یک‌بارمصرف","One-time recovery code")}<input dir="ltr" readOnly value={code}/></label>}
  <Feedback value={localizedApiMessage(note||error,lang)}/></div>
 </div></section>;
}
export default function AdminPanel({local,me,superAdmin,displayName}:{local:boolean;me:string;superAdmin:boolean;displayName:string}){
 const [lang,setLang]=useBrowserPreference<'fa'|'en'>('mahela-language','fa','en');const [mobile,setMobile]=useState(false);const router=useRouter(),params=useSearchParams(),requested=params.get('section');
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
 useEffect(()=>{document.documentElement.lang=lang;document.documentElement.dir=lang==='fa'?'rtl':'ltr'},[lang]);
 const brand=useCopyValue('site.brand',lang,'Classer');
 return <main dir={lang==='fa'?'rtl':'ltr'} className={'admin-shell'+(mobile?' admin-menu-open':'')}><button className="admin-menu-backdrop" aria-label={t('بستن فهرست','Close menu')} onClick={()=>setMobile(false)}/><aside className="admin-navigation"><Link target="_blank" rel="noopener noreferrer" className="admin-brand" href="/admin"><span><ShieldCheck size={24}/></span><div><strong>{brand}</strong><small>{t('مرکز مدیریت','ADMINISTRATION')}</small></div></Link><span className="admin-navigation-label">{t('مدیریت مجموعه','WORKSPACE')}</span><nav aria-label={t('بخش‌های مدیریت','Administration sections')}>{sections.map(([key,Icon,label])=><button type="button" key={key} aria-current={tab===key?'page':undefined} onClick={()=>navigate(key)}><Icon size={18}/><span>{label}</span></button>)}</nav><div className="admin-navigation-content"><Palette size={20}/><strong>{t('استودیوی محتوای سایت','Site content studio')}</strong><p>{t('صفحهٔ اصلی، متن‌ها و هویت سایت','Homepage, copy and site identity')}</p><Link href="/admin/content">{t('ورود به استودیو','Open studio')}<ArrowUpRight size={15}/></Link></div><footer><span className="admin-avatar"><ProfileAvatar size={44}/></span><div><strong>{displayName}</strong><small>{superAdmin?t('مالک و سوپرادمین','Owner & super admin'):t('مدیر سایت','Site administrator')}</small></div></footer></aside><div className="admin-main"><header className="admin-topbar" ref={topbar}><div className="admin-breadcrumb"><button className="icon-button admin-menu-trigger" onClick={()=>setMobile(!mobile)} aria-label={t('فهرست مدیریت','Admin menu')}>{mobile?<X/>:<Menu/>}</button><Link href="/admin">{t('مدیریت سایت','Administration')}</Link><b>/</b><strong>{sections.find(([key])=>key===tab)?.[2]}</strong></div><div className="admin-topbar-actions"><button type="button" className="btn compact" onClick={()=>setLang(lang==='fa'?'en':'fa')}><Globe size={14}/>{lang==='fa'?'EN':'فارسی'}</button><Link className="btn compact" href="/" target="_blank" rel="noopener noreferrer">{t('دیدن سایت','View site')}<ArrowUpRight size={14}/></Link><AccountLinks local={local} lang={lang}/></div></header><div className="admin-page-content"><div className="admin-page-title"><div><span className="admin-eyebrow">{t('کنترل، هماهنگی و رشد','ORGANIZE · CONNECT · GROW')}</span><h1>{sections.find(([key])=>key===tab)?.[2]}</h1><p>{t('مدیریت یکپارچهٔ کاربران، کلاس‌ها، درخواست‌ها و امور مالی مجموعه.','Manage your users, teaching records, incoming requests and finances.')}</p></div><DashboardClock lang={lang}/></div>{tab==='overview'?<><AdminOverview lang={lang} superAdmin={superAdmin} onNavigate={navigate}/><ClassroomSettings/></>:tab==='users'?<Accounts me={me} superAdmin={superAdmin} teachers={directory.items} error={directory.error} lang={lang} initialAccount={params.get('account')??''} initialTeacher={params.get('teacher')??''} initialStudent={params.get('student')??''} profileOnly={params.get('profile')==='1'}/>:tab==='teachers'||tab==='learners'?<AdminDirectory lang={lang} key={tab} view={tab} teachers={directory.items} teacherError={directory.error} initialTeacher={params.get('teacher')??''} initialLearner={params.get('student')??''} superAdmin={superAdmin}/>:tab==='finance'?<AdminFinance lang={lang}/>:<AdminInbox lang={lang}/>}</div></div></main>;
}
