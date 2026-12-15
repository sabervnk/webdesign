'use client';
import {NearestTime} from '@/components/published-times';
import {ReviewStars,TeacherReviews} from '@/components/teacher-reviews';
import {RichTextEditor} from '@/components/rich-text-editor';
import {ViewDensity,useViewDensity} from '@/components/view-density';
import {NativeImage} from '@/components/native-image';
import {useBrowserPreference} from '@/hooks/use-browser-preference';
import {AccountContactFields} from '@/components/account-contact-fields';
import {bookingSlotSchema,bookableSlot,nextBookingDate} from '@/lib/booking-request';
import {formatClockInput,pasteTime,parseTimeParts} from '@/lib/class-form';
import {BookingWeekdays} from '@/components/booking-weekdays';
import {tehranDay,proportionalFee} from '@/lib/session-policy';
import {ProfileAvatar} from '@/components/profile-avatar';
import {SearchInput} from '@/components/search-input';
import {displayDate as formatSiteDate} from '@/lib/date-display';
import {validRichWriting} from '@/lib/chat-text';
import {BlogContent} from '@/components/blog-content';
import {categoryLabel} from '@/lib/blog';
import {useSiteText,useCopyValue} from '@/components/site-copy-provider';
import React,{useState,useEffect,useMemo,createContext,useContext} from 'react';
import {PublicHeader} from '@/components/public-header';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {BookOpen,ArrowUpLeft,ArrowRight,ChevronLeft,Search,Globe,Video,MapPin,Clock,GraduationCap,MessageSquare,Check,CheckCheck,Users,Send,LoaderCircle,Languages,CalendarDays,Sparkles,UserRound,Award,SlidersHorizontal,ChevronDown,ArrowUpRight} from 'lucide-react';
import {SearchableSelect} from '@/components/searchable-select';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {Tabs,TabsList,TabsTrigger,TabsContent} from '@/components/ui/tabs';
import {Empty,EmptyHeader,EmptyDescription,EmptyContent} from '@/components/ui/empty';
import {languages,languageCodes,articleCategories,matchesTeacher,classOffers,teachingLanguages,offerFor,localizeTeacher,localizeArticle,type DisplayOffer,portfolioItems,portfolioEducation,educationLevels,type Teacher,type Article,type Catalogue} from '@/lib/catalogue';
import {formatMoney} from '@/lib/model';

import {TeachingLanguageBadge} from '@/components/teaching-language';
import {isTeachingLanguage} from '@/lib/teaching-languages';
type Lang='fa'|'en';
const Locale=createContext<{lang:Lang;t:(fa:string,en:string)=>string;n:(v:number)=>string}>({
 lang:'fa',t:fa=>fa,n:v=>String(v),
});
const useL=()=>useContext(Locale);
function Pick({value,onChange,options,label,id,disabled=false,onSearch}:{value:string,onChange:(v:string)=>void,options:(readonly [string,string])[],label:string,id?:string,disabled?:boolean,onSearch?:(values:string[]|null)=>void}){const {lang}=useL();return <SearchableSelect value={value} onValueChange={onChange} disabled={disabled} onSearch={onSearch} dir={lang==='fa'?'rtl':'ltr'} className="select-input" id={id} label={label} options={options.map(([value,label])=>({value,label,content:isTeachingLanguage(value)?<TeachingLanguageBadge code={value} lang={lang}/>:undefined}))}/>}
function Face({teacher,large=false}:{teacher:Teacher,large?:boolean}){
 return <span className={'pub-face '+(large?'large':'')}><ProfileAvatar gender={teacher.gender} photo={teacher.photo} eager={large}/></span>
}
function PublicEmpty({text,action}:{text:string,action?:React.ReactNode}){return <Empty className="pub-empty"><EmptyHeader><BookOpen/><EmptyDescription>{text}</EmptyDescription></EmptyHeader>{action&&<EmptyContent>{action}</EmptyContent>}</Empty>}
function OfferPrice({offers}:{offers:DisplayOffer[]}){
 const {lang,t}=useL();
 const prices=(['TOMAN','USD'] as const).flatMap(currency=>{
  const group=offers.filter(x=>x.currency===currency);
  return group.length?[{currency,rate:Math.min(...group.map(x=>x.rate)),range:group.some(x=>x.rate!==group[0].rate)}]:[];
 });
 if(!prices.length)return <span>{t('مدل کلاس هنوز منتشر نشده است.','Class options are not available yet.')}</span>;
 return <span className="offer-price">{prices.map(x=><span key={x.currency}>{x.range?t('از ','From '):''}{formatMoney(x.rate,x.currency,lang)}</span>)}</span>;
}
export function TeacherCard({teacher,offers=classOffers(teacher),rating}:{teacher:Teacher,offers?:DisplayOffer[],rating?:{rating:number;count:number}}){const {t,n,lang}=useL();if(teacher.directoryOnly)return <article className="teacher-tile directory-pending"><div className="teacher-tile-head"><Face teacher={teacher}/><h3><Link href={'/teachers/'+teacher.id}>{teacher.name}</Link></h3></div><span className="badge">{t('معلم ثبت‌شده','Registered teacher')}</span><p>{t('پروفایل تخصصی و نرخ کلاس‌ها در حال تکمیل است.','Teaching profile and class prices are being prepared.')}</p><Link className="btn" href={'/teachers/'+teacher.id}>{t('مشاهده معلم','View teacher')}</Link></article>;const formats=[...new Set(offers.map(offer=>offer.format))];const durations=offers.map(x=>x.duration),min=Math.min(...durations),max=Math.max(...durations);return <article className="teacher-tile"><div className="teacher-tile-head"><Face teacher={teacher}/><div><span className="pub-kicker teaching-languages">{teachingLanguages(teacher).map(code=><TeachingLanguageBadge key={code} code={code} lang={lang}/>)}</span><h3><Link translate={manualText(teacher,lang,'name')?'no':undefined} href={'/teachers/'+teacher.id}>{teacher.name}</Link></h3></div></div><p className="teacher-tagline" translate={manualText(teacher,lang,'headline')?'no':undefined}>{teacher.headline}</p>{rating&&<div className="teacher-rating-summary"><ReviewStars value={rating.rating} lang={lang}/><span>({n(rating.count)} {t('نظر','reviews')})</span></div>}<div className="teacher-facts"><span><GraduationCap/>{n(teacher.experience)} {t('سال تجربه تدریس','years teaching')}</span>{formats.length>0&&<span>{formats.includes('online')?<Video/>:<MapPin/>}{formats.length===2?t('آنلاین و حضوری','Online & in person'):formats[0]==='online'?t('آنلاین','Online'):t('حضوری','In person')}{formats.includes('in-person')&&teacher.city?' · '+teacher.city:''}</span>}</div><div className="teacher-topics" translate={manualText(teacher,lang,'specialtyItems')?'no':undefined}>{portfolioItems(teacher,'specialties').slice(0,3).map((s,i)=><span key={i}>{s.trim()}</span>)}</div><div className="teacher-price"><div><strong><OfferPrice offers={offers}/></strong><small>{durations.length>0&&t('هر جلسه','per class')}{durations.length>0&&<> · {n(min)}{min!==max?'–'+n(max):''} {t('دقیقه','min')}</>}</small></div><Link className="pub-circle-link" href={'/teachers/'+teacher.id} aria-label={t('مشاهده پرتفولیوی ','View portfolio of ')+teacher.name}><ArrowUpLeft/></Link></div></article>}
function BlogCard({article,teacher}:{article:Article,teacher?:Teacher}){const {t,n,lang}=useL();const index=Object.keys(articleCategories).indexOf(article.category);return <article className={'blog-tile blog-tone-'+index}><Link className="blog-cover" href={'/blog/'+article.id}>{article.coverImage&&<NativeImage className="blog-featured-cover" src={article.coverImage} alt={article.coverAlt??''} loading="lazy"/>}<span className="pub-kicker">{categoryLabel(article.category,lang)}</span><h3 translate={manualText(article,lang,'title')?'no':undefined}>{article.title}</h3><span className="blog-cover-bottom"><BookOpen size={22}/><ArrowUpLeft size={22}/></span></Link><div className="blog-tile-copy"><div className="blog-excerpt" translate={manualText(article,lang,'excerpt')?'no':undefined}><BlogContent content={article.excerpt}/></div><div className="blog-byline">{teacher&&<><Face teacher={teacher}/><Link translate={manualText(teacher,lang,'name')?'no':undefined} href={'/teachers/'+teacher.id}>{teacher.name}</Link></>}<span>{n((article.readingMinutes||Math.max(1,Math.ceil(article.content.split(/\s+/).length/180))))} {t('دقیقه مطالعه','min read')}</span></div></div></article>}
export default function PublicSite({view,initialCatalogue,recordId,videoUrl,demoUrl,demoRequests=false}:{view:'home'|'teachers'|'teacher'|'blog'|'article'|'contact',initialCatalogue:Catalogue,recordId?:string,videoUrl?:string,demoUrl?:string,demoRequests?:boolean}){const [lang,setLang]=useBrowserPreference<Lang>('mahela-language','fa','en');const [theme,setTheme]=useBrowserPreference('mahela-theme','light','dark');const dark=theme==='dark';const router=useRouter();const t=useSiteText(lang);const brand=useCopyValue('site.brand',lang,'Classer');const logo=useCopyValue('site.logo','fa','');const heroImage=useCopyValue('home.image',lang,'/images/learning-hero.webp');const n=(v:number)=>new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-US',{maximumFractionDigits:2}).format(v);
 useEffect(()=>{document.documentElement.lang=lang;document.documentElement.dir=lang==='fa'?'rtl':'ltr';},[lang]);
 const [discoveryFilter,setDiscoveryFilter]=useState({language:'all',format:'all'});
 const [discoveryPreview,setDiscoveryPreview]=useState<{field:'language'|'format';values:string[]}|null>(null);
 const teachers=useMemo(()=>initialCatalogue.teachers.map(p=>localizeTeacher(p,lang)),[initialCatalogue.teachers,lang]);const articles=useMemo(()=>initialCatalogue.articles.map(a=>localizeArticle(a,lang)),[initialCatalogue.articles,lang]);const teacher=teachers.find(x=>x.id===recordId);const article=articles.find(x=>x.id===recordId);const [request,setRequest]=useState<{teacher:Teacher;offer:DisplayOffer}|null>(null);const requestTeacher=request?.teacher;const [inquiryDrafts,setInquiryDrafts]=useState<Record<string,InquiryDraft>>({});
 const featuredTeachers=teachers.slice(0,3).filter(teacher=>{
  if(!discoveryPreview&&discoveryFilter.language==='all'&&discoveryFilter.format==='all')return true;
  return discoveryPreview?discoveryPreview.values.some(value=>matchesTeacher(teacher,{...discoveryFilter,[discoveryPreview.field]:value})):matchesTeacher(teacher,discoveryFilter);
 });
 return <Locale.Provider value={{lang,t,n}}><div className="public-site"><PublicHeader view={view==='teacher'?'teachers':view==='article'?'blog':view} isAdmin={initialCatalogue.isAdmin} lang={lang} setLang={setLang} dark={dark} setDark={value=>setTheme(value?'dark':'light')} t={t} brand={brand} logo={logo} demoUrl={demoUrl}/>{initialCatalogue.error&&<div className="pub-container"><div className="save-error" role="alert"><span>{initialCatalogue.error}</span><button className="btn" onClick={()=>router.refresh()}>{t('تلاش دوباره','Retry')}</button></div></div>}
 {view==='home'&&<main className="classer-home">
 <section className="home-stage">
  <div className="pub-container home-stage-inner">
   <div className="home-copy">
    <div className="home-eyebrow"><span/><bdi>{brand.toUpperCase()}</bdi><i/>{t('فضای یادگیری زبان','A SPACE TO LEARN LANGUAGES')}</div>
    <h1>{t('زبان تازه،','A new language.')}<br/><em>{t('با معلمی که به تو می‌خورد.','A teacher who fits.')}</em></h1>
    <p>{t('از مکالمهٔ روزمره تا آمادگی آزمون؛ معلم‌ها را بر اساس زبان، نوع کلاس و بودجه مقایسه کن و برای شروع درخواست بده.','From everyday conversation to exam prep, compare teachers by language, class format and budget, then request a class.')}</p>
    <div className="home-links"><Link className="home-main-link" href="/teachers">{t('دیدن معلم‌ها','Explore teachers')}<ArrowUpLeft size={19}/></Link><Link className="home-journal-link" href="/blog"><BookOpen size={17}/>{t('بلاگ معلم‌ها','Teachers’ journal')}</Link></div>
   </div>
   <figure className="home-figure">
    <NativeImage src={heroImage} alt={t('تصویر مفهومی یک معلم در فضای آموزش آنلاین','Illustration of a teacher in an online learning space')} width={1122} height={1402} fetchPriority="high"/>
    <div className="home-language-chip" dir="ltr"><Globe size={17}/> Hello · Bonjour · Hallo</div>
    <figcaption><span className="home-caption-icon"><MessageSquare size={19}/></span><div><strong>{t('همه‌چیز از یک سلام شروع می‌شود.','It all starts with hello.')}</strong><span>{t('آنلاین یا حضوری، به انتخاب تو','Online or in person, your choice')}</span></div></figcaption>
   </figure>
   <div className="home-discovery"><DiscoveryBar onFilter={setDiscoveryFilter} onPreview={setDiscoveryPreview}/></div>
  </div>
 </section>
 <section className="home-steps pub-container" aria-label={t('مراحل انتخاب معلم','How to find a teacher')}>
  <div className="home-steps-title"><span className="pub-kicker">{t('از کجا شروع کنم؟','HOW IT WORKS')}</span><h2>{t('تا کلاس اول، سه قدم.','Three steps to your first class.')}</h2></div>
  <ol className="home-step-list" role="list">{([[Search,'زبان و نوع کلاس را انتخاب کن','Choose a language and format','آنلاین یا حضوری؛ گزینه‌هایی را ببین که به برنامه‌ات می‌خورند.','See options that fit your schedule.'],[GraduationCap,'با معلم‌ها آشنا شو','Get to know the teachers','رزومه، شیوهٔ تدریس و هزینهٔ هر جلسه را مقایسه کن.','Compare experience, teaching style and class fees.'],[Send,'درخواست کلاس بده','Request a class','مدیریت سایت برای هماهنگی کلاس پیگیری می‌کند.','The site administrator follows up to coordinate your class.']] as const).map(([Icon,fa,en,faText,enText],i)=><li className="home-step" key={i}><div className="home-step-top"><span className="home-step-icon" aria-hidden="true"><Icon size={20}/></span><span className="home-step-number" aria-hidden="true">{t("۰","0")}{n(i+1)}</span></div><h3>{t(String(fa),String(en))}</h3><p>{t(String(faText),String(enText))}</p>{i<2&&<span className="home-step-connector" aria-hidden="true"><ArrowRight size={15}/></span>}</li>)}</ol>
 </section>
 <section className="pub-section pub-container"><SectionHeading kicker={t('آدم‌های پشت یادگیری','PEOPLE BEHIND THE LEARNING')} title={t('همراه بعدی مسیر تو','Your next learning partner')} text={t('با روش تدریس، تجربه و هزینه کلاس هر معلم آشنا شو.','Get to know each teacher’s approach, experience and class fees.')} action={<Link className="pub-quiet-link" href="/teachers">{t('همه معلم‌ها','All teachers')}<ArrowUpLeft/></Link>}/><div className="teacher-tiles">{featuredTeachers.map(teacher=><TeacherCard key={teacher.id} teacher={teacher}/>)}</div>{(discoveryPreview||discoveryFilter.language!=='all'||discoveryFilter.format!=='all')&&!featuredTeachers.length&&<PublicEmpty text={t('در معلم‌های معرفی‌شده موردی پیدا نشد.','No featured teachers match these choices.')}/>}</section>
 <section className="pub-journal-section"><div className="pub-container"><SectionHeading kicker={t('یادگیری، بیرون از کلاس','LEARNING BEYOND THE CLASSROOM')} title={t('از دفتر معلم‌ها','From our teachers’ notebooks')} text={t('تجربه‌ها، تمرین‌ها و نوشته‌هایی برای یک قدم جلوتر رفتن.','Ideas, exercises and stories to take your learning a little further.')} action={<Link className="pub-quiet-link" href="/blog">{t('ورق زدن بلاگ','Explore the journal')}<ArrowUpLeft/></Link>}/>{articles.length?<div className="blog-tiles">{articles.slice(0,3).map(a=><BlogCard key={a.id} article={a} teacher={teachers.find(x=>x.id===a.teacherId)}/>)}</div>:<PublicEmpty text={t('اولین نوشته‌های معلم‌ها به‌زودی اینجا منتشر می‌شود.','Our teachers’ first articles will appear here soon.')}/>}</div></section><div className="pub-container pub-contact-banner"><div><span className="pub-kicker">{t('با هم، مسیر مناسب را پیدا می‌کنیم','LET’S FIND YOUR WAY FORWARD')}</span><h2>{t('برای انتخاب معلم کمک می‌خواهی؟','Need a hand choosing a teacher?')}</h2><p>{t('از هدفت برایمان بنویس؛ مدیریت برای هماهنگی کلاس همراهت خواهد بود.','Tell us what you want to learn. Our administrator will help coordinate your class.')}</p></div><Link className="btn pub-white-btn" href="/contact">{t('ارتباط با مدیریت','Contact the administrator')}<ArrowUpLeft/></Link></div></main>}
 {view==='teachers'&&<TeacherDirectory teachers={teachers} unavailable={Boolean(initialCatalogue.error)}/>}
 {view==='teacher'&&(teacher?<main className="pub-container pub-inner-page"><Link href="/teachers" className="pub-back"><ArrowRight/>{t('بازگشت به معلم‌ها','Back to teachers')}</Link><TeacherPortfolio teacher={teacher} articles={articles.filter(a=>a.teacherId===teacher.id)} onRequest={offer=>setRequest({teacher,offer})} videoUrl={videoUrl} demoRequests={demoRequests}/></main>:<main className="pub-container"><PublicEmpty text={t('این پرتفولیو منتشر نشده یا پیدا نشد.','This portfolio is unpublished or could not be found.')} action={<Link className="btn" href="/teachers">{t('دیدن معلم‌ها','View teachers')}</Link>}/></main>)}
 {view==='blog'&&<main className="pub-container pub-inner-page"><PageIntro kicker={t('مجلهٔ زبان','Language journal')} title={t('کلمه به کلمه، جلوتر.','Word by word, a little further.')} description={t('بلاگ معلم‌ها؛ جایی برای تجربه، تمرین و کشف راه‌های تازه یادگیری.','The teachers’ journal. A space for practice, perspective and new ways to learn.')}/><Journal articles={articles} teachers={teachers}/></main>}
 {view==='article'&&(article?<ArticlePage article={article} teacher={teachers.find(t=>t.id===article.teacherId)}/>:<main className="pub-container"><PublicEmpty text={t('این مقاله منتشر نشده یا پیدا نشد.','This article is unpublished or could not be found.')} action={<Link className="btn" href="/blog">{t('بازگشت به بلاگ','Back to the journal')}</Link>}/></main>)}
 {view==='contact'&&<main className="pub-container pub-inner-page"><div className="contact-page-grid"><div className="contact-page-copy"><span className="pub-kicker">{t('شروع یک گفت‌وگو','START A CONVERSATION')}</span><h1>{t('از اینجا،','It starts')}<br/><em>{t('با هم شروع کنیم.','with a conversation.')}</em></h1><p>{t('برای انتخاب معلم، هماهنگی کلاس یا همکاری آموزشی، برای مدیریت بنویس.','For help choosing a teacher, arranging a class or starting an educational collaboration, write to our administrator.')}</p><div className="contact-path"><span><MessageSquare/></span><div><h3>{t('مستقیم به صندوق مدیریت','Straight to the admin inbox')}</h3><p>{t('پیام و اطلاعات تماس شما فقط در اختیار مدیر سایت قرار می‌گیرد.','Your message and contact details are visible only to the site administrator.')}</p></div></div><div className="contact-path"><span><Users/></span><div><h3>{t('معلمت را انتخاب کرده‌ای؟','Already found your teacher?')}</h3><p>{t('از صفحه پرتفولیوی معلم درخواست بده تا اطلاعات کلاس هم به پیام اضافه شود.','Send a request from their portfolio to include the class details.')}</p><Link href="/teachers" className="pub-quiet-link">{t('مشاهده معلم‌ها','Explore teachers')}<ChevronLeft/></Link></div></div></div><section className="contact-form-card"><h2>{t('پیامت را بنویس','Write your message')}</h2><p>{t('مدیریت از راه ارتباطی که وارد می‌کنی پاسخ خواهد داد.','The administrator can use your contact details to respond.')}</p><InquiryForm/></section></div></main>}
 <footer className="pub-footer"><div className="pub-container pub-footer-main"><div><Link className={"pub-logo"+(logo?" has-logo":"")} href="/">{logo&&<span className="brand-mark pub-mark"><NativeImage src={logo} width={42} height={42} alt=""/></span>}<span dir="auto">{brand==='Classer'?<>Class<b>er</b></>:brand}<i>.</i></span></Link><p>{t('یک فضای مشترک برای یاد دادن و یاد گرفتن.','A shared space for teaching and learning.')}</p></div><nav aria-label={t('پیوندهای پایین صفحه','Footer navigation')}><Link href="/teachers">{t('معلم‌ها','Teachers')}</Link><Link href="/blog">{t('بلاگ معلم‌ها','Teachers’ journal')}</Link><Link href="/contact">{t('ارتباط با مدیریت','Contact')}</Link><Link href="/studio">{t('پرتفولیو و بلاگ من','My portfolio & blog')}</Link>{initialCatalogue.isAdmin&&<Link href="/admin">{t('صندوق مدیریت','Admin inbox')}</Link>}</nav></div><div className="pub-container pub-footer-bottom"><span dir="ltr">© {new Date().getFullYear()} {brand}</span><a href="mailto:saber.alfa@gmail.com" className="pub-designer-credit" translate="no" style={{textAlign:'center',marginInline:'auto'}}>طراحی شده با <span className="pub-footer-heart" aria-label="عشق">❤️</span> توسط صابر</a><span>{t('با هر زبان، یک راه تازه.','A new language. A new way.')}</span></div></footer>
 <Dialog open={!!requestTeacher} onOpenChange={open=>{if(!open)setRequest(null)}}><DialogContent className="modal pub-inquiry-modal" onInteractOutside={e=>e.preventDefault()} dir={lang==='fa'?'rtl':'ltr'}><DialogHeader><DialogTitle>{t('درخواست کلاس با ','Request a class with ')+requestTeacher?.name}</DialogTitle><DialogDescription>{t('این درخواست برای هماهنگی و انتخاب معلم، به مدیریت سایت ارسال می‌شود.','This request goes to the site administrator to coordinate your class.')}</DialogDescription></DialogHeader>{requestTeacher&&<InquiryForm key={requestTeacher.id} teacher={requestTeacher} initialOffer={request?.offer} demoRequests={demoRequests} savedDraft={inquiryDrafts[requestTeacher.id]} onDraft={draft=>setInquiryDrafts(current=>({...current,[requestTeacher.id]:draft}))}/>}</DialogContent></Dialog></div></Locale.Provider>
}
function SectionHeading({kicker,title,text,action}:{kicker:string,title:string,text:string,action?:React.ReactNode}){return <div className="pub-section-head"><div><span className="pub-kicker">{kicker}</span><h2>{title}</h2><p>{text}</p></div>{action}</div>}
function PageIntro({kicker,title,description}:{kicker:string,title:string,description:string}){return <div className="pub-page-intro"><span className="pub-kicker">{kicker}</span><h1>{title}</h1><p>{description}</p></div>}
function DiscoveryBar({onFilter,onPreview}:{onFilter:(filter:{language:string;format:string})=>void;onPreview:(preview:{field:'language'|'format';values:string[]}|null)=>void}){const {t}=useL();const router=useRouter();const [language,setLanguage]=useState('all'),[format,setFormat]=useState('all');return <form className="discovery-bar" onSubmit={e=>{e.preventDefault();router.push('/teachers?'+new URLSearchParams({language,format}))}}><div className="discovery-title"><Languages/><strong>{t('چه زبانی یاد بگیریم؟','What will you learn?')}</strong></div><div className="discovery-field"><label htmlFor="hero-language">{t('زبان موردنظر','Language')}</label><Pick id="hero-language" label={t('زبان','Language')} value={language} onSearch={values=>onPreview(values?{field:'language',values}:null)} onChange={language=>{setLanguage(language);onFilter({language,format})}} options={[["all",t('همه زبان‌ها','All languages')],...languageCodes.map(k=>[k,t(languages[k][0],languages[k][1])] as const)]}/></div><div className="discovery-field"><label htmlFor="hero-format">{t('نوع کلاس','Class format')}</label><Pick id="hero-format" label={t('نوع کلاس','Class format')} value={format} onSearch={values=>onPreview(values?{field:'format',values}:null)} onChange={format=>{setFormat(format);onFilter({language,format})}} options={[["all",t('آنلاین و حضوری','Any format')],["online",t('آنلاین','Online')],["in-person",t('حضوری','In person')]]}/></div><button className="btn primary"><Search/>{t('جستجوی معلم','Find a teacher')}</button></form>}
const directoryFormats=[
 ['online','آنلاین','Online'],
 ['in-person','حضوری','In person'],
] as const;
const directoryDefaults={query:'',language:'all',format:'all',currency:'all',city:'',gender:'all',minRating:'all',minExperience:'all'};
function TeacherDirectory({teachers,unavailable}:{teachers:Teacher[];unavailable:boolean}){const {t,n,lang}=useL();const [filters,setFilters]=useState(directoryDefaults),[sort,setSort]=useState('recent');
 const [advanced,setAdvanced]=useState(false);
 const [density,setDensity]=useViewDensity('teacher-directory');
 const [ratings,setRatings]=useState<Record<string,{rating:number;count:number}>>({});
 const [ratingStatus,setRatingStatus]=useState<"loading"|"ready"|"error">("loading"),[ratingAttempt,retryRatings]=useState(0);
 useEffect(()=>{if(!teachers.length)return;
  const ctrl=new AbortController();
  void fetch('/api/teacher-reviews?ratings=1',{signal:ctrl.signal}).then(async response=>{
   if(!response.ok)throw Error();
   const result=await response.json() as {ratings:{id:string;rating:number;count:number}[]};
   if(!ctrl.signal.aborted){setRatings(Object.fromEntries(result.ratings.map(row=>[row.id,row])));setRatingStatus("ready");}
  }).catch(()=>{if(!ctrl.signal.aborted)setRatingStatus("error");});
  return ()=>ctrl.abort();
 },[ratingAttempt,teachers.length]);
 useEffect(()=>{
 const read=()=>{
  const url=new URL(window.location.href);
  const p=url.searchParams;
  if(p.has('maxPrice')){
   p.delete('maxPrice');
   window.history.replaceState(window.history.state,'',url);
  }
  const choice=(key:string,values:readonly string[],fallback:string)=>{const value=p.get(key);return value&&values.includes(value)?value:fallback};
  const format=choice('format',directoryFormats.map(([value])=>value),'all'),currency=choice('currency',['USD','TOMAN'],'all');
  setFilters({language:choice('language',languageCodes,'all'),format,currency,city:format==='in-person'?p.get('city')??'':'',query:p.get('query')??'',gender:choice('gender',['woman','man','other'],'all'),minRating:choice('minRating',['3','4','4.5'],'all'),minExperience:choice('minExperience',['2','5','10'],'all')});
  if(['gender','minRating','minExperience','currency'].some(key=>p.has(key)&&p.get(key)!=='all'))setAdvanced(true);
  setSort(choice('sort',['rating','experience','gender-woman','gender-man',...(currency==='all'?[]:['price'])],'recent'));
 };
 read();window.addEventListener('popstate',read);return ()=>window.removeEventListener('popstate',read);
},[]);const update=(next:typeof directoryDefaults,order=sort,typing=false)=>{
 setFilters(next);setSort(order);
 const url=new URL(window.location.href);
 for(const [key,value] of Object.entries(next))if(value===directoryDefaults[key as keyof typeof directoryDefaults])url.searchParams.delete(key);else url.searchParams.set(key,value);
 if(order==='recent')url.searchParams.delete('sort');else url.searchParams.set('sort',order);
 if(url.href!==window.location.href){if(typing)window.history.replaceState(window.history.state,'',url);else window.history.pushState(window.history.state,'',url);}
};const set=(key:keyof typeof directoryDefaults,value:string)=>update({...filters,[key]:value,...(key==='format'&&value!=='in-person'?{city:''}:{})},sort,['city','query'].includes(key));
 const useRatings=teachers.length>0&&(filters.minRating!=="all"||sort==="rating");
 const results=teachers.filter(teacher=>matchesTeacher(teacher,filters)&&
  (filters.gender==="all"||teacher.gender===filters.gender)&&
  (filters.minExperience==="all"||teacher.experience>=Number(filters.minExperience))&&
  (filters.minRating==="all"||ratingStatus!=="ready"||(ratings[teacher.id]?.rating??-1)>=Number(filters.minRating)));
 if(sort==="rating")results.sort((a,b)=>(ratings[b.id]?.rating??-1)-(ratings[a.id]?.rating??-1)||(ratings[b.id]?.count??0)-(ratings[a.id]?.count??0));
 if(sort==="experience")results.sort((a,b)=>b.experience-a.experience);
 if(sort==="recent")results.sort((a,b)=>(b.updatedAt??"").localeCompare(a.updatedAt??""));
 if(sort==="gender-woman"||sort==="gender-man"){const gender=sort==="gender-woman"?"woman":"man";results.sort((a,b)=>Number(b.gender===gender)-Number(a.gender===gender));}
 const offersByTeacher=new Map(results.map(teacher=>[teacher.id,classOffers(teacher,filters)]));
 if(sort==='price'&&filters.currency!=='all'){
  const lowest=(teacher:Teacher)=>Math.min(...(offersByTeacher.get(teacher.id)??[]).map(offer=>offer.rate));
  results.sort((a,b)=>lowest(a)-lowest(b));
 }
 const reset=()=>update(directoryDefaults,'recent');
 const changed=(Object.keys(directoryDefaults) as (keyof typeof directoryDefaults)[]).some(key=>filters[key]!==directoryDefaults[key]);
 const extraCount=[filters.gender,filters.minExperience,filters.minRating,filters.currency].filter(value=>value!=='all').length;
 const ratingUnavailable=useRatings&&ratingStatus!=='ready';
 const field=(title:string,control:React.ReactNode)=><div className="directory-filter-field"><span>{title}</span>{control}</div>;
 const all=t("همه","Any");
 const language=t("زبان","Language"),format=t("نوع کلاس","Class format"),currency=t("واحد قیمت","Currency"),gender=t("جنسیت معلم","Teacher gender"),experience=t("حداقل سابقه","Minimum experience"),rating=t("حداقل امتیاز","Minimum rating"),order=t("مرتب‌سازی","Sort teachers");
 const formatOptions=directoryFormats.map(([value,fa,en])=>[value,t(fa,en)] as const);
 return <main className="pub-container teacher-directory">
  <header className="directory-hero">
   <div className="directory-hero-copy">
    <h1>{t('معلم زبان خودت را پیدا کن','Find your language teacher')}</h1>
    <p>{t('زبان، تجربه و هزینهٔ هر جلسه را مقایسه کن و با معلم بعدی‌ات آشنا شو.','Compare languages, experience and class fees. Meet your next teacher.')}</p>
   </div>
   <div className="directory-hero-art" aria-hidden="true"><Languages/><MessageSquare/></div>
   <label className="directory-search">
    <span className="sr-only">{t('جست‌وجوی معلم','Search teachers')}</span>
    <SearchInput value={filters.query} onChange={e=>set('query',e.target.value)} placeholder={t('نام یا تخصص معلم…','Teacher name or specialty…')}/>
   </label>
  </header>
  <section className="directory-filters" aria-label={t('فیلترهای جست‌وجو','Search filters')}>
   <div className="directory-primary-filters">
    {field(language,<Pick label={language} value={filters.language} onChange={v=>set("language",v)} options={[["all",all],...languageCodes.map(k=>[k,t(languages[k][0],languages[k][1])] as const)]}/>)}
    {field(format,formatOptions.length>2
     ?<Pick label={format} value={filters.format} onChange={v=>set('format',v)} options={[["all",all],...formatOptions]}/>
     :<div className="directory-format-options" role="group" aria-label={format}>
      {formatOptions.map(([value,label])=><button type="button" key={value} aria-pressed={filters.format===value}
       onClick={()=>set('format',filters.format===value?'all':value)}>
       <span aria-hidden="true"/>{label}
      </button>)}
     </div>)}
    {filters.format==="in-person"&&field(t("شهر","City"),<SearchInput value={filters.city} onChange={e=>set("city",e.target.value)} placeholder={t("نام شهر…","City…")} aria-label={t("شهر کلاس حضوری","Class city")}/>)}
    <button type="button" className="directory-advanced-toggle" aria-expanded={advanced} aria-controls="teacher-advanced-filters" onClick={()=>setAdvanced(!advanced)}>
     <SlidersHorizontal aria-hidden="true"/>{t('فیلترهای بیشتر','More filters')}{extraCount>0&&<bdi>{n(extraCount)}</bdi>}<ChevronDown className="directory-filter-chevron" aria-hidden="true"/>
    </button>
   </div>
   <div className="directory-advanced-filters" id="teacher-advanced-filters" hidden={!advanced}>
    {field(gender,<Pick label={gender} value={filters.gender} onChange={v=>set("gender",v)} options={[["all",all],["woman",t("خانم","Women")],["man",t("آقا","Men")],["other",t("سایر","Other")]]}/>)}
    {field(experience,<Pick label={experience} value={filters.minExperience} onChange={v=>set("minExperience",v)} options={[["all",all],...["2","5","10"].map(v=>[v,n(Number(v))+" "+t("سال و بیشتر","years or more")] as const)]}/>)}
    {field(rating,<Pick label={rating} value={filters.minRating} onChange={v=>set("minRating",v)} options={[["all",all],...["3","4","4.5"].map(v=>[v,new Intl.NumberFormat(lang).format(Number(v))+" "+t("و بالاتر","and above")] as const)]}/>)}
    {field(currency,<Pick label={currency} value={filters.currency} onChange={v=>update({...filters,currency:v},v==="all"&&sort==="price"?"recent":sort)} options={[["all",all],["TOMAN",t("تومان","Toman")],["USD",t("دلار آمریکا","US dollar")]]}/>)}

   </div>
  </section>
  <section className="directory-results" aria-labelledby="teacher-results-heading">
   <div className="directory-toolbar">
    <div className="directory-results-title">
     <h2 id="teacher-results-heading">{t('معلم‌ها','Teachers')}</h2>
     {(!ratingUnavailable&&!unavailable)&&<span role="status">{n(results.length)} {t('نتیجه',results.length===1?'result':'results')}</span>}
     {changed&&<button type="button" className="pub-quiet-link" onClick={reset}>{t('پاک کردن فیلترها','Clear filters')}</button>}
    </div>
    <div className="directory-display">
   <Pick label={order} value={sort} onChange={v=>update(filters,v)} options={[["recent",t("جدیدترین پروفایل‌ها","Recently updated")],["rating",t("بیشترین امتیاز","Highest rating")],["experience",t("بیشترین سابقه","Most experience")],["gender-woman",t("اول معلم‌های خانم","Women first")],["gender-man",t("اول معلم‌های آقا","Men first")],...(filters.currency!=="all"?[["price",t("کمترین هزینه","Lowest price")] as const]:[])]}/>
     <ViewDensity value={density} onChange={setDensity} lang={lang}/>
    </div>
   </div>
   {useRatings&&ratingStatus==="loading"&&<p className="directory-notice" role="status">{t('در حال دریافت امتیازها…','Loading ratings…')}</p>}
   {useRatings&&ratingStatus==="error"&&<div className="directory-notice" role="status">
    {t('امتیازها بارگیری نشدند. معلم‌ها بدون فیلتر امتیاز نمایش داده می‌شوند.','Ratings could not load. The results are shown without the rating filter.')}
    <button type="button" className="pub-quiet-link" onClick={()=>{setRatingStatus('loading');retryRatings(v=>v+1);}}>{t('تلاش دوباره','Try again')}</button>
   </div>}
   {!unavailable&&results.length>0&&<div className={'directory-cards'+(density==='list'?' is-list':'')}>
    {results.map(teacher=><DirectoryCard key={teacher.id} teacher={teacher} offers={offersByTeacher.get(teacher.id)??[]} rating={ratings[teacher.id]}/>)}
   </div>}
   {!unavailable&&!results.length&&<div className="directory-empty">
    <span aria-hidden="true"><Search/></span>
    <h3>{changed?t('معلمی با این فیلترها پیدا نشد','No teachers match your filters'):t('هنوز معلمی برای نمایش وجود ندارد','No teachers to show yet')}</h3>
    <p>{changed?t('عبارت جست‌وجو را کوتاه‌تر کن یا فیلترها را تغییر بده.','Try a shorter search or adjust your filters.'):t('برای پیدا کردن کلاس می‌توانی از مدیریت کمک بگیری.','Contact us for help finding a class.')}</p>
    {changed?<button type="button" className="btn primary" onClick={reset}>{t('پاک کردن فیلترها','Clear filters')}</button>:<Link className="btn" href="/contact">{t('ارتباط با مدیریت','Contact us')}</Link>}
   </div>}
  </section>
 </main>;
}

function DirectoryCard({teacher,offers,rating}:{teacher:Teacher;offers:DisplayOffer[];rating?:{rating:number;count:number}}){
 const {t,n,lang}=useL();
 const link='/teachers/'+teacher.id;
 const formats=new Set(offers.map(offer=>offer.format));
 const prices=(['TOMAN','USD'] as const).flatMap(currency=>{
  const available=offers.filter(offer=>offer.currency===currency);
  if(!available.length)return [];
  const rate=Math.min(...available.map(offer=>offer.rate));
  const durations=[...new Set(available.filter(offer=>offer.rate===rate).map(offer=>offer.duration))].sort((a,b)=>a-b);
  return [{currency,rate,durations,startsAt:available.some(offer=>offer.rate>rate)}];
 });
 const topics=portfolioItems(teacher,'specialties').slice(0,3);
 const Arrow=lang==='fa'?ArrowUpLeft:ArrowUpRight;
 return <article className="directory-card">
  <div className="directory-card-body">
   <header className="directory-card-header">
    <Face teacher={teacher}/>
    <div>
     <h3 dir="auto" translate={manualText(teacher,lang,'name')?'no':undefined}>{teacher.name}</h3>
     {teacher.directoryOnly?<span className="directory-profile-status">{t('پروفایل در حال تکمیل','Profile in progress')}</span>:<div className="teaching-languages">{teachingLanguages(teacher).map(code=><TeachingLanguageBadge key={code} code={code} lang={lang}/>)}</div>}
    </div>
   </header>
   {teacher.directoryOnly?<p className="directory-card-description">{t('معرفی و نرخ کلاس‌ها هنوز منتشر نشده‌اند.','Teaching details and class fees have yet to be published.')}</p>:<>
    {teacher.headline&&<p className="directory-card-description" dir="auto" translate={manualText(teacher,lang,'headline')?'no':undefined}>{teacher.headline}</p>}
    <ul className="directory-card-facts" role="list">
     <li><GraduationCap aria-hidden="true"/>{n(teacher.experience)} {t('سال تجربه','years of experience')}</li>
     {formats.has('online')&&<li><Video aria-hidden="true"/>{t('آنلاین','Online')}</li>}
     {formats.has('in-person')&&<li><MapPin aria-hidden="true"/>{t('حضوری','In person')}{teacher.city&&<> · <bdi>{teacher.city}</bdi></>}</li>}
    </ul>
    {rating&&<div className="teacher-rating-summary"><ReviewStars value={rating.rating} lang={lang}/><span>({n(rating.count)} {t('نظر','reviews')})</span></div>}
    {topics.length>0&&<ul className="directory-card-topics" role="list" translate={manualText(teacher,lang,'specialtyItems')?'no':undefined}>{topics.map((topic,index)=><li dir="auto" key={index}>{topic}</li>)}</ul>}
   </>}
  </div>
  <footer className="directory-card-footer">
   <div className="directory-card-price">
    {prices.length?prices.map(price=><div key={price.currency}>
     <strong>{price.startsAt?t('از ','From '):''}{formatMoney(price.rate,price.currency,lang)}</strong>
     <span>{t('هر جلسه','Per class')} · {price.durations.map(n).join(t('، ', ', '))} {t('دقیقه','min')}</span>
    </div>):<span>{t('نرخ جلسه منتشر نشده','Class fee unpublished')}</span>}
   </div>
   <Link className="directory-profile-link" href={link} prefetch={false} aria-label={t('مشاهدهٔ پروفایل ','View profile of ')+teacher.name}>{t('مشاهدهٔ پروفایل','View profile')}<Arrow aria-hidden="true"/></Link>
  </footer>
 </article>;
}

function TeacherPortfolio({teacher:p,articles,onRequest,videoUrl,demoRequests}:{teacher:Teacher,articles:Article[],onRequest:(offer:DisplayOffer)=>void,videoUrl?:string,demoRequests:boolean}){const {t,n,lang}=useL();if(p.directoryOnly)return <div className="directory-pending-detail"><PageIntro kicker={t('معلم ثبت‌شده','Registered teacher')} title={p.name} description={t('پروفایل تخصصی این معلم در حال تکمیل است؛ پس از انتشار، نوع کلاس و نرخ‌ها اینجا نمایش داده می‌شوند.','This teacher’s profile is being prepared. Class options and prices will appear once published.')}/><Link className="btn" href="/teachers">{t('همه معلم‌ها','All teachers')}</Link></div>;const activeOffers=classOffers(p),formats=[...new Set(activeOffers.map(offer=>offer.format))];const education=portfolioEducation(p),certificates=portfolioItems(p,'certificates'),specialties=portfolioItems(p,'specialties');const hasResume=!!(education.level||education.field||certificates.length);return <div className="portfolio-layout teacher-portfolio-redesign"><section className="portfolio-heading"><Face teacher={p} large/><div><span className="pub-kicker teaching-languages">{teachingLanguages(p).map(code=><TeachingLanguageBadge key={code} code={code} lang={lang}/>)}</span><h1 translate={manualText(p,lang,'name')?'no':undefined}>{p.name}</h1><p translate={manualText(p,lang,'headline')?'no':undefined}>{p.headline}</p><div className="portfolio-meta">{p.gender&&p.gender!=='unspecified'&&<span>{p.gender==='man'?t('آقا','Man'):p.gender==='woman'?t('خانم','Woman'):t('دیگر','Other')}</span>}<span><GraduationCap/>{n(p.experience)} {t('سال تجربه','years of experience')}</span>{p.city&&<span translate={manualText(p,lang,'city')?'no':undefined}><MapPin/>{p.city}</span>}</div></div></section><div className="portfolio-main-column"><Tabs defaultValue="about" dir={lang==='fa'?'rtl':'ltr'}><TabsList className="portfolio-tabs"><TabsTrigger value="about"><UserRound size={16} aria-hidden="true"/><span>{t('درباره معلم','About the teacher')}</span></TabsTrigger><TabsTrigger value="articles"><BookOpen size={16} aria-hidden="true"/><span>{t('بلاگ معلم','Teacher’s blog')}</span><bdi className="portfolio-tab-count">{n(articles.length)}</bdi></TabsTrigger></TabsList><TabsContent value="about">{videoUrl&&<section className="portfolio-video" aria-labelledby="portfolio-video-heading"><header><div className="portfolio-video-icon"><Video size={22}/></div><div><span>{t('از زبان خود معلم','IN THE TEACHER’S OWN WORDS')}</span><h2 id="portfolio-video-heading">{t('ویدئوی معرفی','Introduction video')}</h2></div></header><div className="portfolio-video-frame"><video src={videoUrl} controls playsInline preload="metadata" aria-labelledby="portfolio-video-heading"/></div></section>}<section className="portfolio-section"><h2><UserRound size={19} aria-hidden="true"/>{t('آشنایی با من','A little about me')}</h2><div className="prose-copy" translate={manualText(p,lang,'bio')?'no':undefined}><BlogContent content={p.bio}/></div></section><section className="portfolio-section"><h2><Sparkles size={19} aria-hidden="true"/>{t('در کلاس‌های من','In my classes')}</h2>{specialties.length>0&&<ul className="teacher-topics portfolio-topics">{specialties.map((x,i)=><li key={i}><span dir="auto" translate={manualText(p,lang,'specialtyItems')?'no':undefined}>{x}</span></li>)}</ul>}<div className="portfolio-format-grid">{formats.map(f=><div key={f}>{f==='online'?<Video/>:<MapPin/>}<h3>{f==='online'?t('کلاس آنلاین','Online classes'):t('کلاس حضوری','In-person classes')}</h3><p>{f==='online'?t('از هرجا که راحت‌تری، یاد بگیر.','Learn from wherever you feel comfortable.'):p.city}</p></div>)}</div></section>{hasResume&&<>{(education.level||education.field)&&<section className="portfolio-section"><h2><GraduationCap size={19} aria-hidden="true"/>{t('تحصیلات','Education')}</h2><dl className="portfolio-education">{education.level&&<div><dt>{t('مدرک','Qualification')}</dt><dd>{t(educationLevels[education.level][0],educationLevels[education.level][1])}</dd></div>}{education.field&&<div><dt>{t('رشتهٔ تحصیلی','Field of study')}</dt><dd dir="auto" translate={manualText(p,lang,'educationField')?'no':undefined}>{education.field}</dd></div>}</dl></section>}{certificates.length>0&&<section className="portfolio-section"><h2><Award size={19} aria-hidden="true"/>{t('گواهی‌ها و دستاوردها','Certificates & achievements')}</h2><ul className="portfolio-certificates" translate={manualText(p,lang,'certificateItems')?'no':undefined}>{certificates.map((x,i)=><li key={i}><Check size={16} aria-hidden="true"/><span dir="auto">{x}</span></li>)}</ul></section>}</>}</TabsContent><TabsContent value="articles"><section className="portfolio-section"><h2><BookOpen size={19} aria-hidden="true"/>{t('از دفتر من','From my notebook')}</h2>{articles.length?<div className="blog-tiles teacher-blog-grid">{articles.map(a=><BlogCard key={a.id} article={a} teacher={p}/>)}</div>:<PublicEmpty text={t('اولین نوشته این معلم به‌زودی منتشر می‌شود.','This teacher’s first article will appear here soon.')}/>}</section></TabsContent></Tabs><TeacherReviews lang={lang} mode="public" teacherId={p.id}/></div><PortfolioBooking teacher={p} offers={activeOffers} onRequest={onRequest} demoRequests={demoRequests}/></div>}

function PortfolioBooking({teacher,offers,onRequest,demoRequests}:{teacher:Teacher;offers:DisplayOffer[];onRequest:(offer:DisplayOffer)=>void;demoRequests:boolean}){
 const {t,n,lang}=useL();
 const [choice,setChoice]=useState('');
 const selected=offers.find(offer=>offer.id===choice)??offers[0];
 const [expanded,setExpanded]=useState(false);
 const options=expanded?offers:offers.slice(0,4);
 return <aside className="class-request-card portfolio-booking" aria-labelledby="portfolio-booking-title">
  <header className="portfolio-booking-heading"><span className="portfolio-booking-icon"><CalendarDays size={22} aria-hidden="true"/></span><div>
   <h2 id="portfolio-booking-title">{t('کلاس خصوصی','Private lessons')}</h2>
   <p>{t('مدل کلاس و زمان هر جلسه را انتخاب کنید.','Choose a lesson option and session length.')}</p>
  </div></header>
  {offers.length>0?<fieldset className="portfolio-offer-list">
   <legend className="sr-only">{t('انتخاب مدل کلاس','Select a class option')}</legend>
   {options.map(offer=><label className="portfolio-offer-option" key={offer.id} data-selected={selected?.id===offer.id}>
    <input type="radio" name="portfolio-offer" value={offer.id} checked={selected?.id===offer.id} onChange={()=>setChoice(offer.id??'')}/>
    <span className="portfolio-offer-copy">
     <strong>{offer.title||(offer.format==='online'?t('کلاس آنلاین','Online class'):t('کلاس حضوری','In-person class'))}</strong>
     <span className="portfolio-offer-meta"><TeachingLanguageBadge code={offer.language} lang={lang}/>
      <span>{offer.format==='online'?<Video size={14} aria-hidden="true"/>:<MapPin size={14} aria-hidden="true"/>}
       {offer.format==='online'?t('آنلاین','Online'):t('حضوری','In person')}</span>
     </span>
    </span>
    <span className="portfolio-offer-price"><strong>{formatMoney(offer.rate,offer.currency,lang)}</strong>
     <small><Clock size={13} aria-hidden="true"/>{n(offer.duration)} {t('دقیقه','min')}</small>
    </span>
   </label>)}
   {offers.length>4&&<button type="button" className="text-link" aria-expanded={expanded} onClick={()=>{if(expanded&&!options.slice(0,4).some(offer=>offer.id===selected?.id))setChoice('');setExpanded(!expanded)}}>
    {expanded?t('نمایش کمتر','Show fewer'):t('نمایش همهٔ مدل‌های کلاس','Show all class options')}
   </button>}
  </fieldset>:<p>{t('هنوز مدلی برای ثبت درخواست منتشر نشده است.','There are no published class options to request yet.')}</p>}
  <div className="portfolio-booking-footer">
   {selected&&<NearestTime teacher={teacher.id} duration={selected.duration} lang={lang}/>}
   <button className="btn primary pub-full-btn" type="button" disabled={!selected||teacher.sample&&!demoRequests} onClick={()=>selected&&onRequest(selected)}>
    {t('درخواست این کلاس','Request this class')}<ArrowUpLeft size={17} aria-hidden="true"/>
   </button>
   <p><Clock size={15} aria-hidden="true"/>{demoRequests?t('درخواست دمو فقط در این مرورگر ذخیره می‌شود.','Demo requests are saved in this browser.'):teacher.sample?t('این پرتفولیو برای نمایش نمونه است.','This portfolio is for demonstration.'):t('هماهنگی با مدیریت، بدون پرداخت در این مرحله','The administrator coordinates the lesson. No payment is taken now.')}</p>
   <Link href="/contact" className="pub-quiet-link"><MessageSquare size={16} aria-hidden="true"/>{t('سوالی دربارهٔ کلاس دارید؟','Questions about the class?')}</Link>
  </div>
 </aside>;
}
function Journal({articles,teachers}:{articles:Article[],teachers:Teacher[]}){const {t,lang}=useL();const [author,setAuthor]=useState('all');const [category,setCategory]=useState('all');const [authorPreview,setAuthorPreview]=useState<string[]|null>(null);const authors=authorPreview??[author];const visible=articles.filter(a=>(authors.includes('all')||authors.includes(a.teacherId))&&(category==='all'||a.category===category));return <><div className="journal-filters"><div className="journal-categories">{[['all',t('همه نوشته‌ها','All stories')],...[...new Set([...Object.keys(articleCategories),...articles.map(a=>a.category)])].map(k=>[k,categoryLabel(k,lang)])].map(([k,l])=><button className={category===k?'active':''} key={k} onClick={()=>setCategory(k)} aria-pressed={category===k}>{l}</button>)}</div><Pick value={author} onChange={setAuthor} onSearch={setAuthorPreview} label={t('نویسنده','Author')} options={[["all",t('همه معلم‌ها','All teachers')],...teachers.map(p=>[p.id,p.name] as const)]}/></div><div className="blog-tiles journal-grid">{visible.map(a=><BlogCard key={a.id} article={a} teacher={teachers.find(p=>p.id===a.teacherId)}/>)}</div>{!visible.length&&<PublicEmpty text={t('هنوز نوشته‌ای با این انتخاب منتشر نشده است.','No articles match your selection yet.')}/>}</>}
function ArticlePage({article:a,teacher}:{article:Article,teacher?:Teacher}){const {t,n,lang}=useL();const date=formatSiteDate(a.createdAt,lang,{day:'numeric',month:'long',year:'numeric'});return <main className="pub-container article-page"><Link className="pub-back" href="/blog"><ArrowRight/>{t('بازگشت به بلاگ','Back to the journal')}</Link><article><header className="article-heading"><span className="pub-kicker">{categoryLabel(a.category,lang)}</span><h1 translate={manualText(a,lang,'title')?'no':undefined}>{a.title}</h1>{a.excerpt&&<div className="excerpt" translate={manualText(a,lang,'excerpt')?'no':undefined}><BlogContent content={a.excerpt}/></div>}<div className="article-byline">{teacher&&<Link href={'/teachers/'+teacher.id}><Face teacher={teacher}/><span translate={manualText(teacher,lang,'name')?'no':undefined}>{teacher.name}</span></Link>}<span>{date}</span><span>{n(Math.max(1,Math.ceil(a.content.split(/\s+/).length/180)))} {t('دقیقه مطالعه','min read')}</span></div></header>{a.coverImage&&<NativeImage className="article-featured-image" src={a.coverImage} alt={a.coverAlt??''}/>}<div className="article-prose"><div translate={manualText(a,lang,'content')?'no':undefined}><BlogContent content={a.content}/></div>{!!a.tags?.length&&<div className="teacher-topics">{a.tags.filter(Boolean).map(tag=><span key={tag}>#{tag}</span>)}</div>}</div>{teacher&&<aside className="article-author-card"><Face teacher={teacher}/><div><span className="pub-kicker">{t('نویسنده این مقاله','ABOUT THE AUTHOR')}</span><h3>{teacher.name}</h3><p>{teacher.headline}</p></div><Link className="btn" href={'/teachers/'+teacher.id}>{t('پرتفولیو و کلاس‌ها','Portfolio & classes')}<ArrowUpLeft/></Link></aside>}</article></main>}
function manualText(p:{contentLocale?:string;translations?:unknown},lang:string,key:string){const data=p.translations as Record<string,Record<string,unknown>>|undefined;const value=data?.[lang]?.[key];return (p.contentLocale??'fa')===lang||!!(typeof value==='string'?value.trim():Array.isArray(value)&&value.length)}
type InquiryFields={purpose?:"support"|"registration";frequency?:'weekly'|'single';weeklyDays?:number[];singleDay?:number;time?:string;classMinutes?:string;offerId:string,name:string,email:string,phone:string,language:string,format:string,message:string,website:string};
type InquiryDraft={form:InquiryFields,id:string,reference:string};
function InquiryForm({teacher,savedDraft:saved,onDraft,initialOffer,demoRequests=false}:{teacher?:Teacher;savedDraft?:InquiryDraft;onDraft?:(draft:InquiryDraft)=>void;initialOffer?:DisplayOffer;demoRequests?:boolean}){const {t,lang,n}=useL();
 const [draft,setDraft]=useState<InquiryDraft>(()=>{
  if(saved&&(!teacher||(!initialOffer||initialOffer.id===saved.form.offerId)&&(offerFor(teacher,saved.form.language,saved.form.format,saved.form.offerId)||saved.reference)))return saved;
  const first=initialOffer??(teacher?classOffers(teacher)[0]:undefined);
  return {form:{offerId:first?.id??'',name:saved?.form.name??'',email:saved?.form.email??'',phone:saved?.form.phone??'',language:first?.language||'',format:first?.format||'',message:saved?.form.message??'',website:saved?.form.website??''},id:crypto.randomUUID(),reference:''};
 });
 const {form,id,reference}=draft;
 const teacherId=teacher?.id;
 function updateDraft(next:InquiryDraft){setDraft(next);onDraft?.(next)}
 const [contact,setContact]=useState<{name:string;email:string;phone:string}|null>();
 const [contactProblem,setContactProblem]=useState<'unavailable'|'different_teacher'>();
 const [contactRetry,setContactRetry]=useState(0);
 const [submitted,setSubmitted]=useState(false);
 const today=tehranDay();
 useEffect(()=>{
  if(!teacherId)return;
  const abort=new AbortController();
  fetch('/api/student/booking-contact?teacherId='+encodeURIComponent(teacherId),{signal:abort.signal,cache:'no-store'})
   .then(async response=>{
    if(abort.signal.aborted)return;
    if(response.status===401||response.status===403){setContact(null);return;}
    if(response.status===409){setContactProblem('different_teacher');return;}
    if(!response.ok)throw new Error('Contact unavailable');
    const details=await response.json() as {name:string;email:string;phone:string};
    if(!abort.signal.aborted)setContact(details);
   }).catch(()=>{if(!abort.signal.aborted)setContactProblem('unavailable')});
  return ()=>abort.abort();
 },[teacherId,contactRetry]);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const quote=teacher?offerFor(teacher,form.language,form.format,form.offerId):undefined;
 function startNewRequest(){
  updateDraft({id:crypto.randomUUID(),reference:'',form:{...form,frequency:undefined,weeklyDays:undefined,singleDay:undefined,time:undefined,classMinutes:undefined}});
  setSubmitted(false);
  setError('');
 }
 const set=<K extends keyof InquiryFields>(key:K,v:InquiryFields[K])=>{
  const next={...draft.form,[key]:v};
  if(teacher&&(key==='language'||key==='format')){const option=classOffers(teacher,{language:next.language,...(key==='format'?{format:next.format}:{})})[0];next.format=option?.format??'';next.offerId=option?.id??'';}
  updateDraft({...draft,form:next});
 };
 const frequency=form.frequency;
 const days=frequency==='weekly'?form.weeklyDays??[]:form.singleDay===undefined?[]:[form.singleDay];
 const localizedTime=(value:string)=>value.replace(/[0-9۰-۹٠-٩]/g,d=>n(d>='۰'?d.charCodeAt(0)-1776:d>='٠'?d.charCodeAt(0)-1632:Number(d)));
 const parts=pasteTime(form.time??'');
 const parsedTime=parts&&parseTimeParts(parts.hours,parts.minutes);
 const time=parsedTime?String(parsedTime.hours).padStart(2,'0')+':'+String(parsedTime.minutes).padStart(2,'0'):'';
 const duration=Number(form.classMinutes);
 const firstDate=frequency?nextBookingDate(today,days,time):'';
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setSubmitted(true);setError('');
  const fields=new FormData(e.currentTarget);
  if(!teacher&&!form.purpose){setError(t('موضوع پیام را انتخاب کنید.','Choose a reason for contacting us.'));return;}
  if(!teacher&&(!fields.get('contactEmailValid')||!fields.get('contactPhoneValid')))return;
  const schedule=bookingSlotSchema.safeParse({date:firstDate,time,duration,weekdays:frequency==='weekly'?days:undefined});
  const name=teacher?contact?.name:form.name;
  if(!name||name.trim().length<2||form.message.trim().length<5){setError(t('نام و متن پیام را کامل کنید.','Complete the name and message.'));return}
  if(teacher&&(!quote||!schedule.success||!bookableSlot(schedule.data,today))){setError(t('روز هفته، ساعت و مدت را مشخص کنید.','Choose a weekday, time and duration.'));return;}
  setBusy(true);
  try{
   const response=await fetch('/api/requests',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({...form,...(teacher?{schedule:schedule.success?schedule.data:undefined,...contact}:{email:fields.get('email'),phone:fields.get('phone')}),
     id,teacherId:teacher?.id||'',teacherVersion:teacher?.version,kind:teacher?'class':'contact'})});
   const result=await response.json() as {error?:string;reference:string};
   if(!response.ok)throw Error(result.error);
   updateDraft({...draft,reference:result.reference,form:{...form,purpose:undefined,name:'',email:'',phone:'',message:'',website:''}});
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 if(teacher&&contactProblem)return <div className="booking-auth panel-body">
  <p role="alert">{contactProblem==='different_teacher'?t('حساب شما به مدرس دیگری متصل است. برای تغییر مدرس با مدیریت تماس بگیرید.','Your account is linked to another teacher. Contact the administrator to change teachers.'):t('اطلاعات حساب دریافت نشد. دوباره تلاش کنید.','Could not load your account. Please try again.')}</p>
  {contactProblem==='different_teacher'?<Link className="btn" href="/contact">{t('ارتباط با مدیریت','Contact the administrator')}</Link>:<button type="button" className="btn" onClick={()=>{setContact(undefined);setContactProblem(undefined);setContactRetry(value=>value+1)}}>{t('تلاش دوباره','Retry')}</button>}
 </div>;
 if(teacher&&!contact)return <div className="booking-auth panel-body">
  <p>{contact===undefined?t('در حال بررسی حساب زبان‌آموز…','Checking your learner account…'):t('برای ارسال درخواست کلاس با حساب زبان‌آموز وارد شوید.','Sign in with a learner account to request a class.')}</p>
  {contact===null&&<Link className="btn primary" href={"/signin?booking="+encodeURIComponent("/teachers/"+teacher.id)}>{t('ورود یا ساخت حساب','Sign in or create an account')}</Link>}
 </div>;
 if(reference)return <div className="inquiry-success" role="status"><span><CheckCheck/></span><h3>{teacher?t('درخواست کلاس به مدیریت رسید.','Your class request is in the admin inbox.'):t('پیامت به مدیریت رسید.','Your message is in the admin inbox.')}</h3><p>{teacher?t('پس از بررسی مدیر، وضعیت درخواست و پیشنهاد معلم را در پنل خود ببینید.','After administrator review, follow the request and teacher proposal in your dashboard.'):t('مدیریت درخواست را از طریق اطلاعات تماس شما پیگیری می‌کند.','The administrator can follow up using the contact details you provided.')}</p><div>{t('شماره درخواست','Request reference')} <b dir="ltr">{reference}</b></div>{teacher&&<Link className="btn compact" href="/student?view=booking">{t('پیگیری درخواست کلاس','Track class request')}</Link>} <button type="button" className="btn compact" onClick={startNewRequest}>{teacher?t('درخواست تازه','New request'):t('پیام تازه','New message')}</button></div>;return <form className="inquiry-form" noValidate onSubmit={submit}>{teacher&&quote&&<div className="inquiry-fee" aria-live="polite"><span>{teacher.name} <TeachingLanguageBadge code={quote.language} lang={lang}/></span><strong>{formatMoney(proportionalFee(quote.rate,quote.duration,duration>=15&&duration<=300?duration:quote.duration,quote.currency),quote.currency,lang)} <small>/ {n(duration>=15&&duration<=300?duration:quote.duration)} {t('دقیقه','min')}</small></strong></div>}<div className="form-grid">
 {teacher&&contact?<fieldset className="booking-contact wide"><legend>{t('اطلاعات حساب زبان‌آموز','Learner account details')}</legend>
 <div className="form-grid">{[['نام و نام خانوادگی','Full name',contact.name],['ایمیل','Email',contact.email],['شمارهٔ تلفن','Phone number',contact.phone]].map(([fa,en,value],index)=>
 <label className="field" key={en}><span>{t(fa,en)}</span><input readOnly value={value} dir={index?'ltr':'auto'}/></label>)}</div></fieldset>:<>
 <label className="field"><span>{t('نام و نام خانوادگی *','Full name *')}</span><input value={form.name} onChange={e=>set('name',e.target.value)} minLength={2} maxLength={100} autoComplete="name" required/></label>
 <AccountContactFields email={form.email} phone={form.phone} lang={lang} submitted={submitted} markRequired phoneRequired={false}/>
 </>}
 {!teacher&&<fieldset className="contact-purpose wide"><legend>{t("موضوع ارتباط *","Reason for contacting us *")}</legend>
  {(["support","registration"] as const).map(purpose=><label key={purpose} data-selected={form.purpose===purpose}><input type="radio" name="purpose" value={purpose} checked={form.purpose===purpose} onChange={()=>set("purpose",purpose)} required/>{purpose==="support"?<MessageSquare size={18}/>:<BookOpen size={18}/>}<span>{purpose==="support"?t("پشتیبانی","Support"):t("ثبت‌نام","Registration")}</span></label>)}
 </fieldset>}
 {teacher&&<><div className="field"><label htmlFor="request-language">{t('زبان موردنظر *','Language *')}</label><Pick id="request-language" label={t('زبان','Language')} value={form.language} onChange={v=>set('language',v)} options={[...new Set(classOffers(teacher).map(offer=>offer.language))].map(k=>[k,t(languages[k][0],languages[k][1])])}/></div><div className="field"><label htmlFor="request-format">{t('نوع کلاس *','Class format *')}</label><Pick id="request-format" label={t('نوع کلاس','Class format')} value={form.format} onChange={v=>set('format',v)} options={[...new Set(classOffers(teacher,{language:form.language}).map(o=>o.format))].map(k=>[k,k==='online'?t('آنلاین','Online'):t('حضوری','In person')])}/></div><div className="field wide"><label htmlFor="request-offer">{t('مدل کلاس و واحد پول *','Class option & currency *')}</label><Pick id="request-offer" label={t('مدل کلاس','Class option')} value={form.offerId} onChange={v=>set('offerId',v)} options={classOffers(teacher,{language:form.language,format:form.format}).map(o=>[o.id!, (o.title||t('جلسه','Session'))+' · '+formatMoney(o.rate,o.currency,lang)+' · '+n(o.duration)+' '+t('دقیقه','min')])}/></div><fieldset className="booking-schedule">
 <legend>{t('برنامهٔ پیشنهادی','Preferred schedule')}</legend>
 <div className="booking-frequency" role="group" aria-label={t('تعداد دفعات برگزاری','Class frequency')}>
  <button type="button" aria-pressed={frequency==='weekly'} onClick={()=>set('frequency','weekly')}>
   <CalendarDays size={19} aria-hidden="true"/><span><strong>{t('کلاس روتین','Weekly classes')}</strong><small>{t('تکرار در روزهای انتخابی','Repeats on selected weekdays')}</small></span>
  </button>
  <button type="button" aria-pressed={frequency==='single'} onClick={()=>set('frequency','single')}>
   <Clock size={19} aria-hidden="true"/><span><strong>{t('تک‌جلسه','Single session')}</strong><small>{t('برای رفع اشکال یا تمرین','For focused help or practice')}</small></span>
  </button>
 </div>
 {frequency&&<><BookingWeekdays lang={lang} days={days} single={frequency==='single'} onChange={next=>frequency==='weekly'?set('weeklyDays',next):set('singleDay',next[0])}/>
 <div className="booking-schedule-controls">
  <label className="field">{t('ساعت به وقت تهران *','Time in Tehran *')}<input required type="text" dir="ltr" inputMode="numeric" placeholder={t('مثلاً ۱۸:۳۰','e.g. 18:30')} value={localizedTime(form.time??'')} onChange={e=>set('time',formatClockInput(e.target.value,form.time??''))}/></label>
  <label className="field">{t('مدت هر جلسه، دقیقه *','Minutes per session *')}<input required type="text" inputMode="numeric" maxLength={3} placeholder={t('مثلاً ','e.g. ')+n(quote?.duration??60)} value={form.classMinutes?n(Number(form.classMinutes)):''} onChange={e=>set('classMinutes',e.target.value.replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15)).replace(/\D/g,'').slice(0,3))}/></label>
 </div>
 {quote&&duration>0&&<p className="booking-first-date" aria-live="polite">{t('هزینهٔ این جلسه','Fee for this session')} · {formatMoney(proportionalFee(quote.rate,quote.duration,duration,quote.currency),quote.currency,lang)}</p>}
 {firstDate&&<p className="booking-first-date" aria-live="polite"><CalendarDays size={16} aria-hidden="true"/>
  {frequency==='weekly'?t('اولین جلسهٔ پیشنهادی','Suggested first session'):t('تاریخ پیشنهادی جلسه','Suggested session date')} · {formatSiteDate(firstDate,lang,{weekday:'long',day:'numeric',month:'long'})}
 </p>}
 </>}
 </fieldset></>}<div className="field wide"><span>{teacher?t('هدف یادگیری و توضیحات *','Learning goals & details *'):t('پیام شما *','Your message *')}</span><RichTextEditor compact lang={lang} value={form.message} onChange={value=>set("message",value)} maxLength={4000} required label={t("متن پیام","Message")}/></div></div><label className="request-honeypot" aria-hidden="true">Website<input value={form.website} onChange={e=>set('website',e.target.value)} tabIndex={-1} autoComplete="off"/></label>{error&&<div className="form-error" role="alert">{error}</div>}<button className="btn primary pub-full-btn" disabled={busy||!validRichWriting(form.message.trim(),4000)||teacher?.sample&&!demoRequests} data-action="save">{busy?<LoaderCircle className="animate-spin"/>:<Send/>}{busy?t('در حال ارسال…','Sending…'):t('ارسال به مدیریت','Send to administrator')}</button><p className="inquiry-privacy">{t('با ارسال فرم، اطلاعات تماس و متن پیام شما برای پیگیری این درخواست در اختیار مدیریت قرار می‌گیرد.','By submitting, you share your message and contact details with the administrator to follow up on this request.')}</p></form>}
