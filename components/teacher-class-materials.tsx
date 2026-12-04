'use client';

import {useState} from 'react';
import {FolderOpen,Search} from 'lucide-react';
import {ClassroomMaterials} from './classroom-materials';
import type {Workspace} from '@/lib/model';

export function TeacherClassMaterials({workspace,lang,onChange}:{
 workspace:Workspace;lang:'fa'|'en';onChange:()=>void;
}){
 const [search,setSearch]=useState('');
 const [selected,setSelected]=useState('');
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const number=new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB');
 const counts=new Map<string,number>();
 for(const file of workspace.classFiles??[])counts.set(file.studentId,(counts.get(file.studentId)??0)+1);
 const students=workspace.students.filter(student=>counts.has(student.id)&&student.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
 const active=students.find(student=>student.id===selected)??students[0];

 return <div>
  <header className="page-heading">
   <div><h1>{t('مدیریت فایل‌های آموزشی','Manage class materials')}</h1>
    <p>{t('فایل‌های ارسالی را بر اساس شاگرد و جلسه پیدا، دانلود، پنهان یا حذف کنید.','Find, download, hide or delete sent files by student and class.')}</p></div>
  </header>
  <div className="teacher-materials-grid">
   <section className="panel teacher-material-students" aria-label={t('شاگردان دارای فایل','Students with files')}>
    <div className="panel-body">
     <label className="field">
      <span><Search size={15} aria-hidden="true"/> {t('جست‌وجوی شاگرد','Find a student')}</span>
      <input type="search" value={search} onChange={event=>setSearch(event.target.value)}/>
     </label>
     <ul>{students.map(student=><li key={student.id}>
      <button type="button" className="btn" aria-pressed={active?.id===student.id} onClick={()=>setSelected(student.id)}>
       <span dir="auto">{student.name}</span><span className="badge">{number.format(counts.get(student.id)??0)}</span>
      </button>
     </li>)}</ul>
     {!students.length&&<p className="small muted">{search.trim()?t('شاگردی با این نام پیدا نشد.','No matching student.'):t('هنوز فایلی ارسال نشده است.','No files have been sent yet.')}</p>}
    </div>
   </section>
   {active?<section className="panel teacher-material-record">
    <div className="panel-head"><h2 dir="auto">{active.name}</h2></div>
    <div className="panel-body"><ClassroomMaterials key={active.id} role="teacher" student={active.id} lang={lang} allowUpload={false} onChange={onChange}/></div>
   </section>:<section className="panel teacher-material-empty">
    <FolderOpen size={26} aria-hidden="true"/>
    <p>{t('فایل مخصوص هر جلسه را از دکمهٔ «فایل‌ها» در برنامهٔ کلاس‌ها ارسال کنید.','Send files for a specific class from its Files button in the schedule.')}</p>
   </section>}
  </div>
 </div>;
}
