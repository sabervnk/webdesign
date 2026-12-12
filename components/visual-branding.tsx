'use client';
import {NativeImage} from '@/components/native-image';
import {useState,type ChangeEvent,type CSSProperties} from 'react';
import {Check,ImagePlus,RotateCcw,Save,Palette,ExternalLink,Sun,Moon} from 'lucide-react';
import type {CopyValues} from '@/lib/site-copy';
import {activeBrandingPreset,brandPalette,brandingDefaults,brandingError,brandingKeys,brandingPresets,brandingThemes,contrast,mixBrandColors,presetPalette,validColor,type BrandColorKey} from '@/lib/site-branding';

type Data={values:CopyValues;version:number};
const labels:Record<BrandColorKey,string>={'site.color.primary':'رنگ اصلی دکمه‌ها و لینک‌ها','site.color.hero':'پس‌زمینهٔ بخش آغازین','site.color.highlight':'رنگ تأکیدی روی بنر'};

async function pngFromImage(file:File){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8_000_000)throw Error('فایل باید PNG، JPG یا WebP و حداکثر ۸ مگابایت باشد.');
 const url=URL.createObjectURL(file);
 try{
  const image=await new Promise<HTMLImageElement>((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('تصویر باز نشد.'));im.src=url});
  const w=image.naturalWidth,h=image.naturalHeight;
  if(w<64||h<64||w>4096||h>4096||w/h>5||h/w>5)throw Error('لوگو باید بین ۶۴ و ۴۰۹۶ پیکسل باشد و نسبت طول به عرض از ۵:۱ بیشتر نشود.');
  const scale=Math.min(1,2048/Math.max(w,h)),canvas=document.createElement('canvas');canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('مرورگر امکان پردازش تصویر را ندارد.');ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!blob||blob.size>2_000_000)throw Error('فایل خروجی بیش از ۲ مگابایت است. لوگو را کوچک‌تر یا کم‌حجم‌تر کنید.');return blob;
 }finally{URL.revokeObjectURL(url)}
}

export function VisualBranding({data,onSaved,onRefresh}:{data:Data;onSaved:(value:Data)=>void;onRefresh:()=>Promise<void>}){
 const [colors,setColors]=useState(()=>brandPalette(data.values));
 const [previewMode,setPreviewMode]=useState<'light'|'dark'>('light');
 const [logo,setLogo]=useState(()=>data.values['site.logo']?.fa||'');
 const [error,setError]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 const savedColors=brandPalette(data.values);
 const changed=brandingKeys.some(k=>colors[k].toLowerCase()!==savedColors[k].toLowerCase())||logo!==(data.values['site.logo']?.fa||'');
 const problem=brandingError(colors);
 const selected=activeBrandingPreset(colors);
 const preview=brandingThemes(colors)[previewMode];
 const heroContrast=contrast(preview['--home-highlight'],mixBrandColors(preview['--home-base'],'#ffffff',.82));
 const buttonContrast=contrast(preview['--primary'],preview['--primary-foreground']);
 const number=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2});
 const previewStyle={
  '--preview-hero':preview['--home-base'],'--preview-highlight':preview['--home-highlight'],
  '--preview-primary':preview['--primary'],'--preview-on-primary':preview['--primary-foreground'],
  '--preview-background':preview['--background'],'--preview-card':preview['--card'],
  '--preview-ink':preview['--foreground'],'--preview-muted':preview['--muted-foreground'],
  '--preview-border':preview['--border'],
 } as CSSProperties;
 const update=(key:BrandColorKey,value:string)=>{setColors(c=>({...c,[key]:value}));setStatus('')};
 async function upload(e:ChangeEvent<HTMLInputElement>){const file=e.target.files?.[0];e.target.value='';if(!file)return;setBusy(true);setError('');setStatus('');try{const blob=await pngFromImage(file);const r=await fetch('/api/site-logo',{method:'POST',headers:{'Content-Type':'image/png'},body:blob});const j=await r.json() as {url?:string;error?:string};if(!r.ok||!j.url)throw Error(j.error||'بارگذاری لوگو انجام نشد.');setLogo(j.url);setStatus('لوگو آماده است. برای انتشار، «ذخیرهٔ هویت بصری» را بزنید.')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function save(){if(!changed||busy)return;if(problem){setError(problem);return}setBusy(true);setError('');setStatus('');try{const changes=[...brandingKeys.map(key=>({key,locale:'fa',value:colors[key]})),{key:'site.logo',locale:'fa',value:logo}];const r=await fetch('/api/admin/content',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({changes,version:data.version})});const j=await r.json() as {values:CopyValues;version:number;error?:string};if(r.status===409){await onRefresh();throw Error('محتوای سایت هم‌زمان تغییر کرده است. رنگ‌ها و لوگوی انتخاب‌شده حفظ شدند؛ دوباره ذخیره کنید.')}if(!r.ok)throw Error(j.error||'ذخیره انجام نشد.');onSaved({values:j.values,version:j.version});setStatus('هویت بصری ذخیره شد.')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <section className="cw-branding" aria-labelledby="cw-branding-title"><div className="cw-branding-head"><div><span className="cw-eyebrow"><Palette size={16}/> تنظیمات هویت بصری</span><h2 id="cw-branding-title">رنگ و لوگوی سایت</h2><p>رنگ‌بندی سایت و پنل‌ها را انتخاب و در حالت روشن یا تیره پیش‌نمایش کنید.</p></div><a className="btn" href="/" target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/> مشاهدهٔ سایت</a></div>
 <div className="cw-branding-layout"><div className="cw-branding-fields"><div className="cw-branding-presets" role="group" aria-label="ترکیب‌های پیشنهادی">
 {brandingPresets.map(preset=><button key={preset.id} type="button" disabled={busy}
  aria-pressed={selected?.id===preset.id} onClick={()=>{setColors(presetPalette(preset.colors));setError('');setStatus('')}}>
  <span className="cw-swatches" aria-hidden="true">{preset.colors.map(color=><i key={color} style={{background:color}}/>)}</span>
  <span>{preset.name}</span>{selected?.id===preset.id&&<Check size={15} aria-hidden="true"/>}
 </button>)}</div><div className="cw-color-grid">{brandingKeys.map(k=><label className="cw-color-field" key={k}><span>{labels[k]}</span><span className="cw-color-controls"><input type="color" aria-label={'انتخاب '+labels[k]} value={validColor(colors[k])?colors[k]:brandingDefaults[k]} onChange={e=>update(k,e.target.value)}/><input type="text" dir="ltr" spellCheck={false} aria-label={'کد '+labels[k]} maxLength={7} placeholder={brandingDefaults[k]} value={colors[k]} onChange={e=>update(k,e.target.value)}/></span></label>)}</div>
 <div className="cw-logo-field"><div><strong>لوگوی سایت</strong><p>PNG، JPG یا WebP؛ نسخهٔ PNG با پس‌زمینهٔ شفاف توصیه می‌شود. برای لوگوی افقی نسبت تا ۵:۱ پشتیبانی می‌شود. در سربرگ و پایین صفحه نمایش داده می‌شود.</p></div><label className="btn"><ImagePlus size={17}/> انتخاب تصویر<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={upload} hidden/></label>{logo&&<button type="button" className="btn" disabled={busy} onClick={()=>setLogo('')}>حذف لوگو</button>}</div>
 {problem&&<p className="cw-feedback error" role="alert">{problem}</p>}{error&&<p className="cw-feedback error" role="alert">{error}</p>}{status&&<p className="cw-feedback success" role="status"><Check size={16}/>{status}</p>}<div className="cw-branding-actions"><button type="button" className="btn primary" disabled={!!problem||!changed||busy} onClick={()=>void save()}><Save size={17}/>{busy?'در حال پردازش…':'ذخیرهٔ هویت بصری'}</button><button type="button" className="btn" disabled={busy} onClick={()=>{setColors({...brandingDefaults});setLogo('');setError('');setStatus('')}}><RotateCcw size={16}/> بازگشت به طرح پیش‌فرض</button></div></div>
 <div className="cw-branding-preview" style={previewStyle} data-preview-theme={previewMode}>
  <div className="cw-branding-preview-top"><strong>پیش‌نمایش ترکیب رنگ</strong>
   <div role="group" aria-label="حالت پیش‌نمایش">
    <button type="button" aria-pressed={previewMode==='light'} onClick={()=>setPreviewMode('light')}><Sun size={15} aria-hidden="true"/> روشن</button>
    <button type="button" aria-pressed={previewMode==='dark'} onClick={()=>setPreviewMode('dark')}><Moon size={15} aria-hidden="true"/> تیره</button>
   </div>
  </div>
  <div className="cw-branding-preview-body">
   <div className="cw-branding-preview-header"><span className="cw-branding-preview-logo">{logo?<NativeImage src={logo} alt="پیش‌نمایش لوگو"/>:<Palette size={20}/>}<b>Classer</b></span><span>معلم‌ها · بلاگ · تماس</span></div>
   <div className="cw-branding-preview-hero"><small>فضای یادگیری زبان</small><strong>با معلمی که به تو می‌خورد.</strong><i>دیدن معلم‌ها</i></div>
   <div className="cw-branding-preview-workspace"><div><strong>برنامهٔ کلاس‌ها</strong><small>جلسهٔ مکالمهٔ انگلیسی</small></div><span className="cw-branding-preview-action">ثبت کلاس</span></div>
  </div>
  <dl className="cw-branding-contrast"><div><dt>کنتراست دکمه</dt><dd>{number.format(buttonContrast)} به ۱</dd></div><div><dt>کنتراست تأکید بنر</dt><dd>{number.format(heroContrast)} به ۱</dd></div></dl>
 </div></div></section>
}
