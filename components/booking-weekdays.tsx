'use client';

import {bookingWeekdayNames,bookingWeekdays} from '@/lib/booking-request';

export function BookingWeekdays({lang,days,onChange,single=false}:{lang:'fa'|'en';days:number[];onChange:(days:number[])=>void;single?:boolean}){
 return <fieldset className="booking-weekdays">
  <legend>{single?(lang==='fa'?'روز هفته *':'Day of the week *'):(lang==='fa'?'روزهای هفته *':'Days of the week *')}</legend>
  <div className="booking-day-options">
   {bookingWeekdays.map(day=><button key={day} type="button" aria-pressed={days.includes(day)}
    onClick={()=>onChange(single?[day]:bookingWeekdays.filter(value=>value===day?!days.includes(day):days.includes(value)))}>
    {bookingWeekdayNames[lang][day]}
   </button>)}
  </div>
 </fieldset>;
}
