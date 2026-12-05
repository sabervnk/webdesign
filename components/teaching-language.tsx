import type {ReactNode} from 'react';
import {languages,type TeachingLanguage} from '@/lib/teaching-languages';

export function TeachingLanguageBadge({code,lang='fa',children}:{code:TeachingLanguage;lang?:'fa'|'en';children?:ReactNode}){
 return <span className="teaching-language" data-language={code}>
  <span className="teaching-language-mark" aria-hidden="true"/>
  {children??languages[code][lang==='fa'?0:1]}
 </span>;
}
