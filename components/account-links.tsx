'use client';
import {DocumentLink} from '@/components/document-link';
export function AccountLinks({local=true,label,lang='fa'}:{local?:boolean,label?:string,lang?:'fa'|'en'}){
 const logout=label??(lang==='en'?'Sign out':'خروج از حساب');
 if(!local)return <DocumentLink className="btn" href="/signout-with-chatgpt?return_to=/" target="_top">{logout}</DocumentLink>;
 return <><DocumentLink className="btn" href="/signin?mode=change" data-no-translate>{lang==='en'?'Change password':'تغییر رمز عبور'}</DocumentLink><button type="button" className="btn" onClick={async()=>{const r=await fetch('/api/auth/logout',{method:'POST'});if(r.ok)window.location.assign(new URL('/signin',window.location.origin))}}>{logout}</button></>;
}
