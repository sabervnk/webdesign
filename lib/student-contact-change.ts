import {z} from 'zod';
import {mobileValid,normalizeMobile} from './account-contact.ts';

const email=z.string().trim().toLowerCase().max(254).email();
const phone=z.string().max(40).transform(normalizeMobile).refine(mobileValid);
const code=z.string().trim().regex(/^\d{6}$/);
export const studentContactAction=z.union([
 z.object({action:z.literal('request'),field:z.literal('email'),value:email}).strict(),
 z.object({action:z.literal('request'),field:z.literal('phone'),value:phone}).strict(),
 z.object({action:z.literal('verify'),challenge:z.string().uuid(),emailCode:code,phoneCode:code}).strict(),
]);
export const studentContactExpiry=10*60*1000;
export type StudentContactNotice={id:string;name:string;field:'email'|'phone';at:string};
