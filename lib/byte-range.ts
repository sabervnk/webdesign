export function byteRange(header:string|null,size:number){
 if(!header)return undefined;
 const match=/^bytes=(\d*)-(\d*)$/.exec(header);
 if(!match||(!match[1]&&!match[2]))return null;
 const offset=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
 const end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
 return Number.isSafeInteger(offset)&&offset<=end?{offset,length:end-offset+1}:null;
}
