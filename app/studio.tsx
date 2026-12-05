'use client';
import {readJson} from '@/lib/client-json';
import {z} from 'zod';
import {NumberInput} from '@/components/number-input';
import {InquiryDetail} from '@/components/inquiry-detail';
import {proportionalFee} from '@/lib/session-policy';
import {RichTextEditor} from '@/components/rich-text-editor';
import {BlogContent} from '@/components/blog-content';
import {TeacherBlog} from '@/components/teacher-blog';
import {useSiteText} from '@/components/site-copy-provider';
import {AmountInput} from '@/components/amount-input';
import {TeacherVideoSettings} from '@/components/profile-media';
import PageSkeleton from '@/components/page-skeleton';
import React,{useState,useEffect,useRef} from 'react';
import Link from 'next/link';
import {useRouter,useSearchParams} from 'next/navigation';
import {Plus,Check,Pencil,Video,MapPin,Languages,Trash2,ExternalLink,Eye,BookOpen,UserRound,LoaderCircle,ArrowLeft,Mail,Phone,MessageSquare,RefreshCw,Inbox,Send,ChevronLeft} from 'lucide-react';
import {Tabs,TabsList,TabsTrigger,TabsContent} from '@/components/ui/tabs';
import {Select,SelectTrigger,SelectValue,SelectContent,SelectItem} from '@/components/ui/select';
import {Checkbox} from '@/components/ui/checkbox';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {AlertDialog,AlertDialogContent,AlertDialogHeader,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogCancel,AlertDialogAction} from '@/components/ui/alert-dialog';
import {Empty,EmptyHeader,EmptyDescription,EmptyContent} from '@/components/ui/empty';
import {toast} from 'sonner';
import {languages,languageCodes,localizeArticle,portfolioIdentity,storedClassOffers,teachingLanguages,articleCategories,educationLevels,portfolioItems,PROFILE_ITEMS_MAX,publicProfileSchema,articleSchema,type PublicProfileInput,type PortfolioIdentity,type DisplayOffer,type ClassOffer,type ContentLocale,type ProfileTranslation,type ArticleTranslation,type Teacher,type Article,type ArticleInput,type Inquiry} from '@/lib/catalogue';
import {formatMoney,profileNameFields,type Workspace} from '@/lib/model';
type Lang='fa'|'en';
function SelectField({value,onChange,label,id,options,lang}:{value:string,onChange:(v:string)=>void,label:string,id?:string,options:(readonly [string,string])[],lang:Lang}){return <Select value={value} onValueChange={onChange} dir={lang==='fa'?'rtl':'ltr'}><SelectTrigger className="select-input" id={id} aria-label={label}><SelectValue/></SelectTrigger><SelectContent>{options.map(([key,label])=><SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent></Select>}
type T=(fa:string,en:string)=>string;
export function PortfolioItems({title,placeholder,items,onChange,t}:{title:string,placeholder:string,items:string[],onChange:(items:string[])=>void,t:T}){
 return <fieldset className="studio-items field wide">
  <legend>{title}</legend>
  {items.map((item,i)=><div className="studio-item-row" key={i}><input aria-label={title+' '+(i+1)} dir="auto" value={item} maxLength={2000} placeholder={placeholder} onChange={e=>onChange(items.map((x,j)=>j===i?e.target.value:x))}/><button type="button" className="icon-button" aria-label={t('حذف مورد','Remove item')+' '+(i+1)} onClick={()=>onChange(items.filter((_,j)=>j!==i))} data-action="danger"><Trash2 size={16}/></button></div>)}
  <button className="btn compact studio-add-item" type="button" disabled={items.length>=PROFILE_ITEMS_MAX} onClick={()=>onChange([...items,''])} data-action="save"><Plus size={16}/>{t('افزودن مورد','Add item')}</button>
 </fieldset>;
}
const formatLabel=(format:ClassOffer['format'],t:T)=>format==='online'?t('آنلاین','Online'):t('حضوری','In person');
const localeOptions=(t:T)=>languageCodes.map(k=>[k,t(languages[k][0],languages[k][1])] as const);
const availableFormats=['online','in-person'] as const;
function defaultOffer(p:PublicProfileInput,language:ContentLocale,format:ClassOffer['format']):DisplayOffer{
 return {id:crypto.randomUUID(),language,format,rate:p.rate,currency:p.currency,duration:p.duration};
}
export function FeeMatrix({p,lang,t,onChange}:{p:PublicProfileInput,lang:Lang,t:T,onChange:(o:DisplayOffer[])=>void}){
 const rows=storedClassOffers(p);
 const bases=useRef<Record<string,{rate:number;duration:number;currency:ClassOffer['currency']}>>({});
 const base=(o:DisplayOffer)=>{const id=o.id!;if(!bases.current[id]||bases.current[id].currency!==o.currency)bases.current[id]={rate:o.rate,duration:o.duration,currency:o.currency};return bases.current[id]};
 const change=(offer:DisplayOffer)=>onChange(rows.map(x=>x.id===offer.id?offer:x));
 const add=(language:ContentLocale)=>onChange([...rows,defaultOffer(p,language,'online')]);
 return <fieldset className="studio-fees field wide"><legend>{t('مدل‌های کلاس و نرخ هر جلسه','Class options & session fees')}</legend><p className="small muted">{t('برای هر زبان چند کلاس با نام، نوع، مدت و واحد پول مستقل اضافه کنید؛ مثلاً یک کلاس آنلاین با تومان و یک کلاس آنلاین با دلار.','Add multiple named options per language, each with its own format, duration and currency.')}</p>
 {teachingLanguages(p).map(language=><div className="studio-fee-language" key={language}><div className="studio-language-heading"><strong>{t(languages[language][0],languages[language][1])}</strong><button className="btn compact" type="button" disabled={rows.length>=64} onClick={()=>add(language)} data-action="save">{t('افزودن مدل کلاس','Add class option')}</button></div>
 {rows.filter(o=>o.language===language).map((o,index)=><div className="studio-fee-row class-option-row" key={o.id}>
 <div className="class-option-heading"><span className="class-option-number">{new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-GB').format(index+1)}</span><div><strong>{o.title||t('مدل کلاس','Class option')}</strong><small>{o.format==='online'?t('آنلاین · از هر کجا','Online · from anywhere'):t('حضوری · در شهر شما','In person · in your city')}</small></div><span className="class-currency-tag">{o.currency==='USD'?'USD':t('تومان','Toman')}</span></div><label className="field"><span>{t('نام کلاس','Class name')}</span><input maxLength={100} value={o.title??''} placeholder={t('مثلاً مکالمهٔ خصوصی','e.g. Private conversation')} onChange={e=>change({...o,title:e.target.value})}/></label>
 <label className="field"><span>{t('نوع کلاس','Class format')}</span><select value={o.format} onChange={e=>change({...o,format:e.target.value as ClassOffer['format']})}><option value="online">{t('آنلاین','Online')}</option><option value="in-person">{t('حضوری','In person')}</option></select></label>
 <label className="field"><span>{t('مبلغ هر جلسه','Session fee')}</span><AmountInput key={o.currency} value={o.rate} currency={o.currency} required onAmountChange={v=>{bases.current[o.id!]={rate:Number(v),duration:o.duration>=15?o.duration:(bases.current[o.id!]?.duration??p.duration),currency:o.currency};change({...o,rate:Number(v)})}} placeholder="0"/></label>
 <label className="field"><span>{t('مدت (دقیقه)','Duration (minutes)')}</span><NumberInput type="number" placeholder={t('مثلاً ۶۰ دقیقه','e.g. 60 minutes')} dir="ltr" required min={15} max={300} step={1} value={o.duration||''} onChange={e=>{const duration=Number(e.target.value),b=base(o);change({...o,duration,...(duration>=15&&duration<=300?{rate:proportionalFee(b.rate,b.duration,duration,o.currency)}:{})})}}/></label>
 <label className="field"><span>{t('واحد پول','Currency')}</span><select value={o.currency} onChange={e=>{const currency=e.target.value as ClassOffer['currency'];bases.current[o.id!]={rate:0,duration:o.duration>=15?o.duration:(bases.current[o.id!]?.duration??p.duration),currency};change({...o,currency,rate:0})}}><option value="TOMAN">{t('تومان','Toman')}</option><option value="USD">{t('دلار آمریکا','US dollar')}</option></select></label>
 <button className="btn danger" type="button" onClick={()=>onChange(rows.filter(x=>x.id!==o.id))} data-action="danger">{t('حذف مدل کلاس','Remove option')}</button></div>)}
 {!rows.some(o=>o.language===language)&&<p className="status-help">{t('هنوز مدلی برای این زبان تعریف نشده است.','No class options have been added for this language yet.')}</p>}</div>)}</fieldset>;
}
const alternate=(source:ContentLocale,picked:ContentLocale):ContentLocale=>source===picked?(source==='en'?'fa':'en'):picked;
function LanguageSettings({source,target,lang,t,prefix,setSource,setTarget}:{source:ContentLocale,target:ContentLocale,lang:Lang,t:T,prefix:string,setSource:(v:ContentLocale)=>void,setTarget:(v:ContentLocale)=>void}){
 return <fieldset className="studio-localized field wide"><legend>{t('زبان نوشته‌ها','Content languages')}</legend>
  <p className="small muted">{t('ترجمهٔ زبان انتخابی کنار هر متن نمایش داده می‌شود. اگر خالی بماند، سایت از متن اصلی استفاده می‌کند.','Fields for the selected translation appear beside their originals. Blank translations fall back to the original.')}</p>
  <div className="form-grid"><div className="field"><label htmlFor={prefix+'-source'}>{t('زبان متن اصلی','Original language')}</label><SelectField id={prefix+'-source'} label={t('زبان متن اصلی','Original language')} lang={lang} value={source} onChange={v=>setSource(v as ContentLocale)} options={localeOptions(t)}/></div>
  <div className="field"><label htmlFor={prefix+'-translation'}>{t('زبان ترجمه','Translation language')}</label><SelectField id={prefix+'-translation'} label={t('زبان ترجمه','Translation language')} lang={lang} value={target} onChange={v=>setTarget(v as ContentLocale)} options={localeOptions(t).filter(([k])=>k!==source)}/></div></div>
 </fieldset>;
}
function TextPair({label,base,translated,source,target,t,max,area=false,required=false,onBase,onTranslated}:{label:string,base:string,translated?:string,source:ContentLocale,target:ContentLocale,t:T,max:number,area?:boolean,required?:boolean,onBase:(v:string)=>void,onTranslated:(v:string)=>void}){
 return <div className="studio-text-pair field wide">
  {([[source,base,onBase,required],[target,translated??'',onTranslated,false]] as const).map(([locale,value,change,must])=><label className="field" key={locale}><span>{label} <small className="studio-lang-tag">{t(languages[locale][0],languages[locale][1])}</small></span>{area?<RichTextEditor lang={locale} value={value} onChange={change} maxLength={max} required={must} label={label} compact/>:<input dir="auto" lang={locale} maxLength={max} value={value} onChange={e=>change(e.target.value)} required={must}/>}</label>)}
 </div>;
}
function Placeholder({text,children}:{text:string,children?:React.ReactNode}){return <Empty className="pub-empty"><EmptyHeader><BookOpen/><EmptyDescription>{text}</EmptyDescription></EmptyHeader>{children&&<EmptyContent>{children}</EmptyContent>}</Empty>}
export type AccountGenderEditor={gender:NonNullable<PublicProfileInput['gender']>;onSaveGender:(gender:NonNullable<PublicProfileInput['gender']>)=>Promise<boolean>};
type TeacherStudioProps={lang:Lang;workspaceProfile:Workspace['profile'];onIdentity:(v:PortfolioIdentity)=>void;account:(editor:AccountGenderEditor)=>React.ReactNode;access:React.ReactNode;extraClasses:React.ReactNode;section?:'settings'|'blog'};
export function TeacherStudio({lang,workspaceProfile,onIdentity,account,access,extraClasses,section='settings'}:TeacherStudioProps){const t=useSiteText(lang);const [profile,setProfile]=useState<Teacher|null>(null),[articles,setArticles]=useState<Article[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false);const router=useRouter();const requestedTab=useSearchParams().get('tab');const tab=requestedTab==='account'?'account':'portfolio';useEffect(()=>{if(requestedTab==='articles')router.replace('/journal')},[requestedTab]);const setTab=(v:string)=>router.replace(v==='portfolio'?'/studio':'/studio?tab='+v,{scroll:false});const [picked,setPicked]=useState<ContentLocale>('en');const [editor,setEditor]=useState<Article|{new:true}|null>(null);const [remove,setRemove]=useState<Article|null>(null);const [deleting,setDeleting]=useState(false);
 const [languageSaving,setLanguageSaving]=useState(false);
 const [languageDraft,setLanguageDraft]=useState<ContentLocale[]|null>(null);
 useEffect(()=>{
  if(!loading&&profile&&requestedTab==='extra-classes')document.getElementById('extra-class-settings')?.scrollIntoView({block:'start'});
 },[loading,profile?.id,requestedTab]);
 async function load(){setLoading(true);setError('');try{const r=await fetch('/api/studio',{cache:'no-store'});const j=await r.json() as {profile:Teacher,articles:Article[],error?:string};if(!r.ok)throw Error(j.error);setProfile(j.profile);onIdentity(portfolioIdentity(j.profile));setArticles(j.articles)}catch(e){setError((e as Error).message)}finally{setLoading(false)}}useEffect(()=>{load()},[]);
 async function publishProfile(e:React.FormEvent){e.preventDefault();if(!profile)return;setError('');const offers=storedClassOffers(profile);const p=publicProfileSchema.safeParse({...profile,formats:availableFormats.filter(f=>offers.some(o=>o.format===f)),offers});if(!p.success){setError(p.error.issues[0].message);return}setSaving(true);try{const r=await fetch('/api/studio/profile',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile:p.data,version:profile.version})});const j=await r.json() as {version:number,error?:string};if(!r.ok)throw Error(j.error);setProfile({...profile,...p.data,version:j.version});onIdentity(portfolioIdentity(p.data));toast.success(profile.published?t('پرتفولیو منتشر شد.','Portfolio published.'):t('پرتفولیو به‌صورت پیش‌نویس ذخیره شد.','Portfolio saved as a draft.'))}catch(e){setError((e as Error).message)}finally{setSaving(false)}}
 async function editArticle(article:Article){setError('');try{const r=await fetch('/api/studio/posts?id='+encodeURIComponent(article.id));const j=await r.json() as {article:Article,error?:string};if(!r.ok)throw Error(j.error);setEditor(j.article)}catch(e){setError((e as Error).message)}}
 async function deleteArticle(){if(!remove)return;setDeleting(true);try{const r=await fetch('/api/studio/posts',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:remove.id,version:remove.version})});const j=await r.json() as {error?:string};if(!r.ok)throw Error(j.error);setArticles(articles.filter(a=>a.id!==remove.id));setRemove(null);toast.success(t('مقاله حذف شد.','Article deleted.'))}catch(e){toast.error((e as Error).message)}finally{setDeleting(false)}}
 if(loading)return <PageSkeleton compact label={t('در حال دریافت پرتفولیو و مقاله‌ها…','Loading your portfolio and articles…')}/>;
 if(!profile)return <div className="save-error"><span>{error}</span><button className="btn" onClick={load}>{t('تلاش دوباره','Retry')}</button></div>;
 if(section==='blog')return <div className="studio-layout standalone-blog"><TeacherBlog articles={articles} teacherId={profile.id} lang={lang} canPublish={profile.published} onReload={load}/></div>;
 async function saveAccountGender(gender:NonNullable<PublicProfileInput['gender']>){if(!profile)return false;if(profile.gender===gender)return true;try{const r=await fetch('/api/studio/profile',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:profile.version,gender})}),j=await readJson(r,z.object({version:z.number()}));setProfile(p=>p?{...p,gender,version:j.version}:p);return true}catch(e){toast.error((e as Error).message);return false}}
 const update=(key:keyof PublicProfileInput,value:unknown)=>setProfile({...profile,[key]:value});
 const source=profile.contentLocale??'fa',target=alternate(source,picked),translated=profile.translations?.[target]??{};
 const translate=(key:keyof ProfileTranslation,value:unknown)=>update('translations',{...profile.translations,[target]:{...translated,[key]:value}});
 const selectedLanguages=teachingLanguages(profile);
 const chosenLanguages=languageDraft??selectedLanguages;
 const updateOffers=(offers:DisplayOffer[])=>setProfile({
  ...profile,offers,teachingLanguages:selectedLanguages,
  languages:offers.length?[...new Set(offers.map(offer=>offer.language))]:selectedLanguages,
  formats:availableFormats.filter(f=>offers.some(o=>o.format===f)),
 });
 async function saveTeachingLanguages(event:React.FormEvent){
  event.preventDefault();
  if(!profile||!languageDraft?.length||languageSaving)return;
  setLanguageSaving(true);
  try{
   const response=await fetch('/api/studio/profile',{method:'PATCH',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({version:profile.version,teachingLanguages:languageDraft})});
   const saved=await readJson(response,z.object({version:z.number()}));
   setProfile(current=>current?{...current,version:saved.version,teachingLanguages:languageDraft}:current);
   setLanguageDraft(null);
   toast.success(t('زبان‌های تدریس ذخیره شدند.','Teaching languages saved.'));
  }catch(error){toast.error((error as Error).message)}
  finally{setLanguageSaving(false)}
 }
 const toggleLanguage=(language:ContentLocale,enabled:boolean)=>{
  setLanguageDraft(enabled?[...chosenLanguages,language]:chosenLanguages.filter(value=>value!==language));
 };
 const pair={source,target,t};
 const saveButton=(profileLabel=false,form?:string)=><>{error&&<div className="form-error" role="alert">{error}</div>}<div className="form-actions"><button className="btn primary" type="submit" form={form} disabled={saving||languageSaving} data-action="save">{saving?<LoaderCircle className="animate-spin"/>:<Check/>}{saving?t('در حال ذخیره…','Saving…'):profileLabel?t('ذخیرهٔ پروفایل','Save profile'):profile.published?t('ذخیره و انتشار پرتفولیو','Save & publish portfolio'):t('ذخیرهٔ پیش‌نویس','Save draft')}</button></div></>;
 function reuseAccountText(){
  if(!profile)return;
  const old=profileNameFields(workspaceProfile), next={...profile,translations:{...profile.translations}};
  const source=next.contentLocale??'fa';
  for(const locale of ['fa','en'] as const){
   const previous=next.translations[locale]??{};
   const name=old[locale]?.trim();
   const headline=(locale==='fa'?workspaceProfile.specialization:workspaceProfile.specializationEn)?.trim();
   const bio=(/\p{Script=Arabic}/u.test(workspaceProfile.bio)?locale==='fa':locale==='en')?workspaceProfile.bio.trim():'';
   if(locale===source){
    if(!next.name.trim()&&name)next.name=name;
    if(!next.headline.trim()&&headline)next.headline=headline;
    if(!next.bio.trim()&&bio)next.bio=bio;
   }else{
    const fields={...previous};
    if(!fields.name&&name)fields.name=name;
    if(!fields.headline&&headline)fields.headline=headline;
    if(!fields.bio&&bio)fields.bio=bio;
    if(Object.keys(fields).length)next.translations[locale]=fields;
   }
  }
  setProfile(next);
  toast.success(t('فیلدهای خالی از اطلاعات قبلی حساب پر شدند. پیش از انتشار بازبینی کنید.','Blank fields were filled from your account. Review before publishing.'));
 }
 return <div className="studio-layout"><div className="page-heading"><div><h1>{t('تنظیمات کلاس و پروفایل','Class & profile settings')}</h1><p>{t('کلاس‌ها، نرخ‌ها، معرفی و تنظیمات حساب خود را مدیریت کنید.','Manage your class options, fees, public profile and account preferences.')}</p></div><div className="actions">{profile.published&&<Link className="btn primary" href={'/teachers/'+profile.id} target="_blank" rel="noopener noreferrer"><ExternalLink/>{t('دیدن پرتفولیو','View portfolio')}</Link>}</div></div><Tabs value={tab} onValueChange={v=>{setTab(v);setEditor(null);setError('')}} dir={lang==='fa'?'rtl':'ltr'}><TabsList className="studio-tabs"><TabsTrigger value="portfolio"><Languages size={16}/>{t('پرتفولیوی تخصصی معلم','Teaching portfolio')}</TabsTrigger><TabsTrigger value="account"><UserRound size={16}/>{t('پروفایل','Profile')}</TabsTrigger></TabsList>
 <TabsContent value="portfolio"><section className="panel studio-account-content"><div className="panel-head"><div><h2>{t('پرتفولیوی تخصصی معلم','Teaching portfolio')}</h2><p>{t('کلاس‌ها، نرخ‌ها و سوابق تخصصی شما برای زبان‌آموزان.','Classes, rates and qualifications for prospective learners.')}</p></div><span className={'badge '+(profile.published?'':'gray')}>{profile.published?t('منتشرشده','Published'):t('پیش‌نویس','Draft')}</span></div>
 <div className="studio-form">
  <fieldset className="studio-group studio-class-section"><legend>{t('زبان‌ها، نوع کلاس و نرخ','Languages, formats & fees')}</legend>
   <div className="studio-teaching-language-summary">
    <div>{selectedLanguages.map(code=><span className="badge" key={code}>{t(languages[code][0],languages[code][1])}</span>)}</div>
    <button type="button" className="text-link" onClick={()=>setTab('account')}>{t('ویرایش زبان‌های تدریس در پروفایل','Edit teaching languages in your profile')}</button>
   </div>
   <form id="studio-portfolio-classes" onSubmit={publishProfile}>
   <FeeMatrix p={profile} lang={lang} t={t} onChange={updateOffers}/>
   {profile.formats.includes('in-person')&&<section className="studio-location-section"><div className="studio-section-icon"><MapPin size={22}/></div><div><h3>{t('محل برگزاری کلاس حضوری','In-person class location')}</h3><p>{t('شهر برگزاری را مشخص کنید تا زبان‌آموزان بتوانند شما را پیدا کنند.','Set your city so nearby learners can find your classes.')}</p><TextPair {...pair} label={t('شهر کلاس حضوری','City for in-person classes')} base={profile.city} translated={translated.city} max={100} required onBase={v=>update('city',v)} onTranslated={v=>translate('city',v)}/></div></section>}
   </form>
   {extraClasses}
  </fieldset>

  <div className="studio-publish-row"><Checkbox id="publish-portfolio" checked={profile.published} onCheckedChange={v=>update('published',!!v)}/><div><label htmlFor="publish-portfolio">{t('پرتفولیوی من در فهرست معلم‌ها نمایش داده شود','Show my portfolio in the teacher directory')}</label><p>{t('پس از ذخیره با این گزینه، معرفی، عکس حساب، قیمت کلاس و مقاله‌های منتشرشده شما برای بازدیدکنندگان قابل مشاهده خواهد بود. اطلاعات زبان‌آموزان و امور مالی خصوصی نمایش داده نمی‌شود.','Saving with this option publishes your bio, account photo, class price and published articles to visitors. Your private students and financial records stay private.')}</p></div></div>{saveButton(false,'studio-portfolio-classes')}</div></section></TabsContent>
 <TabsContent value="account"><div className="studio-account-content">
 <section className="panel studio-teaching-languages">
  <div className="panel-head"><div><h2>{t('زبان‌های تدریس','Teaching languages')}</h2>
   <p>{t('زبان‌هایی را انتخاب کنید که تدریس می‌کنید. همین زبان‌ها برای تعریف کلاس در پرتفولیو و در پروفایل عمومی نمایش داده می‌شوند.','Choose the languages you teach. These are the languages shown in your class editor and public profile.')}</p></div></div>
  <form className="studio-form" onSubmit={saveTeachingLanguages}>
   <fieldset className="studio-languages" aria-label={t('زبان‌های قابل تدریس','Languages you can teach')} disabled={languageSaving||saving}>
    {languageCodes.map(code=><label className="studio-language-choice" key={code} data-selected={chosenLanguages.includes(code)}>
     <Checkbox checked={chosenLanguages.includes(code)} onCheckedChange={value=>toggleLanguage(code,value===true)}/>{t(languages[code][0],languages[code][1])}
    </label>)}
   </fieldset>
   {!chosenLanguages.length&&<p className="small muted">{t('دست‌کم یک زبان انتخاب کنید.','Select at least one language.')}</p>}
   <div className="form-actions"><button type="submit" className="btn primary" disabled={!languageDraft?.length||languageSaving||saving}><Check size={16}/>{t('ذخیرهٔ زبان‌های تدریس','Save teaching languages')}</button></div>
  </form>
 </section>
 <section className="panel"><div className="panel-head"><div><h2>{t('پروفایل عمومی','Public profile')}</h2><p>{t('نام، عنوان و معرفی که زبان‌آموزان در پروفایل می‌بینند.','Name, headline and introduction shown to learners.')}</p></div></div>
 <form className="studio-form" onSubmit={publishProfile}><LanguageSettings source={source} target={target} lang={lang} t={t} prefix="profile-text" setSource={v=>update('contentLocale',v)} setTarget={setPicked}/><div className="studio-profile-intro form-grid">
  <TextPair {...pair} label={t('نام نمایشی','Display name')} base={profile.name} translated={translated.name} max={100} required onBase={v=>update('name',v)} onTranslated={v=>translate('name',v)}/>
  <TextPair {...pair} label={t('عنوان معرفی','Headline')} base={profile.headline} translated={translated.headline} max={150} onBase={v=>update('headline',v)} onTranslated={v=>translate('headline',v)}/>
  <TextPair {...pair} label={t('دربارهٔ من','About me')} base={profile.bio} translated={translated.bio} max={5000} area onBase={v=>update('bio',v)} onTranslated={v=>translate('bio',v)}/>
 </div>{(workspaceProfile.bio||workspaceProfile.nameEn||workspaceProfile.nameFa||workspaceProfile.specializationEn)&&<button className="btn compact studio-reuse" type="button" onClick={reuseAccountText}>{t('پرکردن فیلدهای خالی با اطلاعات قبلی حساب','Fill blank fields from account details')}</button>}{saveButton(true)}</form></section><section className="panel profile-resume-panel"><form className="studio-form" onSubmit={publishProfile}>  <fieldset className="studio-group studio-resume-section"><legend>{t('رزومه و تخصص‌ها','Qualifications & specialties')}</legend><div className="form-grid">
   <label className="field"><span>{t('سابقه تدریس (سال)','Teaching experience (years)')}</span><NumberInput type="number" placeholder={t('مثلاً ۵ سال','e.g. 5 years')} min={0} max={70} value={profile.experience} onChange={e=>update('experience',Number(e.target.value))} required/></label>
   <div className="field"><label htmlFor="portfolio-education">{t('مدرک تحصیلی','Qualification')}</label><SelectField lang={lang} id="portfolio-education" label={t('مدرک تحصیلی','Qualification')} value={profile.educationLevel||'unset'} onChange={v=>update('educationLevel',v==='unset'?'':v)} options={[[ "unset",t('انتخاب نشده','Not specified')],...Object.entries(educationLevels).map(([key,label])=>[key,t(label[0],label[1])] as const)]}/></div>
   <TextPair {...pair} label={t('رشتهٔ تحصیلی','Field of study')} base={profile.educationField??profile.education} translated={translated.educationField} max={2000} onBase={v=>update('educationField',v)} onTranslated={v=>translate('educationField',v)}/>
   {(['specialties','certificates'] as const).map(type=>{const label=type==='specialties'?t('تخصص‌ها','Specialties'):t('گواهی‌ها و دستاوردها','Certificates & achievements');const key=type==='specialties'?'specialtyItems':'certificateItems';return <div className="studio-text-pair wide" key={type}><PortfolioItems title={label+' · '+t(languages[source][0],languages[source][1])} placeholder={label} items={portfolioItems(profile,type)} onChange={v=>update(key,v)} t={t}/><PortfolioItems title={label+' · '+t(languages[target][0],languages[target][1])} placeholder={label} items={translated[key]??[]} onChange={v=>translate(key,v)} t={t}/></div>})}
  </div></fieldset>{saveButton(true)}</form></section>{account({gender:profile.gender??'unspecified',onSaveGender:saveAccountGender})}<TeacherVideoSettings t={t} published={profile.published}/>{access}</div></TabsContent>
</Tabs><AlertDialog open={!!remove} onOpenChange={v=>{if(!v&&!deleting)setRemove(null)}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t('این مقاله حذف شود؟','Delete this article?')}</AlertDialogTitle><AlertDialogDescription>{t('متن مقاله حذف می‌شود و قابل بازگشت نیست. برای پنهان کردن موقت، می‌توانید وضعیت آن را پیش‌نویس کنید.','The article will be permanently deleted. To hide it temporarily, change its status to draft instead.')}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={deleting}>{t('انصراف','Cancel')}</AlertDialogCancel><AlertDialogAction disabled={deleting} onClick={e=>{e.preventDefault();deleteArticle()}}>{t('حذف مقاله','Delete article')}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></div>
}
export function AdminInbox({lang}:{lang:Lang}){const t=useSiteText(lang);const [requests,setRequests]=useState<Inquiry[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[active,setActive]=useState<string|null>(null),[filter,setFilter]=useState('all');async function load(){setLoading(true);setError('');try{const r=await fetch('/api/admin/requests',{cache:'no-store'});const j=await r.json() as {requests:Inquiry[],error?:string};if(!r.ok)throw Error(j.error);setRequests(j.requests);setActive(v=>v||j.requests[0]?.id||null)}catch(e){setError((e as Error).message)}finally{setLoading(false)}}useEffect(()=>{load()},[]);const visible=requests.filter(x=>filter==='all'||x.status===filter),selected=visible.find(x=>x.id===active)||visible[0];return <><div className="page-heading"><div><h1>{t('صندوق مدیریت','Administrator inbox')}</h1><p>{t('پیام‌های تماس و درخواست‌های انتخاب معلم را اینجا پیگیری کنید.','Follow up on contact messages and teacher requests here.')}</p></div><button className="btn" onClick={load} disabled={loading} data-action="info"><RefreshCw/>{t('تازه‌سازی','Refresh')}</button></div>{error&&<div className="save-error" role="alert">{error}</div>}<div className="filters"><SelectField lang={lang} value={filter} onChange={setFilter} label={t('وضعیت درخواست','Request status')} options={[["all",t('همه درخواست‌ها','All requests')],["new",t('جدید','New')],["reviewing",t('در حال پیگیری','In progress')],["closed",t('بسته‌شده','Closed')]]}/><span className="small muted">{new Intl.NumberFormat(lang==='fa'?'fa-IR':'en-US').format(visible.length)} {t('درخواست','requests')}</span></div>{loading?<PageSkeleton compact label={t('در حال دریافت پیام‌ها…','Loading messages…')}/>:<div className="inbox-layout"><div className="inbox-list">{visible.map(r=><button key={r.id} className={'inbox-message '+(selected?.id===r.id?'active':'')} onClick={()=>setActive(r.id)}><div><strong>{r.name}</strong><span className={'badge '+(r.status==='new'?'':r.status==='reviewing'?'amber':'gray')}>{r.status==='new'?t('جدید','New'):r.status==='reviewing'?t('در حال پیگیری','In progress'):t('بسته‌شده','Closed')}</span></div><p>{r.kind==='class'?t('درخواست کلاس با ','Class with ')+r.teacherName:t('پیام فرم تماس','Contact form message')}</p><small>{new Intl.DateTimeFormat(lang==='fa'?'fa-IR':'en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(r.createdAt))}</small></button>)}{!visible.length&&<Placeholder text={t('درخواستی در این وضعیت ندارید.','No requests in this status.')}/>}</div>{selected&&<InquiryDetail key={selected.id+':'+selected.version} request={selected} lang={lang} onSaved={updated=>setRequests(requests.map(r=>r.id===updated.id?updated:r))}/>}</div>}</>}
