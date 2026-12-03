import {database} from '@/db/storage';
import {defaultClassroomSettings,type ClassroomFeature} from '@/lib/classroom-settings';

export async function getClassroomSettings(){
 const {results}=await database().prepare('SELECT feature,enabled FROM classer_classroom_settings').all<{feature:ClassroomFeature;enabled:number}>();
 const settings={...defaultClassroomSettings};
 for(const row of results)if(Object.hasOwn(settings,row.feature))settings[row.feature]=Boolean(row.enabled);
 return settings;
}
export const classroomFeatureEnabled="COALESCE((SELECT enabled FROM classer_classroom_settings WHERE feature=?),1)=1";
