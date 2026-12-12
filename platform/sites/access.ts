import {classerProductionUrl,classerSitesUrl} from '@/lib/classer-origins';
import {mutationOriginAllowed} from '@/lib/server/origin';
import {standaloneWorker,standaloneOrigin} from './hosting';
// Administrator identity is the verified owner of this Site, resolved through Sites.
const administratorEmail='lahzetv@gmail.com';
export const siteOrigin=classerSitesUrl;
export function identity(r:Request){if(standaloneWorker)return null;const id=r.headers.get('oai-authenticated-user-id');if(!id)return null;const email=r.headers.get('oai-authenticated-user-email')||'';return {id,email,isAdmin:email.toLowerCase()===administratorEmail}}
export function isAdministrator(email:string){return email.toLowerCase()===administratorEmail}
export function validOrigin(r:Request){const origin=new URL(r.url).origin;
 if(standaloneWorker)return origin===standaloneOrigin()&&mutationOriginAllowed(r,origin);
 return (origin===classerProductionUrl||origin===siteOrigin)&&mutationOriginAllowed(r,origin)}
export const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export {payload} from '@/lib/server/http';
