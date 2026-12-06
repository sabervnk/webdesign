'use client';
import Link from 'next/link';
export default function ErrorPage({reset}:{error:Error & {digest?:string},reset:()=>void}){
 return <main dir="rtl" className="page-skeleton"><section className="panel panel-body" role="alert"><h1>بارگذاری صفحه کامل نشد</h1><p>لطفاً اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.</p><button className="btn primary" onClick={reset}>تلاش دوباره</button><Link className="btn" href="/">صفحه اصلی</Link></section></main>;
}
