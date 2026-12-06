import {z} from 'zod';
import {sessionSchema,workspaceSchema,type Workspace} from './model.ts';

const fieldsSchema=workspaceSchema.pick({
 demo:true,profile:true,students:true,assessments:true,messages:true,memos:true,
 openCourses:true,extraClassPricing:true,paymentTemplate:true,
}).partial().extend({
 openCourses:workspaceSchema.shape.openCourses.nullable(),
 extraClassPricing:workspaceSchema.shape.extraClassPricing.nullable(),
 paymentTemplate:workspaceSchema.shape.paymentTemplate.nullable(),
}).strict();

const sessionChangesSchema=z.object({
 upsert:z.array(sessionSchema).max(10000),
 removed:z.array(z.string().min(1).max(80)).max(10000),
 order:z.array(z.string().min(1).max(80)).max(10000).optional(),
}).strict();

const patchSchema=z.object({fields:fieldsSchema,sessions:sessionChangesSchema.optional()}).strict();
type WorkspacePatch=z.input<typeof patchSchema>;

export function workspacePatch(previous:Workspace,next:Workspace):WorkspacePatch{
 const fields:WorkspacePatch['fields']={};
 for(const field of Object.keys(fieldsSchema.shape) as (keyof typeof fieldsSchema.shape)[]){
  if(previous[field]!==next[field]&&JSON.stringify(previous[field])!==JSON.stringify(next[field]))
   Object.assign(fields,{[field]:next[field]??null});
 }
 if(previous.sessions===next.sessions)return {fields};
 const before=new Map(previous.sessions.map(session=>[session.id,session]));
 const after=new Set(next.sessions.map(session=>session.id));
 const upsert=next.sessions.filter(session=>before.get(session.id)!==session&&JSON.stringify(before.get(session.id))!==JSON.stringify(session));
 const removed=previous.sessions.filter(session=>!after.has(session.id)).map(session=>session.id);
 const expectedOrder=[...previous.sessions.filter(session=>after.has(session.id)),...upsert.filter(session=>!before.has(session.id))];
 const order=next.sessions.some((session,index)=>session.id!==expectedOrder[index]?.id)?next.sessions.map(session=>session.id):undefined;
 return {fields,sessions:{upsert,removed,order}};
}

export function applyWorkspacePatch(previous:Workspace,value:unknown):Workspace{
 const patch=patchSchema.parse(value);
 const {openCourses,extraClassPricing,paymentTemplate,...fields}=patch.fields;
 const next={...previous,...fields,
  ...(openCourses!==undefined?{openCourses:openCourses??undefined}:{}),
  ...(extraClassPricing!==undefined?{extraClassPricing:extraClassPricing??undefined}:{}),
  ...(paymentTemplate!==undefined?{paymentTemplate:paymentTemplate??undefined}:{}),
 };
 if(!patch.sessions)return next;
 const {upsert,removed,order}=patch.sessions;
 const sessions=new Map(previous.sessions.map(session=>[session.id,session]));
 for(const id of removed)sessions.delete(id);
 for(const session of upsert)sessions.set(session.id,session);
 if(!order)return {...next,sessions:[...sessions.values()]};
 if(order.length!==sessions.size||new Set(order).size!==order.length||order.some(id=>!sessions.has(id)))throw new Error('Invalid session order.');
 return {...next,sessions:order.map(id=>sessions.get(id)!)};
}
