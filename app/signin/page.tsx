import LocalLogin from '@/components/local-login';
import {pageIdentity,landing} from '@/lib/server/access';
import {standaloneWorker} from '@platform/hosting';
import {redirect} from 'next/navigation';
export const dynamic='force-dynamic';
export const metadata={title:'ورود به حساب | Classer',robots:{index:false,follow:false}};
export default async function Signin({searchParams}:{searchParams:Promise<{mode?:string}>}){
 const mode=(await searchParams).mode,u=await pageIdentity();
 if(u?.mustChange)return <LocalLogin allowSitesOwner={!standaloneWorker} initial="change" forced/>;
 if(mode==='change'&&u?.local)return <LocalLogin allowSitesOwner={!standaloneWorker} initial="change" forced={false}/>;
 if(u)redirect(landing(u));
 return <LocalLogin allowSitesOwner={!standaloneWorker} initial={mode==='reset'?'reset':'login'} forced={false}/>;
}
