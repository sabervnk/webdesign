'use client';

import {NativeImage} from '@/components/native-image';
import {useCallback,useState} from 'react';

export function ProfileAvatar({gender,photo,size=160,eager=false}:{gender?:string;photo?:string;size?:number;eager?:boolean}){
 const [failed,setFailed]=useState<string>();
 const variant=(gender==='woman'||gender==='female')?'woman':(gender==='man'||gender==='male')?'man':'neutral';
 const customPhoto=photo&&photo!==failed?photo:undefined;
 const src=customPhoto??'/images/avatar-'+variant+'.webp';
 const checkEarlyError=useCallback((image:HTMLImageElement|null)=>{
  if(customPhoto&&image?.complete&&!image.naturalWidth)setFailed(customPhoto);
 },[customPhoto]);
 return <NativeImage className="profile-avatar-image" src={src} alt="" width={size} height={size}
  loading={eager?'eager':'lazy'} decoding="async" ref={customPhoto?checkEarlyError:undefined}
  onError={customPhoto?()=>setFailed(customPhoto):undefined}/>;
}
