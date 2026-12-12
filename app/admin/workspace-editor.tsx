'use client';
import {SearchableNativeSelect} from '@/components/searchable-select';
import {useSiteConfirmation} from '@/components/site-confirmation';
import {SearchInput} from '@/components/search-input';
import {NumberInput} from '@/components/number-input';
import {CommissionSettings} from '@/components/commission-settings';
import {TeacherMessenger} from '@/components/direct-messenger';
import {SessionNotebook} from '@/components/session-notebook';
import {FeeBreakdown} from '@/components/fee-breakdown';
import {sessionNotes,withSessionNotes} from '@/lib/session-notes';
import type {Session} from '@/lib/model';
import {pricingFor,proportionalFee,changeSessionStatus} from '@/lib/session-policy';
import {RichTextEditor} from '@/components/rich-text-editor';
import {useState,type ReactNode} from 'react';
import {AmountInput} from '@/components/amount-input';
import {billable,formatMoney,levels,skillKeys,type Workspace,type Skills} from '@/lib/model';

const options=<T extends string>(values:readonly T[])=>values.map(v=>[v,v] as const);
const currencies=[['TOMAN','تومان'],['USD','دلار آمریکا']] as const;
const formats=[['online','آنلاین'],['in-person','حضوری']] as const;
const statuses=[['scheduled','برنامه‌ریزی‌شده'],['held','برگزارشده'],['cancelled','لغوشده']] as const;
const reasons=[['teacher','از طرف معلم'],['student','از طرف شاگرد'],['no-show','عدم حضور']] as const;
const skillLabels={listening:'شنیدن',speaking:'گفتار',reading:'خواندن',writing:'نوشتن'};
const tabs=[['profile','حساب معلم'],['students','زبان‌آموزان'],['sessions','جلسه‌ها'],['assessments','ارزیابی‌ها'],['messages','پیام‌ها'],['memos','یادداشت‌های معلم']] as const;
export type Tab=typeof tabs[number][0];
export function Field({label,value,onChange,type='text',max,required=false,area=false}:{label:string;value?:string;onChange:(v:string)=>void;type?:string;max?:number;required?:boolean;area?:boolean}){
 return area?<div className="field">{label}<RichTextEditor value={value??''} onChange={onChange} maxLength={max} required={required} label={label} compact/></div>:<label className="field">{label}<input dir={type==='text'?'auto':'ltr'} type={type} value={value??''} onChange={e=>onChange(e.target.value)} maxLength={max} required={required}/></label>
}
export function Select<V extends string>({label,value,onChange,items}:{label:string;value:V;onChange:(v:V)=>void;items:readonly (readonly [V,string])[]}){
 return <label className="field">{label}<SearchableNativeSelect value={value} onChange={e=>onChange(e.target.value as V)}>{items.map(([id,name])=><option value={id} key={id}>{name}</option>)}</SearchableNativeSelect></label>
}
export function Numeric({label,value,onChange,min=0,max=100000000,step=1}:{label:string;value:number;onChange:(v:number)=>void;min?:number;max?:number;step?:number}){
 return <label className="field">{label}<NumberInput type="number" placeholder={max===9?'مثلاً ۶٫۵ از ۹':max===300?'مثلاً ۶۰ دقیقه':max===70?'مثلاً ۵ سال':String(min)+' تا '+String(max)} dir="ltr" min={min} max={max} step={step} value={Number.isNaN(value)?'':value} onChange={e=>onChange(e.target.valueAsNumber)} required/></label>
}
function Scores({skills,set}:{skills:Skills;set:(v:Skills)=>void}){
 return <fieldset className="admin-fieldset"><legend>نمرهٔ مهارت‌ها (از ۹)</legend><div className="form-grid">{skillKeys.map(k=><Numeric key={k} label={skillLabels[k]} min={0} max={9} step={.5} value={skills[k]} onChange={v=>set({...skills,[k]:v})}/>)}</div></fieldset>;
}
function Check({label,value,onChange}:{label:string;value:boolean;onChange:(v:boolean)=>void}){
 return <label><input type="checkbox" checked={value} onChange={e=>onChange(e.target.checked)}/> {label}</label>;
}
export function RecordForm<T>({value,save,fields,locked=false}:{value:T;save:(v:T)=>Promise<void>;fields:(v:T,set:(update:Partial<T>)=>void)=>ReactNode;locked?:boolean}){
 const [draft,setDraft]=useState(value),[busy,setBusy]=useState(false),[note,setNote]=useState('');
 return <form className="account-fields admin-record-form" onSubmit={async e=>{e.preventDefault();if(busy||locked)return;setBusy(true);setNote('');try{await save(draft);setNote('تغییرات ذخیره شد.')}catch(err){setNote((err as Error).message)}finally{setBusy(false)}}}>
 {locked&&<p className="status-help">این جلسه تسویه شده و جزئیات آن برای حفظ سابقهٔ مالی فقط قابل مشاهده است.</p>}
 <fieldset className="admin-fieldset" disabled={locked||busy}>{fields(draft,patch=>setDraft(d=>({...d,...patch})))}</fieldset>
 {!locked&&<div className="actions"><button className="btn primary" disabled={busy} data-action="save">{busy?'در حال ذخیره…':'ذخیرهٔ تغییرات'}</button><button className="btn" type="button" disabled={busy} onClick={()=>{setDraft(value);setNote('تغییرات ذخیره‌نشده کنار گذاشته شد.')}} data-action="neutral">انصراف از تغییرات</button></div>}
 {note&&<p className="status-help" role="status">{note}</p>}</form>;
}
const displayDate=(value:string)=>value.slice(0,10);
const inputTimestamp=(previous:string,value:string)=>value?(value===displayDate(previous)?previous:value+'T12:00:00.000Z'):'';
function Records<T extends {id:string}>({rows,title,subtitle,empty,children}:{rows:T[];title:(row:T)=>string;subtitle:(row:T)=>string;empty:string;children:(row:T)=>ReactNode}){
 const [selected,setSelected]=useState(''),[query,setQuery]=useState(''),[limit,setLimit]=useState(20);
 const filtered=rows.filter(r=>(title(r)+' '+subtitle(r)).toLowerCase().includes(query.trim().toLowerCase()));
 return <div className="account-fields">
 {rows.length>0&&<label className="field">جست‌وجوی پرونده<SearchInput value={query} onChange={e=>{setQuery(e.target.value);setLimit(20)}} placeholder="نام یا جزئیات…"/></label>}
 {!filtered.length&&<p className="status-help">{rows.length?'نتیجه‌ای پیدا نشد.':empty}</p>}
 {filtered.slice(0,limit).map(row=><div className="admin-record" key={row.id}><button type="button" className="admin-record-toggle" aria-expanded={selected===row.id} onClick={()=>setSelected(selected===row.id?'':row.id)}><span><strong dir="auto">{title(row)}</strong><small dir="auto">{subtitle(row)}</small></span><span className="badge">{selected===row.id?'بستن':'مشاهده و ویرایش'}</span></button>{selected===row.id&&children(row)}</div>)}
 {filtered.length>limit&&<button className="btn" type="button" onClick={()=>setLimit(l=>l+20)}>نمایش موارد بیشتر ({filtered.length-limit})</button>}
 </div>;
}
export function WorkspaceEditor({data,version,onSave,ownerId,allowedTabs,onReload,canDelete=false}:{ownerId?:string;data:Workspace;version:number;allowedTabs?:Tab[];onReload?:()=>Promise<void>;canDelete?:boolean;onSave:(data:Workspace,version:number)=>Promise<void>}){
 const confirmAction=useSiteConfirmation();
 const visibleTabs=tabs.filter(([id])=>!allowedTabs||allowedTabs.includes(id));
 const [tab,setTab]=useState<Tab>(allowedTabs?.[0]??'students'),[studentFilter,setStudentFilter]=useState('');
 const [studentPreview,setStudentPreview]=useState<string[]|null>(null);
 const students=studentPreview??[studentFilter];
 const matchesStudent=(id:string)=>students.includes('')||students.includes(id);
 const rosterRows=data.students.filter(s=>matchesStudent(s.id)),sessionRows=data.sessions.filter(s=>matchesStudent(s.studentId)),assessmentRows=data.assessments.filter(a=>matchesStudent(a.studentId));
 const roster=data.students.map(s=>[s.id,s.name] as const);
 const names=new Map(roster);
 const studentName=(id:string)=>names.get(id)??'زبان‌آموز';
 const save=async(p:Partial<Workspace>)=>onSave({...data,...p},version);
 return <div className="account-fields"><div className="admin-nav" role="group" aria-label="بخش‌های پرونده">{visibleTabs.map(([id,label])=><button key={id} className="btn" type="button" aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}{id!=='profile'&&<span className="badge">{data[id].length.toLocaleString('fa-IR')}</span>}</button>)}</div>
 {visibleTabs.some(([id])=>id==='students')&&<label className="field">نمایش زبان‌آموز<SearchableNativeSelect value={studentFilter} onSearch={setStudentPreview} onChange={e=>setStudentFilter(e.target.value)}><option value="">همهٔ زبان‌آموزان</option>{roster.map(([id,name])=><option key={id} value={id}>{name}</option>)}</SearchableNativeSelect></label>}
 {data.demo&&<p className="status-help">این فضای کاری در حالت نمونه است.</p>}
 {tab==='profile'&&<RecordForm value={data.profile} save={profile=>save({profile})} fields={(p,set)=><div className="form-grid">
 <Field label="نام فارسی" value={p.nameFa??p.name} onChange={nameFa=>set({nameFa,name:nameFa.trim()||p.nameEn||p.name})} max={100}/><Field label="نام انگلیسی" value={p.nameEn} onChange={nameEn=>set({nameEn,name:p.nameFa?.trim()||nameEn.trim()||p.name})} max={100}/>
 <Select label="جنسیت" value={p.gender??'unspecified'} onChange={gender=>set({gender})} items={[[ 'unspecified','ثبت نشده'],['man','آقا'],['woman','خانم'],['other','دیگر']]}/>
 <Field label="ایمیل" type="email" required value={p.email} onChange={email=>set({email})} max={200}/><Field label="شماره تماس" type="tel" required value={p.phone} onChange={phone=>set({phone})} max={30}/>
 <Field label="تخصص" value={p.specialization} onChange={specialization=>set({specialization})} max={100}/><Field label="تخصص به انگلیسی" value={p.specializationEn} onChange={specializationEn=>set({specializationEn})} max={100}/>
 <Select label="تقویم" value={p.calendar} onChange={calendar=>set({calendar})} items={[[ 'auto','خودکار'],['persian','شمسی'],['gregory','میلادی']]}/><Select label="ارز پیش‌فرض" value={p.currency} onChange={currency=>set({currency})} items={currencies}/>
 <Field label="معرفی" value={p.bio} onChange={bio=>set({bio})} area max={1500}/>
 </div>}/>}
 {tab==='students'&&<Records key="students" rows={rosterRows} title={s=>s.name} subtitle={s=>[s.level,s.email,formatMoney(s.rate,s.currency)].join(' · ')} empty="زبان‌آموزی ثبت نشده است.">{s=><><div className="actions">{canDelete&&ownerId&&<DeleteLearner ownerId={ownerId} studentId={s.id} name={s.name} onDeleted={onReload}/>}<button className="btn info" type="button" onClick={()=>{setStudentFilter(s.id);setTab('sessions')}}>کلاس‌ها و شهریهٔ این زبان‌آموز</button></div>{ownerId&&<CommissionSettings key={s.id+':commission:'+version} ownerId={ownerId} studentId={s.id} onSaved={onReload}/>}<RecordForm key={s.id+':'+version} value={s} save={v=>save({students:data.students.map(x=>x.id===v.id?v:x)})} fields={(p,set)=><><div className="form-grid">
 <Field label="نام" value={p.name} onChange={name=>set({name})} required max={100}/><Field label="ایمیل" type="email" value={p.email} onChange={email=>set({email})} required max={200}/><Field label="شماره تماس" type="tel" value={p.phone} onChange={phone=>set({phone})} required max={22}/><Field label="تاریخ شروع" type="date" value={displayDate(p.since)} onChange={since=>set({since})}/>
 <Select label="سطح" value={p.level} onChange={level=>set({level})} items={options(levels)}/><Select label="جنسیت" value={p.gender} onChange={gender=>set({gender})} items={[[ 'unspecified','ثبت نشده'],['male','آقا'],['female','خانم']]}/>
 <label className="field">شهریهٔ هر جلسه<AmountInput key={p.currency} required value={p.rate} currency={p.currency} onAmountChange={v=>set({rate:Number(v)})}/></label><Select label="واحد پول" value={p.currency} onChange={currency=>set({currency})} items={currencies}/><Numeric label="مدت جلسه (دقیقه)" min={15} max={300} value={p.duration} onChange={duration=>set({duration,...(Number.isFinite(duration)&&duration>0?{rate:proportionalFee(p.duration>=15?p.rate:s.rate,p.duration>=15?p.duration:s.duration,duration,p.currency)}:{})})}/>
 </div><Scores skills={p.skills} set={skills=>set({skills})}/></>}/><div className="classroom-danger-zone"><button className="btn compact danger" type="button" onClick={async()=>{if(await confirmAction(s.suspended?'learnerActivate':'learnerSuspend'))void save({students:data.students.map(x=>x.id===s.id?{...x,suspended:s.suspended?undefined:true}:x)})}}>{s.suspended?'فعال‌کردن زبان‌آموز':'تعلیق زبان‌آموز'}</button></div></>}</Records>}
 {tab==='sessions'&&<Records key="sessions" rows={sessionRows} title={s=>studentName(s.studentId)} subtitle={s=>[s.date,s.time,statuses.find(([k])=>k===s.status)?.[1],s.paid?'تسویه‌شده':formatMoney(s.rate,s.currency)].join(' · ')} empty="جلسه‌ای ثبت نشده است.">{s=><><AdminSessionNotes session={s} onSave={v=>save({sessions:data.sessions.map(x=>x.id===v.id?v:x)})}/><FeeBreakdown session={s}/>{ownerId&&<CommissionSettings ownerId={ownerId} sessionId={s.id} onSaved={async()=>{const r=await fetch('/api/admin/teachers?id='+encodeURIComponent(ownerId),{cache:'no-store'});if(!r.ok)throw Error('دریافت پرونده ناموفق بود.');const j=await r.json() as {workspace:{data:Workspace;version:number}};await onSave(j.workspace.data,j.workspace.version)}}/>}<RecordForm value={s} locked={s.paid&&!data.demo} save={v=>save({sessions:data.sessions.map(x=>x.id===v.id?v:x)})} fields={(p,set)=><div className="form-grid">
 <Select label="زبان‌آموز" value={p.studentId} onChange={studentId=>set({studentId})} items={roster}/><Field label="تاریخ جلسه" type="date" value={p.date} onChange={date=>set({date})} required/><Field label="ساعت شروع" type="time" value={p.time} onChange={time=>set({time})} required/><Numeric label="مدت (دقیقه)" min={15} max={300} value={p.duration} onChange={duration=>{const student=data.students.find(x=>x.id===p.studentId)!;const base=pricingFor(p.duration>=15?p:{...p,duration:s.duration,rate:s.rate},student);set({duration,...(Number.isFinite(duration)&&duration>0?{pricing:base,rate:proportionalFee(base.baseRate,base.baseDuration,duration,base.currency),currency:base.currency}:{})})}}/>
 <Select label="نوع کلاس" value={p.type} onChange={type=>set({type})} items={formats}/><Select label="وضعیت" value={p.status} onChange={status=>set({...changeSessionStatus(p,status),...(status!=='cancelled'||p.cancelReason==='teacher'?{charge:false,paid:false,paidAt:''}:{}),...(status==='scheduled'||(status==='cancelled'&&(p.cancelReason==='teacher'||!p.charge))?{paid:false,paidAt:''}:{})})} items={statuses}/>
 {p.status==='cancelled'&&<><Select label="دلیل لغو" value={p.cancelReason} onChange={cancelReason=>set({cancelReason,...(cancelReason==='teacher'?{charge:false,paid:false,paidAt:''}:{})})} items={reasons}/>{p.cancelReason!=='teacher'&&<Check label="شهریهٔ لغو ثبت شود" value={p.charge} onChange={charge=>set({charge,...(!charge?{paid:false,paidAt:''}:{})})}/>}</>}
 <label className="field">شهریه<AmountInput key={p.currency} required value={p.rate} currency={p.currency} onAmountChange={v=>set({rate:Number(v),pricing:{baseRate:Number(v),baseDuration:p.duration>=15?p.duration:(p.pricing?.baseDuration??s.duration),currency:p.currency}})}/></label><Select label="واحد پول" value={p.currency} onChange={currency=>set({currency,pricing:{baseRate:p.rate,baseDuration:p.duration>=15?p.duration:(p.pricing?.baseDuration??s.duration),currency}})} items={currencies}/>
 {billable(p)&&<Check label="جلسه تسویه شده است" value={p.paid} onChange={paid=>set({paid,paidAt:paid?new Date().toISOString():''})}/>}
 
 </div>}/>{s.status==='scheduled'&&<div className="classroom-danger-zone"><button className="btn compact danger" type="button" onClick={async()=>{if(await confirmAction(s.suspended?'sessionActivate':'sessionSuspend'))void save({sessions:data.sessions.map(x=>x.id===s.id?{...x,suspended:s.suspended?undefined:true}:x)})}}>{s.suspended?'فعال‌کردن جلسه':'تعلیق جلسه'}</button></div>}</>}</Records>}
 {tab==='memos'&&<Records key="memos" rows={data.memos??[]} title={m=>m.title} subtitle={m=>m.updatedAt} empty="یادداشتی ثبت نشده است.">{m=><RecordForm value={m} save={v=>save({memos:data.memos.map(x=>x.id===v.id?{...v,updatedAt:new Date().toISOString()}:x)})} fields={(p,set)=><><Field label="عنوان یادداشت" value={p.title} max={120} required onChange={title=>set({title})}/><Field label="متن یادداشت" value={p.body} area max={10000} required onChange={body=>set({body})}/><Check label="سنجاق‌شده" value={p.pinned} onChange={pinned=>set({pinned})}/></>}/>}</Records>}
 {tab==='assessments'&&<Records key="assessments" rows={assessmentRows} title={a=>studentName(a.studentId)} subtitle={a=>[displayDate(a.date),a.note.slice(0,95)].filter(Boolean).join(' · ')} empty="ارزیابی‌ای ثبت نشده است.">{a=><RecordForm value={a} save={v=>save({assessments:data.assessments.map(x=>x.id===v.id?v:x)})} fields={(p,set)=><><div className="form-grid"><Select label="زبان‌آموز" value={p.studentId} onChange={studentId=>set({studentId})} items={roster}/><Field label="تاریخ ارزیابی" type="date" value={displayDate(p.date)} onChange={v=>set({date:inputTimestamp(p.date,v)})} required/></div><Scores skills={p.skills} set={skills=>set({skills})}/><Field label="بازخورد" value={p.note} onChange={note=>set({note})} area max={2000}/></>}/>}</Records>}
 {tab==='messages'&&ownerId&&<TeacherMessenger key={studentFilter} students={rosterRows} teacherId={ownerId} legacy={data.messages}/>}
 </div>;
}

function AdminSessionNotes({session,onSave}:{session:Session;onSave:(s:Session)=>Promise<void>}){const [s,setS]=useState(session),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');const [previousSession,setPreviousSession]=useState(session);if(session!==previousSession){setPreviousSession(session);setS(session)}return <div className="admin-session-notes"><SessionNotebook session={s} onChange={setS} draft={draft} onDraft={setDraft} disabled={busy}/>{error&&<p role="alert">{error}</p>}<button className="btn" type="button" disabled={busy} onClick={async()=>{setBusy(true);try{const next=draft.trim()?withSessionNotes(s,[...sessionNotes(s),{id:crypto.randomUUID(),text:draft.trim(),createdAt:new Date().toISOString(),status:s.status}]):s;await onSave(next);setDraft('');setS(next)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}} data-action="save">ذخیره یادداشت‌های کلاس</button></div>}

function DeleteLearner({ownerId,studentId,name,onDeleted}:{ownerId:string;studentId:string;name:string;onDeleted?:()=>Promise<void>}){const confirmAction=useSiteConfirmation();const [busy,setBusy]=useState(false),[error,setError]=useState('');return <><button className="btn danger" type="button" disabled={busy} onClick={async()=>{if(!await confirmAction('learnerDelete',{name,danger:true}))return;setBusy(true);try{const r=await fetch('/api/admin/accounts',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({teacherId:ownerId,studentId})});if(!r.ok)throw Error('حذف انجام نشد.');await onDeleted?.()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}} data-action="danger">حذف زبان‌آموز</button>{error&&<p role="alert">{error}</p>}</>}
