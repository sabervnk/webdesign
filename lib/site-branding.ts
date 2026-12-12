export const brandingDefaults={
 'site.color.primary':'#147d67',
 'site.color.hero':'#102b25',
 'site.color.highlight':'#d0ee98',
} as const;
export type BrandColorKey=keyof typeof brandingDefaults;
export const brandingKeys=Object.keys(brandingDefaults) as BrandColorKey[];
export const validColor=(value:string)=>/^#[\da-f]{6}$/i.test(value);
const linear=(n:number)=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4;
export function luminance(hex:string){const rgb=[1,3,5].map(i=>linear(parseInt(hex.slice(i,i+2),16)/255));return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722}
export function contrast(a:string,b:string){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
export function brandingError(colors:Record<BrandColorKey,string>){
 if(brandingKeys.some(k=>!validColor(colors[k])))return 'رنگ‌ها باید با قالب شش‌رقمی مثل #147d67 وارد شوند.';
 if(contrast(colors['site.color.primary'],'#ffffff')<4.5)return 'رنگ اصلی روی زمینهٔ سفید خوانا نیست؛ رنگ تیره‌تری انتخاب کنید.';
 if(contrast(colors['site.color.hero'],'#ffffff')<4.5)return 'متن سفید روی رنگ پس‌زمینهٔ بنر خوانا نیست؛ پس‌زمینه را تیره‌تر کنید.';
 const brightest=mixBrandColors(colors['site.color.hero'],'#ffffff',.82);
 if(contrast(brightest,'#f6f8ed')<4.5)return 'متن روشن روی گرادیان بنر خوانا نیست؛ پس‌زمینه را تیره‌تر کنید.';
 if(contrast(brightest,colors['site.color.highlight'])<4.5)return 'رنگ تأکیدی روی پس‌زمینهٔ بنر خوانا نیست؛ تضاد رنگ‌ها را بیشتر کنید.';
 return '';
}

type ThemePreset={
 id:string;name:string;colors:readonly [string,string,string];
 light?:{background:string;foreground:string};
 dark?:{background:string;card:string;foreground:string;muted:string;primary:string};
};

export const brandingPresets:readonly ThemePreset[]=[
 {id:'sapphire-peach',name:'لاجوردی و هلویی',colors:['#1E5B89','#102F46','#FFC897'],
  light:{background:'#F3F7FA',foreground:'#192B39'},
  dark:{background:'#101C27',card:'#182A38',foreground:'#EAF2F9',muted:'#A9BDD0',primary:'#91C7F2'}},
 {id:'indigo-lilac',name:'نیلی و یاسی',colors:['#5140A3','#222349','#DCD1FF'],
  light:{background:'#F7F5FC',foreground:'#202039'},
  dark:{background:'#191827',card:'#242338',foreground:'#F0EDF9',muted:'#BBB5D0',primary:'#B9AAFF'}},
 {id:'burgundy-honey',name:'زرشکی و کرم عسلی',colors:['#87364C','#421F35','#F2C98C'],
  light:{background:'#FAF6F3',foreground:'#30232C'},
  dark:{background:'#221922',card:'#30232D',foreground:'#F9EDF0',muted:'#D4B9C4',primary:'#F1A9BB'}},
 {id:'classic-green',name:'سبز کلاسیک',colors:['#147d67','#102b25','#d0ee98']},
 {id:'modern-blue',name:'آبی معاصر',colors:['#2458a5','#142445','#f4d77a']},
 {id:'creative-purple',name:'بنفش خلاق',colors:['#6740a0','#241a40','#f7d7a5']},
 {id:'warm-brick',name:'آجری گرم',colors:['#a43e39','#392426','#f9d5a5']},
];

export type BrandPalette=Record<BrandColorKey,string>;
export function brandPalette(values:Record<string,{fa?:string}|undefined>):BrandPalette{
 return Object.fromEntries(brandingKeys.map(key=>{
  const value=values[key]?.fa;
  return [key,value&&validColor(value)?value:brandingDefaults[key]];
 })) as BrandPalette;
}
export function presetPalette(colors:ThemePreset['colors']):BrandPalette{
 return {'site.color.primary':colors[0],'site.color.hero':colors[1],'site.color.highlight':colors[2]};
}
export function activeBrandingPreset(colors:BrandPalette){
 return brandingPresets.find(preset=>brandingKeys.every((key,i)=>colors[key].toLowerCase()===preset.colors[i].toLowerCase()));
}
export function mixBrandColors(base:string,other:string,baseWeight:number){
 return '#'+[1,3,5].map(i=>Math.round(parseInt(base.slice(i,i+2),16)*baseWeight+parseInt(other.slice(i,i+2),16)*(1-baseWeight)).toString(16).padStart(2,'0')).join('');
}

function themeTokens({primary,background,card,foreground,muted,onPrimary,dark}:{
 primary:string;background:string;card:string;foreground:string;muted:string;onPrimary:string;dark:boolean;
}){
 const tint=mixBrandColors(primary,card,dark ? .14 : .08);
 const outline=mixBrandColors(foreground,card,dark ? .22 : .13);
 return {
  '--background':background,'--foreground':foreground,'--card':card,'--card-foreground':foreground,
  '--popover':card,'--popover-foreground':foreground,'--primary':primary,'--primary-foreground':onPrimary,
  '--muted':mixBrandColors(foreground,card,dark ? .10 : .045),'--muted-foreground':muted,
  '--secondary':tint,'--secondary-foreground':primary,'--accent':tint,'--accent-foreground':primary,
  '--border':outline,'--input':mixBrandColors(foreground,card,dark ? .52 : .55),'--ring':primary,
  '--sidebar':card,'--sidebar-foreground':muted,'--sidebar-primary':primary,'--sidebar-primary-foreground':onPrimary,
  '--sidebar-accent':tint,'--sidebar-accent-foreground':primary,'--sidebar-border':outline,'--sidebar-ring':primary,
  '--chart-1':primary,
 };
}

export function brandingThemes(colors:BrandPalette){
 const safe=brandPalette(Object.fromEntries(brandingKeys.map(key=>[key,{fa:colors[key]}])));
 const preset=activeBrandingPreset(safe);
 const primary=safe['site.color.primary'],hero=safe['site.color.hero'],highlight=safe['site.color.highlight'];
 const lightSurface=preset?.light??{background:'#f5f7f9',foreground:'#202b3b'};
 const darkSurface=preset?.dark??{
  background:'#101b23',card:'#182630',foreground:'#e6edf1',muted:'#a3b2be',
  primary:preset?.id==='classic-green'?'#63c8aa':mixBrandColors(primary,'#ffffff',.42),
 };
 const shared={'--home-base':hero,'--home-highlight':highlight};
 return {
  light:{...themeTokens({...lightSurface,primary,card:'#ffffff',muted:mixBrandColors(lightSurface.foreground,'#ffffff',.72),onPrimary:'#ffffff',dark:false}),...shared},
  dark:{...themeTokens({...darkSurface,onPrimary:'#101820',dark:true}),...shared},
 };
}

export function brandingCss(colors:BrandPalette){
 const {light,dark}=brandingThemes(colors);
 const args=(tokens:typeof light)=>Object.entries(tokens).map(([key,value])=>key+':'+value).join(';');
 return `html:root{${args(light)};color-scheme:light}html:root.dark{${args(dark)};color-scheme:dark}`;
}
