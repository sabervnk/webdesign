import {z} from 'zod';
import type {DemoState,BlobStore} from './runtime';
export const blankPlan={resource:'',goal:'',summary:'',practice:'',due:'',venue:'',skill:'',feedback:''};
export type Plan=typeof blankPlan;
export type Attempt={id:string;text:string;name:string;audio:boolean;at:string;feedback?:string};
export type Lesson={plan:Plan;attempts:Attempt[];revision:number;reviewedAttempts:number};
export type Template=Pick<Plan,'goal'|'practice'|'skill'|'resource'>;
export type LessonStore={records:Record<string,Lesson>;templates:Record<string,Template[]>};
const text=z.string().trim().max(3000);
const planSchema=z.object({resource:z.union([z.literal(''),z.url({protocol:/^https$/}).max(2048)]),goal:text,summary:text,practice:text,due:z.union([z.literal(''),z.iso.date()]),venue:text,skill:z.enum(['','speaking','listening','reading','writing']),feedback:text});
export async function lessons(request:Request,state:DemoState,blobs:BlobStore){
 const actor=state.accounts.find(item=>item.id===state.currentAccount&&item.active);
 const reply=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
 if(!actor||actor.must_change||actor.role==='admin')return reply({},403);
 const teacher=actor.role==='teacher',owner=teacher?actor.id:actor.teacher_id;
 const workspace=owner&&state.workspaces[owner]?.data;
 if(!owner||!workspace)return reply({},404);
 const store=state.lessons??={records:{},templates:{}};
 const url=new URL(request.url),id=url.searchParams.get('session');
 const visible=workspace.sessions.filter(s=>teacher||s.studentId===actor.student_id);
 const keyFor=(session:typeof visible[number])=>JSON.stringify([owner,session.studentId,session.id]);
 if(!id&&request.method==='GET'){
  const items=visible.flatMap(s=>{
   const row=store.records[keyFor(s)];
   return row&&s.status!=='cancelled'?[{name:teacher?workspace.students.find(student=>student.id===s.studentId)?.name:'',session:s.id,date:s.date,student:s.studentId,goal:row.plan.goal,skill:row.plan.skill,practice:row.plan.practice,due:row.plan.due,feedback:row.plan.feedback,attempts:row.attempts.length,reviewedAttempts:row.reviewedAttempts}]:[];
  });
  return reply({items});
 }
 const session=visible.find(s=>s.id===id);
 if(!session)return reply({},404);
 const key=keyFor(session),row=store.records[key]??{plan:{...blankPlan},attempts:[],revision:0,reviewedAttempts:0};
 const templates=store.templates[owner]??[];
 const result=()=>reply({...row,templates:teacher?templates:[]});
 if(request.method==='GET'){
  const file=url.searchParams.get('file');
  if(!file)return result();
  const attempt=row.attempts.find(a=>a.id===file&&a.name);
  const blob=attempt&&await blobs.get(key+file);
  if(!blob||!attempt)return reply({},404);
  return new Response(blob,{headers:{'Content-Type':attempt.audio?blob.type:'application/octet-stream','Content-Disposition':(attempt.audio?'inline':'attachment')+"; filename*=UTF-8''"+encodeURIComponent(attempt.name),'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}});
 }
 if(request.method==='PUT'&&teacher){
  const input=z.object({plan:z.unknown(),revision:z.number().int(),template:z.boolean().optional()}).safeParse(await request.json());
  if(!input.success)return reply({},400);
  const body=input.data,plan=planSchema.safeParse(body.plan);
  if(!plan.success)return reply({},400);
  if(body.revision!==row.revision)return reply({},409);
  if(body.template&&plan.data.goal){
   const {goal,practice,skill,resource}=plan.data;
   store.templates[owner]=[{goal,practice,skill,resource},...templates.filter(t=>t.goal!==goal)].slice(0,50);
  }
  if(plan.data.feedback.trim()&&row.attempts.length){
   row.reviewedAttempts=row.attempts.length;row.attempts[row.attempts.length-1].feedback=plan.data.feedback;
  }
  row.plan=plan.data;
 }else if(request.method==='POST'&&!teacher){
  if(!row.plan.practice||session.status==='cancelled')return reply({},409);
  const form=await request.formData(),answer=text.safeParse(form.get('text')),file=form.get('file'),token=form.get('attempt');
  if(typeof token!=='string'||!z.uuid().safeParse(token).success||!answer.success)return reply({},400);
  if(row.attempts.some(a=>a.id===token))return result();
  if(!answer.data&&!(file instanceof File&&file.size))return reply({},400);
  if(row.attempts.length>=20||file instanceof File&&file.size>10*1024*1024)return reply({},413);
  const attachment=file instanceof File&&file.size?file:null;
  if(attachment)await blobs.put(key+token,attachment);
  row.attempts.push({id:token,text:answer.data,name:attachment?.name.slice(0,180)||'',audio:/^audio\/(ogg|mpeg|mp4|wav|webm)$/.test(attachment?.type||''),at:new Date().toISOString()});
 }else return reply({},405);
 row.revision++;store.records[key]=row;
 return reply({...row,templates:teacher?store.templates[owner]??[]:[]});
}
