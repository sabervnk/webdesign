import {requestFailure} from '@/lib/server/http';
import {database} from '@/db/storage';
import {profilePatchSchema,publicProfileSchema} from '@/lib/catalogue';
import {teacherIdentity,json,validOrigin,payload} from '@/lib/server/access';
export async function PATCH(r:Request){
 const user=await teacherIdentity(r);
 if(!user)return json({error:'Sign in first.'},401);
 if(!validOrigin(r))return json({error:'Invalid origin'},403);
 try{
  const parsed=profilePatchSchema.safeParse(await payload(r,2000));
  if(!parsed.success)return json({error:parsed.error.issues[0].message},400);
  const patch=parsed.data;
  const field='gender' in patch?'$.gender':'$.teachingLanguages';
  const value='gender' in patch?patch.gender:patch.teachingLanguages;
  const updated=await database().prepare(
   'UPDATE teacher_public_profiles SET data=json_set(data,?,json(?)),version=version+1,updated_at=? WHERE owner_id=? AND version=?',
  ).bind(field,JSON.stringify(value),new Date().toISOString(),user.id,patch.version).run();
  return updated.meta.changes?json({...patch,version:patch.version+1}):
   json({error:'پروفایل تغییر کرده است؛ دوباره بارگیری کنید. / Profile changed; reload.'},409);
 }catch(error){return requestFailure(error,'ذخیرهٔ تنظیمات پروفایل انجام نشد. / Could not save profile settings.')}
}
export async function PUT(r:Request){const user=(await teacherIdentity(r));if(!user)return json({error:'ورود لازم است. / Sign in first.'},401);if(!validOrigin(r))return json({error:'Invalid origin'},403);try{const body=await payload(r,1_900_000);const parsed=publicProfileSchema.safeParse(body.profile);if(!parsed.success)return json({error:parsed.error.issues[0].message},400);if(!Number.isSafeInteger(body.version))return json({error:'Invalid version'},400);const p=parsed.data;const result=await database().prepare('UPDATE teacher_public_profiles SET data=?,published=?,version=version+1,updated_at=? WHERE owner_id=? AND version=?').bind(JSON.stringify(p),p.published?1:0,new Date().toISOString(),user.id,Number(body.version)).run();if(!result.meta.changes)return json({error:'اطلاعات تغییر کرده است. صفحه را تازه‌سازی کنید. / Profile changed; reload before saving.'},409);return json({version:Number(body.version)+1})}catch(e){console.error('Profile save failed',e);return requestFailure(e,'ذخیره پرتفولیو انجام نشد. / Profile save failed.')}}
