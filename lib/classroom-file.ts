export const maxClassFileBytes=50*1024*1024;
const signature=(bytes:Uint8Array,offset:number,value:string)=>[...value].every((c,i)=>bytes[offset+i]===c.charCodeAt(0));
const rules:Record<string,[string,(bytes:Uint8Array)=>boolean]> = {
 jpg:['image/jpeg',b=>b[0]===255&&b[1]===216&&b[2]===255],
 png:['image/png',b=>signature(b,0,'\x89PNG\r\n\x1a\n')],
 webp:['image/webp',b=>signature(b,0,'RIFF')&&signature(b,8,'WEBP')],
 gif:['image/gif',b=>signature(b,0,'GIF87a')||signature(b,0,'GIF89a')],
 pdf:['application/pdf',b=>signature(b,0,'%PDF-')],
 mp3:['audio/mpeg',b=>signature(b,0,'ID3')||(b[0]===255&&(b[1]&224)===224)],
 wav:['audio/wav',b=>signature(b,0,'RIFF')&&signature(b,8,'WAVE')],
 ogg:['audio/ogg',b=>signature(b,0,'OggS')],
 m4a:['audio/mp4',b=>signature(b,4,'ftyp')],
 mp4:['video/mp4',b=>signature(b,4,'ftyp')],
 webm:['video/webm',b=>signature(b,0,'\x1a\x45\xdf\xa3')],
};
const office:Record<string,[string,string]> = {
 docx:['word/document.xml','wordprocessingml.document'],
 xlsx:['xl/workbook.xml','spreadsheetml.sheet'],
 pptx:['ppt/presentation.xml','presentationml.presentation'],
};
function simpleOfficeZip(bytes:Uint8Array,required:string){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let end=bytes.length-22;
 while(end>=Math.max(0,bytes.length-65557)&&view.getUint32(end,true)!==0x06054b50)end--;
 if(end<0||end<bytes.length-65557||view.getUint16(end+4,true)!==0||view.getUint16(end+6,true)!==0)return false;
 const count=view.getUint16(end+10,true);
 let offset=view.getUint32(end+16,true);
 const names=new Set<string>();
 let expanded=0;
 for(let i=0;i<count;i++){
  if(offset+46>end||view.getUint32(offset,true)!==0x02014b50||view.getUint16(offset+8,true)&1)return false;
  const length=view.getUint16(offset+28,true);
  expanded+=view.getUint32(offset+24,true);
  if(offset+46+length>end||expanded>200*1024*1024)return false;
  const name=new TextDecoder().decode(bytes.subarray(offset+46,offset+46+length));
  if(/(^\/|\\|(?:^|\/)\.\.(?:\/|$)|vba|activex|embeddings|\.(?:exe|dll|js|bat|cmd|vbs|ps1|scr|msi|html|svg)$)/i.test(name))return false;
  if(names.has(name))return false;
  names.add(name);
  offset+=46+length+view.getUint16(offset+30,true)+view.getUint16(offset+32,true);
 }
 return offset===end&&names.has('[Content_Types].xml')&&names.has(required);
}
export function identifyClassFile(name:string,bytes:Uint8Array){
 const safe=name.split(/[\\/]/).at(-1)?.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(-180)??'';
 const ext=safe.split('.').at(-1)?.toLowerCase().replace(/^jpeg$/,'jpg')??'';
 if(!bytes.length||bytes.length>maxClassFileBytes||!safe.includes('.'))return null;
 const rule=Object.hasOwn(rules,ext)?rules[ext]:undefined;
 const document=Object.hasOwn(office,ext)?office[ext]:undefined;
 if(rule?.[1](bytes))return {name:safe,type:rule[0]};
 if(document&&signature(bytes,0,'PK\x03\x04')&&simpleOfficeZip(bytes,document[0]))return {name:safe,type:'application/vnd.openxmlformats-officedocument.'+document[1]};
 return null;
}
export function classFileHeaders(name:string,type:string,download:boolean){
 const inline=!download&&/^(image|audio|video)\//.test(type);
 return {'Content-Type':inline?type:'application/octet-stream',
  'Content-Disposition':(inline?'inline':'attachment')+"; filename*=UTF-8''"+encodeURIComponent(name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16)),
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"};
}
