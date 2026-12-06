import {z} from 'zod';
import {classroomProposalSchema} from './classroom-schemas.ts';
import {shiftDay} from './class-form.ts';
import {sessionEndTimestamp} from './session-policy.ts';
import {timeNumber} from './model.ts';

export const bookingSlotSchema=classroomProposalSchema.extend({
 duration:z.number().int().min(15).max(300),
}).refine(slot=>timeNumber(slot.time)+slot.duration<=1440);
export type BookingSlot=z.infer<typeof bookingSlotSchema>;
export function bookableSlot(slot:BookingSlot,today:string,now=Date.now()){
 return slot.date>=today&&slot.date<=shiftDay(today,90)&&sessionEndTimestamp({...slot,duration:0})>now;
}
export const bookingReviewSchema=z.object({
 id:z.string().uuid(),version:z.number().int().positive(),action:z.enum(['propose','confirm']),
 slot:bookingSlotSchema.optional(),
 note:z.string().trim().max(1000).default(''),
});
