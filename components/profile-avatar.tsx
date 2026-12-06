'use client';

import {NativeImage} from '@/components/native-image';
import {useState} from 'react';

export function ProfileAvatar({gender,photo,size=160,eager=false}:{gender?:string;photo?:string;size?:number;eager?:boolean}){
 const [failed,setFailed]=useState<string>();
 const variant=(gender==='woman'||gender==='female')?'woman':(gender==='man'||gender==='male')?'man':'neutral';
 const src=photo&&photo!==failed?photo:'/images/avatar-'+variant+'.webp';
 return <NativeImage className="profile-avatar-image" src={src} alt="" width={size} height={size}
  loading={eager?'eager':'lazy'} decoding="async" onError={photo&&src===photo?()=>setFailed(photo):undefined}/>;
}
