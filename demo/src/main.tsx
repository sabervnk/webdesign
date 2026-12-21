import './ui.css';
import '../../app/interface-motion.css';
async function start(){
 if (/^\/classer-internal\/?$/.test(location.pathname)) {
  history.replaceState(history.state, '', '/' + location.search + location.hash);
 }
 if(!('serviceWorker' in navigator))throw Error('این مرورگر از اجرای نسخهٔ نمایشی پشتیبانی نمی‌کند.');
 const application=import('./application');
 await navigator.serviceWorker.register('/demo-worker.js',{type:'module',updateViaCache:'none'});
 await navigator.serviceWorker.ready;
 if(!navigator.serviceWorker.controller)await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('آماده‌سازی نسخهٔ نمایشی طول کشید؛ صفحه را تازه کنید.')),15000);navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(timer);resolve()},{once:true})});
 (await application).mount();
}
start().catch(error=>{const root=document.querySelector('#app')!;root.textContent=String(error.message);root.setAttribute('role','alert')});
