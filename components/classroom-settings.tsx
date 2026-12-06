'use client';
import {useEffectEvent,useEffect,useState} from 'react';
import {defaultClassroomSettings,type ClassroomFeature,type ClassroomSettings as Settings} from '@/lib/classroom-settings';

const labels:Record<ClassroomFeature,string>={
 requests:'درخواست جلسهٔ اضافه',
 files:'ارسال و دسترسی زبان‌آموز به فایل‌های آموزشی',
 availability:'پایان دوره و تعلیق جلسه یا زبان‌آموز',
};

export function ClassroomSettings(){
 const [settings,setSettings]=useState<Settings|null>(null);
 const [saving,setSaving]=useState(false),[error,setError]=useState('');
 async function load(feature?:ClassroomFeature,enabled?:boolean){
  setSaving(true);setError('');
  try{
   const response=await fetch('/api/classroom/settings',feature?{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({feature,enabled})}:{cache:'no-store'});
   if(!response.ok)throw Error('دریافت یا ذخیرهٔ تنظیمات کلاس انجام نشد.');
   setSettings(await response.json() as Settings);
  }catch(e){setError((e as Error).message)}finally{setSaving(false)}
 }
 const refresh=useEffectEvent(load);
 useEffect(()=>{const timer=setTimeout(refresh,0);return()=>clearTimeout(timer)},[]);
 return <section className="panel classroom-settings">
  <div className="panel-head"><h2>کنترل امکانات کلاس</h2></div>
  <div className="panel-body">
   {error&&<p className="form-error" role="alert">{error}</p>}
   {settings?(Object.keys(defaultClassroomSettings) as ClassroomFeature[]).map(feature=><label className="checkbox-line" key={feature}>
    <input type="checkbox" checked={settings[feature]} disabled={saving} onChange={event=>void load(feature,event.target.checked)}/>{labels[feature]}
   </label>):<button type="button" className="btn compact" disabled={saving} onClick={()=>void load()}>{saving?'در حال دریافت…':'دریافت تنظیمات'}</button>}
  </div>
 </section>;
}
