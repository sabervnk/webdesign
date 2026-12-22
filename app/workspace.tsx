'use client';
import '@/app/admin-design.css';
import '@/app/profile-layout.css';
import '@/app/messaging-security.css';
import '@/app/admin-profile-polish.css';
import {LessonWork,LessonQueue} from '@/components/lesson-work';
import {TeacherReviews} from '@/components/teacher-reviews';
import {OnlineClassDialog,TeacherJoinClass} from '@/components/online-class';
import {onlineClassAvailable} from '@/lib/online-class';
import {HoldConfirmButton} from '@/components/hold-confirm-button';
import {switchTheme} from '@/lib/interface-motion';
import {useCurrentTime} from '@/hooks/use-current-time';
import {useBrowserPreference} from '@/hooks/use-browser-preference';
import './private-panel.css';
import {workspacePatch} from '@/lib/workspace-patch';
import {ProfileAvatar} from '@/components/profile-avatar';
import {SearchInput} from '@/components/search-input';
import {TeachingLanguageBadge} from '@/components/teaching-language';
import {SettlementBadge} from '@/components/settlement-badge';
import {isTeachingLanguage,selectableTeachingLanguages,languages,type TeachingLanguage} from '@/lib/teaching-languages';
import {RequestUpdates} from '@/components/request-updates';
const ExtraClassSettings=dynamic(()=>import('@/components/extra-class-settings').then(m=>m.ExtraClassSettings),{loading:()=> <PageSkeleton compact/>});
import {Pagination,usePagination} from '@/components/pagination';
import {ViewDensity,useViewDensity} from '@/components/view-density';
import {useTeacherClassroomActivity} from '@/hooks/use-classroom-updates';
import {DashboardNotice} from '@/components/dashboard-notice';
import {NumberInput} from '@/components/number-input';
import {useMessageActivity,type ConversationCounts} from '@/hooks/use-message-unread';
import {calendarDays,calendarMonth,calendarWeekStart} from '@/lib/learner-calendar';
const TeacherMessenger=dynamic(()=>import('@/components/direct-messenger').then(m=>m.TeacherMessenger),{loading:()=> <PageSkeleton compact/>});
import {displayDate as formatSiteDate} from '@/lib/date-display';
import {profileContact} from '@/lib/profile-contact';
import {FeeBreakdown,FeeSummary} from '@/components/fee-breakdown';
import {sessionNotes} from '@/lib/session-notes';
import {useSiteText,useCopyValue} from '@/components/site-copy-provider';
import {AccountLinks} from '@/components/account-links';
import {AmountInput} from '@/components/amount-input';
import {PhotoCrop} from '@/components/profile-media';
import type {PortfolioIdentity} from '@/lib/catalogue';
import React,{useEffect,useLayoutEffect,useState,createContext,useContext,useRef} from 'react';
import Link from 'next/link';
import {usePathname,useRouter,useSearchParams} from 'next/navigation';
import {LayoutDashboard,Users,CalendarDays,MessageSquare,Settings,Wallet,BookOpen,Plus,ArrowUpLeft,ChevronLeft,ChevronRight,ArrowLeft,Sun,Moon,Clock,Video,MapPin,Check,GraduationCap,Mail,Phone,Pencil,LoaderCircle,RefreshCw,ShieldCheck,Upload,CheckCheck,Headphones,Mic,FileText,PenLine,CalendarCheck,CalendarPlus,FolderOpen,Ellipsis,Info,Pause,Play,X} from 'lucide-react';
import {SidebarProvider,Sidebar,SidebarContent,SidebarFooter,SidebarGroup,SidebarGroupContent,SidebarMenu,SidebarMenuItem,SidebarMenuButton,SidebarTrigger,useSidebar} from '@/components/ui/sidebar';
import {Dialog,DialogClose,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {AlertDialog,AlertDialogContent,AlertDialogHeader,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogCancel,AlertDialogAction} from '@/components/ui/alert-dialog';
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import {SearchableSelect} from '@/components/searchable-select';
import {Tabs,TabsList,TabsTrigger,TabsContent} from '@/components/ui/tabs';
import {Table,TableHeader,TableBody,TableRow,TableHead,TableCell} from '@/components/ui/table';
import {Checkbox} from '@/components/ui/checkbox';
import {Empty as EmptyPrimitive,EmptyHeader,EmptyDescription,EmptyContent} from '@/components/ui/empty';
import {Progress} from '@/components/ui/progress';
import {Toaster,toast} from 'sonner';
import dynamic from 'next/dynamic';
import PageSkeleton from '@/components/page-skeleton';
import {shiftDay} from '@/lib/class-form';
import {defaultClassroomSettings,type ClassroomSettings} from '@/lib/classroom-settings';
const TeacherClassRequests=dynamic(()=>import('@/components/teacher-class-requests').then(m=>m.TeacherClassRequests),{loading:()=> <PageSkeleton compact/>});
const ClassroomMaterials=dynamic(()=>import('@/components/classroom-materials').then(m=>m.ClassroomMaterials),{loading:()=> <PageSkeleton compact/>});
const TeacherClassMaterials=dynamic(()=>import('@/components/teacher-class-materials').then(m=>m.TeacherClassMaterials),{loading:()=> <PageSkeleton compact/>});
const ClassroomTools=dynamic(()=>import('@/components/classroom-tools').then(m=>m.ClassroomTools),{loading:()=> <PageSkeleton compact/>});
import {OpenCourseManager} from '@/components/open-course-manager';
import {PaymentRequests,type PaymentDraft} from '@/components/payment-request';
import {paymentRequestText} from '@/lib/payment-request';
import {classIsPaused} from '@/lib/class-suspension';
const SessionForm=dynamic(()=>import('@/components/class-session-form').then(m=>m.ClassSessionForm),{loading:()=> <PageSkeleton compact/>});
import {RichTextEditor} from '@/components/rich-text-editor';
import {BlogContent} from '@/components/blog-content';
import {changeSessionStatus,proportionalFee,sessionEndTimestamp,sessionNeedsReview,tehranDay} from '@/lib/session-policy';
import {MemoBoard} from '@/components/memo-board';
import {DashboardClock} from '@/components/dashboard-clock';
const TeacherStudio=dynamic(()=>import('./studio').then(m=>m.TeacherStudio),{loading:()=> <PageSkeleton compact/>});
const AdminInbox=dynamic(()=>import('./studio').then(m=>m.AdminInbox),{loading:()=> <PageSkeleton compact/>});
import {emptyWorkspace,localizedAccount,formatAmount,formatMoney,formatTotals,currencyName,type Currency,levels,skillKeys,dateKey,addDays,weekStart,endTime,billable,average,validateWorkspace,type Workspace,type Student,type Session,type Skills} from '@/lib/model';

type Lang='fa'|'en';
const LocaleContext=createContext<{now?:number,today:string,lang:Lang,t:(fa:string,en:string)=>string,n:(x:number|string)=>string,date:(s:string,opts?:Intl.DateTimeFormatOptions)=>string}>({lang:'fa',today:'2026-09-05',t:f=>f,n:String,date:s=>s});
const useL=()=>useContext(LocaleContext);
const uid=()=>crypto.randomUUID();
const labels={reviews:['نظرات شاگردها','Learner reviews'],'class-materials':['مدیریت فایل‌های آموزشی','Class materials'],'class-requests':['درخواست‌های کلاس','Class requests'],dashboard:['پیشخوان','Overview'],students:['زبان‌آموزان','Students'],schedule:['برنامه کلاس‌ها','Schedule'],finance:['شهریه و تسویه','Finance'],messages:['گفتگوها','Messages'],studio:['تنظیمات کلاس و پروفایل','Class & profile settings'],journal:['بلاگ من','My blog'],admin:['صندوق مدیر','Admin inbox']} as const;
const skillNames={listening:['شنیداری','Listening'],speaking:['گفتاری','Speaking'],reading:['خواندن','Reading'],writing:['نوشتاری','Writing']} as const;
const skillIcons={listening:Headphones,speaking:Mic,reading:BookOpen,writing:PenLine};
function Avatar({student,gender,large=false,photo}:{student?:Student,gender?:string,large?:boolean,photo?:string}){
 const safePhoto=photo&&/^\/api\/photo\?v=\d+$/.test(photo)?photo:undefined;
 return <span className={`avatar tone-${student?.tone||0} ${large?'large':''}`}><ProfileAvatar gender={student?.gender??gender} photo={safePhoto}/></span>
}
function Choice({value,onChange,options,id,label}:{value:string,onChange:(v:string)=>void,options:readonly (readonly [string,string])[],id?:string,label?:string}){const {lang}=useL();return <SearchableSelect value={value} onValueChange={onChange} dir={lang==='fa'?'rtl':'ltr'} className="select-input" id={id} label={label} options={options.map(([value,label])=>({value,label,content:isTeachingLanguage(value)?<TeachingLanguageBadge code={value} lang={lang}/>:undefined}))}/>}
function Empty({text,action}:{text:string,action?:React.ReactNode}){return <EmptyPrimitive className="empty-state" style={{gap:12}}><EmptyHeader><BookOpen/><EmptyDescription>{text}</EmptyDescription></EmptyHeader>{action&&<EmptyContent>{action}</EmptyContent>}</EmptyPrimitive>}
function SectionHead({title,sub,action}:{title:string,sub?:string,action?:React.ReactNode}){return <div className="panel-head"><div><h2>{title}</h2>{sub&&<p>{sub}</p>}</div>{action}</div>}
function Status({session}:{session:Session}){const {t}=useL();return <span className={'badge '+(session.status==='cancelled'?'gray':session.status==='scheduled'?'purple':'')}>{session.status==='held'?t('برگزار شده','Completed'):session.status==='cancelled'?t('لغو شده','Cancelled'):t('برنامه‌ریزی شده','Scheduled')}</span>}
function SidebarNav({route,w,lang,isAdmin,account,unread,requests}:{route:string,w:Workspace,lang:Lang,isAdmin:boolean,account:ReturnType<typeof localizedAccount>,unread:number,requests:number}){const {t,n}=useL();const brand=useCopyValue('site.brand',lang,'Classer');const {setOpenMobile}=useSidebar();
 const items=[['dashboard',LayoutDashboard,'/dashboard'],['schedule',CalendarDays,'/schedule'],['students',Users,'/students'],['class-requests',CalendarPlus,'/class-requests'],['class-materials',FolderOpen,'/class-materials'],['messages',MessageSquare,'/messages'],['reviews',MessageSquare,'/reviews'],['finance',Wallet,'/finance'],['studio',Settings,'/studio'],['journal',BookOpen,'/journal'],['admin',ShieldCheck,'/admin']] as const;
 const groups=[
  {label:t('آموزش','Teaching'),keys:['dashboard','schedule','students','class-requests','class-materials']},
  {label:t('ارتباط و شهریه','Messages & fees'),keys:['messages','reviews','finance']},
  {label:t('حساب و محتوا','Account & content'),keys:['studio','journal',...(isAdmin?['admin']:[])]},
 ];
 return <Sidebar side={lang==='fa'?'right':'left'}>
 <Link target="_blank" rel="noopener noreferrer" className="brand" href="/" onClick={()=>setOpenMobile(false)}><span className="brand-mark"><BookOpen size={25} strokeWidth={1.7}/></span><div><div className="brand-name" dir="auto">{brand==='Classer'?<>Class<b>er</b></>:brand}<span style={{color:'var(--primary)'}}>.</span></div><p>{t('فضای رشد و یادگیری','A SPACE FOR LEARNING')}</p></div></Link>
 <SidebarContent className="teacher-nav">
  <nav aria-label={t('منوی فضای کار معلم','Teacher workspace menu')}>
  {groups.map(({label,keys})=><SidebarGroup key={label} className="teacher-nav-group">
   <p className="teacher-nav-label">{label}</p>
   <SidebarGroupContent><SidebarMenu>
   {items.filter(([key])=>keys.includes(key)).map(([key,Icon,url])=>{
    const count=key==='class-requests'?requests:
     key==='messages'?unread:key==='students'?w.students.length:0;
    const label=t(labels[key][0],labels[key][1]);
    const countLabel=key==='class-requests'?t('درخواست در انتظار بررسی','Pending requests'):
     key==='messages'?t('شاگردان با پیام خوانده‌نشده','Students with unread messages'):t('زبان‌آموزان','Students');
    return <SidebarMenuItem key={key}><SidebarMenuButton asChild isActive={route===key} className="nav-link workspace-menu-link">
     <Link href={url} title={label} aria-current={route===key?'page':undefined} onClick={()=>setOpenMobile(false)} data-item={key}><Icon aria-hidden="true"/>
      <span className="workspace-menu-label">{label}</span>
      {(count>0||key==='students')&&<span className={'nav-count'+(key==='messages'?' unread-badge':'')} title={countLabel}
       aria-label={countLabel+' '+n(count)}>{count>999?n(999)+'+':n(count)}</span>}
     </Link>
    </SidebarMenuButton></SidebarMenuItem>;
   })}
  </SidebarMenu></SidebarGroupContent></SidebarGroup>)}
  </nav>
 </SidebarContent>
 <SidebarFooter className="p-0"><Link href="/studio?tab=account" onClick={()=>setOpenMobile(false)} className="profile-small"><Avatar gender={w.profile.gender} photo={w.profile.photo}/><div className="profile-small-copy"><strong dir="auto">{account.name}</strong><p dir="auto">{account.specialty}</p></div><Settings size={16}/></Link></SidebarFooter>
 </Sidebar>}
function Metric({label,value,unit,foot,Icon,emphasis=false}:{label:string,value:React.ReactNode,unit?:string,foot?:string,Icon:React.ElementType,emphasis?:boolean}){return <div className={'metric '+(emphasis?'emphasis':'')}><div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon/></span></div><div className="metric-number">{value}{unit&&<small>{unit}</small>}</div>{foot&&<div className="metric-bottom">{foot}</div>}</div>}
function SessionRow({s,w,onEdit,onFiles}:{s:Session,w:Workspace,onEdit:(s:Session)=>void,onFiles?:()=>void}){
 const {t,n,now,lang}=useL();
 const student=w.students.find(item=>item.id===s.studentId);
 const paused=classIsPaused(s,student);
 const review=!paused&&sessionNeedsReview(s,now??0);
 const notes=sessionNotes(s);
 const finishSelected=useRef(false);
 return <article className={'session-row session-status-'+s.status+(paused?' session-paused':review?' session-overdue':'')+(s.sourceRequestId?' session-requested':'')}>
  <div className="session-row-summary">
   <div className="session-time"><span>{n(s.time)}</span><small>{n(endTime(s))}</small></div>
   <div className="session-line" aria-hidden="true"/>
   <Avatar student={student}/>
   <div className="session-info">
    <strong dir="auto">{student?.name}</strong>
    <div className="session-row-meta">
     {student?.language&&<TeachingLanguageBadge code={student.language} lang={lang}/>}
     <span>{s.type==='online'?<Video aria-hidden="true"/>:<MapPin aria-hidden="true"/>}
      {s.type==='online'?t('کلاس آنلاین','Online class'):t('کلاس حضوری','In person')}</span>
     {student?.level&&<bdi>{student.level}</bdi>}
     <span>{n(s.duration)} {t('دقیقه','min')}</span>
    </div>
    {(s.sourceRequestId||paused)&&<div className="session-row-badges">
     {s.sourceRequestId&&<span className="request-session-badge">{t('درخواستی زبان‌آموز','Student requested')}</span>}
     {paused&&<span className="paused-badge"><Pause size={13} aria-hidden="true"/>{t('معلق','Paused')}</span>}
    </div>}
   </div>
  </div>
  {s.status==='cancelled'&&s.cancellationNote&&<div className="session-note"><FileText size={16} aria-hidden="true"/><div>
   <span className="session-note-label">{t('دلیل لغو کلاس','Cancellation reason')}</span><div className="session-note-text" dir="auto"><BlogContent content={s.cancellationNote} allowMedia={false}/></div>
  </div></div>}
  {notes.length>0&&<div className="session-note"><FileText size={16} aria-hidden="true"/><div>
   <span className="session-note-label">{t('یادداشت‌های جلسه','Class notes')} ({n(notes.length)})</span>
   <div className="session-note-text"><BlogContent content={notes[notes.length-1].text}/></div>
  </div></div>}
  <footer className="session-row-footer">
   {review&&<div className="session-review-hint"><Info size={15} aria-hidden="true"/>
    <span>{t('زمان جلسه گذشته؛ وضعیت و یادداشت را بررسی کنید.','Class ended — review status and notes.')}</span></div>}
   {s.status!=='scheduled'&&<Status session={s}/>}
   <div className="session-row-actions">
    <button type="button" className="btn session-row-details" onClick={()=>onEdit(s)}>{t('جزئیات جلسه','Class details')}<ChevronLeft size={15} aria-hidden="true"/></button>
    {student&&!paused&&onlineClassAvailable(s)&&<OnlineClassDialog key={s.id+student.id} sessionId={s.id} studentId={student.id} studentName={student.name} lang={lang}/>}
    {student&&s.status!=='cancelled'&&<LessonWork session={s.id} teacher lang={lang} online={s.type==='online'} triggerClassName="btn compact session-plan-action"/>}
    {onFiles&&<button type="button" className="btn compact session-row-files" onClick={onFiles}><FolderOpen size={15} aria-hidden="true"/>{t('فایل‌ها','Files')}</button>}
    {review&&!s.paid&&<DropdownMenu dir={lang==='fa'?'rtl':'ltr'}>
     <DropdownMenuTrigger asChild>
      <button type="button" className="btn session-row-more" aria-label={t('گزینه‌های بیشتر جلسه','More class options')} title={t('گزینه‌های بیشتر جلسه','More class options')}><Ellipsis size={19} aria-hidden="true"/></button>
     </DropdownMenuTrigger>
     <DropdownMenuContent align="end" dir={lang==='fa'?'rtl':'ltr'} className="session-actions-menu" onCloseAutoFocus={()=>{
      if(!finishSelected.current)return;
      finishSelected.current=false;
      onEdit(changeSessionStatus(s,'held'));
     }}>
      <DropdownMenuItem className="session-finish-item" onSelect={()=>{finishSelected.current=true}}>
       <CalendarCheck aria-hidden="true"/>
       <span><strong>{t('پایان جلسه','Finish lesson')}</strong><small>{t('وضعیت با ذخیرهٔ کلاس ثبت می‌شود.','Save the class to apply this change.')}</small></span>
      </DropdownMenuItem>
     </DropdownMenuContent>
    </DropdownMenu>}
   </div>
  </footer>
 </article>;
}
function WeekStrip({selected,onSelect,sessions,agenda=false}:{selected:string,onSelect:(s:string)=>void,sessions:Session[],agenda?:boolean}){
 const {date,n,t}=useL();
 const start=weekStart(selected);
 return <div className="week-strip">{Array.from({length:7},(_,index)=>{
  const day=addDays(start,index);
  const count=sessions.filter(session=>session.date===day&&session.status!=='cancelled').length;
  const dayLabel=date(day,{weekday:'long',day:'numeric',month:'long'});
  return <button type="button" key={day}
   aria-label={dayLabel+' · '+n(count)+' '+(count===1?t('کلاس','class'):t('کلاس','classes'))}
   aria-controls={agenda?'teacher-agenda-'+day:undefined} className={`day-pill ${selected===day?'selected':''} ${count?'has-class':''}`}
   onClick={()=>onSelect(day)} aria-pressed={selected===day}>
   <span>{date(day,{weekday:'short'})}</span><b>{date(day,{day:'numeric'})}</b>
   <span className="teacher-day-count" aria-hidden="true">{count?n(count):'–'}</span>
  </button>;
 })}</div>;
}
function TeacherMonth({selected,today,calendar,sessions,onNavigate,onOpen}:{
 selected:string;today:string;calendar:'persian'|'gregory';sessions:Session[];onNavigate:(day:string)=>void;onOpen:(day:string)=>void;
}){
 const {t,date,n}=useL();
 const {first,next}=calendarMonth(selected,calendar);
 const start=calendarWeekStart(first),end=addDays(calendarWeekStart(addDays(next,-1)),7);
 const counts=new Map<string,number>();
 for(const session of sessions)if(session.date>=start&&session.date<end&&session.status!=='cancelled'){
  counts.set(session.date,(counts.get(session.date)??0)+1);
 }
 return <section className="panel teacher-month">
  <div className="teacher-calendar-header"><SectionHead title={date(selected,{month:'long',year:'numeric'})}
   action={<div className="week-controls">
    <button type="button" className="icon-button" onClick={()=>onNavigate(calendarMonth(addDays(first,-1),calendar).first)} aria-label={t('ماه قبل','Previous month')}><ChevronRight/></button>
    <button type="button" className="btn compact" onClick={()=>onNavigate(today)}>{t('امروز','Today')}</button>
    <button type="button" className="icon-button" onClick={()=>onNavigate(next)} aria-label={t('ماه بعد','Next month')}><ChevronLeft/></button>
   </div>}/></div>
  <div className="panel-body"><div className="learner-calendar teacher-month-calendar" data-mode="month">
   <div className="learner-calendar-weekdays" aria-hidden="true">{Array.from({length:7},(_,i)=>addDays(start,i)).map(day=><span key={day}>{date(day,{weekday:'short'})}</span>)}</div>
   <div className="learner-calendar-grid">{calendarDays(start,end).map(day=>{
    const count=counts.get(day)??0;
    return <button type="button" key={day} data-day={day} data-outside={day<first||day>=next} aria-current={day===today?'date':undefined}
     aria-label={date(day,{weekday:'long',day:'numeric',month:'long'})+' · '+n(count)+' '+t('کلاس','classes')} onClick={()=>onOpen(day)}>
     <b>{date(day,{day:'numeric'})}</b>{count>0&&<span className="learner-day-count">{n(count)} <span>{t('کلاس','classes')}</span></span>}
    </button>;
   })}</div>
  </div></div>
 </section>;
}
function RosterTable({students,w}:{students:Student[],w:Workspace}){const {t,n,date,lang,today}=useL();return <Table className="roster-table"><TableHeader><TableRow><TableHead>{t('زبان‌آموز','Student')}</TableHead><TableHead>{t('سطح','Level')}</TableHead><TableHead>{t('میانگین مهارت','Skill average')}</TableHead><TableHead className="student-list-hide">{t('جلسه بعد','Next class')}</TableHead><TableHead><span className="sr-only">{t('پرونده','Profile')}</span></TableHead></TableRow></TableHeader><TableBody>{students.map(s=>{const next=w.sessions.filter(x=>x.studentId===s.id&&x.status==='scheduled'&&!classIsPaused(x,s)&&x.date>=today).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0];return <TableRow key={s.id}><TableCell><Link href={'/students/'+s.id} className="student-cell"><Avatar student={s}/><span><strong dir="auto">{s.name}</strong>{s.suspended?<small>{t('معلق','Paused')}</small>:s.language&&<TeachingLanguageBadge code={s.language} lang={lang}/>}</span></Link></TableCell><TableCell><span className={'badge '+(['C1','C2'].includes(s.level)?'purple':s.level==='A2'?'amber':'')}>{s.level}</span></TableCell><TableCell><div className="skill-value"><span>{n(average(s.skills))}<span className="muted"> / {n(9)}</span></span><div className="skill-track"><span style={{width:average(s.skills)/9*100+'%'}}/></div></div></TableCell><TableCell className="student-list-hide">{next?date(next.date,{month:'short',day:'numeric'})+' · '+n(next.time):'—'}</TableCell><TableCell><Link className="icon-button" href={'/students/'+s.id} aria-label={t('پرونده ','Profile of ')+s.name}><ChevronLeft/></Link></TableCell></TableRow>})}</TableBody></Table>}

export default function TeacherWorkspace(){
 const path=usePathname()||'/';const router=useRouter();const route=(path.split('/')[1]||'dashboard') as keyof typeof labels;const studentId=path.split('/')[2];
 const [classroomSettings,setClassroomSettings]=useState(defaultClassroomSettings);
 const [ownerId,setOwnerId]=useState('');const [identity,setIdentity]=useState<PortfolioIdentity|null>(null);const [isAdmin,setIsAdmin]=useState(false);const [localAccount,setLocalAccount]=useState(false);const [w,setW]=useState<Workspace>(emptyWorkspace());const [version,setVersion]=useState(0);const [loaded,setLoaded]=useState(false);const [busy,setBusy]=useState(false);const [loadError,setLoadError]=useState('');const [lang,setLang]=useBrowserPreference<Lang>('mahela-language','fa','en');const [theme,setTheme]=useBrowserPreference('mahela-theme','light','dark');const dark=theme==='dark';const now=useCurrentTime();const today=now?tehranDay(new Date(now)):'2026-09-05';const [pickedDay,setSelectedDay]=useState<string>();const selectedDay=pickedDay??today;const [search,setSearch]=useState('');const [level,setLevel]=useState('all');const [modal,setModal]=useState<{type:'student'|'session'|'assessment',student?:Student,session?:Session}|null>(null);const [resetOpen,setResetOpen]=useState(false);
 const fallback=localizedAccount(w.profile,lang);const account={name:identity?.[lang]?.name||fallback.name,specialty:identity?.[lang]?.headline||fallback.specialty};
 const t=useSiteText(lang);const brand=useCopyValue('site.brand',lang,'Classer');const n=(x:number|string)=>typeof x==='number'?new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-US',{maximumFractionDigits:2}).format(x):lang==='fa'?x.replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[+d]):x;
 const calendar=w.profile.calendar==='auto'?(lang==='fa'?'persian':'gregory'):w.profile.calendar;
 const date=(s:string,opts:Intl.DateTimeFormatOptions={day:'numeric',month:'long'})=>formatSiteDate(s,lang,{calendar,...opts});
 async function load(){try{const r=await fetch('/api/workspace',{cache:'no-store'}),j=await r.json() as {ownerId:string;data:Workspace;version:number;isAdmin:boolean;portfolioIdentity?:PortfolioIdentity|null;localAccount?:boolean;classroomSettings?:ClassroomSettings;error?:string};if(!r.ok)throw Error(j.error);setLoadError('');setClassroomSettings(j.classroomSettings??defaultClassroomSettings);setOwnerId(j.ownerId);setIdentity(j.portfolioIdentity??null);setW(j.data);setIsAdmin(j.isAdmin);setLocalAccount(!!j.localAccount);setVersion(j.version);setLoaded(true)}catch(e){setLoadError((e as Error).message)}}
 useEffect(()=>{const timer=setTimeout(load,0);return()=>clearTimeout(timer)},[]);
 useEffect(()=>{document.documentElement.lang=lang;document.documentElement.dir=lang==='fa'?'rtl':'ltr'},[lang]);
 const [filterPath,setFilterPath]=useState(path);
 if(filterPath!==path){setFilterPath(path);setSearch('');setLevel('all')}
 const searchParams=useSearchParams();
 const pageTitle=(studentId?w.students.find(s=>s.id===studentId)?.name||t('پرونده','Profile'):labels[route]?t(labels[route][0],labels[route][1]):brand)+' | '+brand;
 useEffect(()=>{document.title=pageTitle},[pageTitle]);
 async function save(next:Workspace,message?:string,requireContact=false){if(busy||!loaded)return false;setBusy(true);try{validateWorkspace(next,w);const r=await fetch('/api/workspace',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({patch:workspacePatch(w,next),version,requireContact})});const j=await r.json() as {data:Workspace;version:number;error?:string};if(!r.ok)throw Error(j.error);setW(j.data);setVersion(j.version);if(message)toast.success(message);return true}catch(e){toast.error((e as Error).message,{duration:6500});return false}finally{setBusy(false)}}
 const addStudent=()=>setModal({type:'student'});const addSession=(student?:Student)=>{if(!w.students.length){toast(t('ابتدا یک زبان‌آموز اضافه کنید.','Add a student first.'));addStudent();return}if(student?.suspended||!w.students.some(s=>!s.suspended)){toast.error(t('برای ثبت کلاس، ابتدا یک زبان‌آموز را فعال کنید.','Reactivate a student before scheduling a class.'));return}setModal({type:'session',student})};
 const [materialsSession,setMaterialsSession]=useState<Session|null>(null);
 const unread=useMessageActivity(loaded,undefined,route==='messages');
 const [scheduleView,setScheduleView]=useState<'week'|'month'>('week');
 const [scrollDay,setScrollDay]=useState<string>();
 const schedulePanel=useRef<HTMLDivElement>(null);
 const stickyWeekHeader=useRef<HTMLDivElement>(null);
 const dayNodes=useRef(new Map<string,HTMLElement>());
 const scrollBehavior=():ScrollBehavior=>window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
 function openScheduleDay(day:string){
  setSelectedDay(day);
  setScheduleView('week');
  setScrollDay(day);
 }
 useLayoutEffect(()=>{
  if(!loaded||route!=='schedule'||scheduleView!=='week')return;
  const panel=schedulePanel.current,header=stickyWeekHeader.current;
  if(!panel||!header)return;
  const measure=()=>panel.style.setProperty('--teacher-calendar-header-height',header.getBoundingClientRect().height+'px');
  measure();
  const observer=new ResizeObserver(measure);
  observer.observe(header);
  return()=>observer.disconnect();
 },[loaded,route,scheduleView]);
 useLayoutEffect(()=>{
  if(route!=='schedule'||scheduleView!=='week'||!scrollDay)return;
  const day=dayNodes.current.get(scrollDay);
  day?.focus({preventScroll:true});
  day?.scrollIntoView({block:'start',behavior:scrollBehavior()});
  const frame=requestAnimationFrame(()=>setScrollDay(undefined));
  return()=>cancelAnimationFrame(frame);
 },[route,scheduleView,scrollDay]);
 const editSession=(session:Session)=>setModal({type:'session',session,student:w.students.find(s=>s.id===session.studentId)});
 const student=w.students.find(s=>s.id===studentId);const visibleStudents=w.students.filter(s=>(s.name+' '+s.email).toLowerCase().includes(search.toLowerCase())&&(level==='all'||s.level===level));
 const rosterPage=usePagination(visibleStudents.length,search+'|'+level);
 const pageStudents=visibleStudents.slice(rosterPage.start,rosterPage.end);
 const studentsById=new Map(w.students.map(student=>[student.id,student]));
 const pausedClass=(session:Session)=>classIsPaused(session,studentsById.get(session.studentId));
 const overdue=w.sessions.filter(s=>!pausedClass(s)&&sessionNeedsReview(s,now)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 const unpaid=w.sessions.filter(s=>billable(s)&&!s.paid);const start=weekStart(today);const weekSessions=w.sessions.filter(s=>s.date>=start&&s.date<addDays(start,7)&&s.status!=='cancelled'&&!pausedClass(s));const teachingMinutes=weekSessions.reduce((total,session)=>total+session.duration,0);
 const teachingTime=n(Math.floor(teachingMinutes/60))+' '+t('ساعت','h')+' '+n(teachingMinutes%60)+' '+t('دقیقه','min');
 const activity=useTeacherClassroomActivity(loaded);
 const {updates:requestUpdates,referrals:pendingReferrals=0}=activity;
 useEffect(()=>{
  if(route!=='class-requests'||busy||activity.version===undefined||activity.version<=version)return;
  const timer=window.setTimeout(()=>void load(),0);
  return ()=>window.clearTimeout(timer);
 },[route,busy,activity,version]);
 const highlightedRequest=searchParams.get('request')??undefined;
 const [rosterDensity,setRosterDensity]=useViewDensity('roster');
 const pendingRequests=activity.count??(w.classRequests??[]).filter(item=>item.status==='pending'&&!item.hidden).length;
 const nextSession=route==='dashboard'&&now?w.sessions.filter(s=>s.status==='scheduled'&&!pausedClass(s)&&sessionEndTimestamp(s)>now).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0]:undefined;
 const previousSession=nextSession?w.sessions.filter(s=>s.studentId===nextSession.studentId&&s.status==='held'&&s.date+s.time<nextSession.date+nextSession.time).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time))[0]:undefined;
 const lastNote=previousSession&&sessionNotes(previousSession).at(-1);
 const scheduledWeekStart=weekStart(selectedDay),scheduledWeekEnd=addDays(scheduledWeekStart,7);
 const scheduledWeekMinutes=route==='schedule'?w.sessions.reduce((total,s)=>s.date>=scheduledWeekStart&&s.date<scheduledWeekEnd&&s.status!=='cancelled'&&!pausedClass(s)?total+s.duration:total,0):0;
 const heading=student?student.name:(labels[route]?t(labels[route][0],labels[route][1]):t('صفحه پیدا نشد','Page not found'));
 return <LocaleContext.Provider value={{now,today,lang,t,n,date}}><SidebarProvider style={{'--sidebar-width':'244px'} as React.CSSProperties} dir={lang==='fa'?'rtl':'ltr'}><SidebarNav route={route} w={w} lang={lang} isAdmin={isAdmin} account={account} unread={unread.threads} requests={Math.max(pendingRequests,requestUpdates.length)+pendingReferrals}/><div className="workspace teacher-workspace" data-page={route}>{busy&&<div className="loading-bar" role="status" aria-label={t('در حال ذخیره','Saving')}/>}
 <header className="topbar"><div className="crumb"><SidebarTrigger className="mobile-menu" aria-label={t('باز کردن منو','Open menu')}/><nav className="workspace-crumb-links" aria-label={t('مسیر صفحه','Breadcrumb')}>
  <Link href="/dashboard">{t('فضای کار معلم','Teacher workspace')}</Link>
  <ChevronLeft size={13} aria-hidden="true"/>
  {route==='students'&&studentId&&<><Link href="/students">{t('زبان‌آموزان','Students')}</Link><ChevronLeft size={13} aria-hidden="true"/></>}
  <strong aria-current="page">{heading}</strong>
 </nav></div><div className="top-actions"><DashboardClock lang={lang}/><button className="icon-button" onClick={event=>switchTheme(event.currentTarget,!dark,()=>setTheme(dark?'light':'dark'))} aria-label={t(dark?'حالت روشن':'حالت تیره',dark?'Light mode':'Dark mode')}>{dark?<Sun/>:<Moon/>}</button><button className="icon-button" onClick={()=>setLang(lang==='fa'?'en':'fa')} aria-label={t('تغییر زبان به انگلیسی','Switch to Persian')} style={{fontSize:'.73rem',fontWeight:650}}>{lang==='fa'?'EN':'فا'}</button><Link href="/studio?tab=account" aria-label={t('حساب کاربری','My account')}><Avatar gender={w.profile.gender} photo={w.profile.photo}/></Link></div></header>
 <main className="main-content" data-workspace-ready={loaded||undefined}>{loadError&&<DashboardNotice tone="error"
  title={t('بارگیری پیشخوان انجام نشد','Workspace could not load')} details={loadError}
  action={<button className="btn compact" onClick={load}><RefreshCw size={15}/>{t('تلاش دوباره','Retry')}</button>}/>}
 {!loaded&&!loadError?<PageSkeleton compact label={t('فضای کار شما آماده می‌شود…','Loading your workspace…')}/>:loaded&&<>
 {route==='dashboard'&&<>
 <div className="page-heading teacher-overview-heading">
  <div><h1>{t('پیشخوان معلم','Teacher overview')}</h1><p>{t('خوش آمدید، ','Welcome, ')}<bdi>{account.name}</bdi></p></div>
  <div className="actions">
   <button className="btn primary" onClick={()=>addSession()} data-action="save"><Plus/>{t('کلاس جدید','New class')}</button>
   <button className="btn" onClick={addStudent}><Users/>{t('افزودن زبان‌آموز','Add student')}</button>
  </div>
 </div>
 <section className="teacher-next-session" aria-labelledby="teacher-next-title">
  <div className="teacher-next-copy">
   <span className="teacher-next-icon"><CalendarDays aria-hidden="true"/></span>
   <div>
    <h2 id="teacher-next-title">{t('جلسهٔ بعدی','Next class')}</h2>
    {nextSession?<><strong dir="auto">{studentsById.get(nextSession.studentId)?.name||t('کلاس برنامه‌ریزی‌شده','Scheduled class')}</strong>
     <p><span>{date(nextSession.date,{weekday:'long',day:'numeric',month:'long'})}</span>
      <bdi dir="ltr">{n(nextSession.time)}–{n(endTime(nextSession))}</bdi>
      <span>{nextSession.type==='online'?t('آنلاین','Online'):t('حضوری','In person')}</span></p></>:
     <p>{t('کلاس دیگری در برنامه نیست.','No upcoming classes.')}</p>}
   </div>
  </div>
  <div className="actions">
   {nextSession&&onlineClassAvailable(nextSession)&&<TeacherJoinClass key={nextSession.id} session={nextSession.id} lang={lang}/>}
   {nextSession&&<LessonWork key={nextSession.id} session={nextSession.id} teacher lang={lang} online={nextSession.type==='online'} label={t('آماده‌سازی جلسه','Prepare lesson')} triggerClassName="btn teacher-next-details"/>}
   {nextSession&&<button type="button" className="btn teacher-next-details" onClick={()=>editSession(nextSession)}>{t('جزئیات جلسه','Class details')}</button>}
   <Link className="btn teacher-next-calendar" href="/schedule">{t('تقویم کلاس‌ها','Class calendar')}<ChevronLeft aria-hidden="true"/></Link>
  </div>
 </section>
 {lastNote&&<details className="lesson-queue"><summary>{t('آخرین یادداشت این شاگرد','Last note for this learner')}</summary><BlogContent content={lastNote.text}/></details>}
 {previousSession&&<LessonWork teacher session={previousSession.id} online={previousSession.type==='online'} lang={lang} label={t('خلاصهٔ جلسهٔ قبل','Previous class summary')}/>}
 <LessonQueue teacher lang={lang}/>
 <div className="metrics teacher-overview-metrics">
  <Metric label={t('زبان‌آموزان فعال','Active students')} value={n(w.students.filter(s=>!s.suspended).length)} Icon={Users}/>
  <Metric label={t('کلاس‌های این هفته','Classes this week')} value={n(weekSessions.length)} foot={n(weekSessions.filter(s=>s.status==='held').length)+' '+t('جلسه برگزار شده','completed')} Icon={CalendarDays}/>
  <Metric label={t('زمان آموزش این هفته','Teaching this week')} value={<span className="weekly-teaching-time">{teachingTime}</span>} Icon={Clock}/>
  <Metric label={t('شهریه تسویه‌نشده','Outstanding fees')} value={<span className="money-value">{formatTotals(unpaid,lang)}</span>} foot={n(unpaid.length)+' '+t('جلسه در انتظار تسویه','sessions awaiting settlement')} Icon={Wallet} emphasis/>
 </div>
 {(unread.messages>0||overdue.length>0||requestUpdates.length>0||(classroomSettings.requests&&pendingRequests>0)||pendingReferrals>0)&&
 <section className="teacher-activity" aria-labelledby="teacher-activity-title">
 <h2 id="teacher-activity-title">{t('نیازمند پیگیری','Needs attention')}</h2>
 {unread.messages>0&&<DashboardNotice tone="message"
  title={n(unread.messages)+' '+t('پیام خوانده‌نشده از','unread messages from')+' '+n(unread.threads)+' '+t('شاگرد','students')}
  action={<Link className="btn compact" href="/messages">{t('مشاهدهٔ گفتگوها','View conversations')}</Link>}/>}
 {overdue.length>0&&<DashboardNotice tone="warning"
  title={t('جلسه‌های نیازمند بررسی','Classes needing review')+' · '+n(overdue.length)}
  details={t('زمان این جلسه‌ها گذشته است؛ وضعیت را مشخص کنید و اگر لازم است یادداشت بگذارید.','These classes have ended. Update their status and notes if needed.')}
  action={<button className="btn compact" onClick={()=>editSession(overdue[0])}>{t('بررسی جلسه','Review class')}</button>}/>}
 <RequestUpdates updates={requestUpdates} role="teacher" lang={lang}/>
 {classroomSettings.requests&&pendingRequests>0&&!requestUpdates.length&&<DashboardNotice tone="request" title={t('درخواست‌های تک‌جلسه','Extra class requests')}
  details={n(pendingRequests)+' '+t('درخواست در انتظار بررسی','awaiting review')}
  action={<Link className="btn compact" href="/class-requests">{t('مشاهدهٔ درخواست‌ها','View requests')}</Link>}/>}
 {pendingReferrals>0&&<DashboardNotice tone="request" title={t('درخواست‌های ارجاع‌شده از مدیریت','Requests referred by admin')}
  details={n(pendingReferrals)+' '+t('درخواست در انتظار پیگیری','requests awaiting review')}
  action={<Link className="btn compact" href="/class-requests#class-referrals">{t('مشاهدهٔ ارجاع‌ها','View referrals')}</Link>}/>}
 </section>}
 <MemoBoard items={w.memos??[]} busy={busy} lang={lang} onSave={memos=>save({...w,memos},t('یادداشت‌ها ذخیره شد.','Notes saved.'))}/>
 <div className="overview-grid"><div><section className="panel"><SectionHead title={t('برنامه کلاس‌ها','Your schedule')} sub={date(selectedDay,{month:'long',year:'numeric'})} action={<div className="week-controls"><button className="icon-button" onClick={()=>setSelectedDay(addDays(selectedDay,-7))} aria-label={t('هفته قبل','Previous week')}><ChevronRight/></button><button className="btn compact" onClick={()=>setSelectedDay(today)}>{t('امروز','Today')}</button><button className="icon-button" onClick={()=>setSelectedDay(addDays(selectedDay,7))} aria-label={t('هفته بعد','Next week')}><ChevronLeft/></button></div>}/><WeekStrip selected={selectedDay} onSelect={setSelectedDay} sessions={w.sessions}/><div className="schedule-list">{w.sessions.filter(s=>s.date===selectedDay).sort((a,b)=>a.time.localeCompare(b.time)).map(s=><SessionRow key={s.id} s={s} w={w} onEdit={editSession}/>)}{!w.sessions.some(s=>s.date===selectedDay)&&<Empty text={t('برای این روز کلاسی ندارید.','No classes planned for this day.')} action={<button className="btn soft" onClick={()=>addSession()}><Plus/>{t('برنامه‌ریزی کلاس','Schedule a class')}</button>}/>}</div><div className="panel-footer"><Link className="text-link" href="/schedule">{t('مشاهده تقویم کامل','View full schedule')}<ChevronLeft/></Link></div></section>
 <section className="panel overview-students"><SectionHead title={t('زبان‌آموزان شما','Your students')} action={<Link className="text-link" href="/students">{t('مشاهده همه','View all')}<ChevronLeft/></Link>}/>{w.students.length?<RosterTable students={w.students.slice(0,4)} w={w}/>:<Empty text={t('اولین زبان‌آموزتان را اضافه کنید.','Add your first student.')} action={<button className="btn primary" onClick={addStudent} data-action="save"><Plus/>{t('افزودن زبان‌آموز','Add student')}</button>}/>}</section></div>
 <div className="stack"><section className="panel"><SectionHead title={t('ریتم آموزش شما','Your teaching rhythm')} action={<span className="badge gray">{t('این هفته','This week')}</span>}/><div className="panel-body"><div className="month-summary"><span className="month-number">{n(weekSessions.length)}</span><div><span className="small">{t('جلسه آموزشی','teaching sessions')}</span><p className="stat-subtitle">{t('توزیع کلاس‌ها در طول هفته','Your week, at a glance')}</p></div></div><div className="chart-wrap" role="img" aria-label={t('نمودار تعداد کلاس‌ها در هر روز هفته','Number of classes each day this week')}>{Array.from({length:7},(_,i)=>{const d=addDays(start,i),count=weekSessions.filter(s=>s.date===d).length,max=Math.max(1,...Array.from({length:7},(_,j)=>weekSessions.filter(s=>s.date===addDays(start,j)).length));return <div className="bar-column" key={d} title={date(d,{weekday:'long'})+': '+n(count)}><span className="small muted">{count?n(count):''}</span><div className="bar" style={{height:count/max*96+'px'}}/><small>{date(d,{weekday:'narrow'})}</small></div>})}</div><div className="chart-caption"><span><i className="chart-key"/>{t('تعداد جلسات','Sessions')}</span><Link className="text-link" href="/schedule">{t('جزئیات','Details')}<ArrowUpLeft/></Link></div></div></section>
 </div></div>
 <FeeSummary sessions={unpaid} lang={lang}/>
 {w.demo&&<DashboardNotice tone="info" title={t('داده‌های نمونه','Sample data')}
  action={<button className="btn compact" onClick={()=>setResetOpen(true)}>{t('شروع با فضای خالی','Start with an empty workspace')}</button>}/>}
 </>}
 {route==='class-materials'&&<TeacherClassMaterials workspace={w} lang={lang} onChange={load}/>}
 {route==='class-requests'&&<TeacherClassRequests workspace={w} today={today} enabled={classroomSettings.requests} lang={lang} onRefresh={load} highlightId={highlightedRequest} pendingReferrals={pendingReferrals}/>}
 {route==='students'&&!studentId&&<><PageHeading title={t('زبان‌آموزان شما','Your students')} action={<button className="btn primary" onClick={addStudent} data-action="save"><Plus/>{t('افزودن زبان‌آموز','Add student')}</button>}/><div className="filters list-sticky-tools"><div className="search-field"><SearchInput aria-label={t('جستجوی زبان‌آموز','Search students')} placeholder={t('جستجوی نام یا ایمیل…','Search name or email…')} value={search} onChange={e=>setSearch(e.target.value)}/></div><Choice label={t('فیلتر سطح','Filter by level')} value={level} onChange={setLevel} options={[["all",t('همه سطوح','All levels')],...levels.map(l=>[l,l] as const)]}/><span className="small muted">{n(visibleStudents.length)} {t('زبان‌آموز','students')}</span><ViewDensity value={rosterDensity} onChange={setRosterDensity} lang={lang}/></div>
 {rosterDensity==='list'?<section className="panel"><RosterTable students={pageStudents} w={w}/></section>:<div className="student-grid">{pageStudents.map(s=><Link className="student-card" href={'/students/'+s.id} key={s.id}><div className="student-card-top"><Avatar student={s}/><div style={{flex:1}}><h3>{s.name}</h3>{s.language&&<TeachingLanguageBadge code={s.language} lang={lang}/>}</div><span className="badge purple">{s.level}</span></div>{skillKeys.map(k=><div className="skill-progress-row" key={k}><span>{t(skillNames[k][0],skillNames[k][1])}</span><Progress value={s.skills[k]/9*100} aria-label={t(skillNames[k][0],skillNames[k][1])}/><b className="ltr">{n(s.skills[k])}</b></div>)}<div className="student-card-foot"><span className="small muted">{formatMoney(s.rate,s.currency,lang)} {t('/ جلسه','/ class')}</span><span className="text-link">{t('پرونده','Profile')}<ChevronLeft/></span></div></Link>)}</div>}<Pagination value={rosterPage} lang={lang}/>{!visibleStudents.length&&<Empty text={search||level!=='all'?t('زبان‌آموزی با این مشخصات پیدا نشد.','No students match your search.'):t('هنوز زبان‌آموزی ندارید.','No students yet.')} action={<button className="btn primary" onClick={addStudent} data-action="save"><Plus/>{t('افزودن زبان‌آموز','Add student')}</button>}/>}</>}
 {route==='students'&&studentId&&(student?<StudentDetail student={student} w={w} save={save} busy={busy} onEdit={()=>setModal({type:'student',student})} onSession={()=>addSession(student)} onAssessment={()=>setModal({type:'assessment',student})} editSession={editSession} onClassroomChange={load} availabilityEnabled={classroomSettings.availability}/>:<Empty text={t('این زبان‌آموز پیدا نشد.','Student not found.')} action={<Link className="btn" href="/students">{t('بازگشت به زبان‌آموزان','Back to students')}</Link>}/>)}
 {route==='schedule'&&<>
  <PageHeading title={t('برنامه کلاس‌ها','Class schedule')} subtitle={t('جلسه‌ها را در نمای هفتگی یا ماهانه ببینید.','See your classes by week or month.')}
   action={<div className="actions schedule-page-actions">
    <div className="learner-segments" role="group" aria-label={t('نمای تقویم معلم','Teacher calendar view')}>
     <button type="button" aria-pressed={scheduleView==='week'} onClick={()=>setScheduleView('week')}>{t('هفتگی','Week')}</button>
     <button type="button" aria-pressed={scheduleView==='month'} onClick={()=>setScheduleView('month')}>{t('ماهانه','Month')}</button>
    </div>
    <button type="button" className="btn primary schedule-new-class" onClick={()=>addSession()}><Plus/>{t('کلاس جدید','New class')}</button>
   </div>}/>
  {scheduleView==='month'?<TeacherMonth selected={selectedDay} today={today} calendar={calendar} sessions={w.sessions}
   onNavigate={setSelectedDay} onOpen={openScheduleDay}/>:
   <div ref={schedulePanel} className="panel teacher-week-panel">
    <div className="teacher-calendar-header" ref={stickyWeekHeader}>
    <SectionHead title={date(weekStart(selectedDay))+' — '+date(addDays(weekStart(selectedDay),6),{day:'numeric',month:'long',year:'numeric'})}
     action={<div className="week-controls">
      <button className="icon-button" onClick={()=>setSelectedDay(addDays(selectedDay,-7))} aria-label={t('هفته قبل','Previous week')}><ChevronRight/></button>
      <button className="btn compact" onClick={()=>setSelectedDay(today)}>{t('امروز','Today')}</button>
      <button className="icon-button" onClick={()=>setSelectedDay(addDays(selectedDay,7))} aria-label={t('هفته بعد','Next week')}><ChevronLeft/></button>
     </div>}/>
    <p className="teacher-week-total"><Clock size={15} aria-hidden="true"/>{t('زمان آموزش این هفته','Teaching time this week')}
     <bdi dir="ltr">{n(String(Math.floor(scheduledWeekMinutes/60)).padStart(2,'0')+':'+String(scheduledWeekMinutes%60).padStart(2,'0'))}</bdi>
     <span>{t('ساعت:دقیقه','hh:mm')}</span>
    </p>
    <WeekStrip selected={selectedDay} onSelect={openScheduleDay} sessions={w.sessions} agenda/>
    </div>
    {Array.from({length:7},(_,i)=>addDays(weekStart(selectedDay),i)).map(day=>{
     const sessions=w.sessions.filter(s=>s.date===day).sort((a,b)=>a.time.localeCompare(b.time));
     return <section className="agenda-day teacher-agenda-day" id={'teacher-agenda-'+day} tabIndex={-1} aria-labelledby={'teacher-agenda-heading-'+day} data-day={day} data-selected={day===selectedDay} key={day}
      ref={node=>{if(node)dayNodes.current.set(day,node);else dayNodes.current.delete(day)}}>
      <div className="teacher-agenda-day-header"><h3 id={'teacher-agenda-heading-'+day}>{date(day,{weekday:'long',day:'numeric',month:'long'})} {day===today&&<span className="badge">{t('امروز','Today')}</span>}</h3>
       {day>=today&&<button type="button" className="btn compact schedule-add-for-day" onClick={()=>{setSelectedDay(day);addSession()}}><Plus size={15}/>{t('کلاس جدید','Add class')}</button>}
      </div>
      {sessions.length?sessions.map(s=><SessionRow s={s} w={w} onEdit={editSession} onFiles={()=>setMaterialsSession(s)} key={s.id}/>):
       <p className="small muted" style={{padding:'10px 0'}}>{t('بدون کلاس برنامه‌ریزی‌شده','No classes scheduled')}</p>}
     </section>;
    })}
   </div>}
  <OpenCourseManager workspace={w} today={today} lang={lang} busy={busy} allowChanges={classroomSettings.availability} onSave={next=>save(next,t('وضعیت دوره ذخیره شد.','Course updated.'))}/>
 </>}
 {route==='finance'&&<><PageHeading title={t('شهریه و تسویه','Fees & settlements')} /><Finance w={w} save={save} busy={busy}/></>}
 {route==='messages'&&<><PageHeading title={t('گفتگوها','Conversations')} subtitle={t('پیام‌های مستقیم و خصوصی با زبان‌آموزان.','Direct private conversations with your students.')}/><Messages w={w} counts={unread.conversations??{}} onWorkspaceChange={load}/></>}
 {route==='reviews'&&<div className="teacher-reviews-page"><PageHeading title={t('نظرات شاگردها','Learner reviews')} subtitle={t('نظرهای منتشرشده را مرور کنید و به زبان‌آموزان پاسخ دهید.','Read published reviews and reply to learners.')}/><section className="panel"><div className="panel-body"><TeacherReviews lang={lang} mode="teacher"/></div></section></div>}
 {(route==='studio'||route==='journal')&&<TeacherStudio section={route==='journal'?'blog':'settings'} lang={lang} workspaceProfile={w.profile} extraClasses={<ExtraClassSettings pricing={w.extraClassPricing}
  lang={lang} busy={busy} onSave={extraClassPricing=>save({...w,extraClassPricing},t('تنظیمات تک‌جلسه ذخیره شد.','Extra class settings saved.'))}/>} onIdentity={setIdentity} account={({gender,onSaveGender})=><AccountPanel w={w} save={save} busy={busy} publicGender={gender} saveGender={onSaveGender} onReset={()=>setResetOpen(true)}/>} access={<AccountAccess localAccount={localAccount}/>}/>}
 {route==='admin'&&(isAdmin?<AdminInbox lang={lang}/>:<Empty text={t('این بخش فقط برای مدیر سایت است.','This section is for the site administrator.')}/>)}
 {!labels[route]&&<Empty text={t('صفحه مورد نظر پیدا نشد.','This page could not be found.')} action={<Link className="btn" href="/dashboard">{t('بازگشت به پیشخوان','Back to overview')}</Link>}/>}
 <footer className="dashboard-bottom"><span dir="auto">{brand} © {new Date().getFullYear()}</span><span className="icon-with-text"><ShieldCheck size={13}/>{w.demo?t('فضای نمونه · ویژه معلم','Sample workspace · Teacher view'):t('فضای شخصی معلم','Your private teaching workspace')}</span></footer></>}
 </main>

 </div>
 {materialsSession&&<Dialog open onOpenChange={open=>{if(!open)setMaterialsSession(null)}}>
  <DialogContent showCloseButton={false} className="session-material-dialog session-material-sheet" dir={lang==='fa'?'rtl':'ltr'}>
   <DialogHeader className="session-material-header">
    <span className="session-material-mark"><FolderOpen size={24} aria-hidden="true"/></span>
    <div className="session-material-heading">
     <DialogTitle>{t('فایل‌های این جلسه','Files for this class')}</DialogTitle>
     <DialogDescription className="session-material-meta">
      <span><Users size={15} aria-hidden="true"/>{studentsById.get(materialsSession.studentId)?.name}</span>
      <span><CalendarDays size={15} aria-hidden="true"/>{date(materialsSession.date)}</span>
      <span><Clock size={15} aria-hidden="true"/><bdi>{n(materialsSession.time)}</bdi></span>
     </DialogDescription>
    </div>
    <DialogClose className="session-material-close" aria-label={t('بستن','Close')}><X size={20} aria-hidden="true"/></DialogClose>
   </DialogHeader>
   <ClassroomMaterials role="teacher" student={materialsSession.studentId} sessionId={materialsSession.id} lang={lang} onChange={load}/>
  </DialogContent>
 </Dialog>}
 <Dialog open={!!modal} onOpenChange={open=>{if(!open&&!busy)setModal(null)}}><DialogContent className={'modal'+(modal?.type==='session'?' class-booking-modal':'')} dir={lang==='fa'?'rtl':'ltr'} onPointerDownOutside={e=>e.preventDefault()} onInteractOutside={e=>e.preventDefault()} onEscapeKeyDown={e=>e.preventDefault()}><DialogHeader><DialogTitle>{modal?.type==='student'?(modal.student?t('ویرایش زبان‌آموز','Edit student'):t('زبان‌آموز جدید','New student')):modal?.type==='session'?(modal.session?t('مدیریت کلاس','Manage class'):t('برنامه‌ریزی کلاس','Schedule a class')):t('ارزیابی جدید','New assessment')}</DialogTitle><DialogDescription>{modal?.type==='student'?t('اطلاعات و برنامه آموزشی زبان‌آموز را وارد کنید.','Add contact details and learning preferences.'):modal?.type==='session'?t('زمان، شیوه برگزاری و جزئیات کلاس را مشخص کنید.','Set a time, class format and session details.'):t('نمره‌های IELTS از ۰ تا ۹، با گام نیم نمره.','IELTS band scores from 0 to 9, in half-point steps.')}</DialogDescription></DialogHeader>
 {modal?.type==='student'&&<StudentForm student={modal.student} w={w} busy={busy} onCancel={()=>setModal(null)} onSave={async s=>{const next={...w,students:modal.student?w.students.map(x=>x.id===s.id?s:x):[...w.students,s]};if(await save(next,t('اطلاعات زبان‌آموز ذخیره شد.','Student saved.')))setModal(null)}}/>}
 {modal?.type==='session'&&<SessionForm key={modal.session?.id??'new:'+(modal.student?.id??'any')} ownerId={ownerId} availabilityEnabled={classroomSettings.availability} lang={lang} calendar={calendar} student={modal.student} session={modal.session} w={w} today={today} defaultDate={selectedDay>=today?selectedDay:today} busy={busy} onCancel={()=>setModal(null)} onSave={async (sessions,recurring,plan)=>{const first=sessions[0];const updates=new Map(sessions.map(s=>[s.id,s]));const next:Workspace={...w,sessions:modal.session?w.sessions.map(x=>updates.get(x.id)??x):[...w.sessions,...sessions]};
 if(plan)next.openCourses=[...(w.openCourses??[]),plan];
 if(modal.session?.seriesId&&sessions.length>1){
  const before=modal.session;
  next.openCourses=w.openCourses?.map(course=>{
   if(course.id!==before.seriesId||course.closedAt)return course;
   const template={...course.template};
   if(first.studentId!==before.studentId||first.duration!==before.duration)Object.assign(template,{studentId:first.studentId,duration:first.duration,rate:first.rate,currency:first.currency,pricing:first.pricing});
   if(first.type!==before.type)template.type=first.type;
   if(first.time!==before.time)template.time=first.time;
   if(first.date!==before.date){
    const shift=(Date.parse(first.date)-Date.parse(before.date))/86400000;
    course={...course,weekdays:course.weekdays.map(day=>((day+shift)%7+7)%7),generatedThrough:shiftDay(course.generatedThrough,shift)};
   }
   if(first.suspended!==before.suspended)template.suspended=first.suspended;
   return {...course,template};
  });
 }const saved=await save(next,recurring?t('دوره ثبت شد.','Course scheduled.'):sessions.length>1?t('تغییرات دوره ذخیره شد.','Course changes saved.'):t('کلاس ذخیره شد.','Class saved.'));if(saved){if(!modal.session)setSelectedDay(first.date);setModal(null)}return saved}} onDelete={async()=>{const saved=await save({...w,sessions:w.sessions.filter(s=>s.id!==modal.session?.id)},t('جلسه حذف شد.','Session deleted.'));if(saved)setModal(null);return saved}}/>}
 {modal?.type==='assessment'&&modal.student&&<AssessmentForm student={modal.student} busy={busy} onCancel={()=>setModal(null)} onSave={async(skills,note)=>{const s=modal.student!;if(await save({...w,students:w.students.map(x=>x.id===s.id?{...x,skills}:x),assessments:[{id:uid(),studentId:s.id,date:new Date().toISOString(),skills,note},...w.assessments]},t('ارزیابی جدید ثبت شد.','Assessment saved.')))setModal(null)}}/>}
 </DialogContent></Dialog>
 <AlertDialog open={resetOpen} onOpenChange={setResetOpen}><AlertDialogContent dir={lang==='fa'?'rtl':'ltr'}><AlertDialogHeader><AlertDialogTitle>{t('شروع با فضای خالی؟','Start with an empty workspace?')}</AlertDialogTitle><AlertDialogDescription>{t('زبان‌آموزان، جلسات، ارزیابی‌ها و پیام‌های نمونه و تغییراتی که در فضای نمونه داده‌اید حذف می‌شوند. اطلاعات پروفایل شما حفظ می‌شود.','Sample students, sessions, assessments, messages and any edits made in sample mode will be removed. Your profile is preserved.')}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t('انصراف','Cancel')}</AlertDialogCancel><HoldConfirmButton className="danger" data-action="danger" disabled={busy||!w.demo} holdLabel={t('برای بازنشانی فضای کار نگه دارید','Hold to reset workspace')} onConfirm={async()=>{if(await save({...emptyWorkspace(),profile:w.profile,extraClassPricing:w.extraClassPricing},t('فضای کاری شما آماده است.','Your workspace is ready.'))){setResetOpen(false);router.push('/students')}}}>{t('برای بازنشانی فضای کار نگه دارید','Hold to reset workspace')}</HoldConfirmButton></AlertDialogFooter></AlertDialogContent></AlertDialog>
 <Toaster position={lang==='fa'?'bottom-left':'bottom-right'} richColors dir={lang==='fa'?'rtl':'ltr'} theme={dark?'dark':'light'}/></SidebarProvider></LocaleContext.Provider>
}
function PageHeading({title,subtitle,action}:{title:string,subtitle?:string,action?:React.ReactNode}){return <div className="page-heading"><div><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>{action&&<div className="actions">{action}</div>}</div>}

function Radar({skills}:{skills:Skills}){const {t}=useL();const c=160,r=100,point=(i:number,scale:number)=>{const a=-Math.PI/2+i*Math.PI/2;return `${c+Math.cos(a)*r*scale},${c+Math.sin(a)*r*scale}`};return <svg className="radar" viewBox="0 0 320 315" role="img" aria-label={t('نمودار مهارت‌های شنیداری، گفتاری، خواندن و نوشتاری','Listening, speaking, reading and writing skill chart')}>{[.25,.5,.75,1].map(s=><polygon key={s} points={skillKeys.map((_,i)=>point(i,s)).join(' ')} fill="none" stroke="var(--border)" strokeWidth="1.2"/>)}{skillKeys.map((k,i)=><line key={k} x1={c} y1={c} x2={point(i,1).split(',')[0]} y2={point(i,1).split(',')[1]} stroke="var(--border)"/>)}<polygon points={skillKeys.map((k,i)=>point(i,skills[k]/9)).join(' ')} fill="#58a68a33" stroke="#399979" strokeWidth="2.5"/>{skillKeys.map((k,i)=><circle key={k} cx={point(i,skills[k]/9).split(',')[0]} cy={point(i,skills[k]/9).split(',')[1]} r="4" fill="#399979" stroke="var(--card)" strokeWidth="2"/>)}<text x="160" y="34" textAnchor="middle">{t(...skillNames.listening)}</text><text x="285" y="164" textAnchor="middle">{t(...skillNames.speaking)}</text><text x="160" y="289" textAnchor="middle">{t(...skillNames.reading)}</text><text x="36" y="164" textAnchor="middle">{t(...skillNames.writing)}</text></svg>}
type Save=(next:Workspace,message?:string,requireContact?:boolean)=>Promise<boolean>;
function StudentDetail({student:s,w,save,busy,onEdit,onSession,onAssessment,editSession,onClassroomChange,availabilityEnabled}:{student:Student,w:Workspace,save:Save,busy:boolean,onEdit:()=>void,onSession:()=>void,onAssessment:()=>void,editSession:(s:Session)=>void,onClassroomChange:()=>void;availabilityEnabled:boolean}){const {t,n,date,lang,today}=useL();const [tab,setTab]=useState(()=>typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('tab')==='classroom'?'classroom':'overview');const [pauseConfirm,setPauseConfirm]=useState(false);const sessions=w.sessions.filter(x=>x.studentId===s.id).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));const assessments=w.assessments.filter(x=>x.studentId===s.id).sort((a,b)=>b.date.localeCompare(a.date));const sessionsPage=usePagination(sessions.length,s.id);const skillsPage=usePagination(assessments.length,s.id);return <><Link className="text-link" href="/students" style={{marginBottom:20}}><ArrowLeft size={16}/>{t('بازگشت به زبان‌آموزان','Back to students')}</Link><section className="panel detail-profile"><Avatar student={s} large/><div className="profile-data"><h1>{s.name}</h1><div style={{display:'flex',gap:9,alignItems:'center',marginTop:6}}><span className="badge purple">{s.level}</span><span className="small muted">{t('زبان‌آموز انگلیسی','English learner')}</span></div><div className="detail-contact"><span><Mail/><bdi>{s.email}</bdi></span><span><Phone/><bdi>{n(s.phone)}</bdi></span></div></div><div className="actions"><OnlineClassDialog key={s.id} studentId={s.id} studentName={s.name} lang={lang}/><button className="btn" onClick={onEdit} data-action="info"><Pencil/>{t('ویرایش پرونده','Edit profile')}</button></div></section>
<Tabs value={tab} onValueChange={setTab} dir={lang==='fa'?'rtl':'ltr'}><TabsList className="detail-tabs">{[['overview',t('نمای کلی','Overview')],['skills',t('مهارت‌ها','Skills')],['schedule',t('برنامه کلاس‌ها','Schedule')],['finance',t('شهریه','Finance')],['messages',t('گفتگو','Messages')],['classroom',t('درخواست و فایل','Requests & files')]].map(([v,l])=><TabsTrigger value={v} key={v}>{l}</TabsTrigger>)}</TabsList>
 <TabsContent value="overview"><div className="metrics stats-three"><Metric label={t('نرخ هر جلسه','Session rate')} value={formatAmount(s.rate,s.currency,lang)} unit={currencyName(s.currency,lang)} foot={n(s.duration)+' '+t('دقیقه آموزش','minutes of teaching')} Icon={Wallet}/><Metric label={t('جلسات برگزارشده','Completed classes')} value={n(sessions.filter(x=>x.status==='held').length)} foot={t('از شروع دوره آموزشی','Since the beginning of the course')} Icon={CalendarCheck}/><Metric label={t('همراه شما از','Learning since')} value={date(s.since,{month:'short',day:'numeric'})} foot={date(s.since,{year:'numeric'})} Icon={GraduationCap}/></div><div className="skills-layout"><section className="panel"><SectionHead title={t('تصویر مهارت‌ها','Skills at a glance')} action={<button className="btn compact classroom-quick-action" onClick={onAssessment} data-action="save"><Plus size={15}/>{t('ارزیابی جدید','New assessment')}</button>}/><Radar skills={s.skills}/></section><section className="panel"><SectionHead title={t('آخرین ارزیابی','Latest assessment')} sub={assessments[0]?date(assessments[0].date):t('هنوز ارزیابی ثبت نشده','No assessment yet')}/><div className="panel-body">{skillKeys.map(k=>{const Icon=skillIcons[k];return <div className="skill-input" key={k}><span className="icon-with-text"><Icon/>{t(skillNames[k][0],skillNames[k][1])}</span><span className="ltr"><b>{n(s.skills[k])}</b><span className="muted"> / {n(9)}</span></span></div>})}{assessments[0]?.note&&<div className="notes-line" style={{marginTop:20}}><BlogContent content={assessments[0].note}/></div>}</div></section></div></TabsContent>
 <TabsContent value="skills"><div className="skills-layout"><section className="panel"><SectionHead title={t('مهارت‌های زبان','Language skills')} action={<button className="btn compact classroom-quick-action" onClick={onAssessment} data-action="save"><Plus/>{t('ارزیابی جدید','New assessment')}</button>}/><Radar skills={s.skills}/></section><section className="panel"><SectionHead title={t('سابقه ارزیابی‌ها','Assessment history')} sub={t('نمره‌های IELTS از ۹','IELTS bands, out of 9')}/><div className="panel-body">{assessments.slice(skillsPage.start,skillsPage.end).map(a=><article className="assessment-item" key={a.id}><h3 className="small">{date(a.date,{day:'numeric',month:'long',year:'numeric'})}</h3><div className="assessment-values">{skillKeys.map(k=><span className="badge gray" key={k}>{t(skillNames[k][0],skillNames[k][1])} · {n(a.skills[k])}</span>)}</div>{a.note&&<div className="notes-line"><BlogContent content={a.note}/></div>}</article>)}<Pagination value={skillsPage} lang={lang}/>{!assessments.length&&<Empty text={t('اولین ارزیابی را ثبت کنید.','Record the first assessment.')}/>}</div></section></div></TabsContent>
 <TabsContent value="schedule"><section className="panel"><SectionHead title={t('همه جلسات','All classes')} action={<button className="btn compact classroom-quick-action" onClick={onSession} disabled={s.suspended||busy} data-action="save"><Plus/>{t('کلاس جدید','New class')}</button>}/><div className="panel-body">{sessions.slice(sessionsPage.start,sessionsPage.end).map(x=><div key={x.id}><p className="small muted" style={{paddingTop:14}}>{date(x.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p><SessionRow s={x} w={w} onEdit={editSession}/></div>)}<Pagination value={sessionsPage} lang={lang}/>{!sessions.length&&<Empty text={t('هنوز کلاسی ثبت نشده است.','No classes recorded yet.')}/>}</div></section><OpenCourseManager workspace={w} today={today} studentId={s.id} lang={lang} busy={busy} allowChanges={availabilityEnabled} onSave={next=>save(next,t('وضعیت دوره ذخیره شد.','Course updated.'))}/></TabsContent>
 <TabsContent value="classroom"><ClassroomTools key={s.id} role="teacher" student={s.id} lang={lang} onChange={onClassroomChange}/></TabsContent><TabsContent value="finance"><Finance key={s.id} w={w} save={save} busy={busy} studentId={s.id}/></TabsContent><TabsContent value="messages"><Messages w={w} studentId={s.id} onWorkspaceChange={onClassroomChange}/></TabsContent></Tabs> {availabilityEnabled&&<><section className="panel student-availability classroom-danger-zone">
  <span className={'availability-icon '+(s.suspended?'paused':'')}>{s.suspended?<Pause size={20}/>:<Check size={20}/>}</span>
  <div><h2>{s.suspended?t('زبان‌آموز معلق است','Student is paused'):t('زبان‌آموز فعال است','Student is active')}</h2>
   <p>{s.suspended?t('جلسات برنامه‌ریزی‌شده در حالت تعلیق‌اند. سوابق و شهریه‌ها در پرونده موجودند.','Scheduled classes are paused. Class and payment history remain available.'):t('تعلیق، ثبت کلاس تازه و برگزاری جلسه‌های برنامه‌ریزی‌شده را متوقف می‌کند.','Pausing stops new bookings and temporarily pauses scheduled classes.')}</p>
  </div>
  <button className={'btn compact pause-action '+(s.suspended?'resume':'')} type="button" disabled={busy} onClick={()=>setPauseConfirm(true)}>
   {s.suspended?<Play size={16}/>:<Pause size={16}/>}
   {s.suspended?t('فعال‌کردن زبان‌آموز','Resume student'):t('تعلیق زبان‌آموز','Pause student')}
  </button>
 </section>
 <AlertDialog open={pauseConfirm} onOpenChange={open=>{if(!busy)setPauseConfirm(open)}}>
  <AlertDialogContent className="modal" dir={lang==='fa'?'rtl':'ltr'}>
   <AlertDialogHeader>
    <AlertDialogTitle>{s.suspended?t('زبان‌آموز فعال شود؟','Resume this student?'):t('از تعلیق این زبان‌آموز مطمئنید؟','Pause this student?')}</AlertDialogTitle>
    <AlertDialogDescription>{s.suspended?t('جلسه‌هایی که جداگانه تعلیق شده‌اند همچنان معلق می‌مانند. زمان‌های دارای تداخل باید اصلاح شوند.','Individually paused classes stay paused. Resolve any schedule conflicts first.'):t('کلاس‌های برنامه‌ریزی‌شده موقتاً متوقف می‌شوند. اطلاعات پرونده، گفتگو و شهریه‌ها قابل دسترسی می‌مانند.','Scheduled classes temporarily pause. Records, conversation and fees remain accessible.')}</AlertDialogDescription>
   </AlertDialogHeader>
   <AlertDialogFooter><AlertDialogCancel disabled={busy}>{t('انصراف','Cancel')}</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={async event=>{
    event.preventDefault();
    const saved=await save({...w,students:w.students.map(student=>student.id===s.id?{...student,suspended:s.suspended?undefined:true}:student)},
      s.suspended?t('زبان‌آموز فعال شد.','Student resumed.'):t('زبان‌آموز معلق شد.','Student paused.'));
    if(saved)setPauseConfirm(false);
   }}>{s.suspended?t('فعال‌کردن','Resume'):t('تعلیق','Pause')}</AlertDialogAction></AlertDialogFooter>
  </AlertDialogContent>
 </AlertDialog></>}</>}

function Finance({w,save,busy,studentId}:{w:Workspace,save:Save,busy:boolean,studentId?:string}){
 const {t,n,date,lang}=useL();
 const [recipientIds,setRecipientIds]=useState<string[]>([]),[studentQuery,setStudentQuery]=useState('');
 const [excluded,setExcluded]=useState<string[]>([]),[confirm,setConfirm]=useState(false);
 const roster=new Map(w.students.map(student=>[student.id,student]));
 const recipients=(studentId?[studentId]:recipientIds).filter(id=>roster.has(id));
 const sessions=w.sessions.filter(s=>!recipients.length||recipients.includes(s.studentId));
 const due=sessions.filter(s=>billable(s)&&!s.paid).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
 const pending=recipients.length?due:[];
 const paid=sessions.filter(s=>s.paid).sort((a,b)=>b.paidAt.localeCompare(a.paidAt));
 const scope=recipients.join(',');
 const pendingPage=usePagination(pending.length,scope);
 const paidPage=usePagination(paid.length,scope);
 const matches=w.students.filter(student=>student.name.toLocaleLowerCase().includes(studentQuery.trim().toLocaleLowerCase()));
 const recipientsPage=usePagination(matches.length,studentQuery);
 const chosen=pending.filter(s=>!excluded.includes(s.id));
 const amount=formatTotals(chosen,lang),total=formatTotals(due,lang);

 const itemsByStudent=new Map<string,Session[]>();
 for(const session of chosen){
  const items=itemsByStudent.get(session.studentId)??[];
  items.push(session);itemsByStudent.set(session.studentId,items);
 }
 const paymentDrafts:PaymentDraft[]=Array.from(itemsByStudent,([id,items])=>{
  const studentName=roster.get(id)?.name??'';
  const labels=items.map(s=>date(s.date)+' '+n(s.time));
  const list=labels.slice(0,50).join(lang==='fa'?'، ':', ')+(labels.length>50?' …':'');
  const total=formatTotals(items,lang);
  return {key:JSON.stringify([id,items.map(s=>s.id).sort(),total,lang]),studentId:id,studentName,total,count:items.length,
   text:paymentRequestText(lang,{student:studentName,count:n(items.length),total:total.replaceAll(" + ",lang==="fa"?" و ":" and "),sessions:list})};
 });
 function chooseRecipient(id:string,checked:boolean){
  setRecipientIds(checked?[...recipientIds,id]:recipientIds.filter(item=>item!==id));
  if(!checked)setExcluded(values=>values.filter(sessionId=>!w.sessions.some(s=>s.id===sessionId&&s.studentId===id)));
 }
 async function settle(){
  const now=new Date().toISOString(),ids=new Set(chosen.map(s=>s.id));
  if(await save({...w,sessions:w.sessions.map(s=>ids.has(s.id)?{...s,paid:true,paidAt:now}:s)},
   t('دریافت شهریه ثبت شد.','Payment recorded.')))setConfirm(false);
 }

 return <>
  {!studentId&&<section className="panel finance-student-step">
   <SectionHead title={t('انتخاب شاگرد','Select students')} action={<button type="button" className="btn compact" disabled={!w.students.length} onClick={()=>{
    setRecipientIds(recipients.length===w.students.length?[]:w.students.map(student=>student.id));setExcluded([]);
   }}>{recipients.length===w.students.length?t('برداشتن همه','Clear all'):t('انتخاب همهٔ شاگردان','Select all students')}</button>}/>
   <div className="panel-body"><label className="field"><span>{t('جست‌وجوی شاگرد','Find a student')}</span>
    <SearchInput value={studentQuery} onChange={event=>setStudentQuery(event.target.value)}/></label>
    <div className="finance-student-options">
     {matches.slice(recipientsPage.start,recipientsPage.end).map(student=><label key={student.id}>
      <input type="checkbox" checked={recipients.includes(student.id)} onChange={event=>chooseRecipient(student.id,event.target.checked)}/>{student.name}
     </label>)}
    </div><Pagination value={recipientsPage} lang={lang}/>
   </div>
  </section>}
  <section className="panel finance-pending-step">
   <SectionHead title={t('جلسات در انتظار تسویه','Awaiting settlement')} sub={t('جلسه‌های موردنظر را انتخاب کنید.','Select the sessions to include.')}/>
   {!recipients.length?<div className="panel-body"><p className="muted">{t('ابتدا یک یا چند شاگرد را انتخاب کنید.','Select one or more students first.')}</p></div>:
    pending.length?<Table className="roster-table finance-table">
     <TableHeader><TableRow><TableHead><Checkbox checked={chosen.length===pending.length}
      onCheckedChange={v=>setExcluded(v?[]:pending.map(s=>s.id))} aria-label={t('انتخاب همه جلسات','Select all sessions')}/></TableHead>
      <TableHead>{t('زبان‌آموز / جلسه','Student / class')}</TableHead><TableHead>{t('وضعیت','Status')}</TableHead><TableHead>{t('شهریه و واحد پول','Fee & currency')}</TableHead></TableRow></TableHeader>
     <TableBody>{pending.slice(pendingPage.start,pendingPage.end).map(s=>{const student=roster.get(s.studentId);return <TableRow key={s.id}>
      <TableCell><Checkbox checked={!excluded.includes(s.id)} onCheckedChange={v=>setExcluded(values=>v?values.filter(id=>id!==s.id):[...values,s.id])}
       aria-label={t('انتخاب جلسه ','Select class ')+student?.name+' '+date(s.date)}/></TableCell>
      <TableCell><div className="student-cell"><Avatar student={student}/><span><strong>{student?.name}</strong><small>{date(s.date)} · {n(s.time)}</small></span></div></TableCell>
      <TableCell><SettlementBadge paid={false} lang={lang}/></TableCell><TableCell><FeeBreakdown session={s} lang={lang}/></TableCell>
     </TableRow>})}</TableBody>
    </Table>:<Empty text={t('برای شاگردان انتخاب‌شده شهریهٔ تسویه‌نشده‌ای ثبت نشده است.','The selected students have no outstanding fees.')}/>}
   <div className="panel-body finance-selection-summary"><Pagination value={pendingPage} lang={lang}/><div className="balance-summary">
    <div><p>{n(chosen.length)} {t('جلسه انتخاب شده','sessions selected')}</p><strong>{amount}</strong></div>
   </div></div>
  </section>
  <PaymentRequests lang={lang} busy={busy} drafts={paymentDrafts} onSent={()=>toast.success(t('درخواست تسویه در گفت‌وگو ارسال شد.','Payment request sent in the conversation.'))}/>
  <section className="panel finance-record-step">
   <SectionHead title={t('ثبت دریافت شهریه','Record payment')} sub={t('این مرحله را بعد از دریافت وجه انجام دهید.','Record payment after you have received it.')}
    action={<button className="btn" type="button" disabled={!chosen.length||busy} onClick={()=>setConfirm(true)}><Check/>{t('ثبت دریافت شهریه','Record payment')}</button>}/>
  </section>
  <div className="metrics stats-three finance-totals">
   <Metric label={t('مانده قابل تسویه','Outstanding balance')} value={<span className="money-value">{total}</span>} foot={n(due.length)+' '+t('جلسه تسویه‌نشده','unpaid sessions')} Icon={Wallet} emphasis/>
   <Metric label={t('شهریه دریافت‌شده','Fees received')} value={<span className="money-value">{formatTotals(paid,lang)}</span>} foot={n(paid.length)+' '+t('جلسه تسویه‌شده','paid sessions')} Icon={CheckCheck}/>
   <Metric label={t('جلسات مشمول شهریه','Billable classes')} value={n(sessions.filter(billable).length)} foot={t('برگزارشده یا لغوشده با شهریه','Completed or charged cancellations')} Icon={CalendarCheck}/>
  </div>
 <section className="panel finance-history"><SectionHead title={t('سابقه دریافت‌ها','Payment history')} sub={t('جلسه‌های تسویه‌شده و جمع مبالغ دریافتی','Settled classes and totals')}/><div className="finance-history-body">{!!paid.length&&<FeeSummary sessions={paid} lang={lang}/>}{paid.length?<Table className="roster-table"><TableHeader><TableRow><TableHead>{t('زبان‌آموز','Student')}</TableHead><TableHead>{t('تاریخ جلسه','Class date')}</TableHead><TableHead>{t('تاریخ ثبت دریافت','Payment date')}</TableHead><TableHead>{t('وضعیت','Status')}</TableHead><TableHead>{t('مبلغ و واحد پول','Amount & currency')}</TableHead></TableRow></TableHeader><TableBody>{paid.slice(paidPage.start,paidPage.end).map(s=><TableRow key={s.id}><TableCell>{w.students.find(x=>x.id===s.studentId)?.name}</TableCell><TableCell>{date(s.date)}</TableCell><TableCell>{date(s.paidAt)}</TableCell><TableCell><SettlementBadge paid lang={lang}/></TableCell><TableCell><FeeBreakdown session={s} lang={lang}/></TableCell></TableRow>)}</TableBody></Table>:<Empty text={t('هنوز دریافتی ثبت نشده است.','No payments recorded yet.')}/>}<Pagination value={paidPage} lang={lang}/></div></section>
 <AlertDialog open={confirm} onOpenChange={setConfirm}><AlertDialogContent dir={lang==='fa'?'rtl':'ltr'}><AlertDialogHeader><AlertDialogTitle>{t('دریافت شهریه ثبت شود؟','Record this payment?')}</AlertDialogTitle><AlertDialogDescription>{t(`دریافت ${amount} برای ${n(chosen.length)} جلسه ثبت می‌شود. تنها پس از دریافت وجه تأیید کنید؛ این کار پرداخت بانکی انجام نمی‌دهد و جلسات تسویه‌شده قابل ویرایش نخواهند بود.`,`Record ${amount} for ${chosen.length} classes. Confirm only after receiving payment. This does not charge a bank account, and settled classes will be locked.`)}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t('انصراف','Cancel')}</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={e=>{e.preventDefault();settle()}}>{t('بله، دریافت شد','Yes, payment received')}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></>}

function Messages({w,studentId,counts,onWorkspaceChange}:{w:Workspace;studentId?:string;counts?:ConversationCounts;onWorkspaceChange:()=>void}){
 const {lang}=useL();
 return <TeacherMessenger counts={counts} students={w.students} initialStudentId={studentId} legacy={w.messages} lang={lang} onWorkspaceChange={onWorkspaceChange}/>;
}

function AccountPanel({w,save,busy,onReset,publicGender,saveGender}:{w:Workspace,save:Save,busy:boolean,onReset:()=>void,publicGender:NonNullable<Workspace['profile']['gender']>,saveGender:(gender:NonNullable<Workspace['profile']['gender']>)=>Promise<boolean>}){const {t}=useL();const [profile,setProfile]=useState(w.profile);const [uploading,setUploading]=useState(false);const [error,setError]=useState('');const set=(key:keyof Workspace['profile'],value:string)=>setProfile(p=>({...p,[key]:value}));
 const [gender,setGender]=useState(publicGender),[submitting,setSubmitting]=useState(false);
 const [cropFile,setCropFile]=useState<File|null>(null);
 function choosePhoto(e:React.ChangeEvent<HTMLInputElement>){
  const f=e.currentTarget.files?.[0];e.currentTarget.value='';if(!f)return;
  setError('');
  if(f.size>10*1024*1024){setError(t('حداکثر حجم عکس ۱۰ مگابایت است.','Maximum source photo size is 10 MB.'));return}
  setCropFile(f);
 }
 async function uploadPhoto(blob:Blob){
  setUploading(true);
  try{
   const r=await fetch('/api/photo',{method:'POST',headers:{'Content-Type':'image/webp'},body:blob});
   const j=await r.json() as {url:string;error?:string};
   if(!r.ok)throw Error(j.error||t('ذخیره عکس ناموفق بود.','Could not save photo.'));
   const next={...profile,photo:j.url};setProfile(next);
   if(!await save({...w,profile:next},t('عکس پروفایل ذخیره شد.','Profile photo saved.')))throw Error(t('تنظیمات ذخیره نشد. دوباره تلاش کنید.','Settings were not saved. Try again.'));
  }finally{setUploading(false)}
 }

 return <div className="settings-layout">{cropFile&&<PhotoCrop file={cropFile} t={t} onClose={()=>setCropFile(null)} onSave={uploadPhoto}/>}<section className="panel"><SectionHead title={t('عکس و اطلاعات خصوصی حساب','Photo & private account details')} sub={t('عکس و جنسیتِ انتخابی در پروفایل عمومی نمایش داده می‌شوند؛ ایمیل و تلفن خصوصی می‌مانند.','Your photo and selected gender appear on your public profile. Email and phone stay private.')}/><form className="settings-form private-account-form" onSubmit={async e=>{e.preventDefault();setError('');if(submitting)return;setSubmitting(true);try{const contact=profileContact(profile.email,profile.phone);if(!contact.valid){setError(t('ایمیل و شماره موبایل معتبر الزامی است.','A valid email and mobile number are required.'));return}const next={...profile,gender,...contact.value};if(!await save({...w,profile:next},undefined,true))return;setProfile(next);if(!await saveGender(gender)){setError(t('اطلاعات خصوصی ذخیره شد، اما ذخیرهٔ جنسیت کامل نشد؛ دوباره تلاش کنید.','Private details were saved, but the gender update did not finish. Please retry.'));return}setProfile(next);toast.success(t('تنظیمات ذخیره شد.','Settings saved.'))}finally{setSubmitting(false)}}}><fieldset className="private-account-fields" disabled={busy||uploading||submitting}><div className="account-details-columns"><div className="account-personal-column"><div className="profile-upload"><Avatar gender={profile.gender} photo={profile.photo} large/><div><label className="btn" htmlFor="photo-upload"><Upload size={17}/>{uploading?t('در حال بارگذاری…','Uploading…'):t('تغییر عکس','Upload photo')}</label><input id="photo-upload" type="file" className="sr-only" accept="image/png,image/jpeg,image/webp" disabled={uploading||busy||submitting} onChange={choosePhoto}/><p className="small muted" style={{marginTop:8}}>{t('JPG، PNG یا WEBP · حداکثر ۱۰ مگابایت','JPG, PNG or WEBP · up to 10 MB')}</p>{profile.photo&&<button className="text-link" type="button" disabled={busy||uploading||submitting} onClick={async()=>{const next={...profile,photo:''};if(await save({...w,profile:next},t('عکس از پروفایل برداشته شد.','Photo removed from profile.')))setProfile(next)}} data-action="danger">{t('حذف عکس','Remove photo')}</button>}</div></div><div className="form-grid"><Field id="profile-gender" label={t('جنسیت (نمایش عمومی اختیاری)','Gender (optional public display)')}><Choice id="profile-gender" label={t('جنسیت (نمایش عمومی اختیاری)','Gender (optional public display)')} value={gender} onChange={v=>setGender(v as NonNullable<Workspace['profile']['gender']>)} options={[[ "unspecified",t('نمایش داده نشود','Do not show')],[ "man",t('آقا','Man')],[ "woman",t('خانم','Woman')],[ "other",t('دیگر','Other')]]}/></Field><Field id="profile-email" label={t('ایمیل','Email')}><input id="profile-email" type="email" required maxLength={254} autoComplete="email" placeholder="name@example.com" dir="ltr" value={profile.email} onChange={e=>set('email',e.target.value)}/></Field><Field id="profile-phone" label={t('شماره تماس','Phone number')}><input id="profile-phone" type="tel" required autoComplete="tel" placeholder="+989121234567" dir="ltr" value={profile.phone} maxLength={30} onChange={e=>set('phone',digits(e.target.value))}/></Field></div></div><section className="account-preferences"><h3>{t('ترجیحات فضای کار','Workspace preferences')}</h3><div className="form-grid"><Field id="profile-currency" label={t('واحد پول پیش‌فرض کلاس‌ها','Default class currency')}><Choice id="profile-currency" value={profile.currency} onChange={v=>set('currency',v)} options={[["TOMAN",t('تومان','Toman')],["USD",t('دلار آمریکا','US dollar')]]}/><small>{t('برای زبان‌آموزان جدید؛ مبلغ و واحد پول سوابق تغییر نمی‌کند. نرخ عمومی را در پرتفولیو تنظیم کنید.','For new students; existing fees retain their currency. Set public pricing in your portfolio.')}</small></Field><Field id="profile-calendar" label={t('نمایش تقویم','Calendar display')}><Choice value={profile.calendar} onChange={v=>set('calendar',v)} id="profile-calendar" options={[["auto",t('خودکار بر اساس زبان','Automatic, based on language')],["persian",t('هجری شمسی','Persian (Jalali)')],["gregory",t('میلادی','Gregorian')]]}/></Field></div></section></div>{error&&<div className="form-error" role="alert">{error}</div>}<div className="form-actions"><button className="btn primary" disabled={busy||uploading||submitting} data-action="save"><Check/>{t('ذخیره تغییرات','Save changes')}</button></div></fieldset></form></section>{w.demo&&<section className="panel"><SectionHead title={t('داده‌های نمونه','Sample data')}/><div className="panel-body"><p className="small muted">{t('پس از آشنایی با امکانات، نمونه‌ها را حذف کنید و زبان‌آموزان خودتان را اضافه کنید.','When you’re ready, remove the sample records and add your own students.')}</p><button className="btn" style={{marginTop:16}} onClick={onReset}>{t('شروع با فضای خالی','Start with an empty workspace')}</button></div></section>}</div>}

function AccountAccess({localAccount}:{localAccount:boolean}){const {t,lang}=useL();return <section className="panel account-access-panel"><SectionHead title={t('دسترسی به حساب','Account access')}/><div className="panel-body"><p className="small muted">{t('دسترسی به اطلاعات این فضای شخصی فقط با ورود به حساب شما امکان‌پذیر است.','Your personal workspace is only available after signing in to your account.')}</p><div className="actions" style={{marginTop:18}}><AccountLinks local={localAccount} lang={lang} label={t('خروج از حساب','Sign out')}/></div></div></section>}

function Field({id,label,children,wide=false}:{id:string,label:string,children:React.ReactNode,wide?:boolean}){return <div className={'field '+(wide?'wide':'')}><label htmlFor={id}>{label}</label>{children}</div>}
function digits(value:string){return value.replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))}
function FormActions({busy,onCancel,disabled=false}:{busy:boolean,onCancel:()=>void,disabled?:boolean}){const {t}=useL();return <div className="form-actions"><button type="button" className="btn" onClick={onCancel} disabled={busy} data-action="neutral">{t('انصراف','Cancel')}</button><button className="btn primary" disabled={busy||disabled} data-action="save">{busy?<LoaderCircle className="animate-spin"/>:<Check/>}{busy?t('در حال ذخیره…','Saving…'):t('ذخیره','Save')}</button></div>}
function StudentForm({student,w,busy,onSave,onCancel}:{student?:Student,w:Workspace,busy:boolean,onSave:(s:Student)=>Promise<void>,onCancel:()=>void}){const {t}=useL();const [s,setS]=useState<Student>(student||{id:uid(),name:'',email:'',phone:'',level:'A1',gender:'unspecified',currency:w.profile.currency,rate:w.profile.currency==='USD'?25:250000,duration:60,since:dateKey(new Date()),skills:{listening:0,speaking:0,reading:0,writing:0},tone:w.students.length%5});const [error,setError]=useState('');const base=useRef({rate:s.rate,duration:s.duration,currency:s.currency});const set=(key:keyof Student,value:unknown)=>{if(key==='rate')base.current={rate:Number(value),duration:s.duration>=15?s.duration:base.current.duration,currency:s.currency};if(key==='duration'&&Number(value)>0){if(base.current.currency!==s.currency)base.current={rate:s.rate,duration:s.duration>=15?s.duration:base.current.duration,currency:s.currency};setS({...s,duration:Number(value),rate:proportionalFee(base.current.rate,base.current.duration,Number(value),s.currency)})}else setS({...s,[key]:value})};return <form onSubmit={async e=>{e.preventDefault();setError('');if(w.students.some(x=>x.id!==s.id&&x.email.toLowerCase()===s.email.toLowerCase())){setError(t('این ایمیل قبلاً ثبت شده است.','This email is already in use.'));return}if(!/^\+?[\d\s()-]{8,22}$/.test(s.phone)){setError(t('شماره تماس معتبر وارد کنید.','Enter a valid phone number.'));return}await onSave({...s,name:s.name.trim(),email:s.email.trim().toLowerCase()})}}><div className="form-grid"><Field id="student-name" label={t('نام و نام خانوادگی *','Full name *')} wide><input id="student-name" value={s.name} autoComplete="name" required minLength={2} maxLength={100} onChange={e=>set('name',e.target.value)} placeholder={t('مثلاً سارا احمدی','e.g. Sara Ahmadi')}/></Field><Field id="student-email" label={t('ایمیل *','Email *')}><input id="student-email" value={s.email} type="email" autoComplete="email" required maxLength={200} dir="ltr" onChange={e=>set('email',e.target.value)} placeholder="name@example.com"/></Field><Field id="student-phone" label={t('شماره تماس *','Phone number *')}><input id="student-phone" value={s.phone} dir="ltr" autoComplete="tel" required maxLength={22} onChange={e=>set('phone',digits(e.target.value))} placeholder="0912 123 4567"/></Field><Field id="student-language" label={t('زبان کلاس','Class language')}><Choice id="student-language" label={t('زبان کلاس','Class language')} value={s.language??'unset'}
 onChange={value=>set('language',value==='unset'?undefined:value as TeachingLanguage)} options={[[ 'unset',t('تعیین نشده','Not set')],...(student?.language==='en'?['en' as const,...selectableTeachingLanguages]:selectableTeachingLanguages).map(code=>[code,t(languages[code][0],languages[code][1])] as const)]}/></Field><Field id="student-level" label={t('سطح زبان','Language level')}><Choice value={s.level} onChange={v=>set('level',v)} id="student-level" options={levels.map(l=>[l,l])}/></Field><Field id="student-gender" label={t('جنسیت','Gender')}><Choice value={s.gender} onChange={v=>set('gender',v)} id="student-gender" options={[["unspecified",t('مشخص نشده','Unspecified')],["female",t('زن / دختر','Female')],["male",t('مرد / پسر','Male')]]}/></Field><Field id="student-duration" label={t('مدت هر جلسه (دقیقه)','Class duration (minutes)')}><NumberInput id="student-duration" type="number" placeholder={t('مثلاً ۶۰ دقیقه','e.g. 60 minutes')} min={15} max={300} step={1} required value={s.duration||''} onChange={e=>set('duration',Number(e.target.value))}/></Field><Field id="student-currency" label={t('واحد پول','Currency')}><Choice id="student-currency" value={s.currency} onChange={v=>setS({...s,currency:v as Currency,rate:0})} options={[["TOMAN",t('تومان','Toman')],["USD",t('دلار آمریکا','US dollar')]]}/></Field><Field id="student-rate" label={t('شهریه هر جلسه','Fee per class')}><AmountInput key={s.currency} id="student-rate" currency={s.currency} value={s.rate} required onAmountChange={v=>set('rate',Number(v))}/><small>{t('تغییر نرخ فقط برای جلسات جدید است.','Rate changes apply to new sessions only.')}</small></Field></div>{error&&<div className="form-error" role="alert">{error}</div>}<FormActions busy={busy} onCancel={onCancel}/></form>}
function AssessmentForm({student,busy,onSave,onCancel}:{student:Student,busy:boolean,onSave:(skills:Skills,note:string)=>Promise<void>,onCancel:()=>void}){const {t,lang}=useL();const [skills,setSkills]=useState(student.skills);const [note,setNote]=useState('');return <form onSubmit={async e=>{e.preventDefault();await onSave(skills,note)}}>{skillKeys.map(k=>{const Icon=skillIcons[k];return <div className="skill-input" key={k}><label className="icon-with-text" htmlFor={'score-'+k}><Icon/>{t(skillNames[k][0],skillNames[k][1])}</label><NumberInput style={{width:95}} id={'score-'+k} type="number" placeholder={t('مثلاً ۶٫۵','e.g. 6.5')} dir="ltr" min={0} max={9} step={.5} required value={skills[k]} onChange={e=>setSkills({...skills,[k]:Number(e.target.value)})}/></div>})}<div className="text-area-wrap"><Field id="assessment-note" label={t('یادداشت و هدف جلسه بعد','Feedback and next learning goal')}><RichTextEditor id="assessment-note" lang={lang} value={note} maxLength={2000} onChange={setNote} disabled={busy} compact/></Field></div><FormActions busy={busy} onCancel={onCancel}/></form>}
