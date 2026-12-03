import type {Session, Student} from './model.ts';

export function classIsPaused(
  session: Pick<Session,'status'|'suspended'>,
  student?: Pick<Student,'suspended'>,
) {
  return session.status === 'scheduled' && Boolean(session.suspended || student?.suspended);
}
