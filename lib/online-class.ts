import {sessionEndTimestamp} from './session-policy.ts';
import type {Session} from './model.ts';

export function normalizeMeetLink(value:unknown){
 if(typeof value!=='string'||value.length>2048)return null;
 const match=/^(?:https:\/\/meet\.google\.com\/)?([a-z]{3}-[a-z]{4}-[a-z]{3})\/?(?:\?[^#\s]*)?$/i.exec(value.trim());
 return match?'https://meet.google.com/'+match[1].toLowerCase():null;
}

export function onlineClassAvailable(session:Pick<Session,'type'|'status'|'suspended'>){
 return session.type==='online'&&session.status==='scheduled'&&!session.suspended;
}

export function onlineClassInProgress(session:Pick<Session,'date'|'time'|'duration'|'type'|'status'|'suspended'>,now:number){
 if(!onlineClassAvailable(session)||now<=0)return false;
 const end=sessionEndTimestamp(session);
 return now>=end-session.duration*60_000&&now<end;
}
