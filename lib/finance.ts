import {extraClassRate} from './classroom-schemas.ts';
import type {Workspace,Session,Student} from './model';
import {pricingFor,proportionalFee} from './session-policy.ts';
export type CommissionPolicy={percent:number;students:Record<string,number>;version:number;sessions?:Record<string,number>;referrals?:Record<string,number>;bookingSessions?:Record<string,number>};
export const defaultCommission:CommissionPolicy={percent:0,students:{},version:0};
export type ReferralCommission={id:string;percent:number;booked:number};
export function referralCommissions(rows:ReferralCommission[]){
 const valid=rows.filter(row=>Number.isFinite(row.percent)&&row.percent>=0&&row.percent<=100);
 return {
  referrals:Object.fromEntries(valid.map(row=>[row.id,row.percent])),
  bookingSessions:Object.fromEntries(valid.filter(row=>row.booked).map(row=>[row.id,row.percent])),
 };
}
export function commissionFor(student:Student|undefined,policy:CommissionPolicy){return student?(policy.students[student.id]??(policy.version===0&&student.sourceInquiryId?policy.referrals?.[student.sourceInquiryId]:undefined)??policy.percent):policy.percent}
export function feeSplit(s:Pick<Session,'rate'|'currency'|'commissionPercent'>){const percent=s.commissionPercent??0,factor=s.currency==='USD'?100:1,total=Math.round(s.rate*factor),admin=Math.round(total*percent/100);return {percent,teacherPercent:100-percent,admin:admin/factor,teacher:(total-admin)/factor,total:total/factor}}
// One-time upgrade of unpriced legacy classes. Settled receipts are immutable.
export function normalizeFinance(w:Workspace,policy?:CommissionPolicy):Workspace{
 const students=new Map(w.students.map(student=>[student.id,student]));
 return {...w,students:w.students.map(s=>policy?{...s,commissionPercent:commissionFor(s,policy)}:s),sessions:w.sessions.map(s=>{
  if(s.paid)return s;
  const student=students.get(s.studentId);if(!student)return s;
  const inherited=s.pricing&&!s.pricing.version&&s.pricing.baseRate===student.rate&&s.pricing.baseDuration===s.duration&&s.duration!==student.duration&&s.rate===student.rate&&s.currency===student.currency;
  const pricing={...(inherited?{baseRate:student.rate,baseDuration:student.duration,currency:student.currency}:pricingFor(s,student)),version:2 as const};
  return {...s,pricing,rate:proportionalFee(pricing.baseRate,pricing.baseDuration,s.duration,pricing.currency),currency:pricing.currency,...(policy?{commissionPercent:policy.sessions?.[s.id]??(s.sourceRequestId?policy.bookingSessions?.[s.sourceRequestId]:undefined)??commissionFor(student,policy)}:{})};
 })};
}
// Generic workspace saves take amounts from trusted pricing records, not calculated browser fields.
export function normalizeWorkspaceSubmission(next:Workspace,previous:Workspace,policy?:CommissionPolicy):Workspace{
 const stored=normalizeFinance(previous);
 const sessions=new Map(stored.sessions.map(session=>[session.id,session]));
 const courses=new Map(stored.openCourses?.map(course=>[course.id,course.template]));
 const students=new Map(next.students.map(student=>[student.id,student]));

 function canonicalPrice(session:Session,prior?:Session):Session{
  if(prior?.paid&&prior.id===session.id)return session; // validateWorkspace enforces receipt immutability.
  const student=students.get(session.studentId);
  if(!student)return session; // validateWorkspace reports the missing student.
  const singlePricing=!prior&&!session.seriesId&&!session.sourceRequestId&&session.pricing?.source==='extra'?session.pricing:undefined;
  const configured=singlePricing?extraClassRate(previous.extraClassPricing,session.date,session.type):undefined;
  const pricing=configured?{source:'extra' as const,baseRate:configured.rate,baseDuration:configured.baseDuration??session.duration,currency:configured.currency}:
   singlePricing??pricingFor(prior?.studentId===student.id?prior:undefined,student);
  return {...session,pricing:{...pricing,version:2},currency:pricing.currency,
   rate:proportionalFee(pricing.baseRate,pricing.baseDuration,session.duration,pricing.currency)};
 }

 const priced=next.sessions.map(session=>canonicalPrice(session,sessions.get(session.id)??(session.seriesId?courses.get(session.seriesId):undefined)));
 const openCourses=next.openCourses?.map(course=>({...course,template:canonicalPrice(course.template,courses.get(course.id))}));
 const normalized=normalizeFinance({...next,openCourses,sessions:priced.map(session=>sessions.get(session.id)?.paid?session:{...session,paid:false,paidAt:''})},policy);
 return {...normalized,sessions:normalized.sessions.map((session,index)=>({...session,paid:priced[index].paid,paidAt:priced[index].paidAt}))};
}

export function splitTotals(rows:Pick<Session,'rate'|'currency'|'commissionPercent'>[]){const result={TOMAN:{total:0,teacher:0,admin:0},USD:{total:0,teacher:0,admin:0}};for(const s of rows){const f=feeSplit(s);for(const k of ['total','teacher','admin'] as const)result[s.currency][k]+=Math.round(f[k]*(s.currency==='USD'?100:1))}for(const k of ['total','teacher','admin'] as const)result.USD[k]/=100;return result}
