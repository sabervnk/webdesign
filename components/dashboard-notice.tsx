import {CalendarPlus, CircleAlert, CircleCheck, Info, MessageSquare, TriangleAlert} from 'lucide-react';
import type {ReactNode} from 'react';

const icons={message:MessageSquare,request:CalendarPlus,warning:TriangleAlert,error:CircleAlert,success:CircleCheck,info:Info};
export function DashboardNotice({tone,title,details,action}:{
 tone:keyof typeof icons;title:string;details?:string;action?:ReactNode;
}){
 const Icon=icons[tone];
 return <aside className="dashboard-notice" data-tone={tone}>
  <span className="dashboard-notice-icon"><Icon size={20} aria-hidden="true"/></span>
  <div className="dashboard-notice-copy" role={tone==='error'?'alert':'status'}>
   <strong>{title}</strong>
   {details&&<p>{details}</p>}
  </div>
  {action&&<div className="dashboard-notice-action">{action}</div>}
 </aside>;
}
