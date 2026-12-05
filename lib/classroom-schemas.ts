import {z} from 'zod';
import {validClassDate} from './class-form.ts';
export const classroomProposalSchema=z.object({
 date:z.string().refine(validClassDate),time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});
export const classroomScheduleSchema=classroomProposalSchema.extend({
 duration:z.number().int().min(15).max(300),type:z.enum(['online','in-person']),note:z.string().trim().max(1200),
});
export const classRequestSchema=classroomScheduleSchema.extend({
 id:z.string().uuid(),studentId:z.string().min(1).max(80),
 status:z.enum(['pending','approved','rejected','cancelled']),
 hidden:z.boolean().optional(),sessionId:z.string().uuid().optional(),
 seen:z.object({teacher:z.string().max(80).optional(),student:z.string().max(80).optional()}).optional(),
 events:z.array(z.object({action:z.string(),at:z.string(),note:z.string().max(2000),schedule:classroomScheduleSchema.optional(),proposal:classroomProposalSchema.optional(),fee:z.object({rate:z.number(),currency:z.enum(['TOMAN','USD'])}).optional()})).max(100),
});
const fileMetadataSchema=z.object({
 id:z.string().uuid(),name:z.string().max(180),type:z.string().max(120),
 size:z.number().int().positive().max(50*1024*1024),at:z.string(),
});
export const classLibraryFileSchema=fileMetadataSchema.extend({
 storageStudentId:z.string().min(1).max(80).optional(),folderId:z.string().uuid().optional(),
});
export const libraryNameSchema=z.string().max(240).transform(name=>name.normalize('NFKC').trim())
 .refine(name=>name.length>0&&name.length<=160&&name!=='.'&&name!=='..'&&
  !/[\/<>:"|?*\\\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(name));
export const classLibraryFolderSchema=z.object({
 id:z.string().uuid(),name:libraryNameSchema,parentId:z.string().uuid().optional(),
});
export const classFileSchema=fileMetadataSchema.extend({
 studentId:z.string().min(1).max(80),sessionId:z.string().min(1).max(80).optional(),
 libraryId:z.string().uuid().optional(),hidden:z.boolean().optional(),
});
