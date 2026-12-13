import test from 'node:test';
import assert from 'node:assert/strict';
import {editCourse} from '../lib/class-course-edit.ts';
import {classIsPaused} from '../lib/class-suspension.ts';
import {paymentRequestText} from '../lib/payment-request.ts';
import {isPlainMessage} from '../lib/plain-message.ts';
import {sampleWorkspace, validateWorkspace, workspaceSchema} from '../lib/model.ts';

function schedule(){
 const workspace=sampleWorkspace('2026-12-03');
 const student=workspace.students[0];
 const base={...workspace.sessions[0],studentId:student.id,seriesId:'series',date:'2027-01-04',
  time:'17:00',duration:60,type:'online',status:'scheduled',cancelReason:'student',
  charge:false,paid:false,paidAt:'',pricing:undefined,rate:100000,currency:'TOMAN',note:''};
 workspace.sessions=[
  {...base,id:'a'},
  {...base,id:'b',date:'2027-01-06',time:'19:00',note:'Existing note.'},
  {...base,id:'c',date:'2027-01-13',status:'held'},
  {...base,id:'d',date:'2027-01-11',status:'cancelled'},
  {...base,id:'earlier',date:'2026-12-28'},
 ];
 return workspace;
}

test('course edit moves dates relatively and propagates only changed fields to eligible sessions',()=>{
 const workspace=schedule(),[anchor]=workspace.sessions;
 const edited={...anchor,date:'2027-01-05',type:'in-person',time:'17:00'};
 const changed=editCourse(workspace,anchor,edited,'2027-01-04');
 assert.deepEqual(changed.map(s=>s.id),['a','b']);
 assert.equal(changed[1].date,'2027-01-07');
 assert.equal(changed[1].time,'19:00');
 assert.equal(changed[1].type,'in-person');
 assert.equal(changed[1].note,'Existing note.');
 assert.throws(()=>editCourse(workspace,anchor,{...anchor,date:'2026-12-31'},'2027-01-04'),/past/);
});

test('suspended classes do not occupy active slots and resume validates the original time',()=>{
 const workspace=schedule(),[anchor,other]=workspace.sessions;
 const standalone={...other,seriesId:undefined,id:'standalone',date:anchor.date,time:anchor.time};
 const paused={...anchor,suspended:true};
 const sessions=[paused,standalone];
 validateWorkspace({...workspace,sessions},workspace);
 assert.throws(()=>validateWorkspace({...workspace,sessions:[anchor,standalone]},workspace),/overlaps/);
 const pausedStudent={...workspace.students[0],suspended:true};
 const students=[pausedStudent,...workspace.students.slice(1)];
 assert.equal(classIsPaused(anchor,pausedStudent),true);
 assert.equal(classIsPaused({...anchor,status:'held'},pausedStudent),false);
 const next={...workspace,students};
 validateWorkspace(next,workspace);
 assert.throws(()=>validateWorkspace({...next,sessions:[...next.sessions,standalone]},next),/Reactivate/);
 assert.equal(workspaceSchema.parse(next).students[0].suspended,true);
});

test('active payment templates insert each recipient’s details and inactive templates restore the site text',()=>{
 const values={student:'Sara',count:'2',total:'100',sessions:'Monday and Wednesday'};
 assert.equal(paymentRequestText('en',values,{text:'{student}: {total} for {count} ({sessions})',enabled:true}),'Sara: 100 for 2 (Monday and Wednesday)');
 assert.equal(paymentRequestText('en',values,{text:'Custom',enabled:false}),paymentRequestText('en',values));
 assert.match(paymentRequestText('fa',values),/سلام Sara/);
 assert.ok(isPlainMessage(paymentRequestText('fa',{student:'سارا',count:'۲',total:'۱۲۳٬۰۰۰ تومان',sessions:'۱۴۰۵/۰۹/۲۲ ۱۵:۳۰'}),4000));
});
