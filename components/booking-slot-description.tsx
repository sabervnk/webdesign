import {bookingWeekdayNames,bookingWeekdays,type BookingSlot} from '@/lib/booking-request';
import {displayDate} from '@/lib/date-display';

export function describeBooking(slot:BookingSlot,lang:'fa'|'en'){
 const date=displayDate(slot.date,lang,{dateStyle:'medium'});
 const time=new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB',{useGrouping:false,minimumIntegerDigits:2});
 const clock=slot.time.split(':').map(value=>time.format(Number(value))).join(':');
 const duration=new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB').format(slot.duration);
 const start=slot.weekdays?(lang==='fa'?'هفتگی، ':'Weekly, ')+bookingWeekdays.filter(day=>slot.weekdays!.includes(day)).map(day=>bookingWeekdayNames[lang][day]).join(lang==='fa'?'، ':', ')+(lang==='fa'?' · شروع از ':' · starts ')+date:date;
 return start+' · '+clock+' · '+duration+(lang==='fa'?' دقیقه':' min');
}
