import {shiftDay} from './class-form.ts';

export type LearnerCalendar='persian'|'gregory';

export function calendarWeekStart(day:string){
 const weekday=new Date(day+'T12:00:00Z').getUTCDay();
 return shiftDay(day,-((weekday+1)%7));
}

export function calendarMonth(day:string,calendar:LearnerCalendar){
 const formatter=new Intl.DateTimeFormat('en-GB',{calendar,timeZone:'UTC',day:'numeric'});
 const first=shiftDay(day,1-Number(formatter.format(new Date(day+'T12:00:00Z'))));
 const afterGuess=shiftDay(first,32);
 const next=shiftDay(afterGuess,1-Number(formatter.format(new Date(afterGuess+'T12:00:00Z'))));
 return {first,next};
}

export function calendarDays(first:string,until:string){
 const days:string[]=[];
 for(let day=first;day<until;day=shiftDay(day,1))days.push(day);
 return days;
}
