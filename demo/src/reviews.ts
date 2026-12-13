import {reviewSummary,reviewCommand,type TeacherReview} from '@/lib/teacher-reviews';
import {tehranDay} from '@/lib/session-policy';
import type {BlobStore,DemoState} from './runtime';

type StoredReview=TeacherReview&{studentId:string;revision:number;samplePhoto?:string};
type Account=DemoState['accounts'][number];
type ReviewState=DemoState&{teacherReviews?:StoredReview[];teacherReviewSeedVersion?:number};
const respond=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Classer-Demo':'browser-local'}});
const forbidden=()=>respond({error:'این عملیات برای حساب فعلی مجاز نیست.'},403);

const sampleFeedback:Record<number,readonly string[]>={
 5:['از تمرین‌های مکالمه اعتمادبه‌نفس گرفتم. معلم نکته‌های تلفظ را با مثال‌های روشن توضیح می‌داد.',
    'ساختار کلاس روشن بود و هر جلسه برای تمرین وقت داشتیم. بازخوردها کمک کرد اشتباه‌های تکراری‌ام را کمتر کنم.',
    'فعالیت‌های کلاس به هدفی که داشتیم نزدیک بود. بعد از هر جلسه می‌دانستم چه چیزی را باید تمرین کنم.'],
 4:['کلاس‌ها منظم بود و تمرین‌ها واقعاً به یادگیری‌ام کمک کرد. برای جلسه‌های بعد تمرین شنیداری بیشتری دوست دارم.',
    'معلم برای سؤال‌ها وقت می‌گذاشت و توضیح‌ها قابل‌فهم بود. اگر نمونهٔ بیشتری برای تمرین در خانه باشد، بهتر هم می‌شود.',
    'جلسه‌ها کاربردی بودند و پیشرفتم را حس کردم. برای بعضی موضوع‌ها به زمان بیشتری برای مرور نیاز داشتم.'],
 3:['مثال‌ها مفید بودند، ولی سرعت بعضی بخش‌ها برایم زیاد بود. مرور کوتاه در شروع جلسه برای من کمک‌کننده است.',
    'فضای کلاس راحت بود. دوست داشتم تمرین‌ها بیشتر با موقعیت‌هایی که در زندگی روزمره دارم مرتبط باشند.'],
 2:['بعضی توضیح‌ها مفید بود، ولی سرعت و حجم تمرین‌ها با سطح من هماهنگ نبود. برنامهٔ تمرین کوتاه‌تر کمک می‌کرد.',
    'برای شروع کلاس به راهنمایی بیشتری نیاز داشتم. ترجیح می‌دهم پیش از هر جلسه هدف و تمرین‌هایش مشخص باشد.'],
};
const sampleReplies=[
 'ممنون که تجربه‌ات را نوشتی. در برنامهٔ بعدی برای تمرین مستقل هم وقت می‌گذاریم.',
 'از بازخوردت ممنونم. پیشنهادت را برای برنامه‌ریزی جلسه‌های بعد در نظر می‌گیرم.',
 'خوشحالم تمرین‌ها به کار آمدند. هرجا نیاز به مرور بود، در جلسهٔ بعد به آن برمی‌گردیم.',
];
const choose=<T,>(items:readonly T[])=>items[Math.floor(Math.random()*items.length)];

const teacherFeedback:Record<string,readonly string[]>={
 'sample-sara':['گفت‌وگو دربارهٔ موقعیت‌های سفر کمک کرد در فرودگاه سؤال‌هایم را راحت‌تر بپرسم. هنوز روی درک جواب‌های سریع تمرین می‌کنیم.','بعد از هر مکالمه چند جمله از حرف‌های خودم را اصلاح می‌کردیم. این روش خیلی بیشتر از حفظ کردن قواعد به من کمک کرد.','تمرین تماس تلفنی کاربردی بود. برای بعضی فایل‌های شنیداری به فرصت بیشتری برای مرور نیاز داشتم.'],
 'sample-arman':['جای فعل را با ساختن جمله دربارهٔ برنامهٔ روزم تمرین کردیم. حالا موقع صحبت کمتر وسط جمله مکث می‌کنم.','توضیح تفاوت حالت‌های دستوری روشن بود. اگر برای تکلیف‌ها دو نمونهٔ حل‌شده داشتیم، مرور در خانه آسان‌تر می‌شد.','کارت‌های واژگان برای مرور مفید بودند. سرعت بخش شنیداری بعضی روزها برای سطح من زیاد بود.'],
 'sample-leila':['گفت‌وگوهای کوتاه از سفارش در کافه شروع شد. کم‌کم تلفظ و پرسیدن سؤال برایم راحت‌تر شد.','بازخورد دقیق دربارهٔ تلفظ واکه‌ها باعث شد تفاوتشان را بشنوم. فایل‌های کوتاه تمرین را چند بار در هفته گوش می‌دادم.','تمرین خواندن متن‌های کوتاه را دوست داشتم. اگر جلسه‌ها کمی بیشتر برای مکالمه وقت داشتند، از کلاس استفادهٔ بیشتری می‌کردم.'],
};
function seedReviews(state:ReviewState):StoredReview[]{
 const reviews=state.teacherReviews??(state.teacherReviews=[]);
 if(state.teacherReviewSeedVersion===3)return reviews;
 // Replace the original untouched fixtures once and keep all learner-written reviews.
 for(let index=reviews.length-1;index>=0;index--){
  const row=reviews[index];
  if(row.revision===1&&(row.id.startsWith("demo-review:")||row.studentId.startsWith("demo-review-author-")))reviews.splice(index,1);
 }
 const today=tehranDay(),now=Date.now();
 for(const [teacherIndex,teacher] of state.teachers.filter(item=>item.sample&&item.published).entries()){
  const workplace=state.workspaces[teacher.id]?.data;
  if(!workplace)continue;
  const marks=[[4.9,4.7,4.1,4.4,3.1],[4.6,3.9,3.2,4.2,2.8],[5,4.9,4.4,4.2,3.3]][teacherIndex%3];
  const add=(student:typeof workplace.students[number],course:TeacherReview['course'],index:number)=>{
   const linkedAccount=state.accounts.find(account=>account.role==='student'&&account.teacher_id===teacher.id&&account.student_id===student.id);
   const id=['demo-review',teacher.id,student.id,course.id].join(':');
   if(reviews.some(row=>row.id===id||(row.teacherId===teacher.id&&
    (row.studentId===linkedAccount?.id||row.studentName===student.name))))return;
   const author=linkedAccount?.id??'sample-learner:'+teacher.id+':'+student.id;
   const rating=marks[index];
   const status=index===3?'pending':index===4?'rejected':'approved';
   const format=student.gender==='male'?'man':student.gender==='female'?'woman':'neutral';
   const reply=status==='approved'&&(index===0||index===2)?choose(sampleReplies):undefined;
   const courseEnd=Date.parse(course.end+'T12:00:00Z');
   const recent=now-(index+Math.random())*86400000;
   reviews.push({
    id,studentId:author,teacherId:teacher.id,teacherName:teacher.name,studentName:student.name,
    course,rating,revision:1,body:teacherFeedback[teacher.id]?.[index]??choose(sampleFeedback[Math.min(5,Math.round(rating))]),created:new Date(Math.min(now,Math.max(courseEnd,recent))).toISOString(),
    status,active:true,samplePhoto:'/images/avatar-'+format+'.webp',
    ...(reply?{reply,replyStatus:index===2?'pending':'approved'}:{}),
   });
  };
  for(const [index,student] of workplace.students.slice(0,5).entries()){
   const course=reviewSummary(workplace,student,today);
   if(!course)continue;
   // A sample review can describe a completed learning period in the learner’s history.
   add(student,{...course,language:teacher.languages[0]??course.language,ongoing:index===1?false:course.ongoing},index);
  }
 }
 state.teacherReviewSeedVersion=3;
 return reviews.sort((a,b)=>b.created.localeCompare(a.created));
}
function asResponse(row:StoredReview,mode:string,hasPhoto:boolean){
 const review:TeacherReview={id:row.id,teacherId:row.teacherId,teacherName:row.teacherName,studentName:row.studentName,
  course:row.course,rating:row.rating,body:row.body,created:row.created,edited:row.edited};
 if(row.active&&row.status==='approved')review.photo=hasPhoto?'/api/teacher-reviews?photo='+encodeURIComponent(row.id):row.samplePhoto;
 if(mode!=='public')Object.assign(review,{status:row.status,active:row.active,revision:row.revision});
 if(mode==='student')review.replyLocked=!!(row.replyLocked||row.reply);
 if(mode==='teacher'||mode==='admin')Object.assign(review,{reply:row.reply,replyStatus:row.replyStatus,replyEdited:row.replyEdited});
 else if(row.replyStatus==='approved'){review.reply=row.reply;review.replyEdited=row.replyEdited;}
 return review;
}

export async function demoTeacherReviews(request:Request,state:ReviewState,account:Account|null,blobs:BlobStore){
 const url=new URL(request.url),teacherId=url.searchParams.get('teacher');
 const mode=url.searchParams.get('mode')??'public',reviews=seedReviews(state);
 const published=(review:StoredReview)=>review.status==='approved'&&review.active&&state.teachers.some(teacher=>teacher.id===review.teacherId&&teacher.published);
 const owner=account&&!account.must_change?account:null;
 const teacher=state.teachers.find(item=>item.id===owner?.teacher_id&&item.published);
 const workspace=teacher&&state.workspaces[teacher.id]?.data,user=workspace?.students.find(student=>student.id===owner?.student_id);
 const course=workspace&&user?reviewSummary(workspace,user,tehranDay()):undefined;
 const rows=(values:StoredReview[])=>values.map(review=>asResponse(review,mode,!!state.studentAvatars?.[review.studentId]));
 if(request.method==='GET'){
  const photo=url.searchParams.get('photo');
  if(photo){
   const review=reviews.find(item=>item.id===photo&&published(item)),image=review&&await blobs.get('student-avatar:'+review.studentId);
   return image?new Response(image,{headers:{'Content-Type':'image/webp','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}}):respond({},404);
  }
  if(url.searchParams.has('ratings')){
   const aggregates=new Map<string,{id:string;total:number;count:number}>();
   for(const row of reviews.filter(published)){
    const entry=aggregates.get(row.teacherId)??{id:row.teacherId,total:0,count:0};
    entry.total+=row.rating;entry.count++;aggregates.set(row.teacherId,entry);
   }
   return respond({ratings:[...aggregates.values()].map(item=>({id:item.id,count:item.count,rating:Math.round(item.total/item.count*10)/10}))});
  }
  if(mode==='public')return respond({reviews:rows(reviews.filter(review=>review.teacherId===teacherId&&published(review))),
   canManage:owner?.role==='teacher'&&owner.id===teacherId});
  if(mode==='admin'&&owner?.role==='admin')return respond({reviews:rows([...reviews].sort((a,b)=>
   Number(b.status==='pending'||b.replyStatus==='pending')-Number(a.status==='pending'||a.replyStatus==='pending')))});
  if(mode==='teacher'&&owner?.role==='teacher')return respond({reviews:rows(reviews.filter(row=>row.status==='approved'&&row.active&&row.teacherId===owner.id))});
  if(mode==='student'&&owner?.role==='student')return respond({reviews:rows(reviews.filter(row=>row.studentId===owner.id)),
   courses:course&&teacher&&(!teacherId||teacherId===teacher.id)&&!reviews.some(row=>row.studentId===owner.id&&row.teacherId===teacher.id)?[course]:[],
   teacherId:teacher?.id??null});
  return forbidden();
 }
 if(request.method!=='POST'||!owner)return forbidden();
 const parsed=reviewCommand.safeParse(await request.json());
 if(!parsed.success)return respond({error:'متن نظر و امتیاز را بررسی کنید.'},400);
 const body=parsed.data;
 if(body.action==='create'){
  if(owner.role!=='student'||!teacher||!user||teacher.id!==body.teacherId)return forbidden();
  if(!course)return respond({error:'کلاس، متن و امتیاز را بررسی کنید.'},400);
  if(reviews.some(row=>row.studentId===owner.id&&row.teacherId===teacher.id))return respond({error:'برای این معلم قبلاً نظر ثبت شده است.'},409);
  reviews.unshift({id:crypto.randomUUID(),studentId:owner.id,teacherId:teacher.id,teacherName:teacher.name,studentName:user.name,course,
   rating:body.rating,body:body.body.trim(),active:true,status:'pending',created:new Date().toISOString(),revision:1});
  return respond({ok:true},201);
 }
 const row=reviews.find(item=>item.id===body.id&&item.revision===body.revision);
 if(!row)return respond({error:'نسخهٔ نظر تغییر کرده است.'},409);
 if(body.action==='moderate'&&owner.role==='admin'){
  const status=body.approve?'approved':'rejected';
  if(body.target==='review'&&row.status==='pending')row.status=status;
  else if(body.target==='reply'&&row.status==='approved'&&row.replyStatus==='pending')row.replyStatus=status;
  else return forbidden();
 }else if((body.action==='reply'||body.action==='editReply'||body.action==='deleteReply')&&owner.role==='teacher'&&row.teacherId===owner.id&&row.status==='approved'&&row.active){
  if(body.action==='deleteReply'){if(!row.reply)return forbidden();row.replyLocked=true;delete row.reply;delete row.replyStatus;delete row.replyEdited;}
  else {if((body.action==='editReply')!==!!row.reply)return forbidden();row.reply=body.body.trim();row.replyStatus='pending';row.replyLocked=true;row.replyEdited=body.action==='editReply';}
 }else if(owner.role==='student'&&row.studentId===owner.id){
  if(body.action==='delete')reviews.splice(reviews.indexOf(row),1);
  else if(body.action==='toggle')row.active=body.active;
  else if(body.action==='edit'&&!row.reply&&!row.replyLocked){
   row.rating=body.rating;row.body=body.body.trim();row.edited=true;row.status='pending';
  }else return forbidden();
 }else return forbidden();
 row.revision++;
 return respond({ok:true});
}
