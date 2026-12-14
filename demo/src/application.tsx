import {useSiteConfirmation} from '@/components/site-confirmation';
import {BackToTop} from '../../components/back-to-top';
import React,{lazy,Suspense,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
const loadPublic=()=>import('../../app/public-site');
const PublicSite=lazy(loadPublic);
import {SiteCopyProvider} from '../../components/site-copy-provider';
import {AutomaticTranslation} from '../../components/automatic-translation';
import {useLocation,navigate} from './navigation';
import {classerProductionUrl,classerSitesUrl} from '../../lib/classer-origins';
import type {Catalogue} from '../../lib/catalogue';
import type {DemoState} from './runtime';
import Link from './next-link';

type DemoBootstrap=Pick<DemoState,'values'|'videos'> & {account:DemoState['accounts'][number] | null;catalogue:Catalogue};
const loadTeacher=()=>import('../../app/workspace');
const TeacherWorkspace=lazy(loadTeacher);
const AdminPanel = lazy(() => import('../../app/admin/panel'));
const loadStudent=()=>import('../../app/student/student-panel');
const StudentPanel=lazy(loadStudent);
const LocalLogin = lazy(() => import('../../components/local-login'));
const ContentWorkbench = lazy(async () => ({default:(await import('../../components/content-workbench')).ContentWorkbench}));

// Start the visible route chunk while the demo service worker opens its local database.
const firstRoute=location.pathname.split('/')[1];
if(firstRoute==='student')void loadStudent().catch(()=>{});
else if(['dashboard','students','schedule','class-requests','class-materials','finance','messages','reviews','studio','journal'].includes(firstRoute))void loadTeacher().catch(()=>{});
else if(['','teachers','blog','contact'].includes(firstRoute))void loadPublic().catch(()=>{});

function DemoNotice({children}:{children:React.ReactNode}){
 const ref=useRef<HTMLElement>(null);
 useLayoutEffect(()=>{const element=ref.current;if(!element)return;const update=()=>document.documentElement.style.setProperty('--classer-demo-notice-height',element.getBoundingClientRect().height+'px');update();const observer=new ResizeObserver(update);observer.observe(element);return()=>{observer.disconnect();document.documentElement.style.removeProperty('--classer-demo-notice-height')}},[]);
 return <aside ref={ref} className="classer-demo-notice" data-no-translate>{children}</aside>;
}
const demoRoles=[['admin','پنل مدیر'],['teacher','پنل معلم'],['student','پنل شاگرد']] as const;

function DemoNavigation(){
 const confirmAction=useSiteConfirmation();
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function open(path:string,role?:string){
  setBusy(true);setError('');
  try{
   const response=await fetch(path,{method:'POST',...(role?{headers:{'Content-Type':'application/json'},body:JSON.stringify({role})}:{})});
   const result=await response.json() as {next?:string;error?:string};
   if(!response.ok)throw Error(result.error||'عملیات دمو انجام نشد.');
   window.location.assign(result.next??'/');
  }catch(error){setError((error as Error).message);setBusy(false)}
 }
 return <DemoNotice>
  <span>نسخهٔ نمایشی · تغییرات فقط در این مرورگر ذخیره می‌شوند.</span>
  <nav className="classer-demo-actions" aria-label="بخش‌های نسخهٔ نمایشی">
   <Link href="/">خانهٔ دمو</Link>
   {demoRoles.map(([role,label])=><button key={role} type="button" disabled={busy} onClick={()=>void open('/__classer_demo__/role',role)}>{label}</button>)}
   <button type="button" disabled={busy} onClick={async()=>{if(await confirmAction('demoReset',{danger:true}))void open('/__classer_demo__/reset')}}>بازنشانی دمو</button>
   <a href={location.origin===classerProductionUrl?classerSitesUrl:classerProductionUrl}>سایت اصلی</a>
  </nav>
  {error&&<span role="alert">{error}</span>}
 </DemoNotice>;
}
function Application(){
 const url=useLocation(),[data,setData]=useState<DemoBootstrap|null>(null),[error,setError]=useState('');
 const path=url.split('?')[0],params=new URLSearchParams(url.split('?')[1]||'');
 const dashboard=/^\/dashboard\/?$/.test(path);
 const teacherPage=/^\/(dashboard|schedule|students|class-requests|class-materials|finance|messages|reviews|studio|journal)(?:\/|$)/.test(path);
 useEffect(()=>{
  const controller=new AbortController(),{signal}=controller;
  const endpoint='/__classer_demo__/state'+(/^\/(student|dashboard|schedule|students|class-requests|class-materials|finance|messages|reviews|studio|journal|admin|signin)(?:[/?]|$)/.test(url)?'?panel=1':'');
  async function load(){
   async function read(){
    const response=await fetch(endpoint,{signal});
    if(!response.ok)throw Error('دریافت وضعیت دمو انجام نشد.');
    return await response.json() as DemoBootstrap;
   }
   try{
    let snapshot=await read();
    if(dashboard&&snapshot.account?.role!=='teacher'&&!signal.aborted){
     const response=await fetch('/__classer_demo__/role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'teacher'}),signal});
     if(!response.ok)throw Error('ورود به حساب معلم دمو انجام نشد.');
     snapshot=await read();
    }
    if(!signal.aborted){setData(snapshot);setError('')}
   }catch(e){if(!signal.aborted)setError((e as Error).message)}
  }
  void load();
  return ()=>controller.abort();
 },[url,dashboard]);
 const legacyReviews=path==='/studio'&&params.get('tab')==='reviews';
 useEffect(()=>{if(!data)return;if(['/dashboard','/students','/schedule','/class-requests','/class-materials','/finance','/messages','/reviews','/studio','/journal','/admin','/student'].some(p=>path===p||path.startsWith(p+'/'))&&!data.account&&!dashboard)navigate('/signin',true);else if(legacyReviews)navigate('/reviews',true);if(path==='/signout'){fetch('/api/auth/logout',{method:'POST'}).then(()=>navigate('/signin',true))}},[data,path,legacyReviews,dashboard]);
 if(error)return <p className="save-error" role="alert">{error}</p>;if(!data||legacyReviews)return null;
 const catalogue:Catalogue=data.catalogue;const [section,id]=path.slice(1).split('/');let page:React.ReactNode;
 if(path==='/signin'||path.startsWith('/signin-with-chatgpt'))page=<><p className="classer-demo-credentials">ورود نمونه <bdi>teacher / admin / student</bdi> · رمز <bdi>demo1234</bdi> · کد تصویر <bdi>123456</bdi></p><LocalLogin key={url} initial={params.get('mode')==='change'?'change':params.get('mode')==='reset'?'reset':'login'} forced={false}/></>;
 else if(path==='/admin/content')page=<main><ContentWorkbench/></main>;
 else if(section==='admin')page=<AdminPanel local me={data.account?.id||'demo-admin'} superAdmin displayName={data.account?.name||'مدیر نمونه'}/>;
 else if(section==='student')page=data.account?.role==='student'?<StudentPanel view={params.get('view')} sessionId={params.get('session')} requestId={params.get('request')}/>:<main className="classer-console"><h1>پنل شاگرد دمو</h1><p>برای مشاهدهٔ پروندهٔ نمونه، «پنل شاگرد» را از نوار بالای صفحه انتخاب کنید.</p></main>;
 else if(teacherPage)page=data.account?.role==='teacher'?<TeacherWorkspace/>:<main className="classer-console"><Link href="/dashboard">ورود به پنل معلم دمو</Link></main>;
 else if(path==='/')page=<PublicSite view="home" initialCatalogue={catalogue}/>;
 else if(section==='teachers')page=<PublicSite view={id?'teacher':'teachers'} initialCatalogue={catalogue} recordId={id} demoRequests videoUrl={data.videos?.[id]?.visible?'/api/public-video/'+id:undefined}/>;
 else if(section==='blog')page=<PublicSite view={id?'article':'blog'} initialCatalogue={catalogue} recordId={id}/>;
 else if(section==='contact')page=<PublicSite view="contact" initialCatalogue={catalogue}/>;
 else page=<main className="classer-console"><h1>صفحه پیدا نشد</h1><Link href="/">صفحهٔ اصلی</Link></main>;
 return <SiteCopyProvider values={data.values}><DemoNavigation/><Suspense fallback={<main className="classer-console" role="status">در حال بارگذاری…</main>}>{page}</Suspense><AutomaticTranslation/><BackToTop/></SiteCopyProvider>;
}
export function mount(){createRoot(document.getElementById('app')!).render(<Application/>)}
