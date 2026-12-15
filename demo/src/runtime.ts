import {sessionEndTimestamp} from '../../lib/session-policy';
import {lessons,type LessonStore} from './lessons';
import {classIsPaused} from '../../lib/class-suspension';
import {meetingSettings,normalizeMeetLink,onlineClassAvailable} from '../../lib/online-class';
import {demoTeacherReviews} from './reviews';
import {failedLoginThreshold,loginFailureWindow} from '../../lib/login-challenge';
import {brandingError,brandingKeys,brandPalette,validColor,type BrandColorKey} from '../../lib/site-branding';
import {z} from 'zod';
import type {CopyValues} from '../../lib/site-copy';
import {inboxFilters,inquiryPage,inquiryPageSize} from '../../lib/inquiry-list';
import {applyWorkspacePatch} from '../../lib/workspace-patch';
import {adminLearner} from '../../lib/admin-learner';
import {isTeachingLanguage} from '../../lib/teaching-languages';
import {studentContactAction,studentContactExpiry,type StudentContactNotice} from '../../lib/student-contact-change';
import {passwordValid,isVeryWeakPassword} from '../../lib/password-policy';
import {AVATAR_MAX} from '../../lib/profile-media';
import {messageAction,shareMessageFiles,visibleMessageFiles} from '../../lib/message-actions';
import {learnerDashboard} from '../../lib/learner-dashboard';
import {attachmentStorage,libraryActionSchema,libraryFiles,libraryFolder,libraryReport,updateLibrary} from '../../lib/class-library';
import {byteRange} from '../../lib/byte-range';
import {bookableSlot,bookingConflicts,bookingReviewSchema,bookingSlotSchema,scheduleBookedClass,type BookingSlot} from '../../lib/booking-request';
import {studentSignupPrefix,studentSignupSchema} from '../../lib/student-signup';
import {contactEmailValid,inferPhoneCountry,internationalPhone} from '../../lib/country-contact';
import {proportionalFee} from '../../lib/session-policy';
import {classroomProposalDay} from '../../lib/classroom-conflicts';
import {classroomActionSchema,classroomData,classroomFiles,classroomFileSessions,classroomUpdates,updateClassroom} from '../../lib/classroom';
import {classFileFormat,classFileHeaders,maxClassFileBytes} from '../../lib/classroom-file';
import {changesAvailability,defaultClassroomSettings} from '../../lib/classroom-settings';
import {feeSplit,normalizeFinance,normalizeWorkspaceSubmission,splitTotals,type CommissionPolicy} from '../../lib/finance';
import {extendCourses} from '../../lib/open-courses';
import {shiftDay} from '../../lib/class-form';
import {billable,sampleWorkspace,validateWorkspace,workspaceSchema,type Workspace} from '../../lib/model';
import {sampleTeachers,sampleArticles,publicTeachingProfile,profilePatchSchema,publicProfileSchema,articleSchema,portfolioIdentity,offerFor,inquirySchema,sameInquiry,type Inquiry} from '../../lib/catalogue';
import catalogue from '../../lib/site-copy-catalogue.json';
import dictionary from '../../lib/translation-dictionary.json';
import {captchaImage} from '../../lib/captcha-image';

import {fillSampleProfiles} from './profile-fixtures';

export const DATABASE_NAME='classer-original-ui-demo-v1';
export const clone=<T>(value:T):T=>structuredClone(value);
export function today(){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>parts.find(p=>p.type===k)!.value).join('-')}
const now=()=>new Date().toISOString();
type DemoMessage = {
 id:string; teacherId:string; studentId:string; text:string; sender:'teacher'|'student'|'admin';
 senderId:string; sentAt:string; readAt:string|null; editedAt?:string|null; attachmentIds?:string[];
};
type DemoMedia = {id:string;ownerId:string;url:string;type:string;name:string;createdAt:string;size?:number;bytes?:number;mime?:string};
type DemoVideo = {visible:boolean;bytes:number;size:number;uploadedAt:string};
const text=z.string().optional();
const copyChange=z.object({key:z.string(),locale:z.enum(['fa','en']),value:z.string().nullable()});
const demoBody=z.looseObject({
 action:text,adminNote:text,articleId:text,captchaCode:text,code:text,current:text,email:text,
 existingTeacher:text,feature:text,id:text,kind:text,name:text,ownerId:text,password:text,phone:text,
 studentId:text,teacherId:text,teacherRecord:text,type:text,username:text,website:text,
 role:z.enum(['admin','teacher','student']).optional(),status:z.enum(['new','reviewing','closed']).optional(),
 level:z.enum(['A1','A2','B1','B2','C1','C2']).optional(),
 accept:z.boolean().optional(),enabled:z.boolean().optional(),visible:z.boolean().optional(),
 active:z.union([z.number(),z.boolean()]).optional(),
 commissionPercent:z.number().optional(),percent:z.number().optional(),
 version:z.union([z.number(),z.string()]).optional(),
 sessions:z.record(z.string(),z.number()).optional(),students:z.record(z.string(),z.number()).optional(),
 texts:z.array(z.string()).optional(),chunks:z.array(z.string()).optional(),changes:z.array(copyChange).optional(),
});
type DemoAccount = {id:string;username:string;name:string;email:string;phone:string;role:'teacher'|'student'|'admin';active:number;teacher_id:string|null;student_id:string|null;must_change:number;registeredAt?:string};
export function updateSampleEnglishOffers(teachers:typeof sampleTeachers){
 const sara=teachers.find(teacher=>teacher.id==='sample-sara'&&teacher.version===1&&!teacher.offers&&!teacher.teachingLanguages);
 if(!sara)return;
 sara.languages=['en-US','en-GB'];
 sara.teachingLanguages=['en-US','en-GB'];
 sara.offers=[
  {id:'sample-sara-american',title:'مکالمهٔ انگلیسی آمریکایی',language:'en-US',format:'online',rate:450000,currency:'TOMAN',duration:60},
  {id:'sample-sara-british',title:'مکالمهٔ انگلیسی بریتانیایی',language:'en-GB',format:'online',rate:480000,currency:'TOMAN',duration:60},
  {id:'sample-sara-in-person',title:'مکالمهٔ حضوری',language:'en-US',format:'in-person',rate:520000,currency:'TOMAN',duration:60},
 ];
}
export function createState(){
 const teachers=clone(sampleTeachers);
 updateSampleEnglishOffers(teachers);
 const day=today();
 const workspaces:Record<string,{data:Workspace;version:number}>=Object.fromEntries(teachers.map((teacher,index)=>{
  const workspace=sampleWorkspace(day);
  workspace.sessions[0].type='online';
  workspace.profile={...workspace.profile,gender:teacher.gender,name:teacher.name,nameFa:teacher.name,nameEn:['Sara Mehr','Arman Rad','Leila Navid'][index],email:['teacher','arman','leila'][index]+'@example.com',phone:'+98912000000'+index};
  const date=shiftDay(day,7);
  const template={...workspace.sessions[0],id:crypto.randomUUID(),date,time:'18:00',note:'تمرین مکالمه و مرور واژگان'};
  workspace.openCourses=[{id:template.id,template,weekdays:[new Date(date+'T12:00:00Z').getUTCDay()],generatedThrough:shiftDay(date,-1)}];
  return [teacher.id,{data:extendCourses(workspace,day),version:1}];
 }));
 fillSampleProfiles(teachers,workspaces);
 const accounts:DemoAccount[]=[{id:'demo-admin',username:'admin',name:'مدیر نمونه',email:'admin@example.com',phone:'+989120000009',role:'admin',active:1,teacher_id:null,student_id:null,must_change:0},...teachers.map((t,i)=>({id:t.id,username:['teacher','arman','leila'][i],name:t.name,email:['teacher','arman','leila'][i]+'@example.com',phone:'+98912000000'+i,role:'teacher' as const,active:1,teacher_id:null,student_id:null,must_change:0})),{id:'demo-student',username:'student',name:workspaces[teachers[0].id].data.students[0].name,email:'elena@example.com',phone:'+989120000008',role:'student',active:1,teacher_id:teachers[0].id,student_id:'elena',must_change:0}];
 return {openSlots:{} as Record<string,BookingSlot[]>,lessons:{records:{},templates:{}} as LessonStore,schema:1,sampleProfilesFilled:true,studentMaterialsSeeded:false,classroomSettings:{...defaultClassroomSettings},currentAccount:null as string|null,accounts,onlineClassLinks:{} as Record<string,string>,onlineClassInheritance:{} as Record<string,boolean>,studentMeetLinks:{} as Record<string,string>,
  loginFailures:[] as {username:string;count:number;expires:number}[],studentPasswords:{} as Record<string,string>,studentAvatars:{} as Record<string,number>,
  studentContactDrafts:{} as Record<string,{challenge:string;field:'email'|'phone';value:string;expires:number;attempts:number}>,
  contactChanges:[] as StudentContactNotice[],workspaces,teachers,articles:clone(sampleArticles),requests:[] as Inquiry[],messages:[] as DemoMessage[],media:[] as DemoMedia[],videos:{} as Record<string,DemoVideo>,photoOwners:{} as Record<string,string>,values:{} as CopyValues,copyVersion:1,categories:['learning','conversation','exams','culture'],policies:Object.fromEntries(teachers.map(t=>[t.id,{percent:20,students:{},sessions:{},version:1}]))};
}
export type DemoState=ReturnType<typeof createState>;
export interface BlobStore{get(key:string):Promise<Blob|undefined>;put(key:string,blob:Blob):Promise<void>;remove(key:string):Promise<void>}
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Classer-Demo':'browser-local'}});
class DemoError extends Error{constructor(message:string,public status=400){super(message)}}
const classBlobKey=(teacher:string,student:string|undefined,fileId:string)=>student===undefined?'class-library:'+teacher+':'+fileId:'classroom:'+teacher+':'+student+':'+fileId;
const requireValue=<T>(value:T|null|undefined,message='این رکورد نمونه پیدا نشد. / Sample record not found.')=>{if(!value)throw new DemoError(message,404);return value};
const versionCheck=(sent:unknown,actual:number)=>{if(sent!==undefined&&Number(sent)!==actual)throw new DemoError('نسخهٔ اطلاعات تغییر کرده است؛ صفحه را تازه کنید. / Refresh the changed record.',409)};
function account(s:DemoState){return s.accounts.find(a=>a.id===s.currentAccount&&a.active)||null}
function owner(s:DemoState,url:URL,body:{ownerId?:string;teacherId?:string;id?:string}={}):string{const a=account(s);const requested=body.ownerId||body.teacherId||body.id&&url.pathname==='/api/admin/teachers'&&body.id||url.searchParams.get('ownerId')||url.searchParams.get('owner')||url.searchParams.get('teacherId')||url.searchParams.get('id')&&url.pathname==='/api/admin/teachers'&&url.searchParams.get('id');return requested||((a?.role==='teacher'&&s.workspaces[a.id])?a.id:a?.teacher_id)||s.teachers[0].id}
function publicData(s:DemoState){return {teachers:s.teachers.filter(t=>t.published).map(publicTeachingProfile),articles:s.articles.filter(a=>a.status==='published'&&s.teachers.some(t=>t.id===a.teacherId&&t.published)),isAdmin:account(s)?.role==='admin'}}
function policies(s:DemoState,id:string):CommissionPolicy{const policy=s.policies[id]??(s.policies[id]={percent:20,students:{},sessions:{},version:1});return {...policy,bookingSessions:Object.fromEntries(s.requests.filter(x=>x.teacherOwnerId===id&&x.confirmedSlot).map(x=>[x.id,x.commissionPercent??0]))}}
function teacherDetail(s:DemoState,id:string){const p=s.teachers.find(t=>t.id===id),doc=s.workspaces[id];return {workspace:doc?{...doc,data:{...doc.data,messages:[],classRequests:undefined,classFiles:undefined,classLibrary:undefined,classFolders:undefined}}:null,profile:p?{id:p.id,version:p.version,data:p}:null,articles:s.articles.filter(a=>a.teacherId===id)}}
async function demoPassword(accountId:string,value:string){
 return bytesBase64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(accountId+':'+value))));
}
function bytesBase64(bytes:Uint8Array){let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text)}
export async function handle(request:Request,s:DemoState,blobs:BlobStore):Promise<Response>{
 try{
 const url=new URL(request.url),p=url.pathname,method=request.method;
 if(p==='/api/lessons')return await lessons(request,s,blobs);
 if(p==='/api/teacher-reviews')return demoTeacherReviews(request,s,account(s),blobs);
 const isJson=request.headers.get('content-type')?.includes('application/json');
 const b=demoBody.parse(method!=='GET'&&method!=='HEAD'&&isJson?await request.json():{});
 const a=account(s),id=owner(s,url,b);
 if(p==='/__classer_demo__/state')return json({account:a,catalogue:url.searchParams.has('panel')?{teachers:[],articles:[],isAdmin:a?.role==='admin'}:publicData(s),values:s.values,videos:url.searchParams.has('panel')?{}:s.videos});
 if(p==='/__classer_demo__/role'&&method==='POST'){
  const username=b.role;
  if(!username)throw new DemoError('نقش نمونه معتبر نیست.');
  const sample=requireValue(s.accounts.find(item=>item.username===username&&item.role===username&&item.active),'حساب نمونه در دسترس نیست.');
  s.currentAccount=sample.id;
  return json({next:sample.role==='admin'?'/admin':sample.role==='student'?'/student':'/dashboard'});
 }
 if(p==='/__classer_demo__/reset'&&method==='POST'){Object.assign(s,createState());return json({ok:true})}
 if(p==='/api/auth/captcha')return json({id:crypto.randomUUID(),image:'data:image/png;base64,'+bytesBase64(await captchaImage('123456'))});
 if(p.startsWith('/api/auth/')){
  const action=p.split('/').at(-1);
  if(method==='POST'&&['signup','reset','recovery-request'].includes(action??'')&&(b.captchaCode!=='123456'||b.website))
   return json({code:'invalid_captcha',error:'کد تصویر معتبر نیست.'},403);
  if(action==='signup'&&method==='POST'){
   const form=studentSignupSchema.safeParse(b);
   if(!form.success)throw new DemoError('اطلاعات حساب را بررسی کنید.');
   const {name,email,phone,username,password}=form.data;
   if(s.accounts.some(user=>user.username.toLowerCase()===username||user.email.toLowerCase()===email))throw new DemoError('نام کاربری یا ایمیل قبلاً ثبت شده است.',409);
   const id=studentSignupPrefix+crypto.randomUUID();
   (s.studentPasswords??={})[id]=await demoPassword(id,password);
   s.accounts.unshift({id,name,email,phone,username,role:'student',active:1,teacher_id:null,student_id:null,must_change:0,registeredAt:now()});
   s.currentAccount=id;
   return json({next:'/teachers'},201);
  }
  if(action==='login'){
   if(b.website)return json({error:'درخواست معتبر نیست.'},403);
   const username=String(b.username??'').trim().toLowerCase().slice(0,40),time=Date.now();
   s.loginFailures=(s.loginFailures??[]).filter(failure=>failure.expires>time);
   let failure=s.loginFailures.find(entry=>entry.username===username);
   const challenge=()=>json({code:'captcha_required',error:'برای تلاش بعدی بررسی امنیتی را انجام دهید.'},403);
   if(failure&&failure.count>=failedLoginThreshold){
    if(!b.captchaCode)return challenge();
    if(b.captchaCode!=='123456')return json({code:'invalid_captcha',error:'کد تصویر معتبر نیست.'},403);
   }
   const found=s.accounts.find(x=>x.username.toLowerCase()===username&&x.active);
   const valid=found&&typeof b.password==='string'&&(s.studentPasswords?.[found.id]?
    await demoPassword(found.id,b.password)===s.studentPasswords[found.id]:b.password==='demo1234');
   if(!found||!valid){
    if(!failure){failure={username,count:0,expires:time+loginFailureWindow};s.loginFailures.push(failure);}
    failure.count++;
    return failure.count>=failedLoginThreshold?challenge():json({error:'نام کاربری یا رمز عبور معتبر نیست.'},401);
   }
   s.loginFailures=s.loginFailures.filter(entry=>entry.username!==username);
   s.currentAccount=found.id;return json({next:found.role==='admin'?'/admin':found.role==='student'?'/student':'/dashboard'});
  }
  if(action==='logout'){s.currentAccount=null;return json({ok:true})}
  if(action==='recovery-request')return json({challenge:'demo-challenge',resendAfter:1,message:'این نسخه نمایشی است؛ ایمیلی ارسال نمی‌شود. کد نمونه: 123456'});
  if(action==='recovery-verify'){if(b.code!=='123456')throw new DemoError('کد نمونه 123456 است.');return json({grant:'demo-grant'})}
  if(action==='change'&&a?.role==='student'){
   if(typeof b.current!=='string'||(s.studentPasswords?.[a.id]?
    await demoPassword(a.id,b.current)!==s.studentPasswords[a.id]:b.current!=='demo1234'))throw new DemoError('رمز فعلی معتبر نیست.',401);
   if(typeof b.password!=='string'||!passwordValid(b.password)||isVeryWeakPassword(b.password))throw new DemoError('رمز عبور معتبر و قوی انتخاب کنید.');
   (s.studentPasswords??={})[a.id]=await demoPassword(a.id,b.password);
   if(s.studentContactDrafts)delete s.studentContactDrafts[a.id];
   return json({next:'/student',message:'رمز عبور حساب نمونه در همین مرورگر تغییر کرد.'});
  }
  if(['change','reset','recovery-reset'].includes(action??''))return json({reset:true,message:'بازیابی فقط نمایشی است؛ رمز ورود نمونه همچنان demo1234 است.'});
  throw new DemoError('این عملیات در نسخهٔ نمایشی به سرویس واقعی متصل نیست.');
 }
 if(p==='/api/student/booking-contact'||p==='/api/student/booking-requests'){
  if(a?.role!=='student'||a.must_change)throw new DemoError('ورود به حساب زبان‌آموز لازم است.',403);
  if(p.endsWith('booking-contact')){
   const teacher=url.searchParams.get('teacherId');
   if(teacher&&a.teacher_id&&a.teacher_id!==teacher&&s.teachers.some(item=>item.id===teacher))return json({code:'different_teacher'},409);
   return json({name:a.name,email:a.email,phone:a.phone});
  }
  const requests=s.requests.filter(x=>x.learnerId===a.id);
  if(method==='PUT'){
   const item=requireValue(requests.find(x=>x.id===b.id));
   versionCheck(b.version,item.version);
   const proposal=bookingSlotSchema.safeParse(item.proposal);
   if(b.version===undefined||typeof b.accept!=='boolean'||item.status!=='reviewing'||item.confirmedSlot||item.proposalAccepted!==undefined||!proposal.success||!bookableSlot(proposal.data,today()))throw new DemoError('این پیشنهاد دیگر قابل پاسخ نیست.',409);
   item.proposalAccepted=b.accept;item.version++;item.updatedAt=now();
   return json({ok:true});
  }
  if(url.searchParams.has('pending'))return json({pending:requests.some(item=>item.status==='reviewing'&&item.proposal&&item.proposalAccepted===undefined&&!item.confirmedSlot&&bookableSlot(item.proposal,today()))});
  const limit=url.searchParams.has('page')?inquiryPageSize:100,offset=url.searchParams.has('page')?(inquiryPage(url.searchParams)-1)*limit:0;
  requests.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||b.id.localeCompare(a.id));
  return json({hasMore:requests.length>offset+limit,requests:requests.slice(offset,offset+limit).map(({id,status,version,schedule,proposal,proposalNote,proposalAccepted,confirmedSlot,teacherName,offerTitle,duration,rate,currency,forwardedAt})=>({id,status,version,schedule,proposal,proposalNote,proposalAccepted,confirmedSlot,teacherName,offerTitle,duration,rate,currency,forwardedAt}))});
 }
 if(p==='/api/student/profile'||p==='/api/student/photo'){
  if(!a||a.role!=='student'||a.must_change)throw new DemoError('دسترسی ندارید.',403);
  if(p.endsWith('/photo')){
   const key='student-avatar:'+a.id;
   if(method==='GET'){
    const image=await blobs.get(key);
    return image?new Response(image,{headers:{'Content-Type':'image/webp','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}}):new Response(null,{status:404});
   }
   if(method!=='POST')throw new DemoError('روش درخواست معتبر نیست.',405);
   const image=await request.blob();
   if(image.type!=='image/webp'||image.size<30||image.size>AVATAR_MAX)throw new DemoError('تصویر WebP معتبر نیست.');
   const header=new Uint8Array(await image.slice(0,12).arrayBuffer());
   if(String.fromCharCode(...header.slice(0,4))!=='RIFF'||String.fromCharCode(...header.slice(8))!=='WEBP')throw new DemoError('تصویر WebP معتبر نیست.');
   await blobs.put(key,image);
   const stamp=Date.now();(s.studentAvatars??={})[a.id]=stamp;
   return json({url:'/api/student/photo?v='+stamp});
  }
  if(method==='GET')return json({name:a.name,email:a.email,phone:a.phone,photo:s.studentAvatars?.[a.id]?'/api/student/photo?v='+s.studentAvatars[a.id]:''});
  if(method!=='POST')throw new DemoError('روش درخواست معتبر نیست.',405);
  const input=studentContactAction.safeParse(b);
  if(!input.success)throw new DemoError('اطلاعات تغییر حساب معتبر نیست.');
  const command=input.data,drafts=s.studentContactDrafts??={};
  if(command.action==='request'){
   if(command.value===a[command.field])throw new DemoError('مقدار جدید با اطلاعات فعلی یکسان است.');
   if(command.field==='email'&&s.accounts.some(account=>account.id!==a.id&&account.email.toLowerCase()===command.value))throw new DemoError('این ایمیل در دسترس نیست.',409);
   const challenge=crypto.randomUUID();
   drafts[a.id]={challenge,field:command.field,value:command.value,expires:Date.now()+studentContactExpiry,attempts:0};
   return json({challenge,demo:true});
  }
  const draft=drafts[a.id];
  if(!draft||draft.challenge!==command.challenge||draft.expires<=Date.now()||draft.attempts>=5)throw new DemoError('این کد دیگر قابل استفاده نیست.');
  draft.attempts++;
  if(command.emailCode!=='123456'||command.phoneCode!=='654321')throw new DemoError('کدهای نمونه معتبر نیستند.');
  if(draft.field==='email'&&s.accounts.some(account=>account.id!==a.id&&account.email.toLowerCase()===draft.value))throw new DemoError('این ایمیل در دسترس نیست.',409);
  a[draft.field]=draft.value;
  (s.contactChanges??=[]).unshift({id:draft.challenge,name:a.name,field:draft.field,at:now()});
  delete drafts[a.id];
  return json({email:a.email,phone:a.phone});
 }
 if(p==='/api/catalogue')return json(publicData(s));
 if(p==='/api/translate'){const texts=b.texts||b.chunks||[];return json({translations:Object.fromEntries(texts.map((text:string)=>[text,(dictionary as Record<string,string>)[text.trim()]||text]))})}
 const settings=s.classroomSettings??defaultClassroomSettings;
 if(p==='/api/availability'){
  const manage=!url.searchParams.has('teacher');
  const teacher=manage?a?.id:url.searchParams.get('teacher');
  if(manage&&(!a||a.role!=='teacher'||a.must_change))return json({},403);
  if(!teacher||!manage&&!s.teachers.some(t=>t.id===teacher&&t.published))return json({},404);
  const workspace=s.workspaces[teacher]?.data;
  if(!workspace)return json({},404);
  const all=s.openSlots??={},day=today();
  const slots=(all[teacher]??[]).filter(slot=>bookableSlot(slot,day));
  if(method==='GET'){
   if(manage)return json({slots});
   const duration=Number(url.searchParams.get('duration'));
   if(!Number.isInteger(duration)||duration<15||duration>300)return json({},400);
   return json({next:slots.filter(slot=>slot.duration>=duration&&!bookingConflicts(workspace,{...slot,duration},day).length).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0]??null});
  }
  if(!manage||method!=='POST')return json({},405);
  const parsed=bookingSlotSchema.safeParse(b.slot);
  if(!parsed.success||parsed.data.weekdays)return json({},400);
  const slot=parsed.data,others=slots.filter(x=>x.date!==slot.date||x.time!==slot.time);
  if(b.action==='remove')all[teacher]=others;
  else if(b.action==='add'&&others.length<20&&bookableSlot(slot,day)&&!bookingConflicts(workspace,slot,day).length)all[teacher]=[...others,slot];
  else return json({},409);
  return json({slots:all[teacher]});
 }
 if(p==='/api/classroom/online'){
  if(!a||a.role==='admin'||a.must_change)return json({},403);
  if(method!=='GET'&&method!=='PUT')return json({},405);
  const sessionId=url.searchParams.get('session'),studentId=url.searchParams.get('student');
  if(Boolean(sessionId)===Boolean(studentId)||(sessionId??studentId??'').length>128)return json({},400);
  if((studentId||method==='PUT')&&a.role!=='teacher')return json({},403);
  const ownerId=a.role==='teacher'?a.id:a.teacher_id;
  const workspace=ownerId?s.workspaces[ownerId]?.data:undefined;
  const session=sessionId?workspace?.sessions.find(item=>item.id===sessionId):undefined;
  const student=workspace?.students.find(item=>item.id===(session?.studentId??studentId));
  if(!ownerId||!student||a.role==='student'&&a.student_id!==student.id||sessionId&&(!session||!onlineClassAvailable(session)||classIsPaused(session,student)))return json({},404);
  const links=s.onlineClassLinks??={},inheritance=s.onlineClassInheritance??={},defaults=s.studentMeetLinks??={};
  const defaultKey=JSON.stringify([ownerId,student.id]);
  const key=session?JSON.stringify([ownerId,session.id,student.id]):'';
  const result=()=>meetingSettings(defaults[defaultKey],links[key],Boolean(inheritance[key]));
  if(method==='GET')return json(a.role==='teacher'?result():{url:result().url});
  const link=normalizeMeetLink(b.url);
  const invalid=()=>json({error:'لینک یا کد Google Meet معتبر نیست.'},400);
  if(!session){
   if(b.url!==null&&!link)return invalid();
   if(link)defaults[defaultKey]=link;
   else delete defaults[defaultKey];
  }else if(b.mode==='default'||b.mode==='session'&&b.url===undefined){
   if(b.mode==='session'&&!links[key])return json({},409);
   if(links[key])inheritance[key]=b.mode==='default';
  }else{
   if(b.mode!==undefined&&b.mode!=='session'||b.url!==null&&!link)return invalid();
   if(link)links[key]=link;
   else delete links[key];
   delete inheritance[key];
  }
  return json(result());
 }
 if(p==='/api/classroom/settings'){
  if(a?.role!=='admin')throw new DemoError('دسترسی ندارید.',403);
  if(method==='GET')return json(settings);
  if(method!=='PATCH')throw new DemoError('روش درخواست معتبر نیست.',405);
  if(typeof b.feature!=='string'||!Object.hasOwn(settings,b.feature)||typeof b.enabled!=='boolean')throw new DemoError('تنظیم معتبر نیست.');
  s.classroomSettings={...settings,[b.feature]:b.enabled};
  return json(s.classroomSettings);
 }
 if(p==='/api/classroom'){
  if(!a)throw new DemoError('ورود لازم است.',401);
  if(a.role==='admin')throw new DemoError('دسترسی ندارید.',403);
  const includeUpdates=url.searchParams.has('updates');
  if(method==='GET'&&includeUpdates&&!url.searchParams.has('pending')){
   const doc=requireValue(s.workspaces[(a.role==='teacher'?a.id:a.teacher_id)??'']);
   return json({updates:classroomUpdates(doc.data,a.role,a.student_id??undefined)});
  }
  if(method==='GET'&&url.searchParams.has('pending')){
   if(a.role!=='teacher')throw new DemoError('دسترسی ندارید.',403);
   const workspace=s.workspaces[a.id];
   const requests=workspace?.data.classRequests??[];
   const referrals=url.searchParams.has('referrals')?s.requests.filter(x=>x.teacherOwnerId===a.id&&x.forwardedAt&&x.status==='reviewing'&&!x.convertedStudentId).length:undefined;
   return json({
    count:settings.requests?requests.filter(request=>request.status==='pending'&&!request.hidden).length:0,
    referrals,
    ...(includeUpdates?{updates:workspace?classroomUpdates(workspace.data,'teacher'):[],version:workspace?.version}:{}),
   });
  }
  const studentId=a.role==='student'?a.student_id:url.searchParams.get('student');
  const teacherId=a.role==='student'?a.teacher_id:a.id;
  const doc=requireValue(s.workspaces[teacherId??'']);
  const library=url.searchParams.has('library');
  if(library&&a.role==='student')throw new DemoError('دسترسی ندارید.',403);
  const student=library?undefined:requireValue(doc.data.students.find(x=>x.id===studentId));
  const sessionId=url.searchParams.get('session')??undefined;
  const files=()=>a.role==='student'&&!settings.files?[]:classroomFiles(doc.data,student!.id,a.role,sessionId);
  const report=()=>{
   if(library)return libraryReport(doc.data,settings.files);
   if(url.searchParams.has('materials'))return {files:files(),settings,fileSessions:a.role==='student'&&!settings.files?[]:classroomFileSessions(doc.data,student!.id,a.role)};
   return {...classroomData(doc.data,student!.id,a.role),files:files(),
    settings,currency:student!.currency,duration:student!.duration,calendar:doc.data.profile.calendar};
  };
  let uploadedId:string|undefined;
  const result=()=>json({...report(),...(library&&uploadedId?{uploadedId}:{})});
  if(method==='GET'){
   const proposalDate=url.searchParams.get('proposalDate');
   if(proposalDate!==null&&!library){
    if(a.role==='student'||!settings.requests)throw new DemoError('دسترسی ندارید.',403);
    const day=classroomProposalDay(doc.data,today(),proposalDate);
    if(!day)throw new DemoError('تاریخ پیشنهادی معتبر نیست.');
    return json(day);
   }
   const fileId=url.searchParams.get('file');
   if(!fileId)return result();
   const file=requireValue((library?libraryFiles(doc.data):files()).find(item=>item.id===fileId));
   const storage=requireValue('studentId' in file?attachmentStorage(doc.data,file):file);
   const blob=requireValue(await blobs.get(classBlobKey(teacherId!,storage.storageStudentId,storage.id)));
   const headers=new Headers(classFileHeaders(file.name,file.type,url.searchParams.has('download'),url.searchParams.has('preview')));
   headers.set('Accept-Ranges','bytes');
   const range=byteRange(request.headers.get('range'),blob.size);
   if(range===null){
    headers.set('Content-Range','bytes */'+blob.size);
    return new Response(null,{status:416,headers});
   }
   headers.set('Content-Length',String(range?.length??blob.size));
   if(range)headers.set('Content-Range',`bytes ${range.offset}-${range.offset+range.length-1}/${blob.size}`);
   return new Response(range?blob.slice(range.offset,range.offset+range.length):blob,{status:range?206:200,headers});
  }
  if(url.searchParams.has('upload')){
   if(a.role==='student'||!settings.files)throw new DemoError('دسترسی ندارید.',403);
   if(!library&&sessionId!==undefined&&!doc.data.sessions.some(session=>session.id===sessionId&&session.studentId===student!.id)){
    throw new DemoError('این جلسه در پروندهٔ شاگرد پیدا نشد.',404);
   }
   let folderId:string|undefined;
   try{folderId=library?libraryFolder(doc.data,url.searchParams.get('folder')):undefined}catch(error){throw new DemoError((error as Error).message,404)}
   if(library?(doc.data.classLibrary?.length??0)>=1000:(doc.data.classFiles?.length??0)>=5000)throw new DemoError('ظرفیت فایل‌ها تکمیل شده است.',409);
   if(Number(request.headers.get('content-length'))>maxClassFileBytes)throw new DemoError('حداکثر حجم ۵۰ مگابایت است.',413);
   const blob=await request.blob();
   if(blob.size>maxClassFileBytes)throw new DemoError('حداکثر حجم ۵۰ مگابایت است.',413);
   let name:string;
   try{name=decodeURIComponent(request.headers.get('x-file-name')??'')}catch{throw new DemoError('نام فایل معتبر نیست.')}
   const file=classFileFormat(name);
   if(!file||!blob.size||!await file.verify(blob.size,async(offset,length)=>new Uint8Array(await blob.slice(offset,offset+length).arrayBuffer()))){
    throw new DemoError('نوع یا محتوای فایل مجاز نیست.',415);
   }
   const fileId=crypto.randomUUID();
   uploadedId=fileId;
   const record={name:file.name,type:file.type,id:fileId,at:now(),size:blob.size,...(folderId?{folderId}:{})};
   await blobs.put(classBlobKey(teacherId!,student?.id,fileId),blob);
   doc.data=library?{...doc.data,classLibrary:[...(doc.data.classLibrary??[]),record]}:
    {...doc.data,classFiles:[...(doc.data.classFiles??[]),{...record,studentId:student!.id,sessionId}]};
  }else if(library){
   const command=libraryActionSchema.parse(b);
   if(command.action==='assign'&&!settings.files)throw new DemoError('ارسال فایل در دسترس نیست.',403);
   const updated=updateLibrary(doc.data,command,now());
   const next=workspaceSchema.parse(updated.data);
   if(updated.removed)await blobs.remove(classBlobKey(teacherId!,updated.removed.storageStudentId,updated.removed.id));
   doc.data=next;
  }else{
   const action=classroomActionSchema.parse(b);
   if(!settings.requests&&['request','acceptProposal','approve','reject'].includes(action.action)){
    throw new DemoError('درخواست جلسه فعلاً غیرفعال است.',403);
   }
   if(sessionId!==undefined&&(action.action==='removeFile'||action.action==='fileVisibility')&&
      !files().some(file=>file.id===action.id))throw new DemoError('فایل این جلسه پیدا نشد.',404);
   const next=workspaceSchema.parse(updateClassroom(extendCourses(doc.data,today()),student!.id,a.role,action,today(),now()));
   if(action.action==='removeFile'&&doc.data.classFiles?.some(f=>f.id===action.id&&f.studentId===student!.id&&!f.libraryId))await blobs.remove(classBlobKey(teacherId!,student!.id,action.id));
   doc.data=next;
  }
  doc.version++;
  return result();
 }
 if(p==='/api/workspace'){
  if(a?.role!=='teacher')throw new DemoError('دسترسی ندارید.',403);
  const doc=requireValue(s.workspaces[a.id]);
  if(method==='PUT'){versionCheck(b.version,doc.version);let candidate=b.data;try{if(b.patch!==undefined)candidate=applyWorkspacePatch(doc.data,b.patch)}catch{throw new DemoError('تغییرات پرونده معتبر نیست.')}const next=workspaceSchema.parse(candidate);next.classRequests=doc.data.classRequests;next.classFiles=doc.data.classFiles;next.classLibrary=doc.data.classLibrary;next.classFolders=doc.data.classFolders;if(!settings.availability&&changesAvailability(next,doc.data))throw new DemoError('تغییر وضعیت کلاس فعلاً غیرفعال است.',403);validateWorkspace(next,doc.data);const canonical=normalizeWorkspaceSubmission(next,doc.data);validateWorkspace(canonical,doc.data);doc.data=canonical;doc.version++}
  if(method==='GET'){const expanded=extendCourses(doc.data,today());if(expanded!==doc.data){doc.data=expanded;doc.version++}}
  return json({ownerId:a.id,data:doc.data,version:doc.version,isAdmin:false,localAccount:true,classroomSettings:settings,portfolioIdentity:portfolioIdentity(requireValue(s.teachers.find(t=>t.id===a.id)))});
 }
 if(p==='/api/studio')return json({profile:requireValue(s.teachers.find(t=>t.id===id)),articles:s.articles.filter(x=>x.teacherId===id)});
 if(p==='/api/studio/profile'){
  const profile=requireValue(s.teachers.find(t=>t.id===id));if(method!=='PATCH')versionCheck(b.version,profile.version);
  if(a?.role!=='teacher'||a.id!==id)throw new DemoError('دسترسی ندارید.',403);
  let values;
  if(method==='PATCH'){
   const {version,...patch}=profilePatchSchema.parse(b);
   versionCheck(version,profile.version);
   values=patch;
  }else if(method==='PUT')values=publicProfileSchema.parse(b.profile);
  else throw new DemoError('روش درخواست معتبر نیست.',405);
  Object.assign(profile,values,{version:profile.version+1,updatedAt:now()});return json({version:profile.version,profile});
 }
 if(p==='/api/studio/posts'){
  const articleId=b.id||url.searchParams.get('id'),existing=s.articles.find(x=>x.id===articleId);
  if(method==='GET')return articleId?json({article:requireValue(existing)}):json({articles:s.articles.filter(x=>x.teacherId===id)});
  if(existing)versionCheck(b.version,existing.version);
  if(method==='DELETE'){s.articles=s.articles.filter(x=>x.id!==articleId);return json({ok:true})}
  const data=articleSchema.parse(b.article),article={...data,id:articleId||crypto.randomUUID(),teacherId:existing?.teacherId||id,createdAt:existing?.createdAt||now(),updatedAt:now(),version:(existing?.version||0)+1,sample:true};
  if(existing)s.articles=s.articles.map(x=>x.id===existing.id?article:x);else s.articles.unshift(article);
  return json({article,id:article.id,version:article.version});
 }
 if(p==='/api/studio/categories'){
  if(method==='POST'&&!s.categories.includes(String(b.name)))s.categories.push(String(b.name).slice(0,60));
  return json({categories:s.categories.map(name=>({name})),name:b.name});
 }
 if(p==='/api/studio/media'){
  if(method==='GET')return json({media:s.media.filter(x=>x.ownerId===id).map(file=>({...file,size:file.size??file.bytes,type:file.mime??file.type}))});
  if(method==='DELETE'){s.media=s.media.filter(x=>x.id!==b.id);await blobs.remove('media:'+b.id);return json({ok:true})}
  const blob=await request.blob();if(blob.size>20*1024*1024)throw new DemoError('فایل نمونه حداکثر ۲۰ مگابایت باشد.');
  const mediaId=crypto.randomUUID();await blobs.put('media:'+mediaId,blob);
  const media={id:mediaId,ownerId:id,url:'/api/blog-media/'+mediaId,type:blob.type,name:decodeURIComponent(request.headers.get('X-File-Name')||'demo-file'),size:blob.size,createdAt:now()};s.media.unshift(media);return json(media);
 }
 if(p.startsWith('/api/blog-media/')){const blob=await blobs.get('media:'+p.split('/').at(-1));return blob?new Response(blob,{headers:{'Content-Type':blob.type}}):new Response(null,{status:404})}
 if(p==='/api/photo'||p.startsWith('/api/public-photo/')){
  const photoId=p==='/api/photo'?id:p.split('/').at(-1)!;
  if(method==='POST'){const blob=await request.blob();if(blob.size>2*1024*1024)throw new DemoError('حجم تصویر نمونه زیاد است.');await blobs.put('photo:'+id,blob);const version=Date.now();const w=s.workspaces[id];if(w)w.data.profile.photo='/api/photo?v='+version;const profile=s.teachers.find(t=>t.id===id);if(profile)profile.photo='/api/public-photo/'+id+'?v='+version;return json({url:'/api/photo?v='+version,photo:'/api/photo?v='+version,version})}
  const blob=await blobs.get('photo:'+photoId);return blob?new Response(blob,{headers:{'Content-Type':blob.type}}):new Response(null,{status:404});
 }
 if(p==='/api/site-logo'){
  if(method==='POST'){await blobs.put('site-logo',await request.blob());return json({url:'/api/site-logo?v='+Date.now()})}
  const blob=await blobs.get('site-logo');return blob?new Response(blob,{headers:{'Content-Type':blob.type}}):new Response(null,{status:404});
 }
 if(p==='/api/studio/video'||p.startsWith('/api/public-video/')){
  const ownerId=p.startsWith('/api/public-video/')?p.split('/').at(-1)!:id;
  if(method==='POST'){const blob=await request.blob();if(blob.size>50*1024*1024)throw new DemoError('برای دمو ویدئوی کمتر از ۵۰ مگابایت انتخاب کنید.');await blobs.put('video:'+id,blob);s.videos[id]={visible:false,bytes:blob.size,size:blob.size,uploadedAt:now()}}
  if(method==='PATCH'&&s.videos[id])s.videos[id].visible=!!b.visible;
  if(method==='DELETE'){delete s.videos[id];await blobs.remove('video:'+id)}
  if(p.startsWith('/api/public-video/')||url.searchParams.get('stream')==='1'){const blob=await blobs.get('video:'+ownerId);return blob?new Response(blob,{headers:{'Content-Type':blob.type,'Accept-Ranges':'bytes'}}):new Response(null,{status:404})}
  const video=s.videos[id];return json({video:video?{...video,url:'/api/public-video/'+id,visible:video.visible}:null,visible:video?.visible||false,url:video?'/api/public-video/'+id:undefined});
 }
 if(p==='/api/requests'&&method==='POST'){
  if(b.kind==='class'&&(a?.role!=='student'||a.must_change))throw new DemoError('ورود به حساب زبان‌آموز لازم است.',403);
  const accountDetails=b.kind==='class'&&a?{name:a.name,email:a.email,phone:a.phone}:{};
  const {website,...draft}=inquirySchema.parse({...b,...accountDetails});
  if(website)throw new DemoError('درخواست معتبر نیست.');
  const input={...draft,email:draft.email.toLowerCase(),...(draft.kind==='class'?{learnerId:a?.id}:{})};
  const existing=s.requests.find(item=>item.id===input.id);
  if(existing){
   if(!sameInquiry(existing,input))throw new DemoError('این شناسه برای درخواست دیگری ثبت شده است.',409);
   return json({ok:true,reference:input.id.slice(0,8).toUpperCase()});
  }
  const teacher=s.teachers.find(t=>t.id===input.teacherId);
  if(input.kind==='class'&&a?.teacher_id&&a.teacher_id!==teacher?.id)return json({code:'different_teacher',error:'این حساب به مدرس دیگری متصل است.'},409);
  const offer=input.kind==='class'&&teacher?.published?offerFor(teacher,input.language,input.format,input.offerId||undefined):undefined;
  if(input.kind==='class'&&!offer)throw new DemoError('این گونهٔ زبانی یا مدل کلاس در پرتفولیو ارائه نمی‌شود.');
  if(offer&&input.teacherVersion!==teacher?.version)throw new DemoError('پرتفولیو تغییر کرده است. صفحه را تازه کنید.',409);
  if(input.kind==='class'&&(!input.schedule||!bookableSlot(input.schedule,today())||!contactEmailValid(input.email)||!internationalPhone(input.phone,inferPhoneCountry(input.phone))))throw new DemoError('زمان کلاس یا اطلاعات پروفایل معتبر نیست.');
  s.requests.unshift({...input,teacherName:teacher?.name||'',offerTitle:offer?.title||'',rate:offer&&input.schedule?proportionalFee(offer.rate,offer.duration,input.schedule.duration,offer.currency):offer?.rate??null,currency:offer?.currency??null,duration:input.schedule?.duration??offer?.duration??null,status:'new',adminNote:'',notes:[],events:[],createdAt:now(),updatedAt:now(),version:1});
  return json({ok:true,reference:input.id.slice(0,8).toUpperCase(),message:'درخواست نمونه فقط در همین مرورگر ثبت شد.'});
 }
 if(p.startsWith('/api/admin/')&&a?.role!=='admin')throw new DemoError('دسترسی ندارید.',403);
 if(p==='/api/admin/content'){
  if(method==='PATCH'){
   versionCheck(b.version,s.copyVersion);
   const edits=b.changes??[copyChange.parse(b)],values={...s.values};
   for(const {key,locale,value} of edits){
    const next={...values[key]};
    if(value===null||value==='')delete next[locale];else next[locale]=value;
    values[key]=next;
   }
   if(edits.some(edit=>brandingKeys.includes(edit.key as BrandColorKey))){
    const error=brandingError(brandPalette(values));
    for(const edit of edits){
     if(edit.locale==='fa'&&brandingKeys.includes(edit.key as BrandColorKey)&&edit.value&&!validColor(edit.value))throw new DemoError('رنگ‌ها باید با قالب شش‌رقمی وارد شوند.',400);
    }
    if(error)throw new DemoError(error,400);
   }
   s.values=values;s.copyVersion++;
  }
  return json({catalogue,values:s.values,version:s.copyVersion});
 }
 if(p==='/api/admin/overview')return json({newLearners:s.accounts.filter(user=>user.role==='student'&&user.registeredAt).slice(0,10).map(({id,name,registeredAt})=>({id,name,at:registeredAt})),contactChanges:a?.role==='admin'?s.contactChanges?.slice(0,20)??[]:[],counts:{users:s.accounts.length,teachers:s.teachers.length,students:s.accounts.filter(x=>x.role==='student').length,pending:s.requests.filter(x=>x.status==='new').length,temporary:0},recent:s.requests.slice(0,8).map(x=>({...x,created_at:x.createdAt}))});
 if(p==='/api/admin/teachers'){
  if(method==='GET'){if(url.searchParams.has('article')){const article=requireValue(s.articles.find(x=>x.id===url.searchParams.get('article')));return json({article:{id:article.id,data:article,version:article.version}})}return url.searchParams.get('id')?json(teacherDetail(s,id)):json({teachers:s.teachers.map(t=>{const account=s.accounts.find(a=>a.id===t.id);return {id:t.id,name:t.name,published:Number(t.published),kind:'teacher',hasAccount:!!account,username:account?.username,email:account?.email,phone:account?.phone,active:account?.active,gender:t.gender,languages:t.teachingLanguages??t.languages,headline:t.headline,city:t.city,experience:t.experience,publicId:t.id}}),superAdmin:true})}
  if(b.kind==='workspace'||b.type==='workspace'){const doc=requireValue(s.workspaces[id]);versionCheck(b.version,doc.version);const data=workspaceSchema.parse(b.data);data.messages=doc.data.messages;data.classRequests=doc.data.classRequests;data.classFiles=doc.data.classFiles;data.classLibrary=doc.data.classLibrary;data.classFolders=doc.data.classFolders;validateWorkspace(data,doc.data);doc.data=data;doc.version++;return json({ok:true,version:doc.version})}
  if(b.kind==='profile'||b.type==='profile'){const profile=requireValue(s.teachers.find(t=>t.id===id));versionCheck(b.version,profile.version);Object.assign(profile,publicProfileSchema.parse(b.data),{version:profile.version+1});return json({ok:true,version:profile.version})}
  if(b.kind==='article'||b.type==='article'){const article=requireValue(s.articles.find(x=>x.id===b.articleId));Object.assign(article,articleSchema.parse(b.data),{version:article.version+1});return json({ok:true,version:article.version})}
  return json(teacherDetail(s,id));
 }
 if(p==='/api/admin/accounts'){
  if(method==='GET')return json({accounts:s.accounts,superAdmin:true});
  if(method==='DELETE'){
   if(b.teacherId&&b.studentId){const doc=requireValue(s.workspaces[b.teacherId]);doc.data.students=doc.data.students.filter(x=>x.id!==b.studentId);doc.data.sessions=doc.data.sessions.filter(x=>x.studentId!==b.studentId);doc.data.assessments=doc.data.assessments.filter(x=>x.studentId!==b.studentId);doc.data.messages=doc.data.messages.filter(x=>x.studentId!==b.studentId);doc.version++;return json({ok:true})}
   if(!b.id)throw new DemoError('شناسهٔ حساب مشخص نیست.');
   if(b.id===a?.id)throw new DemoError('حساب فعلی قابل حذف نیست.',403);
   s.accounts=s.accounts.filter(x=>x.id!==b.id&&x.teacher_id!==b.id);s.teachers=s.teachers.filter(x=>x.id!==b.id);
   s.messages=s.messages.filter(message=>message.teacherId!==b.id);delete s.workspaces[b.id];delete s.policies[b.id];
   return json({ok:true});
  }
  if(b.action==='recovery'||b.action==='reset')return json({code:'d'.repeat(64)});
  const existing=s.accounts.find(x=>x.id===b.id);if(existing){Object.assign(existing,{name:b.name??existing.name,email:b.email??existing.email,phone:b.phone??existing.phone,active:b.action==='deactivate'?0:b.action==='activate'?1:b.active===undefined?existing.active:Number(b.active),role:b.role??existing.role,teacher_id:b.teacherId??existing.teacher_id,student_id:b.studentId??existing.student_id});return json({ok:true})}
  const key=b.existingTeacher||b.teacherRecord||b.teacherId&&b.role==='teacher'&&b.teacherId||crypto.randomUUID();
  const added={id:key,username:String(b.username||'demo-user'),name:String(b.name||'کاربر نمونه'),email:String(b.email||'sample@example.com'),phone:String(b.phone||''),role:b.role||'teacher',active:1,teacher_id:b.teacherId||null,student_id:b.studentId||null,must_change:0};s.accounts.push(added);
  if(added.role==='teacher'&&!s.teachers.some(t=>t.id===key)){const profile={...clone(sampleTeachers[0]),id:key,name:added.name,published:false,version:1,sample:true};s.teachers.push(profile);const data=sampleWorkspace(today());data.profile={...data.profile,name:added.name,email:added.email,phone:added.phone};s.workspaces[key]={data,version:1}}
  return json({ok:true,id:key});
 }
 if(p==='/api/admin/finance'){
  const ownerId=b.ownerId||url.searchParams.get('ownerId');
  if(method==='PUT'){
   if(!ownerId)throw new DemoError('پروندهٔ معلم مشخص نیست.');
   const policy=policies(s,ownerId),doc=requireValue(s.workspaces[ownerId]);versionCheck(b.version,policy.version);
   if(typeof b.percent!=='number'||!Number.isFinite(b.percent)||b.percent<0||b.percent>100)throw new DemoError('درصد معتبر نیست.');
   const sessions=b.sessions??policy.sessions??{};
   if(doc.data.sessions.some(session=>session.paid&&sessions[session.id]!==policy.sessions?.[session.id]))throw new DemoError('سهم کلاس تسویه‌شده قابل تغییر نیست.',409);
   const saved={percent:b.percent,students:b.students||{},sessions,version:policy.version+1};
   s.policies[ownerId]=saved;return json({policy:saved});
  }
  const teachers=s.teachers.filter(t=>!ownerId||t.id===ownerId).map(t=>{
   const policy=policies(s,t.id),doc=s.workspaces[t.id];
   const data=doc?normalizeFinance(url.searchParams.get('view')==='roster'?{...doc.data,sessions:[]}:doc.data,policy):null;
   const students=(data?.students??[]).map(student=>adminLearner(student,
    s.accounts.find(account=>account.role==='student'&&account.teacher_id===t.id&&account.student_id===student.id)));
   const sessions=(data?.sessions??[]).map(({id,studentId,date,time,duration,status,charge,cancelReason,paid,paidAt,rate,currency,pricing,commissionPercent})=>({id,studentId,date,time,duration,status,charge,cancelReason,paid,paidAt,rate,currency,pricing,commissionPercent:commissionPercent??0,split:feeSplit({rate,currency,commissionPercent})}));
   return {id:t.id,name:t.name,policy,students,sessions};
  });
  if(url.searchParams.get('view')==='summary'){
   const sessions=teachers.flatMap(teacher=>teacher.sessions.filter(billable));
   return json({due:splitTotals(sessions.filter(session=>!session.paid)),paid:splitTotals(sessions.filter(session=>session.paid))});
  }
  return json({teachers});
 }
 if(p==='/api/admin/requests'){
  if(method==='PUT'){
   const item=requireValue(s.requests.find(x=>x.id===b.id));
   versionCheck(b.version,item.version);
   const at=now(),author=a?.name??'Administrator',nextStatus=b.action==='forward'?'reviewing':b.status??item.status;
   const notes=[...(item.notes??[])],events=[...(item.events??[])];
   if(!notes.length&&item.adminNote?.trim())notes.push({id:'legacy-note',text:item.adminNote,at:item.createdAt,author:'Administrator',dateUnknown:true});
   if(b.adminNote?.trim())notes.push({id:crypto.randomUUID(),text:b.adminNote.trim(),at,author});
   if(nextStatus!==item.status)events.push({id:crypto.randomUUID(),type:'status:'+nextStatus,at,author});
   if(b.action==='forward'){
    if(item.kind!=='class'||item.convertedStudentId||b.commissionPercent===undefined||!Number.isFinite(b.commissionPercent)||b.commissionPercent<0||b.commissionPercent>100)throw new DemoError('درصد کمیسیون معتبر نیست.');
    if(item.learnerId&&!s.accounts.some(user=>user.id===item.learnerId&&user.role==='student'&&user.active))throw new DemoError('این زبان‌آموز دیگر برای ارجاع در دسترس نیست.',409);
    item.teacherOwnerId=item.teacherId;item.forwardedAt=at;item.commissionPercent=b.commissionPercent;
    events.push({id:crypto.randomUUID(),type:'forwarded',at,author});
   }
   Object.assign(item,{status:nextStatus,adminNote:'',notes,events});
   item.version++;item.updatedAt=now();
   return json({request:item,...item});
  }
  const params=url.searchParams,{status,kind,search}=inboxFilters(params),paged=params.has('page');
  const limit=paged?inquiryPageSize:1000,offset=paged?(inquiryPage(params)-1)*limit:0;
  const rows=s.requests.filter(item=>(!status||item.status===status)
   &&(!kind||(kind==='forwarded'?!!item.forwardedAt:item.kind===kind))
   &&(!search||[item.id,item.name,item.email,item.phone,item.teacherName].join(' ').toLowerCase().includes(search)))
   .sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id));
  const counts:Record<string,number>={new:0,reviewing:0,closed:0};
  for(const item of s.requests)if(Object.hasOwn(counts,item.status))counts[item.status]++;
  return json({requests:rows.slice(offset,offset+limit),total:rows.length,counts});
 }
 if(p==='/api/referrals'){
  if(a?.role!=='teacher'||a.must_change)throw new DemoError('دسترسی ندارید.',403);
  const doc=requireValue(s.workspaces[a.id]);
  const date=url.searchParams.get('proposalDate');
  if(date){const day=classroomProposalDay(doc.data,today(),date);return day?json(day):json({},400);}
  const requests=s.requests.filter(x=>x.teacherOwnerId===a.id&&x.forwardedAt);
  const conflicts=(slot:BookingSlot)=>bookingConflicts(doc.data,slot,today());
  if(url.searchParams.has('pending'))return json({count:requests.filter(item=>item.status==='reviewing'&&!item.convertedStudentId).length});
  const preview=url.searchParams.get('preview');
  if(preview){
   let value:unknown;try{value=JSON.parse(preview)}catch{return json({},400)}
   const slot=bookingSlotSchema.safeParse(value);
   if(!slot.success||!slot.data.weekdays||!bookableSlot(slot.data,today()))return json({},400);
   return json({conflicts:conflicts(slot.data).slice(0,4)});
  }
  if(method==='PUT'){
   const review=bookingReviewSchema.parse(b),slot=review.slot;
   const item=requireValue(requests.find(x=>x.id===review.id));
   versionCheck(review.version,item.version);
   if(review.action!=='propose'||item.status!=='reviewing'||!item.learnerId||item.convertedStudentId||!slot||slot.duration!==item.schedule?.duration||!!slot.weekdays!==!!item.schedule?.weekdays||!bookableSlot(slot,today()))throw new DemoError('زمان پیشنهادی معتبر نیست.');
   if(conflicts(slot).length)throw new DemoError('زمان پیشنهادی با برنامهٔ کلاس‌ها تداخل دارد.',409);
   item.proposal=slot;item.proposalNote=review.note;delete item.proposalAccepted;item.version++;item.updatedAt=now();
   return json({ok:true});
  }
  if(method==='POST'){
   const item=requireValue(requests.find(x=>x.id===b.id));
   if(item.confirmedSlot&&item.convertedStudentId)return json({studentId:item.convertedStudentId,alreadyImported:true});
   const prior=doc.data.students.find(x=>x.sourceInquiryId===item.id);
   if(prior)return json({studentId:prior.id,alreadyImported:true});
   versionCheck(b.version,item.version);
   const slot=bookingSlotSchema.safeParse(item.proposalAccepted?item.proposal:item.schedule);
   const learner=item.learnerId?s.accounts.find(user=>user.id===item.learnerId&&user.role==='student'&&user.active):undefined;
   if(item.learnerId&&(!learner||learner.teacher_id&&learner.teacher_id!==a.id||item.status!=='reviewing'||item.proposal&&!item.proposalAccepted||!slot.success||!bookableSlot(slot.data,today())||conflicts(slot.data).length))throw new DemoError('زمان یا پرونده هنوز قابل تأیید نیست.',409);
   const linked=doc.data.students.find(x=>x.id===learner?.student_id);
   const student=linked??{id:crypto.randomUUID(),name:item.name,email:item.email,phone:item.phone,level:b.level||'A1',gender:'unspecified' as const,rate:item.rate??0,currency:item.currency??'TOMAN',duration:item.duration??60,since:today(),skills:{listening:0,speaking:0,reading:0,writing:0},tone:doc.data.students.length%5,language:isTeachingLanguage(item.language)?item.language:undefined,sourceInquiryId:item.id};
   if(!linked)doc.data.students.push(student);
   if(slot.success&&learner){
    if(!item.format)throw new DemoError('نوع کلاس مشخص نیست.');
    Object.assign(doc.data,scheduleBookedClass(doc.data,{date:slot.data.date,time:slot.data.time,duration:slot.data.duration,id:crypto.randomUUID(),studentId:student.id,sourceRequestId:item.id,type:item.format,status:'scheduled',cancelReason:'student',charge:false,note:'',rate:item.rate??0,currency:item.currency??student.currency,pricing:{baseRate:item.rate??0,baseDuration:slot.data.duration,currency:item.currency??student.currency,version:2},paid:false,paidAt:'',commissionPercent:item.commissionPercent??0},slot.data,today()));
    learner.teacher_id=a.id;learner.student_id=student.id;
    item.confirmedSlot=slot.data;
   }
   doc.version++;item.convertedStudentId=student.id;item.version++;item.updatedAt=now();
   return json({studentId:student.id},201);
  }
  return json({requests:requests.map(item=>{const slot=item.proposalAccepted?item.proposal:item.schedule;const linked=s.accounts.find(user=>user.id===item.learnerId&&user.role==='student'&&user.active)?.teacher_id;return {...item,learnerLinkedElsewhere:!!linked&&linked!==a.id,conflicts:slot&&!item.convertedStudentId?conflicts(slot).slice(0,30):[]}})});
 }
 if(p==='/api/student'){
  if(a?.role!=='student')throw new DemoError('ورود به حساب زبان‌آموز لازم است.',403);
  if(!a.teacher_id||!a.student_id)return json({unlinked:true},404);
  const doc=requireValue(s.workspaces[a.teacher_id]);
  const expanded=extendCourses(doc.data,today());if(expanded!==doc.data){doc.data=expanded;doc.version++}
  const st=requireValue(doc.data.students.find(x=>x.id===a.student_id));
  const fallback=s.studentMeetLinks?.[JSON.stringify([a.teacher_id,st.id])];
  const dashboard=learnerDashboard(doc.data,st,sessionId=>{
   const key=JSON.stringify([a.teacher_id,sessionId,st.id]);
   return meetingSettings(fallback,s.onlineClassLinks?.[key],Boolean(s.onlineClassInheritance?.[key])).url;
  },sessionId=>s.lessons?.records[JSON.stringify([a.teacher_id,st.id,sessionId])]?.plan);
  if(url.searchParams.has('overview')){
   const now=Date.now();dashboard.assessments=[];dashboard.sessions=dashboard.sessions.filter(item=>item.status==='scheduled'&&!item.suspended&&sessionEndTimestamp(item)>now).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).slice(0,1);
  }
  return json(dashboard);
 }
 if(p==='/api/messages'){
  if(!a)throw new DemoError('ورود لازم است.',401);
  if(a.role==='admin')throw new DemoError('گفتگو فقط برای طرف‌های گفتگو در دسترس است.',403);
  const role=a.role,requestedTeacher=b.teacherId??url.searchParams.get('teacherId'),requestedStudent=b.studentId??url.searchParams.get('studentId');
  const teacherId=role==='student'?a.teacher_id:a.id;
  const studentId=role==='student'?a.student_id:requestedStudent;
  if((requestedTeacher&&requestedTeacher!==teacherId)||(role==='student'&&requestedStudent&&requestedStudent!==studentId)){
   throw new DemoError('دسترسی ندارید.',403);
  }
  if(!teacherId)throw new DemoError('این رکورد نمونه پیدا نشد. / Sample record not found.',404);
  const doc=requireValue(s.workspaces[teacherId]);
  const roster=new Set(doc.data.students.map(student=>student.id));
  const workspaceMessages=s.messages.filter(message=>message.teacherId===teacherId&&roster.has(message.studentId));
  const thread=workspaceMessages.filter(message=>message.studentId===studentId)
   .sort((left,right)=>(left.sentAt+left.id).localeCompare(right.sentAt+right.id));
  const available=(id:string)=>s.accounts.some(account=>account.role==='student'&&account.active&&account.teacher_id===teacherId&&account.student_id===id);
  if(method==='GET'&&url.searchParams.has('unread')){
   const unread=(role==='student'?thread:workspaceMessages).filter(message=>!message.readAt&&message.sender!==role&&message.sender===(role==='student'?'teacher':'student'));
   return json({messages:unread.length,threads:new Set(unread.map(message=>message.studentId)).size});
  }
  if(method==='GET'&&!studentId)return json({conversations:doc.data.students.map(student=>({
   id:student.id,name:student.name,available:available(student.id),
   unread:workspaceMessages.filter(message=>message.studentId===student.id&&!message.readAt&&message.sender==='student').length,
  }))});
  const st=requireValue(doc.data.students.find(student=>student.id===studentId));
  if(method==='POST'){
   const command=messageAction.parse(b),stamp=now();
   if(command.action==='read'){
    const boundary=thread.findIndex(message=>message.id===command.throughId);
    if(boundary<0)throw new DemoError('پیام پیدا نشد.',404);
    for(const message of thread.slice(0,boundary+1))if(message.sender!==role&&!message.readAt)message.readAt=stamp;
    return json({read:true});
   }
   if(!available(st.id))throw new DemoError('حساب فعال شاگرد لازم است.',409);
   const prior=s.messages.find(message=>message.id===command.id);
   const own=prior&&thread.includes(prior)&&(prior.senderId?prior.senderId===a.id:prior.sender===role);
   if(command.action==='edit'){
    if(!own)throw new DemoError('فقط فرستنده می‌تواند پیام را ویرایش کند.',404);
    if(prior.text!==command.text){prior.text=command.text;prior.editedAt=stamp}
    return json({editedAt:prior.editedAt??null});
   }
   if(command.libraryIds&&role!=='teacher')throw new DemoError('دسترسی ندارید.',403);
   const text=command.text??'';
   if(!text&&!command.libraryIds)throw new DemoError('پیام خالی است.');
   if(prior){
    const links=(prior.attachmentIds??[]) as string[],requested=[...new Set(command.libraryIds??[])];
    const sameFiles=links.length===requested.length&&links.every(id=>{
     const file=doc.data.classFiles?.find(file=>file.id===id&&file.studentId===st.id);
     return file&&requested.includes(file.libraryId??file.id);
    });
    if(!own||prior.text!==text||!sameFiles)throw new DemoError('شناسهٔ پیام تکراری است.',409);
    return json({id:prior.id,sentAt:prior.sentAt,alreadySent:true});
   }
   let attachmentIds:string[]=[];
   if(command.libraryIds){
    if(!settings.files)throw new DemoError('ارسال فایل موقتاً غیرفعال است.',403);
    const shared=shareMessageFiles(doc.data,st.id,command.libraryIds,stamp);
    doc.data=shared.data;doc.version++;
    attachmentIds=shared.attachmentIds;
   }
   s.messages.push({id:command.id,teacherId,studentId:st.id,text,sender:role,senderId:a.id,sentAt:stamp,readAt:null,attachmentIds});
   return json({id:command.id,sentAt:stamp},201);
  }
  const before=url.searchParams.get('before'),end=before?thread.findIndex(message=>message.id===before):thread.length;
  if(end<0)throw new DemoError('پیام پیدا نشد.',404);
  const selected=thread.slice(Math.max(0,end-50),end);
  const files=visibleMessageFiles(doc.data,st.id,role==='student',settings.files);
  return json({actorId:a.id,role,teacherId,studentId:st.id,teacherName:doc.data.profile.name,studentName:st.name,
   available:available(st.id),hasMore:end>50,olderCursor:selected[0]?.id??null,messages:selected.map(({id,text,sender,sentAt,readAt,editedAt,attachmentIds=[]})=>({
    id,text,sender,sentAt,readAt,editedAt:editedAt??null,attachmentCount:attachmentIds.length,
    attachments:attachmentIds.flatMap((id:string)=>files.has(id)?[files.get(id)]:[]),
   }))});
 }
 if(p==='/api/admin/media'){
  const kind=url.searchParams.get('kind');
  if(kind==='photo'||kind==='video'){const blob=await blobs.get(kind+':'+id);return blob?new Response(blob,{headers:{'Content-Type':blob.type}}):new Response(null,{status:404})}
  return json({photo:!!s.workspaces[id]?.data.profile.photo,video:s.videos[id]||null});
 }
 return json({error:'این عملیات در نسخهٔ نمایشی محلی هنوز پشتیبانی نمی‌شود. / This operation is not available in the local demo.'},501);
 }catch(error){
  const message=error instanceof z.ZodError?error.issues[0]?.message:error instanceof Error?error.message:undefined;
  return json({error:message||'خطا در اطلاعات نمونه.'},error instanceof DemoError?error.status:400);
 }
}
