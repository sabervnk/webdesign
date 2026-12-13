import {database} from '@/db/storage';
import {meetingSettings} from '@/lib/online-class';

export const defaultMeetLink=(db:ReturnType<typeof database>,ownerId:string,studentId:string)=>
 db.prepare('SELECT meet_url FROM classer_student_meet_links WHERE owner_id=? AND student_id=?').bind(ownerId,studentId).first<{meet_url:string}>();

export async function learnerMeetLinks(ownerId:string,studentId:string){
 const db=database();
 const [fallback,sessions]=await Promise.all([
  defaultMeetLink(db,ownerId,studentId),
  db.prepare('SELECT session_id,meet_url,inherit_default FROM classer_online_class_links WHERE owner_id=? AND student_id=?').bind(ownerId,studentId).all<{session_id:string;meet_url:string;inherit_default:number}>(),
 ]);
 const defaultUrl=meetingSettings(fallback?.meet_url,null,true).defaultUrl;
 const bySession=new Map(sessions.results.map(row=>[row.session_id,meetingSettings(defaultUrl,row.meet_url,Boolean(row.inherit_default)).url]));
 return (id:string)=>bySession.has(id)?bySession.get(id)??null:defaultUrl;
}
