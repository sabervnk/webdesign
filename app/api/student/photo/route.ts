import {bucket} from '@/db/storage';
import {accountSession} from '@/lib/server/accounts';
import {json,validOrigin} from '@/lib/server/access';
import {readBytes,requestFailure} from '@/lib/server/http';
import {normalizeAvatar,avatarResponse} from '@/lib/server/avatar';
import {avatarKey,AVATAR_MAX} from '@/lib/profile-media';
export const dynamic='force-dynamic';

async function student(request:Request){
 const a=await accountSession(request);
 return a?.role==='student'&&!a.must_change?'student/'+a.id:undefined;
}
export async function GET(request:Request){
 try{
  const id=await student(request);
  return id?await avatarResponse(id):new Response(null,{status:403});
 }catch{return new Response(null,{status:503})}
}
export async function POST(request:Request){
 if(!validOrigin(request))return json({},403);
 try{
  const id=await student(request);
  if(!id)return json({},403);
  const avatar=request.headers.get('content-type')==='image/webp'?normalizeAvatar(await readBytes(request,AVATAR_MAX)):null;
  if(!avatar)return json({error:'تصویر WebP معتبر نیست.'},400);
  await bucket().put(avatarKey(id),avatar,{httpMetadata:{contentType:'image/webp'}});
  return json({url:'/api/student/photo?v='+Date.now()});
 }catch(error){return requestFailure(error,'ذخیرهٔ عکس ممکن نشد.')}
}
