'use client';

import {useSiteConfirmation} from '@/components/site-confirmation';
import {ProfileAvatar} from '@/components/profile-avatar';
import {SearchInput} from '@/components/search-input';
import {useCallback,useEffect,useMemo,useState} from 'react';
import {ArrowUpRight, Users, Wallet} from 'lucide-react';
import {CommissionSettings} from '@/components/commission-settings';
import {Pagination,usePagination} from '@/components/pagination';
import {displayDate} from '@/lib/date-display';
import {TeachingLanguageBadge} from '@/components/teaching-language';
import {readJson,responseError} from '@/lib/client-json';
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

const number=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2});
const genderLabel:Record<string,string>={female:'زن',woman:'زن',male:'مرد',man:'مرد',other:'سایر',unspecified:'ثبت نشده'};
const genderGroup=(value?:string)=>value==='woman'?'female':value==='man'?'male':value??'unspecified';
const searchKey=(value:string)=>value.toLowerCase().trim().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c]+/g,' ');
const percent=(part:number)=>number.format(part)+'٪';

function Totals({sessions}:{sessions:FinanceSession[]}){
 if(!sessions.length)return <span className="admin-directory-muted">شهریه‌ای ثبت نشده است</span>;
 const totals=splitTotals(sessions);
 return currencies.filter(currency=>sessions.some(session=>session.currency===currency)).map(currency=>
  <dl className="admin-directory-money" key={currency}>
   <div><dt>کل شهریه</dt><dd>{formatMoney(totals[currency].total,currency)}</dd></div>
   <div><dt>سهم معلم</dt><dd>{formatMoney(totals[currency].teacher,currency)}</dd></div>
   <div><dt>سهم مالک</dt><dd>{formatMoney(totals[currency].admin,currency)}</dd></div>
  </dl>
 );
}

function Breakdown({sessions}:{sessions:FinanceSession[]}){
 return <div className="admin-directory-breakdown">
  <section><h4><span className="admin-directory-status due">در انتظار تسویه</span></h4><Totals sessions={sessions.filter(session=>!session.paid)}/></section>
  <section><h4><span className="admin-directory-status active">تسویه‌شده</span></h4><Totals sessions={sessions.filter(session=>session.paid)}/></section>
 </div>;
}

function TeacherRecord({teacher,finance,superAdmin,reload}:{teacher:DirectoryTeacher;finance?:FinanceTeacher;superAdmin:boolean;reload:()=>Promise<void>}){
 const confirmAction=useSiteConfirmation();
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[feedback,setFeedback]=useState('');
 async function change(action:'activate'|'deactivate'|'delete'){
  const deletion=action==='delete';
  const question=deletion?'teacherDelete':action==='deactivate'?'teacherSuspend':'teacherActivate';
  if(!await confirmAction(question,{name:teacher.name,danger:deletion}))return;
  setBusy(true);setError('');setFeedback('');
  try{
   const response=await fetch('/api/admin/accounts',{method:deletion?'DELETE':'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:teacher.id,action})});
   if(!response.ok)throw await responseError(response,'تغییر وضعیت معلم انجام نشد.');
   window.dispatchEvent(new Event('classer-accounts-updated'));
   if(deletion)await reload();
   else setFeedback(action==='activate'?'ورود معلم فعال شد.':'ورود معلم تعلیق شد.');
  }catch(error){setError((error as Error).message)}finally{setBusy(false)}
 }
 return <div className="admin-directory-detail">
  <dl className="admin-directory-facts">
   <div><dt>جنسیت</dt><dd>{genderLabel[teacher.gender??'unspecified']??'ثبت نشده'}</dd></div>
   <div><dt>شهر</dt><dd>{teacher.city||'ثبت نشده'}</dd></div>
   <div><dt>سابقه</dt><dd>{teacher.experience?number.format(teacher.experience)+' سال':'ثبت نشده'}</dd></div>
   <div><dt>ایمیل حساب</dt><dd><bdi>{teacher.email||'ثبت نشده'}</bdi></dd></div>
   <div><dt>تلفن حساب</dt><dd><bdi>{teacher.phone||'ثبت نشده'}</bdi></dd></div>
  </dl>
  <Breakdown sessions={finance?.sessions.filter(billable)??[]}/>
  {finance&&<CommissionSettings ownerId={teacher.id} onSaved={reload}/>}
  <div className="actions">
   {teacher.publicId&&!!teacher.published&&<a className="btn" href={'/teachers/'+encodeURIComponent(teacher.publicId)} target="_blank" rel="noopener noreferrer">پروفایل عمومی <ArrowUpRight size={15}/></a>}
   <a className="btn" href={'/admin?section=learners&teacher='+encodeURIComponent(teacher.id)}>زبان‌آموزان این معلم</a>
   <button type="button" className="btn" disabled={busy} data-action={teacher.active===0?'save':'warning'} onClick={()=>void change(teacher.active===0?'activate':'deactivate')}>{teacher.active===0?'فعال‌سازی معلم':'تعلیق معلم'}</button>
   {superAdmin&&<button type="button" className="btn danger" disabled={busy} data-action="danger" onClick={()=>void change('delete')}>حذف معلم</button>}
  </div>
  {error&&<p className="form-error" role="alert">{error}</p>}
  {feedback&&<p role="status">{feedback}</p>}
 </div>;
}

const learnerSkills={listening:'شنیداری',speaking:'گفتاری',reading:'خواندن',writing:'نوشتن'};

function LearnerRecord({student,teacher,sessions}:{student:NonNullable<DirectoryRow['student']>;teacher:DirectoryTeacher;sessions:FinanceSession[]}){
 const facts=[
  ['معلم',teacher.name],['عنوان معلم',teacher.headline||'ثبت نشده'],['سطح',student.level],
  ['ایمیل',student.email],['شمارهٔ همراه',student.phone],['آغاز همکاری',student.since?displayDate(student.since,'fa',{day:'numeric',month:'long',year:'numeric'}):undefined],
  ['وضعیت حساب ورود',student.accountId?(student.accountActive?'فعال':'غیرفعال'):'حساب ساخته نشده'],
 ];
 return <div className="admin-directory-detail learner-record">
  <h3>پروندهٔ {student.name}</h3>
  <dl className="admin-directory-facts">{facts.map(([label,value])=><div key={label}><dt>{label}</dt><dd><bdi>{value||'ثبت نشده'}</bdi></dd></div>)}</dl>
  {student.skills&&<dl className="admin-directory-facts learner-record-skills">{skillKeys.map(key=><div key={key}>
   <dt>{learnerSkills[key]}</dt><dd>{number.format(student.skills![key])} / ۹</dd>
  </div>)}</dl>}
  <Breakdown sessions={sessions}/>
  <div className="actions">
   <a className="btn" href={'/admin?section=teachers&teacher='+encodeURIComponent(teacher.id)}>پروندهٔ معلم <ArrowUpRight size={15}/></a>
   <a className="btn" href={student.accountId?'/admin?section=users&account='+encodeURIComponent(student.accountId):
    '/admin?'+new URLSearchParams({section:'users',teacher:teacher.id,student:student.id})}>
    {student.accountId?'حساب کاربری':'ایجاد حساب ورود'}
   </a>
  </div>
 </div>;
}

export function AdminDirectory({view,teachers,teacherError,initialTeacher,initialLearner,superAdmin}:{view:'learners'|'teachers';teachers:DirectoryTeacher[];teacherError:string;initialTeacher:string;initialLearner:string;superAdmin:boolean}){
 const [finance,setFinance]=useState<FinanceTeacher[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 const [search,setSearch]=useState(''),[owner,setOwner]=useState(view==='learners'?initialTeacher:''),[level,setLevel]=useState(''),[gender,setGender]=useState(''),[language,setLanguage]=useState(''),[status,setStatus]=useState('');
 const [open,setOpen]=useState(view==='teachers'?initialTeacher:initialLearner?initialTeacher+':'+initialLearner:'');
 const reload=useCallback(async(signal?:AbortSignal)=>{
  try{
   const response=await fetch('/api/admin/finance',{cache:'no-store',signal});
   setFinance((await readJson(response,financeResponse,'گزارش شهریه در دسترس نیست.')).teachers);
   setError('');
  }catch(error){if(!signal?.aborted)setError((error as Error).message)}
  finally{if(!signal?.aborted)setLoading(false)}
 },[]);
 useEffect(()=>{const controller=new AbortController();void reload(controller.signal);return()=>controller.abort()},[reload]);

 const financeByTeacher=useMemo(()=>new Map(finance.map(item=>[item.id,item])),[finance]);
 const rows=useMemo(()=>{
  const query=searchKey(search);
  return teachers.flatMap<DirectoryRow>(teacher=>{
   const accountStatus=teacher.active===0?'suspended':!teacher.hasAccount?'unlinked':'active';
   const ledger=financeByTeacher.get(teacher.id);
   if(view==='teachers'){
    const matches=(!query||searchKey([teacher.name,teacher.email,teacher.phone,teacher.city,teacher.headline].join(' ')).includes(query))
     &&(!gender||genderGroup(teacher.gender)===gender)&&(!language||teacher.languages?.includes(language as TeachingLanguage))
     &&(!level||ledger?.students.some(student=>student.level===level))&&(!status||accountStatus===status);
    return matches?[{key:teacher.id,teacher,ledger,student:undefined,sessions:ledger?.sessions.filter(billable)??[],status:accountStatus}]:[];
   }
   if(owner&&owner!==teacher.id||!ledger)return [];
   const byStudent=new Map<string,FinanceSession[]>();
   for(const session of ledger.sessions){
    if(!billable(session))continue;
    const existing=byStudent.get(session.studentId);
    if(existing)existing.push(session);
    else byStudent.set(session.studentId,[session]);
   }
   return ledger.students.filter(student=>
    (!query||searchKey([student.name,student.email,student.phone,teacher.name,teacher.headline].join(' ')).includes(query))&&(!level||student.level===level)
    &&(!gender||genderGroup(student.gender)===gender)&&(!language||student.language===language)
    &&(!status||status===(student.suspended?'suspended':'active'))
   ).map(student=>({key:teacher.id+':'+student.id,teacher,ledger,student,sessions:byStudent.get(student.id)??[],status:student.suspended?'suspended':'active'}));
  });
 },[financeByTeacher,gender,language,level,owner,search,status,teachers,view]);

 const page=usePagination(rows.length,[search,owner,level,gender,language,status].join('|'),rows.findIndex(row=>row.key===(view==='teachers'?initialTeacher:initialTeacher+':'+initialLearner)));
 const learners=view==='learners',failure=teacherError||error;
 return <section className="panel admin-directory list-sticky-panel">
  <div className="panel-head"><div>
   <h2>{learners?'فهرست زبان‌آموزان':'فهرست معلم‌ها'}</h2>
   <p>{learners?'سطح، معلم، نرخ هر جلسه و جزئیات تسویهٔ هر زبان‌آموز.':'پروندهٔ حرفه‌ای، وضعیت حساب و سهم مالک از تدریس هر معلم.'}</p>
  </div>{!loading&&!failure&&<span className="admin-directory-count"><Users size={16}/>{number.format(rows.length)} {learners?'زبان‌آموز':'معلم'}</span>}</div>
  <div className="panel-body">
   <div className="admin-directory-filters list-sticky-tools">
    <label className="field admin-directory-search">جست‌وجو<SearchInput value={search} onChange={event=>setSearch(event.target.value)} placeholder={learners?'نام زبان‌آموز یا معلم':'نام، تخصص یا اطلاعات تماس'}/></label>
    {learners&&<label className="field">معلم<select value={owner} onChange={event=>setOwner(event.target.value)}><option value="">همهٔ معلم‌ها</option>{teachers.map(teacher=><option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}</select></label>}
    <label className="field">{learners?'سطح':'سطح زبان‌آموزان'}<select value={level} onChange={event=>setLevel(event.target.value)}><option value="">همهٔ سطوح</option>{levels.map(value=><option key={value}>{value}</option>)}</select></label>
    <label className="field">جنسیت<select value={gender} onChange={event=>setGender(event.target.value)}><option value="">همه</option>{(learners?['female','male','unspecified']:['female','male','other','unspecified']).map(value=><option key={value} value={value}>{genderLabel[value]}</option>)}</select></label>
    <label className="field">{learners?'زبان کلاس':'زبان تدریس'}<select value={language} onChange={event=>setLanguage(event.target.value)}><option value="">همهٔ زبان‌ها</option>{languageCodes.map(code=><option key={code} value={code}>{languages[code][0]}</option>)}</select></label>
    <label className="field">وضعیت<select value={status} onChange={event=>setStatus(event.target.value)}><option value="">همه</option><option value="active">فعال</option><option value="suspended">تعلیق‌شده</option>{!learners&&<option value="unlinked">بدون حساب ورود</option>}</select></label>
   </div>
   {failure?<p role="alert" className="form-error">{failure}</p>:loading?<p role="status">در حال دریافت پرونده‌ها…</p>:!rows.length?<p className="admin-directory-empty">پرونده‌ای با این فیلترها پیدا نشد.</p>:<>
    <ul className="admin-directory-list">
     {rows.slice(page.start,page.end).map(row=>{
      const {teacher,student,ledger,sessions}=row,expanded=row.key===open;
      const rate=student?.rate!==undefined&&student.currency?{rate:student.rate,currency:student.currency,commissionPercent:student.commissionPercent}:null;
      const split=rate?feeSplit(rate):null;
      const tags=student?(student.language?[student.language]:[]):teacher.languages??[];
      return <li key={row.key} className="admin-directory-row" data-expanded={expanded}>
       <div className="admin-directory-row-main">
        <div className="admin-directory-identity"><span className="directory-avatar"><ProfileAvatar gender={student?student.gender:teacher.gender} size={48}/></span><strong>{student?.name??teacher.name}</strong><small>{student?teacher.name:teacher.headline||number.format(ledger?.students.length??0)+' زبان‌آموز'}</small>{student&&teacher.headline&&<small>{teacher.headline}</small>}
         <div className="admin-directory-tags">{tags.map(code=><TeachingLanguageBadge key={code} code={code}/>)}{student?.level&&<bdi>{student.level}</bdi>}{student&&<span>{genderLabel[student.gender??'unspecified']}</span>}<span className={'admin-directory-status '+row.status}>{row.status==='active'?'فعال':row.status==='suspended'?'تعلیق‌شده':'بدون حساب ورود'}</span></div>
        </div>
        {rate&&split?<dl className="admin-directory-money"><div><dt>نرخ جلسه{student?.duration?' · '+number.format(student.duration)+' دقیقه':''}</dt><dd>{formatMoney(rate.rate,rate.currency)}</dd></div><div><dt>سهم معلم · {percent(split.teacherPercent)}</dt><dd>{formatMoney(split.teacher,rate.currency)}</dd></div><div><dt>سهم مالک · {percent(split.percent)}</dt><dd>{formatMoney(split.admin,rate.currency)}</dd></div></dl>:
         !student&&ledger?<div className="admin-directory-ratio"><Wallet size={17}/><span>مالک <b>{percent(ledger.policy.percent)}</b></span><span>معلم <b>{percent(100-ledger.policy.percent)}</b></span></div>:null}
        <button className="btn compact" type="button" aria-expanded={expanded} onClick={()=>setOpen(expanded?'':row.key)}>{expanded?'بستن پرونده':'مشاهده پرونده'}</button>
       </div>
       {expanded&&(student?<LearnerRecord student={student} teacher={teacher} sessions={sessions}/>:<TeacherRecord teacher={teacher} finance={ledger} superAdmin={superAdmin} reload={reload}/>)}
      </li>;
     })}
    </ul>
    <Pagination value={page}/>
   </>}
  </div>
 </section>;
}
