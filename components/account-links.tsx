'use client';
export function AccountLinks({local=true,label,lang='fa'}:{local?:boolean,label?:string,lang?:'fa'|'en'}){
 const logout=label??(lang==='en'?'Sign out':'خروج از حساب');
 if(!local)return <a className="btn" href="/signout-with-chatgpt?return_to=/" target="_top">{logout}</a>;
 return <><a className="btn" href="/signin?mode=change" data-no-translate>{lang==='en'?'Change password':'تغییر رمز عبور'}</a><button type="button" className="btn" onClick={async()=>{const r=await fetch('/api/auth/logout',{method:'POST'});if(r.ok)window.location.assign('/signin')}}>{logout}</button></>;
}
