import {flushSync} from 'react-dom';

export function switchTheme(button: HTMLElement, dark: boolean, update: () => void) {
 if(!document.startViewTransition||window.matchMedia('(prefers-reduced-motion: reduce)').matches){
  update();
  return;
 }
 const root=document.documentElement;
 const box=button.getBoundingClientRect();
 const x=box.left+box.width/2,y=box.top+box.height/2;
 const radius=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
 root.dataset.themeTransition='';
 const transition=document.startViewTransition(()=>{
  flushSync(update);
  root.classList.toggle('dark',dark);
 });
 void transition.ready.then(()=>{
  root.animate({clipPath:[`circle(0px at ${x}px ${y}px)`,`circle(${radius}px at ${x}px ${y}px)`]},
   {duration:340,easing:'cubic-bezier(.2,.65,.25,1)',pseudoElement:'::view-transition-new(root)'});
 }).catch(()=>{});
 void transition.finished.finally(()=>{delete root.dataset.themeTransition}).catch(()=>{});
}

export function successBurst(anchor: Element|null|undefined) {
 if(!anchor||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return ()=>{};
 const rect=anchor.getBoundingClientRect();
 return ()=>{
  const layer=document.createElement('span');
  layer.className='motion-burst';
  layer.setAttribute('aria-hidden','true');
  layer.style.left=rect.left+rect.width/2+'px';
  layer.style.top=rect.top+rect.height/2+'px';
  for(let i=0;i<6;i++){
   const dot=document.createElement('i');
   const angle=i*Math.PI/3;
   dot.style.setProperty('--dx',Math.round(Math.cos(angle)*32)+'px');
   dot.style.setProperty('--dy',Math.round(Math.sin(angle)*25)+'px');
   layer.appendChild(dot);
  }
  document.body.appendChild(layer);
  window.setTimeout(()=>layer.remove(),400);
 };
}
