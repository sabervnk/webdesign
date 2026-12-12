'use client';
import {SearchableNativeSelect} from '@/components/searchable-select';
import Link from 'next/link';

import {useSiteConfirmation} from '@/components/site-confirmation';
import {ProfileAvatar} from '@/components/profile-avatar';
import {SearchInput} from '@/components/search-input';
import {useCallback,useEffect,useMemo,useState} from 'react';
import {ArrowUpRight, Users, Wallet} from 'lucide-react';
import {CommissionSettings} from '@/components/commission-settings';
import {Pagination,usePagination} from '@/components/pagination';
import {displayDate} from '@/lib/date-display';
import {TeachingLanguageBadge} from '@/components/teaching-language';
import {readJson,responseError,localizedApiMessage} from '@/lib/client-json';
import {financeResponse,type FinanceTeacher,type FinanceSession} from '@/lib/client-response-schemas';
import {feeSplit,splitTotals} from '@/lib/finance';
import {billable,currencies,formatMoney,levels,skillKeys} from '@/lib/model';
import {languageCodes,languages,type TeachingLanguage} from '@/lib/teaching-languages';

export type DirectoryTeacher={
 id:string;name:string;published:number;hasAccount?:boolean|number;active?:number|null;
 email?:string;phone?:string;gender?:string;languages?:TeachingLanguage[];
 headline?:string;city?:string;experience?:number;publicId?:string|null;
};

type DirectoryRow={key:string;teacher:DirectoryTeacher;ledger?:FinanceTeacher;student?:FinanceTeacher['students'][number];sessions:FinanceSession[];status:string};

type Locale='fa'|'en';
const genderLabel:Record<string,[string,string]>={female:['زن','Female'],male:['مرد','Male'],other:['سایر','Other'],unspecified:['ثبت نشده','Unspecified']};
const genderGroup=(value?:string)=>value==='woman'?'female':value==='man'?'male':value??'unspecified';
const searchKey=(value:string)=>value.toLowerCase().trim().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c]+/g,' ');
function directoryLabels(lang:Locale){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const locale=lang==='fa'?'fa-IR':'en-GB';
 const number=new Intl.NumberFormat(locale,{maximumFractionDigits:2});
 const percentage=new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:2});
 return {t,number,percent:(part:number)=>percentage.format(part/100),genderName:(value?:string)=>
  (genderLabel[genderGroup(value)]??genderLabel.unspecified)[lang==='fa'?0:1]};
}

function Totals({sessions,lang}:{sessions:FinanceSession[];lang:Locale}){
 const {t}=directoryLabels(lang);
 if(!sessions.length)return <span className="admin-directory-muted">{t("شهریه‌ای ثبت نشده است","No tuition recorded")}</span>;
 const totals=splitTotals(sessions);
 return currencies.filter(currency=>sessions.some(session=>session.currency===currency)).map(currency=>
  <dl className="admin-directory-money" key={currency}>
   <div><dt>{t("کل شهریه","Total tuition")}</dt><dd>{formatMoney(totals[currency].total,currency,lang)}</dd></div>
   <div><dt>{t("سهم معلم","Teacher share")}</dt><dd>{formatMoney(totals[currency].teacher,currency,lang)}</dd></div>
   <div><dt>{t("سهم مالک","Owner share")}</dt><dd>{formatMoney(totals[currency].admin,currency,lang)}</dd></div>
  </dl>
 );
}

function Breakdown({sessions,lang}:{sessions:FinanceSession[];lang:Locale}){
 const {t}=directoryLabels(lang);
 return <div className="admin-directory-breakdown">
  <section><h4><span className="admin-directory-status due">{t("در انتظار تسویه","Outstanding")}</span></h4><Totals lang={lang} sessions={sessions.filter(session=>!session.paid)}/></section>
  <section><h4><span className="admin-directory-status active">{t("تسویه‌شده","Paid")}</span></h4><Totals lang={lang} sessions={sessions.filter(session=>session.paid)}/></section>
 </div>;
}

function TeacherRecord({teacher,finance,superAdmin,reload,lang}:{teacher:DirectoryTeacher;finance?:FinanceTeacher;superAdmin:boolean;reload:()=>Promise<void>;lang:Locale}){
 const {t,number,genderName}=directoryLabels(lang);
 const confirmAction=useSiteConfirmation();
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[feedback,setFeedback]=useState('');
 async function change(action:'activate'|'deactivate'|'delete'){
  const deletion=action==='delete';
  const question=deletion?'teacherDelete':action==='deactivate'?'teacherSuspend':'teacherActivate';
  if(!await confirmAction(question,{name:teacher.name,danger:deletion}))return;
  setBusy(true);setError('');setFeedback('');
  try{
   const response=await fetch('/api/admin/accounts',{method:deletion?'DELETE':'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:teacher.id,action})});
   if(!response.ok)throw await responseError(response,t("تغییر وضعیت معلم انجام نشد.","Could not update teacher status."));
   window.dispatchEvent(new Event('classer-accounts-updated'));
   if(deletion)await reload();
   else setFeedback(action==='activate'?t("ورود معلم فعال شد.","Teacher sign-in enabled."):t("ورود معلم تعلیق شد.","Teacher sign-in suspended."));
  }catch(error){setError((error as Error).message)}finally{setBusy(false)}
 }
 return <div className="admin-directory-detail">
  <dl className="admin-directory-facts">
   <div><dt>{t("جنسیت","Gender")}</dt><dd>{genderName(teacher.gender)}</dd></div>
   <div><dt>{t("شهر","City")}</dt><dd>{teacher.city||t("ثبت نشده","Not provided")}</dd></div>
   <div><dt>{t("سابقه","Experience")}</dt><dd>{teacher.experience?number.format(teacher.experience)+t(" سال"," years"):t("ثبت نشده","Not provided")}</dd></div>
   <div><dt>{t("ایمیل حساب","Account email")}</dt><dd><bdi>{teacher.email||t("ثبت نشده","Not provided")}</bdi></dd></div>
   <div><dt>{t("تلفن حساب","Account phone")}</dt><dd><bdi>{teacher.phone||t("ثبت نشده","Not provided")}</bdi></dd></div>
  </dl>
  <Breakdown lang={lang} sessions={finance?.sessions.filter(billable)??[]}/>
  {finance&&<CommissionSettings lang={lang} ownerId={teacher.id} onSaved={reload}/>}
  <div className="actions">
   {teacher.publicId&&!!teacher.published&&<Link className="btn" href={'/teachers/'+encodeURIComponent(teacher.publicId)} target="_blank" rel="noopener noreferrer">{t("پروفایل عمومی","Public profile")} <ArrowUpRight size={15}/></Link>}
   <Link className="btn" href={'/admin?section=learners&teacher='+encodeURIComponent(teacher.id)}>{t("زبان‌آموزان این معلم","This teacher’s learners")}</Link>
   <button type="button" className="btn" disabled={busy} data-action={teacher.active===0?'save':'warning'} onClick={()=>void change(teacher.active===0?'activate':'deactivate')}>{teacher.active===0?t("فعال‌سازی معلم","Activate teacher"):t("تعلیق معلم","Suspend teacher")}</button>
   {superAdmin&&<button type="button" className="btn danger" disabled={busy} data-action="danger" onClick={()=>void change('delete')}>{t("حذف معلم","Delete teacher")}</button>}
  </div>
  {error&&<p className="form-error" role="alert">{localizedApiMessage(error,lang)}</p>}
  {feedback&&<p role="status">{feedback}</p>}
 </div>;
}

const learnerSkills={listening:['شنیداری','Listening'],speaking:['گفتاری','Speaking'],reading:['خواندن','Reading'],writing:['نوشتن','Writing']} as const;

function LearnerRecord({student,teacher,sessions,lang}:{student:NonNullable<DirectoryRow['student']>;teacher:DirectoryTeacher;sessions:FinanceSession[];lang:Locale}){
 const {t,number}=directoryLabels(lang);
 const facts=[
  [t("معلم","Teacher"),teacher.name],[t("عنوان معلم","Teacher headline"),teacher.headline||t("ثبت نشده","Not provided")],[t("سطح","Level"),student.level],
  [t("ایمیل","Email"),student.email],[t("شمارهٔ همراه","Mobile phone"),student.phone],[t("آغاز همکاری","Started on"),student.since?displayDate(student.since,lang,{day:'numeric',month:'long',year:'numeric'}):undefined],
  [t("وضعیت حساب ورود","Login account status"),student.accountId?(student.accountActive?t("فعال","Active"):t("غیرفعال","Inactive")):t("حساب ساخته نشده","No account")],
 ];
 return <div className="admin-directory-detail learner-record">
  <h3>{t('پروندهٔ '+student.name,'Record for '+student.name)}</h3>
  <dl className="admin-directory-facts">{facts.map(([label,value])=><div key={label}><dt>{label}</dt><dd><bdi>{value||t("ثبت نشده","Not provided")}</bdi></dd></div>)}</dl>
  {student.skills&&<dl className="admin-directory-facts learner-record-skills">{skillKeys.map(key=><div key={key}>
   <dt>{learnerSkills[key][lang==='fa'?0:1]}</dt><dd>{number.format(student.skills![key])} / {number.format(9)}</dd>
  </div>)}</dl>}
  <Breakdown lang={lang} sessions={sessions}/>
  <div className="actions">
   <Link className="btn" href={'/admin?section=teachers&teacher='+encodeURIComponent(teacher.id)}>{t("پروندهٔ معلم","Teacher record")} <ArrowUpRight size={15}/></Link>
   <Link className="btn" href={student.accountId?'/admin?section=users&account='+encodeURIComponent(student.accountId):
    '/admin?'+new URLSearchParams({section:'users',teacher:teacher.id,student:student.id})}>
    {student.accountId?t("حساب کاربری","User account"):t("ایجاد حساب ورود","Create login account")}
   </Link>
  </div>
 </div>;
}

export function AdminDirectory({view,teachers,teacherError,initialTeacher,initialLearner,superAdmin,lang}:{view:'learners'|'teachers';teachers:DirectoryTeacher[];teacherError:string;initialTeacher:string;initialLearner:string;superAdmin:boolean;lang:Locale}){
 const {t,number,genderName,percent}=directoryLabels(lang);
 const [finance,setFinance]=useState<FinanceTeacher[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 const [search,setSearch]=useState(''),[owner,setOwner]=useState(view==='learners'?initialTeacher:''),[level,setLevel]=useState(''),[gender,setGender]=useState(''),[language,setLanguage]=useState(''),[status,setStatus]=useState('');
 const [preview,setPreview]=useState<{field:'owner'|'level'|'gender'|'language'|'status';values:string[]}|null>(null);
 const previewField=(field:'owner'|'level'|'gender'|'language'|'status')=>(values:string[]|null)=>setPreview(values?{field,values}:null);
 const [open,setOpen]=useState(view==='teachers'?initialTeacher:initialLearner?initialTeacher+':'+initialLearner:'');
 const reload=useCallback(async(signal?:AbortSignal)=>{
  try{
   const response=await fetch('/api/admin/finance',{cache:'no-store',signal});
   setFinance((await readJson(response,financeResponse,'گزارش شهریه در دسترس نیست. / Tuition report unavailable.')).teachers);
   setError('');
  }catch(error){if(!signal?.aborted)setError((error as Error).message)}
  finally{if(!signal?.aborted)setLoading(false)}
 },[]);
 useEffect(()=>{const controller=new AbortController();const timer=setTimeout(()=>void reload(controller.signal),0);return()=>{clearTimeout(timer);controller.abort()}},[reload]);

 const financeByTeacher=useMemo(()=>new Map(finance.map(item=>[item.id,item])),[finance]);
 const rows=useMemo(()=>{
  const query=searchKey(search);
  const selections={owner,level,gender,language,status};
  function accepts(field:keyof typeof selections,value:string|(string|undefined)[]|undefined){
   const candidates=preview?.field===field?preview.values:[selections[field]];
   return candidates.includes('')||(Array.isArray(value)?value.some(item=>item!==undefined&&candidates.includes(item)):value!==undefined&&candidates.includes(value));
  }
  return teachers.flatMap<DirectoryRow>(teacher=>{
   const accountStatus=teacher.active===0?'suspended':!teacher.hasAccount?'unlinked':'active';
   const ledger=financeByTeacher.get(teacher.id);
   if(view==='teachers'){
    const matches=(!query||searchKey([teacher.name,teacher.email,teacher.phone,teacher.city,teacher.headline].join(' ')).includes(query))
     &&accepts('gender',genderGroup(teacher.gender))&&accepts('language',teacher.languages)
     &&accepts('level',ledger?.students.map(student=>student.level))&&accepts('status',accountStatus);
    return matches?[{key:teacher.id,teacher,ledger,student:undefined,sessions:ledger?.sessions.filter(billable)??[],status:accountStatus}]:[];
   }
   if(!accepts('owner',teacher.id)||!ledger)return [];
   const byStudent=new Map<string,FinanceSession[]>();
   for(const session of ledger.sessions){
    if(!billable(session))continue;
    const existing=byStudent.get(session.studentId);
    if(existing)existing.push(session);
    else byStudent.set(session.studentId,[session]);
   }
   return ledger.students.filter(student=>
    (!query||searchKey([student.name,student.email,student.phone,teacher.name,teacher.headline].join(' ')).includes(query))&&accepts('level',student.level)
    &&accepts('gender',genderGroup(student.gender))&&accepts('language',student.language)
    &&accepts('status',student.suspended?'suspended':'active')
   ).map(student=>({key:teacher.id+':'+student.id,teacher,ledger,student,sessions:byStudent.get(student.id)??[],status:student.suspended?'suspended':'active'}));
  });
 },[financeByTeacher,gender,language,level,owner,preview,search,status,teachers,view]);

 const page=usePagination(rows.length,[search,owner,level,gender,language,status,preview?.field,...(preview?.values??[])].join('|'),rows.findIndex(row=>row.key===(view==='teachers'?initialTeacher:initialTeacher+':'+initialLearner)));
 const learners=view==='learners',failure=teacherError||error;
 const filtered=Boolean(search.trim()||owner||level||gender||language||status);
 function clearFilters(){setSearch('');setOwner('');setLevel('');setGender('');setLanguage('');setStatus('')}
 return <section className="panel admin-directory list-sticky-panel">
  <div className="panel-head"><div>
   <h2>{learners?t("فهرست زبان‌آموزان","Learner directory"):t("فهرست معلم‌ها","Teacher directory")}</h2>
   <p>{learners?t("سطح، معلم، نرخ هر جلسه و جزئیات تسویهٔ هر زبان‌آموز.","The learner’s level, teacher, session rates, and payment history."):t("پروندهٔ حرفه‌ای، وضعیت حساب و سهم مالک از تدریس هر معلم.","Teaching profiles, account status, and the owner’s commission.")}</p>
  </div>{!loading&&!failure&&<span className="admin-directory-count"><Users size={16}/>{number.format(rows.length)} {learners?t("زبان‌آموز","learner"):t("معلم","Teacher")}</span>}</div>
  <div className="panel-body">
   <div className="admin-directory-filters list-sticky-tools">
    <label className="field admin-directory-search">{t("جست‌وجو","Search")}<SearchInput value={search} onChange={event=>setSearch(event.target.value)} placeholder={learners?t("نام زبان‌آموز یا معلم","Learner or teacher name"):t("نام، تخصص یا اطلاعات تماس","Name, specialty, or contact details")}/></label>
    {learners&&<label className="field">{t("معلم","Teacher")}<SearchableNativeSelect value={owner} onSearch={previewField('owner')} onChange={event=>setOwner(event.target.value)}><option value="">{t("همهٔ معلم‌ها","All teachers")}</option>{teachers.map(teacher=><option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}</SearchableNativeSelect></label>}
    <label className="field">{learners?t("سطح","Level"):t("سطح زبان‌آموزان","Learner level")}<SearchableNativeSelect value={level} onSearch={previewField('level')} onChange={event=>setLevel(event.target.value)}><option value="">{t("همهٔ سطوح","All levels")}</option>{levels.map(value=><option key={value}>{value}</option>)}</SearchableNativeSelect></label>
    <label className="field">{t("جنسیت","Gender")}<SearchableNativeSelect value={gender} onSearch={previewField('gender')} onChange={event=>setGender(event.target.value)}><option value="">{t("همه","All")}</option>{(learners?['female','male','unspecified']:['female','male','other','unspecified']).map(value=><option key={value} value={value}>{genderName(value)}</option>)}</SearchableNativeSelect></label>
    <label className="field">{learners?t("زبان کلاس","Class language"):t("زبان تدریس","Teaching language")}<SearchableNativeSelect value={language} onSearch={previewField('language')} onChange={event=>setLanguage(event.target.value)}><option value="">{t("همهٔ زبان‌ها","All languages")}</option>{languageCodes.map(code=><option key={code} value={code}>{languages[code][lang==='fa'?0:1]}</option>)}</SearchableNativeSelect></label>
    <label className="field">{t("وضعیت","Status")}<SearchableNativeSelect value={status} onSearch={previewField('status')} onChange={event=>setStatus(event.target.value)}><option value="">{t("همه","All")}</option><option value="active">{t("فعال","Active")}</option><option value="suspended">{t("تعلیق‌شده","Suspended")}</option>{!learners&&<option value="unlinked">{t("بدون حساب ورود","No login account")}</option>}</SearchableNativeSelect></label>
   </div>
   {failure?<p role="alert" className="form-error">{localizedApiMessage(failure,lang)}</p>:loading?<p role="status">{t("در حال دریافت پرونده‌ها…","Loading records…")}</p>:!rows.length?<div className="admin-directory-empty">{filtered?t("پرونده‌ای با این فیلترها پیدا نشد.","No records match these filters."):t("هنوز پرونده‌ای ثبت نشده است.","No records yet.")}{filtered&&<button type="button" className="btn" onClick={clearFilters}>{t("پاک‌کردن فیلترها","Clear filters")}</button>}</div>:<>
    <ul className="admin-directory-list">
     {rows.slice(page.start,page.end).map(row=>{
      const {teacher,student,ledger,sessions}=row,expanded=row.key===open;
      const rate=student?.rate!==undefined&&student.currency?{rate:student.rate,currency:student.currency,commissionPercent:student.commissionPercent}:null;
      const split=rate?feeSplit(rate):null;
      const tags=student?(student.language?[student.language]:[]):teacher.languages??[];
      return <li key={row.key} className="admin-directory-row" data-expanded={expanded}>
       <div className="admin-directory-row-main">
        <div className="admin-directory-identity"><span className="directory-avatar"><ProfileAvatar gender={student?student.gender:teacher.gender} size={48}/></span><strong dir="auto">{student?.name??teacher.name}</strong><small>{student?teacher.name:teacher.headline||number.format(ledger?.students.length??0)+t(" زبان‌آموز"," learners")}</small>{student&&teacher.headline&&<small>{teacher.headline}</small>}
         <div className="admin-directory-tags">{tags.map(code=><TeachingLanguageBadge lang={lang} key={code} code={code}/>)}{student?.level&&<bdi>{student.level}</bdi>}{student&&<span>{genderName(student.gender)}</span>}<span className={'admin-directory-status '+row.status}>{row.status==='active'?t("فعال","Active"):row.status==='suspended'?t("تعلیق‌شده","Suspended"):t("بدون حساب ورود","No login account")}</span></div>
        </div>
        {rate&&split?<dl className="admin-directory-money"><div><dt>{t("نرخ جلسه","Session rate")}{student?.duration?' · '+number.format(student.duration)+t(" دقیقه"," min"):''}</dt><dd>{formatMoney(rate.rate,rate.currency,lang)}</dd></div><div><dt>{t("سهم معلم","Teacher share")} · {percent(split.teacherPercent)}</dt><dd>{formatMoney(split.teacher,rate.currency,lang)}</dd></div><div><dt>{t("سهم مالک","Owner share")} · {percent(split.percent)}</dt><dd>{formatMoney(split.admin,rate.currency,lang)}</dd></div></dl>:
         !student&&ledger?<div className="admin-directory-ratio"><Wallet size={17}/><span>{t("مالک","Owner")} <b>{percent(ledger.policy.percent)}</b></span><span>{t("معلم","Teacher")} <b>{percent(100-ledger.policy.percent)}</b></span></div>:null}
        <button className="btn compact" type="button" aria-expanded={expanded} onClick={()=>setOpen(expanded?'':row.key)}>{expanded?t("بستن پرونده","Close record"):t("مشاهده پرونده","View record")}</button>
       </div>
       {expanded&&(student?<LearnerRecord lang={lang} student={student} teacher={teacher} sessions={sessions}/>:<TeacherRecord lang={lang} teacher={teacher} finance={ledger} superAdmin={superAdmin} reload={reload}/>)}
      </li>;
     })}
    </ul>
    <Pagination lang={lang} value={page}/>
   </>}
  </div>
 </section>;
}
