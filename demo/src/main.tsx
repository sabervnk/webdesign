import './ui.css';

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
 const [application] = await Promise.all([
  import('./application'),
  readyWorker(),
  import('./routes').then(({prefetchRoute}) => prefetchRoute(location.pathname)),
 ]);
 application.mount();
}

start().catch(error => {
 const root = document.querySelector('#app')!;
 root.textContent = String(error.message);
 root.setAttribute('role', 'alert');
});
