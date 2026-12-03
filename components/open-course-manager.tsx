'use client';
import {useState} from 'react';
import {CalendarCheck, Archive, Play} from 'lucide-react';
import {changeCourseAvailability} from '@/lib/open-courses';
import {displayDate} from '@/lib/date-display';
import type {Workspace} from '@/lib/model';

export function OpenCourseManager({workspace,today,lang='fa',busy,admin=false,allowChanges=true,studentId,onSave}:{
 workspace:Workspace;today:string;lang?:'fa'|'en';busy?:boolean;admin?:boolean;allowChanges?:boolean;studentId?:string;
 onSave:(workspace:Workspace)=>Promise<boolean>;
}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const [ending,setEnding]=useState(''),[deleting,setDeleting]=useState('');
 const saved=workspace.openCourses??[];
 const known=new Set(saved.map(plan=>plan.id));
 const legacy=new Map<string,(typeof workspace.sessions)[number]>();
 for(const session of workspace.sessions){
  if(session.seriesId&&!known.has(session.seriesId)&&session.status==='scheduled'&&session.date>=today&&!legacy.has(session.seriesId))legacy.set(session.seriesId,session);
 }
 const plans=[...saved,...[...legacy].map(([id,template])=>({
  id,template:{...template,id},weekdays:[...new Set(workspace.sessions.filter(session=>session.seriesId===id).map(session=>new Date(session.date+'T12:00:00Z').getUTCDay()))],
  generatedThrough:workspace.sessions.filter(session=>session.seriesId===id).map(session=>session.date).sort().at(-1)!,
  closedAt:undefined,archived:undefined,
 }))].filter(plan=>(admin||!plan.archived)&&(!studentId||plan.template.studentId===studentId));
 function availability(plan:(typeof plans)[number],action:'close'|'reopen'|'archive'){
  const source=known.has(plan.id)?workspace:{...workspace,openCourses:[...saved,plan]};
  return changeCourseAvailability(source,plan.id,today,action);
 }
 if(!plans.length)return null;
 return <section className="panel course-management">
  <div className="panel-head"><h2>{t('دوره‌ها','Courses')}</h2></div>
  <div className="panel-body">{plans.map(plan=>{
   const student=workspace.students.find(item=>item.id===plan.template.studentId);
   return <article className="course-management-row" key={plan.id}>
    <div><strong>{student?.name??t('زبان‌آموز بایگانی‌شده','Archived student')}</strong>
     <small>{displayDate(plan.template.date,lang,{day:'numeric',month:'long',year:'numeric'})} · <bdi>{plan.template.time}</bdi></small>
    </div>
    <span className="badge">{plan.archived?t('بایگانی','Archived'):plan.closedAt?t('پایان‌یافته','Ended'):t('فعال','Active')}</span>
    <div className="actions">
     {allowChanges&&!plan.closedAt&&ending!==plan.id&&<button className="btn compact" type="button" onClick={()=>setEnding(plan.id)} disabled={busy}><CalendarCheck size={16}/>{t('پایان کلاس','End course')}</button>}
     {allowChanges&&ending===plan.id&&<><span className="small">{t('جلسه‌های آینده لغو و سوابق حفظ شوند؟','Cancel future classes and keep the history?')}</span>
      <button className="btn compact primary" type="button" disabled={busy} onClick={async()=>{if(await onSave(availability(plan,'close')))setEnding('')}}>{t('تأیید پایان کلاس','Confirm end')}</button>
      <button className="btn compact" type="button" onClick={()=>setEnding('')}>{t('انصراف','Cancel')}</button></>}
     {admin&&plan.closedAt&&<>
      <button className="btn compact" type="button" disabled={busy||!student} onClick={()=>void onSave(availability(plan,'reopen'))}><Play size={16}/>{t('بازگشایی دوره','Reopen')}</button>
      {deleting!==plan.id&&<button className="btn compact" type="button" disabled={busy} onClick={()=>setDeleting(plan.id)}>{t('حذف برنامهٔ دوره','Delete course plan')}</button>}
      {deleting===plan.id&&<>
       <span className="small">{t('برنامهٔ دوره حذف شود؟ سوابق جلسه‌ها باقی می‌ماند.','Delete this course plan and keep the class history?')}</span>
       <button className="btn compact" type="button" disabled={busy} onClick={async()=>{if(await onSave({...workspace,openCourses:saved.filter(item=>item.id!==plan.id)}))setDeleting('')}}>{t('تأیید حذف','Confirm deletion')}</button>
       <button className="btn compact" type="button" onClick={()=>setDeleting('')}>{t('انصراف','Cancel')}</button>
      </>}
      {!plan.archived&&<button className="btn compact" type="button" disabled={busy} onClick={()=>void onSave(availability(plan,'archive'))}><Archive size={16}/>{t('بایگانی دوره','Archive')}</button>}
     </>}
    </div>
   </article>;
  })}</div>
 </section>;
}
