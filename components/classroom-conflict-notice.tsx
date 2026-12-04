import {TriangleAlert} from 'lucide-react';
import {endTime} from '@/lib/model';
import type {ClassroomConflict} from '@/lib/classroom-conflicts';

export function ClassroomConflictNotice({conflicts,lang}:{conflicts:ClassroomConflict[];lang:'fa'|'en'}){
 if(!conflicts.length)return null;
 return <aside className="classroom-conflict" aria-label={lang==='fa'?'تداخل زمانی':'Schedule conflict'}>
  <strong><TriangleAlert size={17} aria-hidden="true"/>{lang==='fa'?'تداخل با برنامهٔ کلاس‌ها':'Overlaps an existing class'}</strong>
  <ul>{conflicts.map(session=><li key={session.id}>
   {session.studentName&&<span dir="auto">{session.studentName}</span>}
   <bdi dir="ltr">{session.time}–{endTime(session)}</bdi>
  </li>)}</ul>
 </aside>;
}
