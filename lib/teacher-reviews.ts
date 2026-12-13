import {z} from 'zod';
import type {Student, Workspace} from './model.ts';
import {richDelta} from './rich-text.ts';

export type ReviewStatus = 'pending' | 'approved' | 'rejected';
export type ReviewCourse = {
 id: string;
 language?: Student['language'];
 level: string;
 start: string;
 end: string;
 minutes: number;
 sessions: number;
 format: 'online' | 'in-person' | 'mixed';
 ongoing: boolean;
};
export type TeacherReview = {
 id: string;
 teacherId: string;
 teacherName: string;
 studentName: string;
 photo?: string;
 course: ReviewCourse;
 rating: number;
 body: string;
 created: string;
 edited?: boolean;
 reply?: string;
 status?: ReviewStatus;
 replyStatus?: ReviewStatus;
 active?: boolean;
 revision?: number;
};

export function reviewCourses(workspace: Workspace, student: Student, today: string): ReviewCourse[] {
 const courses = new Map<string, Workspace['sessions']>();
 for (const session of workspace.sessions) {
  if (session.studentId !== student.id || session.status === 'cancelled') continue;
  const id = session.seriesId ?? session.id;
  const group = courses.get(id) ?? [];
  group.push(session);
  courses.set(id, group);
 }
 return [...courses].flatMap(([id, sessions]) => {
  const held = sessions.filter(session => session.status === 'held').sort((a,b) => a.date.localeCompare(b.date));
  if (!held.length) return [];
  const recurring = workspace.openCourses?.find(course => course.id === id);
  const ongoing = !student.suspended && !recurring?.closedAt && !recurring?.archived &&
   !sessions.some(session => session.courseEnded) &&
   (!!recurring || sessions.some(session => !session.suspended && session.status === 'scheduled' && session.date >= today));
  const format = held.every(session => session.type === held[0].type) ? held[0].type : 'mixed';
  return [{id,language:student.language,level:student.level,start:held[0].date,end:held.at(-1)!.date,
   minutes:held.reduce((sum,session)=>sum+session.duration,0),sessions:held.length,format,ongoing} satisfies ReviewCourse];
 }).sort((a,b)=>b.end.localeCompare(a.end));
}

export function validReviewText(value: unknown): value is string {
 if (typeof value !== 'string' || value.length > 4000) return false;
 const ops = richDelta(value).ops;
 return ops.every(op => typeof op.insert === 'string') &&
  ops.map(op => op.insert).join('').trim().length > 0;
}

const rating=z.number().int().min(0).max(5);
const text=z.string().refine(validReviewText);
const id=z.string().min(1).max(100);
const revision=z.number().int().positive();
export const reviewCommand=z.discriminatedUnion('action',[
 z.object({action:z.literal('create'),teacherId:id,courseId:id,rating,body:text}),
 z.object({action:z.literal('edit'),id,revision,rating,body:text}),
 z.object({action:z.literal('toggle'),id,revision,active:z.boolean()}),
 z.object({action:z.literal('delete'),id,revision}),
 z.object({action:z.literal('reply'),id,revision,body:text}),
 z.object({action:z.literal('moderate'),id,revision,target:z.enum(['review','reply']),approve:z.boolean()}),
]);
