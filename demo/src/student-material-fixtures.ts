import worksheet from './fixtures/speaking-practice.pdf?inline';
import recording from './fixtures/speaking-example.mp3?inline';
import prompts from './fixtures/speaking-prompts.webp?inline';
import type {BlobStore,DemoState} from './runtime';

const fixtures=[
 {number:1,name:'تمرین مکالمه.pdf',type:'application/pdf',source:worksheet},
 {number:2,name:'نمونهٔ مکالمه.mp3',type:'audio/mpeg',source:recording},
 {number:3,name:'راهنمای تصویری مکالمه.webp',type:'image/webp',source:prompts},
] as const;
const fixtureId=(number:number)=>'cd05590a-9c2a-46a1-a9c6-33e9d8b27f0'+number;

export async function seedStudentMaterials(state:DemoState,blobs:BlobStore){
 if(state.studentMaterialsSeeded)return;
 const account=state.accounts.find(account=>account.id==='demo-student'&&account.role==='student'&&account.active);
 if(!account?.teacher_id||!account.student_id)return;
 const ownerId=account.teacher_id,studentId=account.student_id,doc=state.workspaces[ownerId];
 if(!doc?.data.students.some(student=>student.id===studentId))return;
 const sessions=doc.data.sessions.filter(session=>session.studentId===studentId&&session.status!=='cancelled')
  .sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
 const sessionId=(sessions.find(session=>session.status==='held')??sessions[0])?.id;
 const at=new Date().toISOString();
 const assignments=doc.data.classFiles??[];
 const files=await Promise.all(fixtures
  .filter(fixture=>!assignments.some(item=>item.id===fixtureId(fixture.number)))
  .slice(0,5000-assignments.length)
  .map(async({number,name,type,source})=>{
   const id=fixtureId(number);
   const payload=source.slice(source.indexOf(',')+1);
   const bytes=Uint8Array.from(atob(payload),character=>character.charCodeAt(0));
   await blobs.put('classroom:'+ownerId+':'+studentId+':'+id,new Blob([bytes],{type}));
   return {id,name,type,at,size:bytes.byteLength,studentId,...(number===1&&sessionId?{sessionId}:{})};
  }));
 doc.data={...doc.data,classFiles:[...assignments,...files]};
 doc.version++;
 state.studentMaterialsSeeded=true;
}
