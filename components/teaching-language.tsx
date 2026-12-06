import {NativeImage} from '@/components/native-image';
import type {ReactNode} from 'react';
import {languages,languageFlagCountries,type TeachingLanguage} from '@/lib/teaching-languages';

export function TeachingLanguageBadge({code,lang='fa',children}:{code:TeachingLanguage;lang?:'fa'|'en';children?:ReactNode}){
 return <span className="teaching-language" data-language={code}>
  <NativeImage className="teaching-language-mark" src={'/language-flags/'+languageFlagCountries[code]+'.svg'} alt="" width={20} height={15} decoding="async"/>
  {children??languages[code][lang==='fa'?0:1]}
 </span>;
}
