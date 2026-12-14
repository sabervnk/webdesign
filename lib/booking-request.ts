import {z} from 'zod';
import {validRichWriting} from './chat-text.ts';
import {plainMessageError} from './plain-message.ts';
import {classroomProposalSchema} from './classroom-schemas.ts';
import {shiftDay} from './class-form.ts';
import {weeklyClassDates} from './class-recurrence.ts';
import {classroomConflictLookup} from './classroom-conflicts.ts';
import {extendCourses} from './open-courses.ts';
import {sessionEndTimestamp} from './session-policy.ts';
import {timeNumber,type Session,type Workspace} from './model.ts';

export const bookingWeekdays=[6,0,1,2,3,4,5] as const;
export const bookingWeekdayNames={
 fa:['یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه','شنبه'],
 en:['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],
};
export const weekdayOf=(date:string)=>new Date(date+'T12:00:00Z').getUTCDay();
const weekdaysSchema=z.array(z.number().int().min(0).max(6)).min(1).max(7)
 .refine(days=>new Set(days).size===days.length);
export const bookingSlotSchema=classroomProposalSchema.extend({
 duration:z.number().int().min(15).max(300),
 weekdays:weekdaysSchema.optional(),
}).refine(slot=>timeNumber(slot.time)+slot.duration<=1440&&(!slot.weekdays||slot.weekdays.includes(weekdayOf(slot.date))));
export type BookingSlot=z.infer<typeof bookingSlotSchema>;

export function nextBookingDate(today:string,days:number[],time:string,now=Date.now()){
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!days.length)return '';
 const afterStart=sessionEndTimestamp({date:today,time,duration:0})<=now;
 const from=afterStart?shiftDay(today,1):today;
 return weeklyClassDates(from,{endDate:shiftDay(from,6),weekdays:days})[0]??'';
}
export function bookableSlot(slot:BookingSlot,today:string,now=Date.now()){
 return slot.date>=today&&slot.date<=shiftDay(today,90)&&sessionEndTimestamp({...slot,duration:0})>now;
}
export function bookingConflicts(workspace:Workspace,slot:BookingSlot,today:string){
 const through=slot.weekdays?shiftDay(slot.date,90):slot.date;
 const lookup=classroomConflictLookup(workspace,today,through);
 const dates=slot.weekdays?weeklyClassDates(slot.date,{endDate:through,weekdays:slot.weekdays}):[slot.date];
 return dates.flatMap(date=>lookup({...slot,date}).map(conflict=>({...conflict,date})));
}
export function scheduleBookedClass(workspace:Workspace,session:Session,slot:BookingSlot,today:string):Workspace{
 if(!slot.weekdays)return {...workspace,sessions:[...workspace.sessions,session]};
 const course={id:session.id,template:session,weekdays:slot.weekdays,generatedThrough:session.date};
 return extendCourses({...workspace,openCourses:[...(workspace.openCourses??[]),course],
  sessions:[...workspace.sessions,{...session,seriesId:course.id}]},today);
}
export const bookingReviewSchema=z.object({
 id:z.string().uuid(),version:z.number().int().positive(),action:z.enum(['propose','confirm']),
 slot:bookingSlotSchema.optional(),
 note:z.string().trim().max(1000).refine(value=>!value||validRichWriting(value,1000),plainMessageError).default(''),
});
