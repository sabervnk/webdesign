import {isPlainMessage} from './plain-message.ts';
import {richDelta,richPlain} from './rich-text.ts';

const formatted='chat-rich-v1\n';
export const chatTextLimit=4000;
export const chatPayloadLimit=chatTextLimit+formatted.length;
export const isFormattedChat=(value:string)=>value.startsWith(formatted);
export const chatEditorText=(value:string)=>isFormattedChat(value)?value.slice(formatted.length):isPlainMessage(value,chatTextLimit)?value:richPlain(value);
export const chatPayload=(value:string)=>isPlainMessage(value,chatTextLimit)?value:formatted+value;

export function validChatText(value:string){
 if(!isFormattedChat(value))return isPlainMessage(value,chatTextLimit);
 const content=value.slice(formatted.length);
 if(content.length>chatTextLimit||/^\s*[!@]\[/m.test(content))return false;
 const ops=richDelta(content).ops;
 return ops.some(op=>typeof op.insert==='string'&&/[\p{L}\p{N}\p{Extended_Pictographic}\p{So}]/u.test(op.insert))
  &&ops.every(op=>typeof op.insert==='string'&&(!op.attributes?.link||/^https:\/\//i.test(String(op.attributes.link))));
}
