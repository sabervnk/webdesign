import {recoveryMailConfig} from './recovery-mail';
import {normalizeMobile} from '@/lib/account-contact';

export function studentContactDelivery(values:Record<string,string|undefined>){
 const email=recoveryMailConfig(values);
 const apiKey=values.KAVENEGAR_API_KEY?.trim();
 const template=values.KAVENEGAR_CONTACT_TEMPLATE?.trim();
 if(!email||!apiKey||!/^[a-z0-9]{10,150}$/i.test(apiKey)||!template||!/^[a-z0-9_-]{1,80}$/i.test(template))return null;
 return {email,apiKey,template};
}
export type StudentContactDelivery=NonNullable<ReturnType<typeof studentContactDelivery>>;

export async function deliverStudentContactCodes(config:StudentContactDelivery,email:string,phone:string,emailCode:string,phoneCode:string,id:string){
 const receptor=normalizeMobile(phone).replace(/^\+98(?=9)/,'0');
 const results=await Promise.allSettled([
  fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(6000),
   headers:{Authorization:'Bearer '+config.email.apiKey,'Content-Type':'application/json','Idempotency-Key':'classer-contact/'+id},
   body:JSON.stringify({from:config.email.from,to:[email],subject:'تأیید تغییر اطلاعات حساب Classer',
    text:'کد تأیید تغییر اطلاعات حساب: '+emailCode+'\nاین کد ۱۰ دقیقه اعتبار دارد. اگر درخواست تغییر نداده‌اید، کد را با کسی به اشتراک نگذارید.'})}),
  fetch('https://api.kavenegar.com/v1/'+config.apiKey+'/verify/lookup.json',{method:'POST',signal:AbortSignal.timeout(6000),
   body:new URLSearchParams({receptor,template:config.template,token:phoneCode})}),
 ]);
 if(results.some(result=>result.status!=='fulfilled'||!result.value.ok))return false;
 const emailResult=await (results[0] as PromiseFulfilledResult<Response>).value.json() as {id?:string};
 const smsResult=await (results[1] as PromiseFulfilledResult<Response>).value.json() as {return?:{status?:number}};
 return !!emailResult.id&&smsResult.return?.status===200;
}
