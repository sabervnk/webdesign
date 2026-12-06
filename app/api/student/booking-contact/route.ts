import {database} from '@/db/storage';
import {identity,json} from '@/lib/server/access';
export const dynamic='force-dynamic';
export async function GET(r:Request){
 const u=await identity(r);
 if(!u||u.role!=='student'||u.mustChange)return json({},403);
 const contact=await database().prepare("SELECT name,email,phone FROM classer_accounts WHERE id=? AND role='student' AND active=1").bind(u.id).first();
 return contact?json(contact):json({},404);
}
