import Link from 'next/link';
import {DashboardNotice} from './dashboard-notice';
import type {classroomUpdates} from '@/lib/classroom';

const labels:Record<string,[string,string]>={
 proposal:['معلم زمان تازه‌ای پیشنهاد داد','Your teacher suggested a new time'],
 proposalAccepted:['شاگرد زمان پیشنهادی را پذیرفت','A student accepted the proposed time'],
 approved:['جلسه تأیید و ثبت شد','Your class was approved and scheduled'],
 rejected:['به درخواست جلسه پاسخ داده شد','Your class request received a reply'],
 responseEdited:['پاسخ معلم به‌روز شد','Your teacher updated their reply'],
 feeEdited:['شهریهٔ جلسه تغییر کرد','Your class fee was updated'],
 requested:['درخواست تک‌جلسهٔ جدید','New extra class request'],
 requestEdited:['شاگرد درخواست جلسه را ویرایش کرد','A student edited a class request'],
 resubmitted:['شاگرد درخواست را دوباره فرستاد','A student resubmitted a request'],
 cancelled:['جلسه یا درخواست لغو شد','A class or request was cancelled'],
};

export function RequestUpdates({updates,role,lang='fa'}:{
 updates:ReturnType<typeof classroomUpdates>;role:'teacher'|'student';lang?:'fa'|'en';
}){
 if(!updates.length)return null;
 const [latest]=updates;
 const label=labels[latest.kind]?.[lang==='fa'?0:1]??(lang==='fa'?'درخواست جلسه تغییر کرد':'A class request was updated');
 const count=new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB').format(updates.length);
 const base=role==='teacher'?'/class-requests?request=':'/student?view=requests&request=';
 return <DashboardNotice tone="request" title={label}
  details={updates.length>1?(lang==='fa'?count+' درخواست به‌روزشده':count+' updated requests'):undefined}
  action={<Link className="btn compact" href={base+encodeURIComponent(latest.id)}>{lang==='fa'?'مشاهدهٔ درخواست':'View request'}</Link>}/>;
}
