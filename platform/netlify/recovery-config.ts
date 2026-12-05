import {recoveryMailConfig} from '@/lib/server/recovery-mail';
export const getRecoveryMailConfig=()=>recoveryMailConfig(process.env);

import {studentContactDelivery} from '@/lib/server/student-contact-delivery';
export const getStudentContactDelivery=()=>studentContactDelivery(process.env);
