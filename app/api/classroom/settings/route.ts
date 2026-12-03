import {database} from '@/db/storage';
import {defaultClassroomSettings} from '@/lib/classroom-settings';
import {identity,json,payload,validOrigin} from '@/lib/server/access';
import {getClassroomSettings} from '@/lib/server/classroom-settings';
import {requestFailure} from '@/lib/server/http';
export const dynamic='force-dynamic';

export async function GET(r:Request){
 const actor=await identity(r);
 if(!actor?.isAdmin||actor.mustChange)return json({},403);
 return json(await getClassroomSettings());
}

export async function PATCH(r:Request){
 const actor=await identity(r);
 if(!actor?.isAdmin||actor.mustChange||!validOrigin(r))return json({},403);
 try{
  const {feature,enabled}=await payload(r,1024);
  if(typeof feature!=='string'||!Object.hasOwn(defaultClassroomSettings,feature)||typeof enabled!=='boolean')return json({},400);
  await database().prepare('INSERT INTO classer_classroom_settings(feature,enabled) VALUES (?,?) ON CONFLICT(feature) DO UPDATE SET enabled=excluded.enabled').bind(feature,Number(enabled)).run();
  return json(await getClassroomSettings());
 }catch(e){return requestFailure(e,'ذخیرهٔ تنظیمات کلاس انجام نشد.')}
}
