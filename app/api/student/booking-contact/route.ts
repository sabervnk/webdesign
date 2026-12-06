import {database} from '@/db/storage';
import {identity,json} from '@/lib/server/access';
export const dynamic='force-dynamic';
export async function GET(r:Request){
 const u=await identity(r);
 if(!u||u.role!=='student'||u.mustChange)return json({},403);
 const db=database(),teacher=new URL(r.url).searchParams.get('teacherId');
 const contact=await db.prepare("SELECT name,email,phone,teacher_id FROM classer_accounts WHERE id=? AND role='student' AND active=1").bind(u.id).first<{name:string;email:string;phone:string;teacher_id:string|null}>();
 if(!contact)return json({},404);
 if(teacher&&contact.teacher_id){
  const target=await db.prepare('SELECT owner_id FROM teacher_public_profiles WHERE id=?').bind(teacher).first<{owner_id:string}>();
  if(target&&target.owner_id!==contact.teacher_id)return json({code:'different_teacher'},409);
 }
 return json({name:contact.name,email:contact.email,phone:contact.phone});
}
