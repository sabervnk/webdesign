import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import PublicSite from '../../app/public-site';
import TeacherWorkspace from '../../app/workspace';
import AdminPanel from '../../app/admin/panel';
import StudentPanel,{type StudentView} from '../../app/student/student-panel';
import Link from './next-link';
import {BookOpen,CalendarDays} from 'lucide-react';
import {tehranDay} from '../../lib/session-policy';
import LocalLogin from '../../components/local-login';
import {ContentWorkbench} from '../../components/content-workbench';
import {SiteCopyProvider} from '../../components/site-copy-provider';
import {AutomaticTranslation} from '../../components/automatic-translation';
import {useLocation,navigate} from './navigation';
import {classerProductionUrl,classerSitesUrl} from '../../lib/classer-origins';
import type {Catalogue} from '../../lib/catalogue';
function DemoNotice({children}:{children:React.ReactNode}){
 const ref=useRef<HTMLElement>(null);
 useLayoutEffect(()=>{const element=ref.current;if(!element)return;const update=()=>document.documentElement.style.setProperty('--classer-demo-notice-height',element.getBoundingClientRect().height+'px');update();const observer=new ResizeObserver(update);observer.observe(element);return()=>{observer.disconnect();document.documentElement.style.removeProperty('--classer-demo-notice-height')}},[]);
 return <aside ref={ref} className="classer-demo-notice" data-no-translate>{children}</aside>;
}
const demoRoles=[['admin','پنل مدیر'],['teacher','پنل معلم'],['student','پنل شاگرد']] as const;

function DemoNavigation(){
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
   <a href="/">خانهٔ دمو</a>
   {demoRoles.map(([role,label])=><button key={role} type="button" disabled={busy} onClick={()=>void open('/__classer_demo__/role',role)}>{label}</button>)}
   <button type="button" disabled={busy} onClick={()=>{if(confirm('تغییرات همین نسخهٔ نمایشی بازنشانی شوند؟'))void open('/__classer_demo__/reset')}}>بازنشانی دمو</button>
   <a href={location.origin===classerProductionUrl?classerSitesUrl:classerProductionUrl}>سایت اصلی</a>
  </nav>
  {error&&<span role="alert">{error}</span>}
 </DemoNotice>;
}
const studentViews=[
 ['overview','نمای کلی'],['classes','کلاس‌های من و شهریه'],['skills','سطح و مهارت‌ها'],
 ['conversation','گفتگو با معلم'],['classroom','درخواست جلسه و فایل‌ها'],
] as const satisfies readonly (readonly [StudentView,string])[];

function DemoStudentWorkspace({view}:{view:string|null}){
 const active=studentViews.find(([key])=>key===view)?.[0]??'overview';
 return <div className="demo-student-layout" dir="rtl">
  <aside className="panel demo-student-sidebar">
   <nav aria-label="منوی پنل شاگرد">
    {studentViews.map(([key,label])=><Link key={key} href={key==='overview'?'/student':'/student?view='+key} aria-current={key===active?'page':undefined}>{label}</Link>)}
   </nav>
  </aside>
  <StudentPanel demoView={active} renderOverview={({level,sessions,suspended})=>{
  const today=tehranDay();
  const upcoming=suspended?0:sessions.filter(session=>session.date>=today&&session.status==='scheduled'&&!session.suspended).length;
  return <section className="demo-student-overview" aria-label="خلاصهٔ وضعیت آموزشی">
   <div className="panel demo-student-metric"><BookOpen aria-hidden="true"/><div><h2>سطح زبان</h2><strong dir="auto">{level}</strong></div></div>
   <div className="panel demo-student-metric"><CalendarDays aria-hidden="true"/><div><h2>کلاس‌های پیش رو</h2><strong>{new Intl.NumberFormat('fa-IR').format(upcoming)}</strong></div></div>
  </section>;
  }}/>
 </div>;
}

function Application(){
 const url=useLocation(),[data,setData]=useState<any>(null),[error,setError]=useState('');
 useEffect(()=>{let active=true;fetch('/__classer_demo__/state').then(r=>r.json()).then(j=>{if(active){setData(j);setError('')}}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[url]);
 const path=url.split('?')[0],params=new URLSearchParams(url.split('?')[1]||'');
 useEffect(()=>{if(!data)return;if(['/dashboard','/students','/schedule','/finance','/messages','/studio','/journal','/admin','/student'].some(p=>path===p||path.startsWith(p+'/'))&&!data.account)navigate('/signin',true);if(path==='/signout'){fetch('/api/auth/logout',{method:'POST'}).then(()=>navigate('/signin',true))}},[data,path]);
 if(error)return <p className="save-error" role="alert">{error}</p>;if(!data)return null;
 const catalogue:Catalogue=data.catalogue;const [section,id]=path.slice(1).split('/');let page:React.ReactNode;
 if(path==='/signin'||path.startsWith('/signin-with-chatgpt'))page=<><p className="classer-demo-credentials">ورود نمونه <bdi>teacher / admin / student</bdi> · رمز <bdi>demo1234</bdi> · کد تصویر <bdi>123456</bdi></p><LocalLogin key={url} initial={params.get('mode')==='change'?'change':params.get('mode')==='reset'?'reset':'login'} forced={false}/></>;
 else if(path==='/admin/content')page=<main><ContentWorkbench/></main>;
 else if(section==='admin')page=<AdminPanel local me={data.account?.id||'demo-admin'} superAdmin displayName={data.account?.name||'مدیر نمونه'}/>;
 else if(section==='student')page=data.account?.role==='student'?<DemoStudentWorkspace view={params.get('view')}/>:<main className="classer-console"><h1>پنل شاگرد دمو</h1><p>برای مشاهدهٔ پروندهٔ نمونه، «پنل شاگرد» را از نوار بالای صفحه انتخاب کنید.</p></main>;
 else if(['dashboard','students','schedule','finance','messages','studio','journal'].includes(section))page=<TeacherWorkspace/>;
 else if(path==='/')page=<PublicSite view="home" initialCatalogue={catalogue}/>;
 else if(section==='teachers')page=<PublicSite view={id?'teacher':'teachers'} initialCatalogue={catalogue} recordId={id} videoUrl={data.videos?.[id]?.visible?'/api/public-video/'+id:undefined}/>;
 else if(section==='blog')page=<PublicSite view={id?'article':'blog'} initialCatalogue={catalogue} recordId={id}/>;
 else if(section==='contact')page=<PublicSite view="contact" initialCatalogue={catalogue}/>;
 else page=<main className="classer-console"><h1>صفحه پیدا نشد</h1><a href="/">صفحهٔ اصلی</a></main>;
 return <SiteCopyProvider values={data.values}><DemoNavigation/>{page}<AutomaticTranslation/></SiteCopyProvider>;
}
createRoot(document.getElementById('app')!).render(<Application/>);
