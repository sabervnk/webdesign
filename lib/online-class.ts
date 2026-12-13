import type {Session} from './model.ts';

export function normalizeMeetLink(value:unknown){
 if(typeof value!=='string'||value.length>2048)return null;
 const match=/^(?:https:\/\/meet\.google\.com\/)?([a-z]{3}-[a-z]{4}-[a-z]{3})\/?(?:\?[^#\s]*)?$/i.exec(value.trim());
 return match?'https://meet.google.com/'+match[1].toLowerCase():null;
}

export function onlineClassAvailable(session:Pick<Session,'type'|'status'|'suspended'>){
 return session.type==='online'&&session.status==='scheduled'&&!session.suspended;
}

export function meetingSettings(defaultLink:unknown,sessionLink:unknown,inheritDefault:boolean){
 const defaultUrl=normalizeMeetLink(defaultLink);
 const sessionUrl=normalizeMeetLink(sessionLink);
 const mode=sessionUrl&&!inheritDefault?'session' as const:'default' as const;
 return {defaultUrl,sessionUrl,mode,url:mode==='session'?sessionUrl:defaultUrl};
}

export type MeetingSettings=ReturnType<typeof meetingSettings>;
