import {bookingSlotSchema} from './booking-request.ts';
import {z} from 'zod';
import {articleSchema} from './catalogue.ts';
import {sessionSchema,studentSchema} from './model.ts';

const string = z.string();
const number = z.number();
const boolean = z.boolean();
const currency = z.enum(['TOMAN', 'USD']);
const person = z.object({id: string, name: string});
const policy = z.object({
  percent: number,
  students: z.record(string, number),
  version: number,
  sessions: z.record(string, number).optional(),
  referrals: z.record(string, number).optional(),
});
export const financeResponse = z.object({
  teachers: z.array(person.extend({
    policy,
    students: z.array(person.extend({commissionPercent: number,email:string.optional(),phone:string.optional(),accountId:string.optional(),accountActive:number.optional()}).merge(studentSchema.pick({level:true,gender:true,language:true,suspended:true,rate:true,currency:true,duration:true,skills:true,since:true}).partial())),
    sessions: z.array(sessionSchema.pick({
      id: true, studentId: true, date: true, time: true, duration: true, status: true,
      cancelReason: true, charge: true, paid: true, paidAt: true, rate: true,
      currency: true, pricing: true, commissionPercent: true,
    })),
  })),
});
export type FinanceTeacher = z.infer<typeof financeResponse>['teachers'][number];
export type FinanceSession = FinanceTeacher['sessions'][number];
const inquiry = person.extend({
  kind: z.enum(['class', 'contact']),
  teacherId: string,
  teacherVersion: number.optional(),
  offerId: string.default(''),
  email: string,
  phone: string.default(''),
  language: string.default(''),
  format: z.enum(['online', 'in-person', '']).default(''),
  message: string,
  teacherName: string.default(''),
  offerTitle: string.optional(),
  rate: number.nullable().default(null),
  currency: currency.nullable().default(null),
  duration: number.nullable().default(null),
  status: z.enum(['new', 'reviewing', 'closed']),
  adminNote: string.default(''),
  notes: z.array(z.object({id: string, text: string, at: string, author: string, dateUnknown: boolean.optional()})).optional(),
  events: z.array(z.object({id: string, type: string, at: string, author: string})).optional(),
  learnerId:string.optional(),
  schedule:bookingSlotSchema.optional(),
  teacherOwnerId: string.optional(),
  forwardedAt: string.optional(),
  convertedStudentId: string.optional(),
  commissionPercent: number.optional(),
  createdAt: string,
  updatedAt: string,
  version: number,
});
export const inboxResponse = z.object({requests:z.array(inquiry),total:z.number().optional(),counts:z.record(z.string(),z.number()).optional()});
export const inquiryResponse = z.object({request: inquiry});
export const overviewResponse = z.object({
  newLearners:z.array(z.object({id:string,name:string,at:string})).optional(),
  contactChanges:z.array(z.object({id:string,name:string,field:z.enum(['email','phone']),at:string})).optional(),
  counts: z.record(string, number.nullable().transform(value => value ?? 0)),
  recent: z.array(person.extend({
    teacherName: string.nullish().transform(value => value ?? ''), status: string, kind: string, created_at: string, forwardedAt: string.nullish().transform(value => value ?? undefined),
  })),
});
export const mediaOverviewResponse = z.object({photo: boolean, video: z.object({size: number, visible: boolean}).nullable()});
export const threadResponse = z.object({
  actorId: string, role: z.enum(['teacher', 'student', 'admin']), teacherId: string, studentId: string,
  teacherName: string, studentName: string, available: boolean, hasMore: boolean, olderCursor: string.nullable(),
  messages: z.array(z.object({id: string, text: string, sender: z.enum(['teacher', 'student']), sentAt: string, readAt: string.nullable(),
    editedAt: string.nullish(), attachmentCount: number.optional().default(0),
    attachments: z.array(z.object({id:string,name:string,type:string,size:number})).optional().default([]),
  })),
});
export const conversationsResponse = z.object({conversations: z.array(z.object({id: string, unread: number, available: boolean}))});
export const sentResponse = z.object({sentAt: string.optional()});
export const editedResponse = z.object({editedAt: string.nullable()});
export const unreadResponse = z.object({messages: number, threads: number});
export const articleResponse = z.object({article: z.object({...articleSchema.shape,
  id: string, teacherId: string, createdAt: string, updatedAt: string, version: number, readingMinutes: number.optional(), sample: boolean.optional(),
})});
export const mediaResponse = z.object({id: string, name: string, type: string, size: number});
export const mediaListResponse = z.object({media: z.array(mediaResponse)});
export const categoryResponse = z.object({name: string});
export const categoriesResponse = z.object({categories: z.array(categoryResponse)});
export const referralsResponse = z.object({requests: z.array(person.extend({
  version: number, email: string, phone: string, message: string, offerTitle: string.default(''),
  schedule:bookingSlotSchema.optional(),proposal:bookingSlotSchema.optional(),proposalNote:string.optional(),proposalAccepted:boolean.optional(),
  confirmedSlot:bookingSlotSchema.nullish(),status:string.optional(),learnerLinkedElsewhere:boolean.optional(),conflicts:z.array(z.object({date:string.optional(),time:string,duration:number})).optional(),
  rate: number, currency, duration: number, forwardedAt: string, convertedStudentId: string.optional(), commissionPercent: number,
}))});
export const referralError = z.object({error: string.optional(), existingStudent: person.optional()});
