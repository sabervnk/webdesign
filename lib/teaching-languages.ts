export const languageCodes=['en','fr','de','es','tr','ar','fa','it'] as const;
export type TeachingLanguage=typeof languageCodes[number];
export const languageFlagCountries={
 en:'us',fr:'fr',de:'de',es:'es',tr:'tr',ar:'sa',fa:'ir',it:'it',
} as const satisfies Record<TeachingLanguage,string>;
export const languages={
 en:['انگلیسی','English'],fr:['فرانسوی','French'],de:['آلمانی','German'],es:['اسپانیایی','Spanish'],
 tr:['ترکی','Turkish'],ar:['عربی','Arabic'],fa:['فارسی','Persian'],it:['ایتالیایی','Italian'],
} as const;
export function isTeachingLanguage(value:unknown):value is TeachingLanguage{
 return typeof value==='string'&&Object.hasOwn(languages,value);
}
