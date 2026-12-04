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
 ogg:['audio/ogg',b=>signature(b,0,'OggS')&&(signature(b,28,'OpusHead')||signature(b,28,'\x01vorbis'))],
 m4a:['audio/mp4',b=>signature(b,4,'ftyp')],
 mp4:['video/mp4',b=>signature(b,4,'ftyp')],
 webm:['video/webm',b=>signature(b,0,'\x1a\x45\xdf\xa3')&&String.fromCharCode(...b).includes('webm')],
};
const office:Record<string,[string,string]> = {
 docx:['word/document.xml','wordprocessingml.document'],
 xlsx:['xl/workbook.xml','spreadsheetml.sheet'],
 pptx:['ppt/presentation.xml','presentationml.presentation'],
};
type ReadRange=(offset:number,length:number)=>Promise<Uint8Array>;
async function simpleOfficeZip(size:number,read:ReadRange,required:string){
 const tailLength=Math.min(size,65557);
 const tail=await read(size-tailLength,tailLength);
 const endView=new DataView(tail.buffer,tail.byteOffset,tail.byteLength);
 for(let end=tail.length-22;end>=0;end--){
  if(endView.getUint32(end,true)!==0x06054b50||end+22+endView.getUint16(end+20,true)!==tail.length)continue;
  const count=endView.getUint16(end+10,true),length=endView.getUint32(end+12,true),offset=endView.getUint32(end+16,true);
  if(!count||endView.getUint32(end+4,true)!==0||endView.getUint16(end+8,true)!==count||
     length>1024*1024||offset+length!==size-tail.length+end)return false;
  const entries=await read(offset,length);
  const view=new DataView(entries.buffer,entries.byteOffset,entries.byteLength);
  const names=new Set<string>();
  let cursor=0,expanded=0;
  for(let i=0;i<count;i++){
   if(cursor+46>entries.length||view.getUint32(cursor,true)!==0x02014b50)return false;
   const flags=view.getUint16(cursor+8,true),method=view.getUint16(cursor+10,true),nameLength=view.getUint16(cursor+28,true);
   const nameEnd=cursor+46+nameLength,next=nameEnd+view.getUint16(cursor+30,true)+view.getUint16(cursor+32,true);
   expanded+=view.getUint32(cursor+24,true);
   if(!nameLength||next>entries.length||(flags&1)||(method!==0&&method!==8)||expanded>200*1024*1024)return false;
   const name=new TextDecoder().decode(entries.subarray(cursor+46,nameEnd)).toLowerCase();
   if(names.has(name)||name.startsWith('/')||name.includes('\\')||name.split('/').includes('..')||
      /(?:^|\/)(?:activex|embeddings|macrosheets|intlmacrosheets)(?:\/|$)|vba|\.(?:bin|exe|dll|js|bat|cmd|vbs|ps1|scr|msi|html|svg|hta|lnk)$/i.test(name))return false;
   names.add(name);
   cursor=next;
  }
  return cursor===length&&names.has('[content_types].xml')&&names.has(required);
 }
 return false;
}

export function classFileFormat(name:string){
 const safe=name.split(/[\\/]/).at(-1)?.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(-180)??'';
 const ext=safe.split('.').at(-1)?.toLowerCase().replace(/^jpeg$/,'jpg')??'';
 if(!safe.includes('.'))return null;
 const rule=Object.hasOwn(rules,ext)?rules[ext]:undefined;
 const document=Object.hasOwn(office,ext)?office[ext]:undefined;
 if(rule)return {name:safe,type:rule[0],verify:async (size:number,read:ReadRange)=>rule[1](await read(0,Math.min(size,256)))};
 if(document)return {name:safe,type:'application/vnd.openxmlformats-officedocument.'+document[1],
  verify:async (size:number,read:ReadRange)=>signature(await read(0,Math.min(size,4)),0,'PK\x03\x04')&&simpleOfficeZip(size,read,document[0])};
 return null;
}
export function classFileHeaders(name:string,type:string,download:boolean,preview=false){
 const inline=!download&&(/^(image|audio|video)\//.test(type)||(preview&&type==='application/pdf'));
 return {'Content-Type':inline?type:'application/octet-stream',
  'Content-Disposition':(inline?'inline':'attachment')+"; filename*=UTF-8''"+encodeURIComponent(name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16)),
  'Cross-Origin-Resource-Policy':'same-origin','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"};
}
