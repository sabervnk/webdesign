import {z} from 'zod';
import type {Workspace} from './model.ts';
import {libraryNameSchema} from './classroom-schemas.ts';
import {classFileFormat} from './classroom-file.ts';

export type LibraryFile=NonNullable<Workspace['classLibrary']>[number];
type Folder=NonNullable<Workspace['classFolders']>[number];
const idSchema=z.string().uuid();
const destination=idSchema.nullable();
type Assignment=NonNullable<Workspace['classFiles']>[number];
export const libraryActionSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('assign'),ids:z.array(z.string().uuid()).min(1).max(50),
  studentIds:z.array(z.string().min(1).max(80)).min(1).max(2000),sessionId:z.string().min(1).max(80).optional()}),
 z.object({action:z.literal('delete'),id:idSchema}),
 z.object({action:z.literal('createFolder'),id:idSchema,name:libraryNameSchema,parentId:destination}).strict(),
 z.object({action:z.literal('renameFolder'),id:idSchema,name:libraryNameSchema}).strict(),
 z.object({action:z.literal('moveFolder'),id:idSchema,parentId:destination}).strict(),
 z.object({action:z.literal('deleteFolder'),id:idSchema}).strict(),
 z.object({action:z.literal('moveFiles'),ids:z.array(idSchema).min(1).max(50),folderId:destination}).strict(),
 z.object({action:z.literal('renameFile'),id:idSchema,name:libraryNameSchema}).strict(),
]);

export function libraryFiles(workspace:Workspace):LibraryFile[]{
 const existing=workspace.classLibrary??[];
 const legacy=(workspace.classFiles??[]).filter(file=>!file.libraryId).map(({id,name,type,size,at,studentId})=>
  ({id,name,type,size,at,storageStudentId:studentId}));
 return [...existing,...legacy] satisfies LibraryFile[];
}

export function libraryReport(workspace:Workspace,enabled:boolean){
 const shares=new Map<string,Pick<Assignment,'id'|'studentId'|'sessionId'|'hidden'>[]>();
 for(const {id,libraryId,studentId,sessionId,hidden} of workspace.classFiles??[]){
  const key=libraryId??id;
  const recipients=shares.get(key)??[];
  recipients.push({id,studentId,sessionId,hidden});
  shares.set(key,recipients);
 }
 return {enabled,folders:workspace.classFolders??[],files:libraryFiles(workspace).map(item=>{const file={...item};delete file.storageStudentId;return {...file,recipients:shares.get(file.id)??[]}})};
}

export function attachmentStorage(workspace:Workspace,file:Assignment){
 return file.libraryId?(workspace.classLibrary??[]).find(item=>item.id===file.libraryId):
  {id:file.id,storageStudentId:file.studentId};
}

export function libraryFolder(workspace:Workspace,id:string|null):string|undefined{
 if(id===null)return undefined;
 if(!(workspace.classFolders??[]).some(folder=>folder.id===id))throw Error('پوشه پیدا نشد. / Folder not found.');
 return id;
}

function validateFolders(folders:Folder[]){
 const index=new Map(folders.map(folder=>[folder.id,folder]));
 const siblings=new Set<string>();
 for(const folder of folders){
  const sibling=JSON.stringify([folder.parentId,folder.name.toLowerCase()]);
  if(siblings.has(sibling))throw Error('پوشه‌ای با این نام در مقصد وجود دارد. / A folder with this name already exists in the destination.');
  siblings.add(sibling);
  let parent=folder.parentId,depth=1;
  const seen=new Set([folder.id]);
  while(parent){
   if(seen.has(parent)||!index.has(parent))throw Error('مقصد پوشه معتبر نیست. / Invalid folder destination.');
   if(++depth>8)throw Error('حداکثر عمق پوشه‌ها ۸ است. / Folders can be nested up to 8 levels.');
   seen.add(parent);parent=index.get(parent)?.parentId;
  }
 }
}

export function updateLibrary(workspace:Workspace,command:z.infer<typeof libraryActionSchema>,at:string){
 const library=workspace.classLibrary??[];
 const assignments=workspace.classFiles??[];
 const files=new Map(libraryFiles(workspace).map(file=>[file.id,file]));
 const folders=workspace.classFolders??[];
 if(command.action==='createFolder'){
  const parentId=libraryFolder(workspace,command.parentId);
  const prior=folders.find(folder=>folder.id===command.id);
  if(prior?.name===command.name&&prior.parentId===parentId)return {data:workspace};
  if(prior||folders.length>=200)throw Error('پوشه قابل ایجاد نیست. / Could not create the folder.');
  const next=[...folders,{id:command.id,name:command.name,parentId}];
  validateFolders(next);
  return {data:{...workspace,classFolders:next}};
 }
 if(command.action==='renameFolder'||command.action==='moveFolder'||command.action==='deleteFolder'){
  const folder=folders.find(folder=>folder.id===command.id);
  if(!folder)throw Error('پوشه پیدا نشد. / Folder not found.');
  const next=command.action==='deleteFolder'?folders.filter(item=>item.id!==folder.id)
   .map(item=>item.parentId===folder.id?{...item,parentId:folder.parentId}:item):
   folders.map(item=>item.id!==folder.id?item:command.action==='renameFolder'?{...item,name:command.name}:
    {...item,parentId:libraryFolder(workspace,command.parentId)});
  validateFolders(next);
  return {data:{...workspace,classFolders:next,
   classLibrary:command.action==='deleteFolder'?library.map(item=>item.folderId===folder.id?{...item,folderId:folder.parentId}:item):library}};
 }
 if(command.action==='moveFiles'||command.action==='renameFile'){
  const ids=command.action==='moveFiles'?[...new Set(command.ids)]:[command.id];
  const target=command.action==='moveFiles'?libraryFolder(workspace,command.folderId):undefined;
  const changes=new Map<string,LibraryFile>();
  for(const id of ids){
   const file=files.get(id);
   if(!file)throw Error('فایل پیدا نشد. / File not found.');
   if(command.action==='moveFiles')changes.set(id,{...file,folderId:target});
   else{
    const extension=file.name.slice(file.name.lastIndexOf('.'));
    const name=command.name+extension;
    if(name.length>180||classFileFormat(name)?.type!==file.type)throw Error('نام فایل معتبر نیست. / Invalid file name.');
    changes.set(id,{...file,name});
   }
  }
  const next=[...library.filter(file=>!changes.has(file.id)),...changes.values()];
  if(next.length>1000)throw Error('ظرفیت کتابخانه تکمیل شده است. / Library is full.');
  return {data:{...workspace,classLibrary:next,classFiles:assignments.map(file=>{
   const updated=changes.get(file.libraryId??file.id);
   return updated?{...file,libraryId:updated.id,name:updated.name}:file;
  })}};
 }
 if(command.action==='delete'){
  const removed=files.get(command.id);
  if(!removed)throw Error('فایل پیدا نشد. / File not found.');
  return {data:{...workspace,classLibrary:library.filter(file=>file.id!==removed.id),
   classFiles:assignments.filter(file=>(file.libraryId??file.id)!==removed.id)},removed};
 }
 const students=[...new Set(command.studentIds)];
 const roster=new Set(workspace.students.map(student=>student.id));
 if(students.some(id=>!roster.has(id)))throw Error('شاگرد پیدا نشد. / Student not found.');
 if(command.sessionId&&(students.length!==1||!workspace.sessions.some(session=>session.id===command.sessionId&&session.studentId===students[0]))){
  throw Error('جلسه در پروندهٔ این شاگرد پیدا نشد. / Class not found for this student.');
 }
 const existing=new Map(assignments.filter(file=>file.sessionId===command.sessionId)
  .map(file=>[JSON.stringify([file.libraryId??file.id,file.studentId]),file]));
 const additions:Assignment[]=[];
 const restore=new Set<string>(),promote=new Map<string,LibraryFile>();
 for(const id of new Set(command.ids)){
  const file=files.get(id);
  if(!file)throw Error('فایل پیدا نشد. / File not found.');
  if(!library.some(item=>item.id===id))promote.set(id,file);
  const {name,type,size}=file;
  for(const studentId of students){
   const found=existing.get(JSON.stringify([id,studentId]));
   if(found){
    if(found.hidden)restore.add(found.id);
    continue;
   }
   if(assignments.length+additions.length>=5000)throw Error('ظرفیت ارسال فایل تکمیل شده است. / File sharing limit reached.');
   additions.push({id:crypto.randomUUID(),libraryId:id,studentId,sessionId:command.sessionId,name,type,size,at});
  }
 }
 if(library.length+promote.size>1000)throw Error('ظرفیت کتابخانه تکمیل شده است. / Library is full.');
 return {data:{...workspace,classLibrary:[...library,...promote.values()],classFiles:[
  ...assignments.map(file=>promote.has(file.id)||restore.has(file.id)
   ?{...file,libraryId:promote.has(file.id)?file.id:file.libraryId,hidden:restore.has(file.id)?false:file.hidden}:file),
  ...additions,
 ]},removed:undefined};
}
