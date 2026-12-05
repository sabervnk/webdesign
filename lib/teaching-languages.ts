export const contentLanguageCodes=['en','fr','de','es','tr','ar','fa','it','ru','zh','ko','ja'] as const;
export const englishVarieties=['en-US','en-GB'] as const;
export const languageCodes=[...contentLanguageCodes,...englishVarieties] as const;
export const selectableTeachingLanguages=[...englishVarieties,...contentLanguageCodes.filter(code=>code!=='en')];
export type TeachingLanguage=typeof languageCodes[number];
export const languageFlagCountries={
 en:'us',fr:'fr',de:'de',es:'es',tr:'tr',ar:'sa',fa:'ir',it:'it',ru:'ru',zh:'cn',ko:'kr',ja:'jp','en-US':'us','en-GB':'gb',
} as const satisfies Record<TeachingLanguage,string>;
export const languages={
 en:['انگلیسی','English'],'en-US':['انگلیسی آمریکایی','American English'],'en-GB':['انگلیسی بریتانیایی','British English'],fr:['فرانسوی','French'],de:['آلمانی','German'],es:['اسپانیایی','Spanish'],
 tr:['ترکی','Turkish'],ar:['عربی','Arabic'],fa:['فارسی','Persian'],it:['ایتالیایی','Italian'],
 ru:['روسی','Russian'],zh:['چینی','Chinese'],ko:['کره‌ای','Korean'],ja:['ژاپنی','Japanese'],
} as const;
export function isTeachingLanguage(value:unknown):value is TeachingLanguage{
 return typeof value==='string'&&Object.hasOwn(languages,value);
}
