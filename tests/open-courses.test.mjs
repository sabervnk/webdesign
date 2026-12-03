import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleWorkspace,validateWorkspace,workspaceSchema} from '../lib/model.ts';
import {extendCourses,changeCourseAvailability} from '../lib/open-courses.ts';
import {classFileFormat} from '../lib/classroom-file.ts';

test('courses roll forward idempotently and closing preserves existing class records',()=>{
 const w=sampleWorkspace('2027-01-02');
 const template={...w.sessions[0],id:crypto.randomUUID(),studentId:w.students[0].id,date:'2027-01-04',time:'19:00',paid:false,paidAt:'',status:'scheduled',charge:false,pricing:undefined};
 const first={...w,sessions:[],openCourses:[{id:template.id,template,weekdays:[1,3],generatedThrough:'2027-01-03'}]};
 const expanded=extendCourses(first,'2027-01-04','2027-01-13');
 assert.deepEqual(expanded.sessions.map(s=>s.date),['2027-01-04','2027-01-06','2027-01-11','2027-01-13']);
 assert.equal(extendCourses(expanded,'2027-01-04','2027-01-13'),expanded);
 validateWorkspace(workspaceSchema.parse(expanded));
 const closed=changeCourseAvailability(expanded,template.id,'2027-01-07','close');
 assert.ok(closed.openCourses[0].closedAt);
 assert.deepEqual(closed.sessions.map(s=>s.status),['scheduled','scheduled','cancelled','cancelled']);
 assert.equal(extendCourses(closed,'2027-01-14'),closed);
});

test('file extensions and detected content must both be supported',async()=>{
 const verify=(name,value)=>{
  const bytes=new TextEncoder().encode(value);
  return classFileFormat(name)?.verify(bytes.length,async(start,size)=>bytes.slice(start,start+size));
 };
 assert.equal(await verify('danger.exe','MZ'),undefined);
 assert.equal(await verify('fake.pdf','<html>'),false);
 assert.equal(await verify('lecture.docm','PK'),undefined);
 assert.equal(await verify('slides.pdf','%PDF-1.7 data'),true);
});
