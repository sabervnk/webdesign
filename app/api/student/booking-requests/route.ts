import {inquiryPage,inquiryPageSize} from '@/lib/inquiry-list';
import {database} from '@/db/storage';
import {identity,json,payload,validOrigin} from '@/lib/server/access';
import {bookableSlot,bookingSlotSchema} from '@/lib/booking-request';
import {tehranDay} from '@/lib/session-policy';
import type {Inquiry} from '@/lib/catalogue';

export const dynamic='force-dynamic';
export async function GET(r:Request){
 const u=await identity(r);
 if(!u||u.role!=='student'||u.mustChange)return json({},403);
 const params=new URL(r.url).searchParams,db=database();
 if(params.has('pending')){
  const rows=await db.prepare(`SELECT json_extract(data,'$.proposal') AS proposal FROM site_inquiries
   WHERE json_extract(data,'$.learnerId')=? AND status='reviewing'
   AND json_type(data,'$.proposal')='object' AND json_extract(data,'$.proposal.date')>=?
   AND json_extract(data,'$.confirmedSlot') IS NULL AND json_type(data,'$.proposalAccepted') IS NULL`)
   .bind(u.id,tehranDay()).all<{proposal:string}>();
  return json({pending:rows.results.some(({proposal})=>{
   const slot=bookingSlotSchema.safeParse(JSON.parse(proposal));
   return slot.success&&bookableSlot(slot.data,tehranDay());
  })});
 }
 const limit=params.has('page')?inquiryPageSize:100,offset=params.has('page')?(inquiryPage(params)-1)*limit:0;
 const rows=await db.prepare("SELECT id,data,status,version FROM site_inquiries WHERE json_extract(data,'$.learnerId')=? ORDER BY updated_at DESC,id DESC LIMIT ? OFFSET ?")
  .bind(u.id,limit+1,offset).all<{id:string;data:string;status:Inquiry['status'];version:number}>();
 return json({hasMore:rows.results.length>limit,requests:rows.results.slice(0,limit).map(row=>{
  const {schedule,proposal,proposalNote,proposalAccepted,confirmedSlot,teacherName,offerTitle,duration,rate,currency,forwardedAt}=JSON.parse(row.data) as Inquiry;
  return {id:row.id,status:row.status,version:row.version,schedule,proposal,proposalNote,proposalAccepted,confirmedSlot,teacherName,offerTitle,duration,rate,currency,forwardedAt};
 })});
}
export async function PUT(r:Request){
 const u=await identity(r);
 if(!u||u.role!=='student'||u.mustChange||!validOrigin(r))return json({},403);
 const b=await payload(r,2000).catch(()=>null);
 if(!b||typeof b.id!=='string'||!Number.isSafeInteger(b.version)||typeof b.accept!=='boolean')return json({},400);
 const db=database();
 const row=await db.prepare("SELECT data FROM site_inquiries WHERE id=? AND version=? AND status='reviewing' AND json_extract(data,'$.learnerId')=?")
  .bind(b.id,b.version,u.id).first<{data:string}>();
 if(!row)return json({error:'درخواست تغییر کرده است. صفحه را تازه کنید.'},409);
 const data=JSON.parse(row.data) as Inquiry;
 const proposal=bookingSlotSchema.safeParse(data.proposal);
 if(data.confirmedSlot||data.proposalAccepted!==undefined||!proposal.success||!bookableSlot(proposal.data,tehranDay()))return json({error:'این پیشنهاد دیگر قابل پاسخ نیست.'},409);
 const result=await db.prepare("UPDATE site_inquiries SET data=json_set(data,'$.proposalAccepted',json(?)),version=version+1,updated_at=? WHERE id=? AND version=?")
  .bind(JSON.stringify(b.accept),new Date().toISOString(),b.id,b.version).run();
 return result.meta.changes?json({ok:true}):json({error:'درخواست تغییر کرده است.'},409);
}
