'use client';
import {createContext,useContext,useLayoutEffect,useState,type ReactNode} from 'react';
import {copyKey,type CopyValues} from '@/lib/site-copy';
import {brandPalette,brandingCss} from '@/lib/site-branding';
import {useBrowserPreference} from '@/hooks/use-browser-preference';
import {SiteConfirmation} from './site-confirmation';
import {FormValidation} from './form-validation';

const CopyContext=createContext<CopyValues>({});
const UpdateCopyContext=createContext<(values:CopyValues)=>void>(()=>{});
export const useUpdateSiteCopy=()=>useContext(UpdateCopyContext);

export function SiteCopyProvider({values,children}:{values:CopyValues;children:ReactNode}){
 const [override,setOverride]=useState<{source:CopyValues;copy:CopyValues}|null>(null);
 const copy=override?.source===values?override.copy:values;
 const [theme]=useBrowserPreference('mahela-theme','light','dark');
 useLayoutEffect(()=>{document.documentElement.classList.toggle('dark',theme==='dark')},[theme]);
 return <CopyContext.Provider value={copy}>
  <UpdateCopyContext.Provider value={updated=>setOverride({source:values,copy:updated})}>
   <style id="classer-brand-colors">{brandingCss(brandPalette(copy))}</style>
   <SiteConfirmation copy={copy}>{children}<FormValidation copy={copy}/></SiteConfirmation>
  </UpdateCopyContext.Provider>
 </CopyContext.Provider>;
}
export function useSiteText(lang:'fa'|'en'){
 const copy=useContext(CopyContext);
 return (fa:string,en:string)=>copy[copyKey(fa,en)]?.[lang]??(lang==='fa'?fa:en);
}
export function useCopyValue(key:string,lang:'fa'|'en',fallback:string){return useContext(CopyContext)[key]?.[lang]??fallback}
