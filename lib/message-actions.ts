import {z} from 'zod';
import {isPlainMessage,plainMessageError} from './plain-message.ts';
import {updateLibrary} from './class-library.ts';
import type {Workspace} from './model.ts';

const scope={studentId:z.string().max(80).optional(),teacherId:z.string().max(160).optional()};
const id=z.string().uuid();
const text=z.string().trim().min(1).max(4000).refine(value=>isPlainMessage(value,4000),plainMessageError);
export const messageAction=z.discriminatedUnion('action',[
 z.object({...scope,action:z.literal('read'),throughId:id}).strict(),
 z.object({...scope,action:z.literal('edit'),id,text}).strict(),
 z.object({...scope,action:z.literal('send'),id,text:z.union([text,z.literal("")]).optional(),libraryIds:z.array(id).min(1).max(50).optional()}).strict(),
]);

export function shareMessageFiles(workspace:Workspace,studentId:string,libraryIds:string[],at:string){
 const ids=[...new Set(libraryIds)];
 const {data}=updateLibrary(workspace,{action:'assign',ids,studentIds:[studentId]},at);
 const byLibrary=new Map((data.classFiles??[]).filter(file=>file.studentId===studentId&&!file.sessionId)
  .map(file=>[file.libraryId??file.id,file.id]));
 return {data,attachmentIds:ids.map(id=>byLibrary.get(id)!)};
}

export function visibleMessageFiles(workspace:Workspace,studentId:string,studentView:boolean,filesEnabled:boolean){
 return new Map((workspace.classFiles??[]).filter(file=>file.studentId===studentId&&(!studentView||(!file.hidden&&filesEnabled)))
  .map(({id,name,type,size})=>[id,{id,name,type,size}]));
}
