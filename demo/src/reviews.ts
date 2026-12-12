import {reviewCourses,reviewCommand,type TeacherReview} from '@/lib/teacher-reviews';
import {tehranDay} from '@/lib/session-policy';
import type {BlobStore,DemoState} from './runtime';

type StoredReview=TeacherReview&{studentId:string;revision:number};
type Account=DemoState['accounts'][number];
type ReviewState=DemoState&{teacherReviews?:StoredReview[]};
const respond=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Classer-Demo':'browser-local'}});
const forbidden=()=>respond({error:'این عملیات برای حساب فعلی مجاز نیست.'},403);

function seed(state:DemoState):StoredReview[]{
 const teacher=state.teachers.find(item=>item.id==='sample-sara');
 const workplace=teacher&&state.workspaces[teacher.id]?.data;
 if(!teacher||!workplace)return [];
 return workplace.students.slice(1,3).flatMap((student,index)=>{
  const courses=reviewCourses(workplace,student,tehranDay());
  const course=courses[0];
  if(!course)return [];
  const metadata={...(courses.find(item=>item.ongoing===(index===0))??course),ongoing:index===0};
  return [{id:crypto.randomUUID(),teacherId:teacher.id,teacherName:teacher.name,studentId:'demo-review-author-'+index,
   studentName:student.name,course:metadata,rating:index===0?5:4,revision:1,created:new Date().toISOString(),
   body:index===0?'تمرین‌های مکالمه کمک کرد با اعتمادبه‌نفس بیشتری صحبت کنم. توضیح هر اشتباه هم روشن و کاربردی بود.':
    'بعد از پایان دوره می‌توانم دربارهٔ موضوع‌های روزمره راحت‌تر صحبت کنم. مثال‌های کلاس برای تمرین در خانه مفید بود.',
   status:'approved',active:true,...(index===0?{reply:'خیلی خوشحالم که تمرین‌ها به کار آمدند. ممنون که تجربه‌ات را نوشتی.',replyStatus:'approved' as const}:{})}];
 });
}
function asResponse(row:StoredReview,mode:string,hasPhoto:boolean){
 const review:TeacherReview={id:row.id,teacherId:row.teacherId,teacherName:row.teacherName,studentName:row.studentName,
  course:row.course,rating:row.rating,body:row.body,created:row.created,edited:row.edited};
 if(hasPhoto&&row.active&&row.status==='approved')review.photo='/api/teacher-reviews?photo='+encodeURIComponent(row.id);
 if(mode!=='public')Object.assign(review,{status:row.status,active:row.active,revision:row.revision});
 if(mode==='teacher'||mode==='admin')Object.assign(review,{reply:row.reply,replyStatus:row.replyStatus});
 else if(row.replyStatus==='approved')review.reply=row.reply;
 return review;
}

export async function demoTeacherReviews(request:Request,state:ReviewState,account:Account|null,blobs:BlobStore){
 const url=new URL(request.url),teacherId=url.searchParams.get('teacher');
 const mode=url.searchParams.get('mode')??'public',reviews=state.teacherReviews??(state.teacherReviews=seed(state));
 const published=(review:StoredReview)=>review.status==='approved'&&review.active&&state.teachers.some(teacher=>teacher.id===review.teacherId&&teacher.published);
 const owner=account&&!account.must_change?account:null;
 const teacher=state.teachers.find(item=>item.id===owner?.teacher_id&&item.published);
 const workspace=teacher&&state.workspaces[teacher.id]?.data,user=workspace?.students.find(student=>student.id===owner?.student_id);
 const courses=workspace&&user?reviewCourses(workspace,user,tehranDay()):[];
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
   courses:teacher&&(!teacherId||teacherId===teacher.id)?courses.filter(course=>!reviews.some(row=>row.studentId===owner.id&&row.teacherId===teacher.id&&row.course.id===course.id)):[],
   teacherId:teacher?.id??null});
  return forbidden();
 }
 if(request.method!=='POST'||!owner)return forbidden();
 const parsed=reviewCommand.safeParse(await request.json());
 if(!parsed.success)return respond({error:'متن نظر و امتیاز را بررسی کنید.'},400);
 const body=parsed.data;
 if(body.action==='create'){
  if(owner.role!=='student'||!teacher||!user||teacher.id!==body.teacherId)return forbidden();
  const course=courses.find(item=>item.id===body.courseId);
  if(!course)return respond({error:'کلاس، متن و امتیاز را بررسی کنید.'},400);
  if(reviews.some(row=>row.studentId===owner.id&&row.teacherId===teacher.id&&row.course.id===course.id))return respond({error:'برای این کلاس قبلاً نظر ثبت شده است.'},409);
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
 }else if(body.action==='reply'&&owner.role==='teacher'&&row.teacherId===owner.id&&row.status==='approved'&&row.active&&
  (!row.replyStatus||row.replyStatus==='rejected')){
  row.reply=body.body.trim();row.replyStatus='pending';
 }else if(owner.role==='student'&&row.studentId===owner.id){
  if(body.action==='delete')reviews.splice(reviews.indexOf(row),1);
  else if(body.action==='toggle')row.active=body.active;
  else if(body.action==='edit'&&!row.edited){
   row.rating=body.rating;row.body=body.body.trim();row.edited=true;row.status='pending';
  }else return forbidden();
 }else return forbidden();
 row.revision++;
 return respond({ok:true});
}
