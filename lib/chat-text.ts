import {isPlainMessage} from './plain-message.ts';
import {richDelta,richPlain} from './rich-text.ts';

const formatted='chat-rich-v1\n';
const reviewFormatted='review-rich-v1\n';
export const chatTextLimit=4000;
export const chatPayloadLimit=chatTextLimit+formatted.length;
export const isFormattedChat=(value:string)=>value.startsWith(formatted);
export const chatEditorText=(value:string)=>isFormattedChat(value)?value.slice(formatted.length):isPlainMessage(value,chatTextLimit)?value:richPlain(value);
export const chatPayload=(value:string)=>isPlainMessage(value,chatTextLimit)?value:formatted+value;

export function validChatText(value:string){
 return validFormattedWriting(value,chatTextLimit,formatted);
}

export const isFormattedReview=(value:string)=>value.startsWith(reviewFormatted);
export const reviewEditorText=(value:string)=>isFormattedReview(value)?value.slice(reviewFormatted.length):isPlainMessage(value,4000)?value:richPlain(value);
export const reviewPayload=(value:string,limit:number)=>isPlainMessage(value,limit)?value:reviewFormatted+value;
export const validReviewWriting=(value:string,limit:number)=>validFormattedWriting(value,limit,reviewFormatted);

function validFormattedWriting(value:string,limit:number,prefix:string){
 if(!value.startsWith(prefix))return isPlainMessage(value,limit);
 return validRichWriting(value.slice(prefix.length),limit);
}

export function validRichWriting(content:string,limit:number){
 if(content.length>limit||/^\s*[!@]\[/m.test(content))return false;
 const ops=richDelta(content).ops;
 return ops.some(op=>typeof op.insert==='string'&&/[\p{L}\p{N}\p{Extended_Pictographic}\p{So}]/u.test(op.insert))
  &&ops.every(op=>typeof op.insert==='string'&&(!op.attributes?.link||/^https:\/\//i.test(String(op.attributes.link))));
}
