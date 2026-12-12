'use client';

import {useLayoutEffect,useRef,useState,type PointerEvent,type ReactNode} from 'react';

export function ElasticList({children,className,empty=false}:{children:ReactNode;className:string;empty?:boolean}){
 const body=useRef<HTMLDivElement>(null);
 const content=useRef({height:0,empty});
 useLayoutEffect(()=>{
  const element=body.current;
  if(!element)return;
  const before=content.current;
  const height=element.getBoundingClientRect().height;
  content.current={height,empty};
  if(empty&&!before.empty&&before.height>height&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   element.dataset.collapsing='';
   const transition=element.animate([{height:before.height+'px'},{height:height+'px'}],
    {duration:200,easing:'ease-out'});
   void transition.finished.finally(()=>{delete element.dataset.collapsing}).catch(()=>{});

  }
 },[empty,children]);
 const edge=useRef<{y:number;side:number}|null>(null);
 function settle(){
  edge.current=null;
  body.current?.removeAttribute('data-pulled');
  body.current?.style.removeProperty('--edge-pull');
 }
 return <div className={className+' motion-elastic'} onTouchStart={event=>{
  if(event.touches.length!==1)return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  edge.current={y:event.touches[0].clientY,side:0};
 }} onTouchMove={event=>{
  const start=edge.current,inner=body.current;
  if(!start||!inner||event.touches.length!==1)return;
  const list=event.currentTarget,y=event.touches[0].clientY;
  if(list.scrollHeight<=list.clientHeight+1)return;
  const side=list.scrollTop<=1?1:list.scrollTop+list.clientHeight>=list.scrollHeight-1?-1:0;
  if(side!==start.side){start.y=y;start.side=side}
  const delta=y-start.y;
  const offset=side*delta>0?Math.sign(delta)*Math.min(22,Math.abs(delta)*.22):0;
  inner.dataset.pulled='';
  inner.style.setProperty('--edge-pull',offset+'px');
 }} onTouchEnd={settle} onTouchCancel={settle}>
  <div className="motion-elastic-body" ref={body}>{children}</div>
 </div>;
}

export function SwipeReveal({children,action,label,onAction,rtl=false}:{children:ReactNode;action:string;label:string;onAction:()=>void;rtl?:boolean}){
 const direction=rtl?1:-1;
 const width=96;
 const start=useRef<{id:number;x:number;y:number;offset:number;horizontal:boolean}|null>(null);
 const [open,setOpen]=useState(false);
 const [distance,setDistance]=useState<number|null>(null);
 function finish(event:PointerEvent<HTMLDivElement>,cancelled=false){
  const gesture=start.current;
  if(!gesture||event.pointerId!==gesture.id)return;
  if(gesture.horizontal&&!cancelled)setOpen((distance??0)>width/2);
  start.current=null;
  setDistance(null);
 }
 return <div className="motion-swipe" dir={rtl?'rtl':'ltr'} onKeyDown={event=>{if(event.key==='Escape'&&open){event.stopPropagation();setOpen(false)}}}>
  <button type="button" className="motion-swipe-action" tabIndex={open?0:-1} aria-hidden={!open||undefined}
   aria-label={label} onClick={()=>{setOpen(false);onAction()}}>{action}</button>
  <div className="motion-swipe-card" data-dragging={distance!==null||undefined}
   style={{transform:`translateX(${direction*(distance??(open?width:0))}px)`}}
   onPointerDown={event=>{
    if(event.pointerType==='mouse'||!event.isPrimary)return;
    start.current={id:event.pointerId,x:event.clientX,y:event.clientY,offset:open?width:0,horizontal:false};
   }}
   onPointerMove={event=>{
    const gesture=start.current;
    if(!gesture||gesture.id!==event.pointerId)return;
    const x=event.clientX-gesture.x,y=event.clientY-gesture.y;
    if(!gesture.horizontal){
     if(Math.abs(y)>10&&Math.abs(y)>Math.abs(x)){start.current=null;return}
     if(Math.abs(x)<10||Math.abs(x)<=Math.abs(y))return;
     gesture.horizontal=true;
     event.currentTarget.setPointerCapture(event.pointerId);
    }
    setDistance(Math.max(0,Math.min(width,gesture.offset+direction*x)));
   }}
   onPointerUp={event=>finish(event)} onPointerCancel={event=>finish(event,true)}
   onClickCapture={event=>{if(open){event.preventDefault();event.stopPropagation();setOpen(false)}}}>
   {children}
  </div>
 </div>;
}
