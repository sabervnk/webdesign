export const inquiryPageSize=30;

export function inquiryPage(params:URLSearchParams){
 const raw=Number(params.get('page'));
 return Number.isSafeInteger(raw)&&raw>0?Math.min(raw,1_000_000):1;
}

export function inboxFilters(params:URLSearchParams){
 const status=params.get('status')??'';
 const kind=params.get('kind')??'';
 return {
  status:['new','reviewing','closed'].includes(status)?status:'',
  kind:['class','contact','forwarded'].includes(kind)?kind:'',
  search:(params.get('q')??'').trim().replace(/^#/,'').slice(0,160).toLowerCase(),
 };
}
