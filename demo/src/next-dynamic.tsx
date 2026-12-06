import React,{lazy,Suspense} from 'react';

export default function dynamic<Props extends object>(
 loader:()=>Promise<React.ComponentType<Props>|{default:React.ComponentType<Props>}>,
 options:{loading?:React.ComponentType;ssr?:boolean}={},
){
 const Component=lazy(async()=>{
  const loaded=await loader();
  return typeof loaded==='object'&&'default' in loaded?loaded:{default:loaded};
 });
 return function Dynamic(props:Props){
  const Loading=options.loading;
  return <Suspense fallback={Loading?<Loading/>:null}><Component {...props}/></Suspense>;
 };
}
