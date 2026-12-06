'use client';

import {useId,useMemo,useRef,useState} from 'react';
import {Check,ChevronDown} from 'lucide-react';
import {SearchInput} from '@/components/search-input';
import {Popover,PopoverContent,PopoverTrigger} from '@/components/ui/popover';
import {contactEmailValid,flagForCountry,inferPhoneCountry,internationalPhone,matchesPhoneCountry,nationalPhoneInput,phoneCountries,phonePlans} from '@/lib/country-contact';

export function AccountContactFields({email='',phone='',lang,submitted,phoneRequired=true,markRequired=false}:{email?:string;phone?:string;lang:'fa'|'en';submitted:boolean;phoneRequired?:boolean;markRequired?:boolean}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const id=useId();
 const [mail,setMail]=useState(email);
 const [country,setCountry]=useState(()=>inferPhoneCountry(phone));
 const [countryPickerOpen,setCountryPickerOpen]=useState(false);
 const [countryQuery,setCountryQuery]=useState('');
 const optionsList=useRef<HTMLUListElement>(null);
 const [number,setNumber]=useState(()=>nationalPhoneInput(phone,inferPhoneCountry(phone)));
 const [mailTouched,setMailTouched]=useState(false);
 const [phoneTouched,setPhoneTouched]=useState(false);
 const validEmail=contactEmailValid(mail);
 const fullPhone=internationalPhone(number,country);
 const showEmail=(submitted||mailTouched)&&!validEmail;
 const showPhone=(submitted||phoneTouched)&&!fullPhone&&(phoneRequired||!!number.trim());
 const options=useMemo(()=>{
  const localNames=new Intl.DisplayNames([lang],{type:'region'});
  const otherNames=new Intl.DisplayNames([lang==='fa'?'en':'fa'],{type:'region'});
  const names=Object.fromEntries(phoneCountries.map(code=>[code,[localNames.of(code)??code,otherNames.of(code)??code]]));
  const countries=[...phoneCountries].sort((a,b)=>a==='IR'?-1:b==='IR'?1:names[a][0].localeCompare(names[b][0],lang));
  return {names,countries};
 },[lang]);
 const filteredCountries=countryPickerOpen?options.countries.filter(code=>matchesPhoneCountry(code,options.names[code],countryQuery)):[];
 const dial=(code:string)=>new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB',{useGrouping:false}).format(Number(phonePlans[code][0]));
 const searchLabel=t('جست‌وجوی نام کشور یا پیش‌شماره','Search by country or dial code');
 return <>
  <div className="field account-contact-field" data-no-translate>
   <label htmlFor={id+'-email'}>{t('ایمیل','Email')}{markRequired&&' *'}</label>
   <input id={id+'-email'} type="email" name="email" dir="ltr" autoComplete="email" required maxLength={200} value={mail}
    onBlur={()=>setMailTouched(true)} onChange={event=>setMail(event.target.value)}
    aria-invalid={showEmail||undefined} aria-describedby={showEmail?id+'-email-error':undefined}/>
   <input type="hidden" name="contactEmailValid" value={validEmail?'yes':''}/>
   {showEmail&&<small className="form-error" id={id+'-email-error'} role="status">{t('نشانی ایمیل را کامل و درست وارد کنید.','Enter a complete, valid email address.')}</small>}
  </div>
  <div className="field account-contact-field" data-no-translate>
   <label htmlFor={id+'-phone'}>{t('شمارهٔ تلفن همراه','Mobile number')}{markRequired&&phoneRequired&&' *'}</label>
   <div className="account-phone-line" dir="ltr">
    <Popover open={countryPickerOpen} onOpenChange={open=>{setCountryPickerOpen(open);if(!open)setCountryQuery('')}}>
     <PopoverTrigger className="select-input account-phone-country" aria-label={t('کشور و پیش‌شماره','Country and dial code')} title={options.names[country][0]}>
      <span className="phone-country-summary"><span className="phone-country-flag" aria-hidden="true">{flagForCountry(country)}</span> +{dial(country)}</span>
      <ChevronDown size={16} aria-hidden="true"/>
     </PopoverTrigger>
     <PopoverContent align="start" className="account-phone-options p-0" aria-label={t('انتخاب کشور','Choose a country')} data-no-translate>
      <div className="phone-country-search" dir={lang==='fa'?'rtl':'ltr'}>
       <SearchInput aria-label={searchLabel} placeholder={searchLabel} autoComplete="off" value={countryQuery} onChange={event=>setCountryQuery(event.target.value)}
        onKeyDown={event=>{if(event.key==='ArrowDown'){event.preventDefault();optionsList.current?.querySelector('button')?.focus()}}}/>
      </div>
      <ul className="phone-country-results" ref={optionsList} aria-label={t('کشورها','Countries')}>
       {filteredCountries.map(code=><li key={code}>
        <button type="button" dir="ltr" aria-pressed={country===code} onClick={()=>{setCountry(code);setCountryPickerOpen(false);setCountryQuery('')}}>
         <span className="phone-country-option"><span className="phone-country-flag" aria-hidden="true">{flagForCountry(code)}</span><span dir="auto">{options.names[code][0]}</span><bdi>+{dial(code)}</bdi></span>
         {country===code&&<Check size={15} aria-hidden="true"/>}
        </button>
       </li>)}
      </ul>
      {filteredCountries.length===0&&<p className="phone-country-empty" role="status">{t('کشوری پیدا نشد.','No countries found.')}</p>}
     </PopoverContent>
    </Popover>
    <input id={id+'-phone'} type="tel" dir="ltr" inputMode="tel" autoComplete="tel-national" maxLength={26}
     placeholder={country==='IR'?t('۹۱۲ ۳۴۵ ۶۷۸۹','912 345 6789'):t('شمارهٔ محلی','Local number')} value={number} required={phoneRequired}
     onBlur={()=>setPhoneTouched(true)} onChange={event=>{
      const value=event.target.value;
      if(/^(?:\+|00)/.test(value.trim())&&value.length>7){
       const nextCountry=inferPhoneCountry(value);
       if(internationalPhone(value,nextCountry)){setCountry(nextCountry);setNumber(nationalPhoneInput(value,nextCountry));return;}
      }
      setNumber(value);
     }} aria-invalid={showPhone||undefined} aria-describedby={showPhone?id+'-phone-error':undefined}/>
   </div>
   <input type="hidden" name="phone" value={fullPhone}/>
   <input type="hidden" name="contactPhoneValid" value={fullPhone||(!phoneRequired&&!number.trim())?'yes':''}/>
   {showPhone&&<small className="form-error" id={id+'-phone-error'} role="status">{t('شماره را کامل و مطابق پیش‌شمارهٔ کشور وارد کنید.','Enter a complete phone number for the selected country.')}</small>}
  </div>
 </>;
}
