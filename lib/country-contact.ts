import {z} from 'zod';
import metadata from './phone-metadata.json' with {type:'json'};

// The JSON is a reduced copy of libphonenumber-js 1.12.24 numbering metadata.
type Plan=[dial:string,pattern:string,lengths:number[],prefix:string,leading:string];
export const phonePlans=metadata as unknown as Record<string,Plan>;
export const phoneCountries=Object.keys(phonePlans);
const digits=(value:string)=>value.replace(/[۰-۹٠-٩]/g,char=>String(char.charCodeAt(0)-(char>='۰'?1776:1632)));
const compact=(value:string)=>digits(value).replace(/[\s()-]/g,'');
const searchableName=(value:string)=>value.normalize('NFD').replace(/\p{M}/gu,'').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c-]+/g,'').toLowerCase();
export function matchesPhoneCountry(country:string,names:readonly string[],query:string){
 const term=query.trim();
 if(!term)return true;
 const dialQuery=compact(term);
 if(/^(?:\+|00)?\d+$/.test(dialQuery))return phonePlans[country][0].startsWith(dialQuery.replace(/^(?:\+|00)/,''));
 const nameQuery=searchableName(term);
 return !!nameQuery&&names.some(name=>searchableName(name).includes(nameQuery));
}
const emailAddress=z.email().max(200);
export const contactEmailValid=(value:string)=>emailAddress.safeParse(value.trim()).success;

const dialingOrder=[...phoneCountries].sort((a,b)=>phonePlans[b][0].length-phonePlans[a][0].length);
export function inferPhoneCountry(value:string){
 const normalized=compact(value).replace(/^00/,'+');
 if(!normalized.startsWith('+'))return 'IR';
 const matches=dialingOrder.filter(country=>normalized.startsWith('+'+phonePlans[country][0]));
 return matches.find(country=>{
  const [dial,,,,leading]=phonePlans[country];
  return leading&&new RegExp('^(?:'+leading+')').test(normalized.slice(dial.length+1));
 })??matches.find(country=>!!internationalPhone(normalized,country))??matches[0]??'IR';
}
export function nationalPhoneInput(value:string,country:string){
 const number=compact(value).replace(/^00/,'+'),prefix='+'+phonePlans[country][0];
 return number.startsWith(prefix)?number.slice(prefix.length):value;
}
export function internationalPhone(value:string,country:string){
 const [dial,pattern,lengths,prefix]=phonePlans[country];
 const number=compact(value).replace(/^00/,'+'),international=number.startsWith('+');
 if(international&&!number.startsWith('+'+dial))return '';
 if(!/^\+?\d+$/.test(number))return '';
 const national=international?number.slice(dial.length+1):number;
 const re=new RegExp('^(?:'+pattern+')$');
 const valid=(candidate:string)=>candidate.length+dial.length>=8&&candidate.length+dial.length<=15
  &&lengths.includes(candidate.length)&&re.test(candidate);
 if(valid(national))return '+'+dial+national;
 const trimmed=!international&&prefix&&national.startsWith(prefix)?national.slice(prefix.length):'';
 return trimmed&&valid(trimmed)?'+'+dial+trimmed:'';
}
export function flagForCountry(country:string){
 return String.fromCodePoint(...[...country].map(char=>char.charCodeAt(0)+127397));
}
