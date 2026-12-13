import {plainMessageError} from '@/lib/plain-message';
import {bookableSlot} from '@/lib/booking-request';
import {tehranDay,proportionalFee} from '@/lib/session-policy';
import {contactEmailValid,inferPhoneCountry,internationalPhone} from '@/lib/country-contact';
import {teachingOwner} from '@/lib/server/teacher-roles';
import {database} from '@/db/storage';
import {inquirySchema,offerFor,sameInquiry,type DisplayOffer,type Teacher} from '@/lib/catalogue';
import {json,validOrigin,payload,identity} from '@/lib/server/access';
import {requestFailure} from '@/lib/server/http';

export async function POST(r:Request){
 if(!validOrigin(r))return json({error:'Invalid origin'},403);
 try{
  const submitted=await payload(r,15000);
  const account=submitted.kind==='class'?await identity(r):null;
  if(submitted.kind==='class'&&(!account||account.role!=='student'||account.mustChange))return json({error:'برای درخواست کلاس با حساب زبان‌آموز وارد شوید. / Sign in as a learner to request a class.'},403);
  const savedContact=account?await database().prepare("SELECT name,email,phone,teacher_id FROM classer_accounts WHERE id=? AND role='student' AND active=1").bind(account.id).first<{name:string;email:string;phone:string;teacher_id:string|null}>():null;
  if(account&&(!savedContact||!contactEmailValid(savedContact.email)||!internationalPhone(savedContact.phone,inferPhoneCountry(savedContact.phone))))return json({error:'ابتدا اطلاعات تماس حساب را کامل کنید. / Complete your account contact details first.'},400);
  const parsed=inquirySchema.safeParse({...submitted,...savedContact});
  if(!parsed.success&&parsed.error.issues.some(issue=>issue.path[0]==='message'))return json({error:plainMessageError},400);
  if(!parsed.success)return json({error:'نام، ایمیل، شماره تماس و متن پیام را کامل و معتبر وارد کنید. / Enter a valid name, email, phone and message.'},400);
  const {website,...input}=parsed.data;
  if(website)return json({error:'درخواست معتبر نیست. / Invalid request.'},400);
  const data={...input,email:input.email.toLowerCase(),...(account?{learnerId:account.id}:{})};
  const db=database();
  const receipt=()=>({id:data.id,reference:data.id.slice(0,8).toUpperCase()});
  async function duplicate(){
   const row=await db.prepare('SELECT data FROM site_inquiries WHERE id=?').bind(data.id).first<{data:string}>();
   if(!row)return null;
   const saved=JSON.parse(row.data);
   const same=sameInquiry(saved,data);
   return same?json(receipt()):json({error:'این شناسه برای درخواست دیگری ثبت شده است. فرم را دوباره باز کنید. / Request identifier already used for different details.'},409);
  }
  // A successful retry must still work after the teacher changes their offer.
  const repeated=await duplicate();if(repeated)return repeated;
  let teacher:Teacher|undefined;
  let offer:DisplayOffer|undefined;
  if(data.kind==='class'){
   if(!data.schedule||!bookableSlot(data.schedule,tehranDay()))return json({error:'روز، ساعت و مدت معتبر در ۹۰ روز آینده انتخاب کنید. / Choose a valid time and duration within the next 90 days.'},400);
   const row=await db.prepare(`SELECT data,version,owner_id FROM teacher_public_profiles WHERE id=? AND published=1 AND ${teachingOwner('teacher_public_profiles.owner_id')}`).bind(data.teacherId).first<{data:string,version:number,owner_id:string}>();
   if(!row)return json({error:'این معلم اکنون درخواست جدید نمی‌پذیرد. / This teacher is not available.'},400);
   if(savedContact?.teacher_id&&savedContact.teacher_id!==row.owner_id)return json({code:'different_teacher',error:'این حساب به مدرس دیگری متصل است. / This learner account is linked to another teacher.'},409);
   if(data.teacherVersion!==row.version)return json({error:'مشخصات یا نرخ معلم تغییر کرده است؛ صفحه را تازه کنید و دوباره بررسی کنید. / Teacher details changed. Refresh and review the current fee.'},409);
   teacher=JSON.parse(row.data) as Teacher;
   if(teacher.sample)return json({error:'این پروفایل فقط برای نمایش است. / This portfolio is for demonstration.'},400);
   offer=offerFor(teacher,data.language,data.format,data.offerId);
   if(!offer)return json({error:'زبان یا نوع کلاس با خدمات معلم مطابقت ندارد. / Select a language and format offered by this teacher.'},400);
  }
  const now=new Date().toISOString();
  const stored={...data,teacherName:teacher?.name||'',offerTitle:offer?.title||'',rate:offer&&data.schedule?proportionalFee(offer.rate,offer.duration,data.schedule.duration,offer.currency):offer?.rate??null,currency:offer?.currency??null,duration:data.schedule?.duration??offer?.duration??null,adminNote:''};
  // One conditional write makes both duplicate handling and the hourly limit
  // atomic on D1.
  const result=await db.prepare(`INSERT OR IGNORE INTO site_inquiries (id,email,data,status,version,created_at,updated_at)
   SELECT ?,?,?,'new',1,?,?
   WHERE (SELECT COUNT(*) FROM site_inquiries WHERE email=? AND created_at>?)<5
   AND (?='contact' OR EXISTS(SELECT 1 FROM teacher_public_profiles p JOIN classer_accounts a ON a.id=? AND a.role='student' AND a.active=1
    WHERE p.id=? AND p.published=1 AND ${teachingOwner('p.owner_id')} AND p.version=? AND (a.teacher_id IS NULL OR a.teacher_id=p.owner_id)))`)
   .bind(data.id,data.email,JSON.stringify(stored),now,now,data.email,new Date(Date.now()-3600000).toISOString(),data.kind,account?.id??null,data.teacherId,data.teacherVersion??0).run();
  if(result.meta.changes)return json(receipt(),201);
  const raced=await duplicate();if(raced)return raced;
  if(data.kind==='class'){
   const current=await db.prepare('SELECT version,published FROM teacher_public_profiles WHERE id=?').bind(data.teacherId).first<{version:number,published:number}>();
   const linked=await db.prepare('SELECT a.teacher_id,p.owner_id FROM classer_accounts a JOIN teacher_public_profiles p ON p.id=? WHERE a.id=?').bind(data.teacherId,account?.id??null).first<{teacher_id:string|null;owner_id:string}>();
   if(linked?.teacher_id&&linked.teacher_id!==linked.owner_id)return json({code:'different_teacher',error:'این حساب به مدرس دیگری متصل است. / This learner account is linked to another teacher.'},409);
   if(!current?.published||current.version!==data.teacherVersion)return json({error:'پیشنهاد معلم تغییر کرده است؛ صفحه را تازه کنید. / Teacher offer changed. Refresh before requesting.'},409);
  }
  return json({error:'درخواست‌های زیادی ثبت کرده‌اید؛ کمی بعد دوباره تلاش کنید. / Please try again later.'},429);
 }catch(e){console.error('Inquiry failed',e);return requestFailure(e,'ارسال درخواست انجام نشد؛ متن شما حفظ شده است. / Could not send your request. Please retry.')}
}
