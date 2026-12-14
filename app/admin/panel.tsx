'use client';
import '@/app/admin-design.css';
import '@/app/profile-layout.css';
import '@/app/messaging-security.css';
import '@/app/admin-profile-polish.css';
import {TeacherReviews} from '@/components/teacher-reviews';
import {ThemeToggle} from '@/components/theme-toggle';
import {SearchableNativeSelect} from '@/components/searchable-select';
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
import {LayoutDashboard,Users,GraduationCap,Inbox,Wallet,ShieldCheck,Globe,Menu,X,ArrowUpRight,Palette,BookOpen,Plus} from 'lucide-react';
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

function Accounts({me,superAdmin,teachers,error,lang,initialAccount,initialTeacher,initialStudent,initialRole,profileOnly}:{me:string;superAdmin:boolean;teachers:DirectoryTeacher[];error:string;lang:'fa'|'en';initialAccount:string;initialTeacher:string;initialStudent:string;initialRole:string;profileOnly:boolean}){
 const confirmAction=useSiteConfirmation();
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const [profiles,setProfiles]=useState<FinanceTeacher[]>([]);
 const [contactSubmitted,setContactSubmitted]=useState(false);
 const [editorOpen,setEditorOpen]=useState(false);
 const editorTitle=useRef<HTMLHeadingElement>(null);
 const [rows,setRows]=useState<Account[]>([]),[editing,setEditing]=useState<Account|null>(null),[role,setRole]=useState<Account['role']>('teacher'),[teacher,setTeacher]=useState(''),[selectedStudent,setSelectedStudent]=useState(''),[note,setNote]=useState(''),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[search,setSearch]=useState('');
 const url='/api/admin/accounts';const [accountRole,setAccountRole]=useState(initialRole);
 const [accountRolePreview,setAccountRolePreview]=useState<string[]|null>(null);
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
 function select(a:Account|null,showEditor=true){
  setEditorOpen(showEditor);setEditing(a);setRole(a?.role??'teacher');setTeacher(a?.teacher_id??'');setSelectedStudent(a?.student_id??'');
  setCode('');setNote('');setContactSubmitted(false);
 }
 function openEditor(account:Account|null){
  select(account);
  requestAnimationFrame(()=>editorTitle.current?.focus());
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
 const accountRoles=accountRolePreview??[accountRole];
 const visible=[...rows,...unlinked].filter(account=>(accountRoles.includes('')||accountRoles.includes(account.role))&&
  [account.name,account.username,account.email,account.phone,teacherName(account.teacher_id)].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
 const page=usePagination(visible.length,JSON.stringify([search,accountRoles]),visible.findIndex(account=>account.id===initialAccount||
  !!initialTeacher&&!!initialStudent&&account.teacher_id===initialTeacher&&account.student_id===initialStudent));
 const profileHref=(account:Account)=>{
  const params=new URLSearchParams(account.role==='teacher'?{section:'teachers',teacher:account.id}:account.role==='student'&&account.teacher_id&&account.student_id?
   {section:'learners',teacher:account.teacher_id,student:account.student_id}:{section:'users',account:account.id,profile:'1'});
  return '/admin?'+params.toString();
 };
 async function mutate(method:string,b:unknown){
  setBusy(true);setNote('');setCode('');
  try{const saved=await api<{code?:string}>(url,method,b);if(saved.code){setCode(saved.code);setNote(t("کد بازیابی فقط یک بار و تا ۳۰ دقیقه معتبر است. آن را از مسیر امن به کاربر بدهید.","The recovery code is valid once and expires in 30 minutes. Share it securely with the user."))}else{select(null,false);setNote(t("تغییر ذخیره شد.","Changes saved."));await reload();window.dispatchEvent(new Event('classer-accounts-updated'))}}
  catch(e){setNote((e as Error).message)}finally{setBusy(false)}
 }
 return <section className="panel list-sticky-panel"><div className="panel-head"><div><h2>{t("کاربران و دسترسی‌ها","Users & access")}</h2><p>{t('حساب‌ها و پرونده‌های متصل','Accounts and linked profiles')}</p><p role="status">{learners.toLocaleString(lang==='fa'?'fa-IR':'en-GB')} {t('حساب زبان‌آموز','learner accounts')} · {unlinked.length.toLocaleString(lang==='fa'?'fa-IR':'en-GB')} {t('پرونده بدون حساب ورود','learner records without login')}</p></div><button className="btn primary" type="button" onClick={()=>openEditor(null)}><Plus size={17} aria-hidden="true"/>{t("کاربر جدید","New user")}</button></div><div className="panel-body admin-split">
  <div className="account-fields"><div className="list-sticky-tools account-list-filters"><label className="field">{t("جست‌وجوی کاربر","Search users")}<SearchInput value={search} onChange={e=>setSearch(e.target.value)}/></label><label className="field">{t("نقش حساب","Account role")}<SearchableNativeSelect value={accountRole} onSearch={setAccountRolePreview} onChange={e=>setAccountRole(e.target.value)}><option value="">{t("همه نقش‌ها","All roles")}</option>{roles.map(id=><option key={id} value={id}>{roleName(id)}</option>)}</SearchableNativeSelect></label></div><ul className="admin-list">{visible.slice(page.start,page.end).map(a=><li key={a.id}><button type="button" aria-pressed={editing?.id===a.id} onClick={()=>openEditor(a)}><span className="admin-account-avatar"><ProfileAvatar gender={accountGender(a)} size={36}/></span><strong>{a.name}</strong>{a.username&&<> · <bdi>{a.username}</bdi></>}<small>{roleName(a.role)}{teacherName(a.teacher_id)&&' · '+teacherName(a.teacher_id)} · {a.recordOnly||a.legacy?t('بدون حساب ورود','No login account'):a.active?t('فعال','Active'):t('غیرفعال','Inactive')}</small></button></li>)}</ul>{!visible.length&&<p className="admin-directory-empty">{t("کاربری با این فیلترها پیدا نشد.","No users match these filters.")}</p>}<Pagination value={page} lang={lang}/></div>
  <div className="account-fields admin-account-editor">{editorOpen?<><h3 ref={editorTitle} tabIndex={-1}>{editing?(profileOnly?t('پروندهٔ ','Profile for '):creating?t('ایجاد حساب برای ','Create account for '):t('ویرایش ','Edit '))+editing.name:t('ایجاد کاربر','Create account')}</h3>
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
   <div className="form-grid"><label className="field">{t("نام نمایشی","Display name")}<input name="name" required minLength={2} maxLength={100} defaultValue={editing?.name}/></label><label className="field">{t("نام کاربری","Username")}<input name="username" required minLength={3} maxLength={40} pattern="[a-zA-Z0-9][a-zA-Z0-9_.\-]{2,39}" dir="ltr" defaultValue={editing?.username}/></label><AccountContactFields email={editing?.email} phone={editing?.phone} lang={lang} submitted={contactSubmitted}/><label className="field">{t("نقش","Role")}<SearchableNativeSelect value={role} onChange={e=>{setRole(e.target.value as Account['role']);setTeacher('');setSelectedStudent('')}}>{roles.filter(id=>superAdmin||id!=='admin').map(id=><option key={id} value={id}>{roleName(id)}</option>)}</SearchableNativeSelect></label></div>
   {!editExisting&&<PasswordField label={t("رمز موقت","Temporary password")}/>}
   {!editExisting&&role==='teacher'&&<label className="field">{t("اتصال اختیاری به فضای معلم قبلی","Link to an existing teacher workspace")}<SearchableNativeSelect name="existingTeacher" defaultValue={editing?.legacy?editing.id:''}><option value="">{t("فضای تازه","New workspace")}</option>{teachers.filter(t=>!t.hasAccount).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</SearchableNativeSelect></label>}
   {role==='student'&&<div className="form-grid"><label className="field">{t("معلم","Teacher")}<SearchableNativeSelect required value={teacher} onChange={e=>{setTeacher(e.target.value);setSelectedStudent('')}}><option value="">{t("انتخاب معلم","Select a teacher")}</option>{teachers.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</SearchableNativeSelect></label><label className="field">{t("زبان‌آموز","Learner")}<SearchableNativeSelect required value={selectedStudent} onChange={e=>setSelectedStudent(e.target.value)}><option value="">{t("انتخاب از پروندهٔ معلم","Select from the teacher’s roster")}</option>{roster.map(s=><option key={s.id} value={s.id} disabled={!!s.accountId&&editing?.id!==s.accountId}>{s.name}{s.accountId&&editing?.id!==s.accountId?' · '+t('حساب دارد','Has an account'):''}</option>)}</SearchableNativeSelect></label></div>}
   <label><input type="checkbox" name="active" defaultChecked={editing?!!editing.active:true}/> {t("حساب فعال باشد","Account is active")}</label><button className="btn primary" disabled={busy} data-action="save">{editExisting?t('ذخیرهٔ تغییرات','Save changes'):t('ایجاد حساب','Create account')}</button><p className="password-hint">{t("ایمیل","Email")} و تلفن همراه الزامی‌اند. کاربر پس از اولین ورود باید رمز موقت را تغییر دهد.</p>
  </form>}
  {!profileOnly&&editExisting&&editing&&editing.id!==me&&(superAdmin||editing.role!=='admin')&&<div className="account-fields"><div className="actions"><button className="btn" type="button" disabled={busy||!editing.active} onClick={()=>void mutate('PATCH',{id:editing.id,action:'recovery'})}>{t("ساخت کد بازیابی","Generate recovery code")}</button><button className="btn danger" type="button" disabled={busy||!editing.active} onClick={()=>void mutate('PATCH',{id:editing.id,action:'deactivate'})} data-action="warning">{t("غیرفعال‌کردن حساب","Deactivate account")}</button>{superAdmin&&editing.role!=='teacher'&&<button className="btn danger" type="button" disabled={busy} onClick={async()=>{if(await confirmAction('accountDelete',{name:editing.name,danger:true}))void mutate('DELETE',{id:editing.id})}} data-action="danger">{t("حذف دائمی کاربر","Permanently delete user")}</button>}</div><form className="account-fields admin-password-action" onSubmit={e=>{e.preventDefault();void mutate('PATCH',{id:editing.id,action:'password',password:new FormData(e.currentTarget).get('password')})}}><PasswordField key={editing.id} label={t("تنظیم رمز موقت جدید","Set a new temporary password")}/><button type="submit" className="btn primary" disabled={busy} data-action="save">{t("ثبت رمز موقت","Save temporary password")}</button></form></div>}
  {code&&<label className="field">{t("کد بازیابی یک‌بارمصرف","One-time recovery code")}<input dir="ltr" readOnly value={code}/></label>}
  </>:<div className="admin-empty admin-account-prompt"><Users size={26} aria-hidden="true"/><strong>{t("کاربری را انتخاب کنید","Select a user")}</strong><span>{t("برای ساخت حساب از «کاربر جدید» استفاده کنید.","Use New user to create an account.")}</span></div>}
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

 const sections=[
  {key:'overview',Icon:LayoutDashboard,label:t('پیشخوان مدیریت','Overview'),description:t('درخواست‌های تازه، وضعیت حساب‌ها و خلاصهٔ مالی را ببینید.','See new requests, account status and the finance summary.')},
  {key:'requests',Icon:Inbox,label:t('صندوق درخواست‌ها','Request inbox'),description:t('درخواست کلاس و پیام‌های تماس را بررسی و پیگیری کنید.','Review and follow up on class requests and contact messages.')},
  {key:'teachers',Icon:GraduationCap,label:t('معلم‌ها','Teachers'),description:t('پرونده و وضعیت حساب هر معلم را بررسی کنید.','Review teaching records and account status.')},
  {key:'learners',Icon:BookOpen,label:t('پروندهٔ زبان‌آموزان','Learner records'),description:t('پرونده، معلم و سابقهٔ تسویهٔ زبان‌آموزان را ببینید.','Find learner records, teachers and payment history.')},
  {key:'users',Icon:Users,label:t('کاربران و دسترسی‌ها','Users & access'),description:t('حساب‌های ورود و دسترسی کاربران را مدیریت کنید.','Manage sign-in accounts and user access.')},
  {key:'reviews',Icon:Inbox,label:t('نظرات معلم‌ها','Teacher reviews'),description:t('نظر شاگرد و پاسخ معلم را برای انتشار بررسی کنید.','Approve learner reviews and teacher replies before publication.')},
  {key:'finance',Icon:Wallet,label:t('شهریه و سهم‌ها','Fees & commissions'),description:t('شهریه و سهم‌ها را بر اساس معلم، ارز و وضعیت تسویه بررسی کنید.','Review fees and shares by teacher, currency and payment status.')},
 ] as const;
 const current=sections.find(section=>section.key===requested)??sections[0],tab=current.key;
 const groups=[
  {label:t('پیگیری','Operations'),sections:sections.slice(0,2)},
  {label:t('آموزش و دسترسی','Teaching & access'),sections:sections.slice(2,5)},
  {label:t('مالی و سایت','Finance & site'),sections:sections.slice(5)},
 ];
 const menuButton=useRef<HTMLButtonElement>(null),navigation=useRef<HTMLElement>(null),heading=useRef<HTMLHeadingElement>(null);
 const navigateFocus=useRef(false);
 function closeMenu(){setMobile(false);requestAnimationFrame(()=>menuButton.current?.focus())}
 function navigate(key:string,filters?:Record<string,string>){
  if(mobile)setMobile(false);
  if(tab===key){
   if(mobile)requestAnimationFrame(()=>heading.current?.focus());
  }else navigateFocus.current=true;
  router.replace('/admin?'+new URLSearchParams({section:key,...filters}),{scroll:false});
 }
 useEffect(()=>{
  if(mobile)navigation.current?.querySelector<HTMLButtonElement>('[aria-current=page]')?.focus();
 },[mobile]);
 useEffect(()=>{
  if(navigateFocus.current){heading.current?.focus();navigateFocus.current=false}
 },[tab]);
 useEffect(()=>{
  const desktop=window.matchMedia('(min-width:901px)');
  const sync=()=>{if(desktop.matches)setMobile(false)};
  desktop.addEventListener('change',sync);
  return()=>desktop.removeEventListener('change',sync);
 },[]);
 useEffect(()=>{document.documentElement.lang=lang;document.documentElement.dir=lang==='fa'?'rtl':'ltr'},[lang]);
 const brand=useCopyValue('site.brand',lang,'Classer');
 const requestStatus=params.get('status')==='new'?'new':'all',requestSearch=params.get('q')??'';
 return <main dir={lang==='fa'?'rtl':'ltr'} className={'admin-shell'+(mobile?' admin-menu-open':'')}>
  <button type="button" className="admin-menu-backdrop" tabIndex={-1} aria-label={t('بستن فهرست','Close menu')} onClick={closeMenu}/>
  <aside id="admin-navigation" className="admin-navigation" ref={navigation} onKeyDown={event=>{if(mobile&&event.key==='Escape'){event.preventDefault();closeMenu()}}}>
   <Link className="admin-brand" href="/admin" onClick={()=>setMobile(false)}>
    <span><ShieldCheck size={24} aria-hidden="true"/></span><div><strong>{brand}</strong><small>{t('مرکز مدیریت','Administration')}</small></div>
   </Link>
   <button type="button" className="admin-nav-close" onClick={closeMenu} aria-label={t("بستن فهرست","Close menu")}><X size={20} aria-hidden="true"/></button>
   <nav aria-label={t('بخش‌های مدیریت','Administration sections')}>
    {groups.map(({label,sections:items},index)=><div key={label} className="admin-nav-group">
     <p className="admin-navigation-label">{label}</p>
     {items.map(({key,Icon,label})=><button type="button" key={key} aria-current={tab===key?'page':undefined} onClick={()=>navigate(key)}><Icon size={19} aria-hidden="true"/><span>{label}</span></button>)}
     {index===groups.length-1&&<Link href="/admin/content"><Palette size={19} aria-hidden="true"/><span>{t('استودیوی محتوا','Content studio')}</span><ArrowUpRight size={14} aria-hidden="true"/></Link>}
    </div>)}
   </nav>
   <footer><span className="admin-avatar"><ProfileAvatar size={44}/></span><div><strong dir="auto">{displayName}</strong><small>{superAdmin?t('مالک و سوپرادمین','Owner & super admin'):t('مدیر سایت','Site administrator')}</small></div></footer>
  </aside>
  <div className="admin-main" inert={mobile}>
   <header className="admin-topbar" ref={topbar}>
    <div className="admin-breadcrumb">
     <button type="button" className="icon-button admin-menu-trigger" ref={menuButton} onClick={()=>mobile?closeMenu():setMobile(true)}
      aria-label={t('منوی مدیریت','Admin menu')} aria-expanded={mobile} aria-controls="admin-navigation">{mobile?<X aria-hidden="true"/>:<Menu aria-hidden="true"/>}</button>
     <Link href="/admin">{t('مدیریت سایت','Administration')}</Link><b aria-hidden="true">/</b><strong aria-current="page">{current.label}</strong>
    </div>
    <div className="admin-topbar-actions">
     <ThemeToggle lang={lang} className="btn compact"/>
     <button type="button" className="btn compact" onClick={()=>setLang(lang==='fa'?'en':'fa')}><Globe size={14} aria-hidden="true"/>{lang==='fa'?'EN':'فارسی'}</button>
     <Link className="btn compact" href="/" target="_blank" rel="noopener noreferrer">{t('دیدن سایت','View site')}<ArrowUpRight size={14} aria-hidden="true"/></Link>
     <AccountLinks local={local} lang={lang}/>
    </div>
   </header>
   <div className="admin-page-content">
    <div className="admin-page-title"><div><h1 ref={heading} tabIndex={-1}>{current.label}</h1><p>{current.description}</p></div>{tab==='overview'&&<DashboardClock lang={lang}/>}</div>
    {tab==='overview'?<><AdminOverview lang={lang} onNavigate={navigate}/><ClassroomSettings/></>:
     tab==='users'?<Accounts key={params.get('role')??''} initialRole={params.get('role')==='student'?'student':''} me={me} superAdmin={superAdmin} teachers={directory.items} error={directory.error} lang={lang} initialAccount={params.get('account')??''} initialTeacher={params.get('teacher')??''} initialStudent={params.get('student')??''} profileOnly={params.get('profile')==='1'}/>:
     tab==='teachers'||tab==='learners'?<AdminDirectory lang={lang} key={tab} view={tab} teachers={directory.items} teacherError={directory.error} initialTeacher={params.get('teacher')??''} initialLearner={params.get('student')??''} superAdmin={superAdmin}/>:
     tab==='reviews'?<TeacherReviews lang={lang} mode="admin"/>:tab==='finance'?<AdminFinance lang={lang}/>:<AdminInbox key={requestStatus+'|'+requestSearch} lang={lang} initialStatus={requestStatus} initialSearch={requestSearch}/>}
   </div>
  </div>
 </main>;
}
