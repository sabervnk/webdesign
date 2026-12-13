import {z} from 'zod';
import {proportionalFee} from './session-policy.ts';
import {validClassDate} from './class-form.ts';
export const classroomProposalSchema=z.object({
 date:z.string().refine(validClassDate),time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});
export const classroomScheduleSchema=classroomProposalSchema.extend({
 duration:z.number().int().min(15).max(300),type:z.enum(['online','in-person']),note:z.string().trim().max(1200),
});
const amountSchema=z.object({rate:z.number().min(0).max(100000000),currency:z.enum(['TOMAN','USD'])});
const validAmount=({rate,currency}:z.infer<typeof amountSchema>)=>currency==='TOMAN'?Number.isInteger(rate):Math.abs(Math.round(rate*100)-rate*100)<0.00001;
export const extraClassDurationSchema=z.number().int().min(15).max(300);
export const extraClassFeeSchema=amountSchema.extend({baseDuration:extraClassDurationSchema.optional()}).strict().refine(validAmount);
export const extraClassQuoteSchema=amountSchema.extend({basis:extraClassFeeSchema.optional()}).strict().refine(validAmount);
const legacyExtraClassPricingSchema=z.object({
 currency:z.enum(['TOMAN','USD']),
 days:z.array(z.object({online:z.number().nullable(),'in-person':z.number().nullable()}).strict()).length(7),
}).strict().refine(({currency,days})=>days.every(day=>Object.values(day).every(rate=>rate===null||extraClassFeeSchema.safeParse({rate,currency}).success)));
const extraClassDaySchema=z.object({
 online:extraClassFeeSchema.nullable(),'in-person':extraClassFeeSchema.nullable(),
}).strict();
export const individualExtraClassPricingSchema=z.object({days:z.array(extraClassDaySchema).length(7)}).strict();
export const extraClassPricingSchema=z.union([individualExtraClassPricingSchema,legacyExtraClassPricingSchema]);
export type ExtraClassPricing=z.infer<typeof extraClassPricingSchema>;
export type ExtraClassFee=z.infer<typeof extraClassFeeSchema>;
export type ExtraClassDay=z.infer<typeof extraClassDaySchema>;
export function extraClassDays(pricing?:ExtraClassPricing):ExtraClassDay[]{
 if(!pricing)return Array.from({length:7},()=>({online:null,'in-person':null}));
 if(!('currency' in pricing))return pricing.days;
 const fee=(rate:number|null)=>rate===null?null:{rate,currency:pricing.currency};
 return pricing.days.map(day=>({online:fee(day.online),'in-person':fee(day['in-person'])}));
}
export function extraClassRate(pricing:ExtraClassPricing|undefined,date:string,type:keyof ExtraClassDay):ExtraClassFee|undefined{
 const weekday=new Date(date+'T12:00:00Z').getUTCDay();
 if(!pricing)return undefined;
 if(!('currency' in pricing))return pricing.days[weekday]?.[type]??undefined;
 const rate=pricing.days[weekday]?.[type];
 return rate==null?undefined:{rate,currency:pricing.currency};
}
export function extraClassFee(pricing:ExtraClassPricing|undefined,date:string,type:keyof ExtraClassDay,duration:number):z.infer<typeof extraClassQuoteSchema>|undefined{
 const rate=extraClassRate(pricing,date,type);
 if(!rate)return undefined;
 if(rate.baseDuration===undefined)return rate;
 return {rate:proportionalFee(rate.rate,rate.baseDuration,duration,rate.currency),currency:rate.currency,basis:rate};
}
export const classRequestSchema=classroomScheduleSchema.extend({
 id:z.string().uuid(),studentId:z.string().min(1).max(80),
 status:z.enum(['pending','approved','rejected','cancelled']),
 quote:extraClassQuoteSchema.optional(),hidden:z.boolean().optional(),sessionId:z.string().uuid().optional(),
 seen:z.object({teacher:z.string().max(80).optional(),student:z.string().max(80).optional()}).optional(),
 events:z.array(z.object({action:z.string(),at:z.string(),note:z.string().max(2000),schedule:classroomScheduleSchema.optional(),proposal:classroomProposalSchema.optional(),quote:extraClassQuoteSchema.optional(),fee:z.object({rate:z.number(),currency:z.enum(['TOMAN','USD'])}).optional()})).max(100),
});
const fileMetadataSchema=z.object({
 id:z.string().uuid(),name:z.string().max(180),type:z.string().max(120),
 size:z.number().int().positive().max(50*1024*1024),at:z.string(),
});
export const classLibraryFileSchema=fileMetadataSchema.extend({
 storageStudentId:z.string().min(1).max(80).optional(),folderId:z.string().uuid().optional(),
});
export const libraryNameSchema=z.string().max(240).transform(name=>name.normalize('NFKC').trim())
 .refine(name=>name.length>0&&name.length<=160&&name!=='.'&&name!=='..'&&
  !/[\/<>:"|?*\\\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(name));
export const classLibraryFolderSchema=z.object({
 id:z.string().uuid(),name:libraryNameSchema,parentId:z.string().uuid().optional(),
});
export const classFileSchema=fileMetadataSchema.extend({
 studentId:z.string().min(1).max(80),sessionId:z.string().min(1).max(80).optional(),
 libraryId:z.string().uuid().optional(),hidden:z.boolean().optional(),
});
