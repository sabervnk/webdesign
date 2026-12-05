import {getStudentContactDelivery} from '@platform/recovery-config';
import {bucket,database} from '@/db/storage';
import {avatarKey} from '@/lib/profile-media';
import {captchaLimit} from '@/lib/captcha-policy';
import {accountSession,issueSession,sessionToken,type AccountRow} from '@/lib/server/accounts';
import {json,payload,validOrigin} from '@/lib/server/access';
import {requestFailure} from '@/lib/server/http';
import {deliverStudentContactCodes} from '@/lib/server/student-contact-delivery';
import {studentContactAction,studentContactExpiry} from '@/lib/student-contact-change';
import {mobileValid,normalizeMobile} from '@/lib/account-contact';
export const dynamic='force-dynamic';

const ownStudent=async(request:Request)=>{
 const account=await accountSession(request);
 return account?.role==='student'&&!account.must_change?account:null;
};
const encode=new TextEncoder();
function makeCode(){
 const number=new Uint32Array(1);
 do{crypto.getRandomValues(number)}while(number[0]>=4294000000);
 return String(number[0]%1000000).padStart(6,'0');
}
async function codeDigest(secret:string,challenge:string,session:string,channel:string,code:string){
 const key=await crypto.subtle.importKey('raw',encode.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,encode.encode([challenge,session,channel,code].join(':')))),
  value=>value.toString(16).padStart(2,'0')).join('');
}
const invalidCode=()=>json({error:'کد تأیید معتبر نیست، منقضی شده یا تعداد تلاش‌ها به پایان رسیده است.'},400);

export async function GET(request:Request){
 try{
  const account=await ownStudent(request);
  if(!account)return json({},403);
  const photo=await bucket().head(avatarKey('student/'+account.id));
  return json({name:account.name,email:account.email,phone:account.phone,
   photo:photo?'/api/student/photo?v='+photo.uploaded.getTime():''});
 }catch(error){return requestFailure(error,'دریافت پروفایل ممکن نشد.')}
}

export async function POST(request:Request){
 if(!validOrigin(request))return json({},403);
 try{
  const account=await ownStudent(request),session=sessionToken(request);
  if(!account||!session)return json({},403);
  const action=studentContactAction.safeParse(await payload(request,3500));
  if(!action.success)return json({error:'اطلاعات تغییر حساب معتبر نیست.'},400);
  const config=getStudentContactDelivery();
  if(!config)return json({error:'ارسال کد ایمیل یا پیامک هنوز فعال نیست. با مدیر سایت تماس بگیرید.'},503);
  const db=database(),now=Date.now(),input=action.data;
  if(input.action==='request'){
   const previousPhone=normalizeMobile(account.phone);
   if(!/^\S+@\S+\.\S+$/.test(account.email)||!mobileValid(previousPhone))
    return json({error:'برای تغییر اطلاعات باید به ایمیل و شمارهٔ ثبت‌شده دسترسی داشته باشید. با مدیر تماس بگیرید.'},409);
   if(input.value===(input.field==='email'?account.email.toLowerCase():previousPhone))
    return json({error:'مقدار جدید با اطلاعات فعلی یکسان است.'},400);
   if(input.field==='email'&&await db.prepare('SELECT 1 FROM classer_accounts WHERE lower(email)=? AND id<>? LIMIT 1').bind(input.value,account.id).first())
    return json({error:'این ایمیل در دسترس نیست.'},409);
   if(!await captchaLimit(db,'student-contact:'+account.id,3,900)||!await captchaLimit(db,'student-contact-ip:'+(request.headers.get('cf-connecting-ip')??'unknown'),25,900))
    return json({error:'تعداد درخواست‌ها زیاد است. چند دقیقه بعد دوباره تلاش کنید.'},429);
   const id=crypto.randomUUID(),emailCode=makeCode(),phoneCode=makeCode();
   const [emailDigest,phoneDigest]=await Promise.all([
    codeDigest(config.email.secret,id,session,'email',emailCode),codeDigest(config.email.secret,id,session,'phone',phoneCode),
   ]);
   await db.batch([
    db.prepare('DELETE FROM classer_student_contact_changes WHERE completed_at IS NULL AND expires<=?').bind(now),
    db.prepare('DELETE FROM classer_student_contact_changes WHERE account_id=? AND completed_at IS NULL').bind(account.id),
    db.prepare('INSERT INTO classer_student_contact_changes(id,account_id,epoch,field,value,email_before,phone_before,email_digest,phone_digest,expires) VALUES(?,?,?,?,?,?,?,?,?,?)')
     .bind(id,account.id,account.epoch,input.field,input.value,account.email,account.phone,emailDigest,phoneDigest,now+studentContactExpiry),
   ]);
   const delivered=await deliverStudentContactCodes(config,account.email,previousPhone,emailCode,phoneCode,id).catch(()=>false);
   if(!delivered){
    await db.prepare('DELETE FROM classer_student_contact_changes WHERE id=? AND ready=0').bind(id).run();
    return json({error:'ارسال هر دو کد تأیید ممکن نشد. کمی بعد دوباره تلاش کنید.'},503);
   }
   const ready=await db.prepare('UPDATE classer_student_contact_changes SET ready=1 WHERE id=? AND completed_at IS NULL AND expires>?').bind(id,Date.now()).run();
   if(!ready.meta.changes)return invalidCode();
   return json({challenge:id});
  }
  const [emailDigest,phoneDigest]=await Promise.all([
   codeDigest(config.email.secret,input.challenge,session,'email',input.emailCode),
   codeDigest(config.email.secret,input.challenge,session,'phone',input.phoneCode),
  ]);
  const result=await db.prepare(`UPDATE classer_student_contact_changes
   SET attempts=attempts+1,completed_at=CASE WHEN email_digest=? AND phone_digest=?
    AND EXISTS(SELECT 1 FROM classer_accounts a WHERE a.id=account_id AND a.epoch=classer_student_contact_changes.epoch
     AND a.role='student' AND a.active=1 AND a.must_change=0 AND a.email=email_before AND a.phone=phone_before)
    AND (field<>'email' OR NOT EXISTS(SELECT 1 FROM classer_accounts x WHERE lower(x.email)=value AND x.id<>account_id))
    THEN ? ELSE NULL END
   WHERE id=? AND account_id=? AND epoch=? AND ready=1 AND completed_at IS NULL AND expires>? AND attempts<5
   RETURNING completed_at`)
   .bind(emailDigest,phoneDigest,new Date().toISOString(),input.challenge,account.id,account.epoch,now).first<{completed_at:string|null}>();
  if(!result?.completed_at)return invalidCode();
  const updated=await db.prepare('SELECT * FROM classer_accounts WHERE id=? AND active=1').bind(account.id).first<AccountRow>();
  if(!updated)return json({},403);
  return Response.json({email:updated.email,phone:updated.phone},{headers:{'Cache-Control':'private, no-store','Set-Cookie':await issueSession(updated)}});
 }catch(error){return requestFailure(error,'ثبت تغییر اطلاعات حساب ممکن نشد.')}
}
