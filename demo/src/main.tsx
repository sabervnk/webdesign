import './ui.css';
import {mount} from './application';
import {prefetchRoute} from './routes';

async function readyWorker() {
 if (!('serviceWorker' in navigator)) throw Error('این مرورگر از اجرای نسخهٔ نمایشی پشتیبانی نمی‌کند.');
 await navigator.serviceWorker.register('/demo-worker.js', {type: 'module', updateViaCache: 'none'});
 await navigator.serviceWorker.ready;
 if (navigator.serviceWorker.controller) return;
 await new Promise<void>((resolve, reject) => {
  const timer = setTimeout(() => {
   navigator.serviceWorker.removeEventListener('controllerchange', controlled);
   reject(Error('آماده‌سازی نسخهٔ نمایشی طول کشید؛ صفحه را تازه کنید.'));
  }, 15000);
  function controlled() {
   clearTimeout(timer);
   resolve();
  }
  navigator.serviceWorker.addEventListener('controllerchange', controlled, {once: true});
 });
}

async function start() {
 void prefetchRoute(location.pathname).catch(() => {});
 await readyWorker();
 mount();
}

start().catch(error => {
 const root = document.querySelector('#app')!;
 root.textContent = String(error.message);
 root.setAttribute('role', 'alert');
});
