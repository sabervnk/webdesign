'use client';

import {useId,useMemo,useState} from 'react';
import {Combobox as ComboboxPrimitive} from '@base-ui/react';
import {Combobox,ComboboxContent,ComboboxEmpty,ComboboxItem,ComboboxList,ComboboxTrigger} from '@/components/ui/combobox';
import {SearchInput} from '@/components/search-input';
import {contactEmailValid,flagForCountry,inferPhoneCountry,internationalPhone,matchesPhoneCountry,nationalPhoneInput,phoneCountries,phonePlans} from '@/lib/country-contact';

export function AccountContactFields({email='',phone='',lang,submitted,phoneRequired=true,markRequired=false}:{email?:string;phone?:string;lang:'fa'|'en';submitted:boolean;phoneRequired?:boolean;markRequired?:boolean}){
 const t=(fa:string,en:string)=>lang==='fa'?fa:en;
 const id=useId();
 const [mail,setMail]=useState(email);
 const [country,setCountry]=useState(()=>inferPhoneCountry(phone));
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
    <Combobox items={options.countries} value={country} onValueChange={value=>{if(value)setCountry(value)}}
     filter={(code,query)=>matchesPhoneCountry(code,options.names[code],query)} autoHighlight>
     <ComboboxTrigger className="select-input account-phone-country" aria-label={t('کشور و پیش‌شماره','Country and dial code')} title={options.names[country][0]}>
      <span className="phone-country-summary"><span className="phone-country-flag" aria-hidden="true">{flagForCountry(country)}</span> +{phonePlans[country][0]}</span>
     </ComboboxTrigger>
     <ComboboxContent className="account-phone-options" aria-label={t('انتخاب کشور','Choose a country')} data-no-translate>
      <div className="phone-country-search" dir={lang==='fa'?'rtl':'ltr'}>
       <ComboboxPrimitive.Input aria-label={searchLabel} placeholder={searchLabel} autoComplete="off" render={<SearchInput/>}/>
      </div>
      <ComboboxEmpty>{t('کشوری پیدا نشد.','No countries found.')}</ComboboxEmpty>
      <ComboboxList dir="ltr">
       {(code:string)=><ComboboxItem key={code} value={code}>
        <span className="phone-country-option"><span className="phone-country-flag" aria-hidden="true">{flagForCountry(code)}</span><span dir="auto">{options.names[code][0]}</span><bdi>+{phonePlans[code][0]}</bdi></span>
       </ComboboxItem>}
      </ComboboxList>
     </ComboboxContent>
    </Combobox>
    <input id={id+'-phone'} type="tel" dir="ltr" inputMode="tel" autoComplete="tel-national" maxLength={26}
     placeholder={country==='IR'?'912 345 6789':t('شمارهٔ محلی','Local number')} value={number} required={phoneRequired}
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
