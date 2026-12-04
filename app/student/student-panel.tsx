'use client';
import {ClassroomTools} from '@/components/classroom-tools';
import {DirectConversation} from '@/components/direct-messenger';
import {displayDate} from '@/lib/date-display';
import {useEffect,useState} from 'react';
import {AccountLinks} from '@/components/account-links';
import {formatMoney,type Session} from '@/lib/model';
type Learner={name:string;teacher:string;level:string;suspended?:boolean;skills:Record<string,number>;sessions:Pick<Session,'date'|'time'|'duration'|'status'|'rate'|'currency'|'paid'|'suspended'>[]};
export type StudentView='overview'|'conversation'|'skills'|'classes'|'requests'|'files';
export default function StudentPanel({demoView}:{demoView?:StudentView}={}){
 const [data,setData]=useState<Learner|null>(null),[error,setError]=useState('');
 const [revision,setRevision]=useState(0);
 useEffect(()=>{
  const abort=new AbortController();
  fetch('/api/student',{cache:'no-store',signal:abort.signal}).then(async response=>{
   const learner=await response.json() as Learner&{error?:string};
   if(!response.ok)throw Error(learner.error||'دسترسی به پرونده ممکن نیست.');
   if(!abort.signal.aborted){setData(learner);setError('')}
  }).catch(error=>{if(!abort.signal.aborted)setError(error.message)});
  return ()=>abort.abort();
 },[demoView,revision]);

 return <main className="classer-console">
  <div className="page-heading">
   <div><h1>پنل زبان‌آموز</h1><p>{data?data.name+' · '+data.teacher:'جلسه‌ها، پیشرفت و شهریهٔ شما'}</p></div>
   <div className="actions"><a className="btn" href="/">صفحهٔ اصلی</a><AccountLinks/></div>
  </div>
  {error&&<p className="save-error" role="alert">{error}</p>}
  {!data&&!error&&<p role="status">در حال دریافت پرونده…</p>}
  {data&&<>
   {data.suspended&&<p className="student-paused-notice" role="status">برنامهٔ کلاس‌ها موقتاً در حالت تعلیق است.</p>}
   {!demoView&&<ClassroomTools role="student"/>}
   {(!demoView||demoView==='overview'||demoView==='conversation')&&<section className="panel learner-messaging">
    <div className="panel-head"><h2>گفتگو با معلم</h2></div><DirectConversation/>
   </section>}
   {(!demoView||demoView==='overview'||demoView==='skills')&&<section className="panel">
    <div className="panel-head"><h2>سطح و مهارت‌ها</h2><span className="badge">{data.level}</span></div>
    <div className="panel-body learner-skills">{Object.entries(data.skills).map(([skill,score])=><span className="badge" key={skill}>{({listening:'شنیدن',speaking:'گفتار',reading:'خواندن',writing:'نوشتن'} as Record<string,string>)[skill]??skill}: {score} / ۹</span>)}</div>
   </section>}
   {(!demoView||demoView==='overview'||demoView==='classes')&&<section className="panel">
    <div className="panel-head"><h2>جلسه‌ها و شهریه</h2></div>
    <div className="panel-body"><ul className="learner-sessions">
     {[...data.sessions].sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time)).map((session,index)=><li key={index} className={'learner-session-'+(session.suspended?'paused':session.status)}>
      <span dir="ltr">{displayDate(session.date,'fa',{day:'numeric',month:'long',year:'numeric'})} · {session.time}</span>
      <span>{session.duration} دقیقه · {session.suspended?'معلق':session.status==='held'?'برگزار شده':session.status==='cancelled'?'لغوشده':'برنامه‌ریزی شده'}</span>
      <strong>{formatMoney(session.rate,session.currency)}</strong><span className="badge">{session.paid?'تسویه‌شده':'تسویه نشده'}</span>
     </li>)}
    </ul>{!data.sessions.length&&<p>هنوز جلسه‌ای ثبت نشده است.</p>}</div>
   </section>}
   {(demoView==='overview'||demoView==='requests'||demoView==='files')&&<ClassroomTools key={demoView} role="student" trackSession onChange={()=>setRevision(value=>value+1)} initialTab={demoView==='files'?'files':'requests'}/>}
  </>}
 </main>;
}
