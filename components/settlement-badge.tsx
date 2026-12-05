export function SettlementBadge({paid,lang='fa'}:{paid:boolean;lang?:'fa'|'en'}){
 return <span className="settlement-badge" data-paid={paid}>
  {lang==='fa'?(paid?'تسویه‌شده':'در انتظار تسویه'):(paid?'Settled':'Awaiting settlement')}
 </span>;
}
