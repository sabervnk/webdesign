import type {Student} from './model.ts';

export const learnerKey=(teacherId:string,studentId:string)=>JSON.stringify([teacherId,studentId]);

type AccountContact={id:string;email:string;phone:string;active:number};

export function adminLearner(student:Student,account?:AccountContact){
 const {id,name,level,gender,language,suspended,rate,currency,duration,commissionPercent,skills,since}=student;
 return {id,name,level,gender,language,suspended,rate,currency,duration,commissionPercent:commissionPercent??0,skills,since,
  email:account?.email||student.email,phone:account?.phone||student.phone,
  accountId:account?.id,accountActive:account?.active};
}
