import {lazy} from 'react';

const routes = {
  public: () => import('../../app/public-site'),
  teacher: () => import('../../app/workspace'),
  admin: () => import('../../app/admin/panel'),
  student: () => import('../../app/student/student-panel'),
  signin: () => import('../../components/local-login'),
  content: () => import('../../components/content-workbench').then(({ContentWorkbench}) => ({default: ContentWorkbench})),
};

const teacherSections = new Set(['dashboard', 'students', 'schedule', 'finance', 'messages', 'studio', 'journal']);

function routeKey(path: string): keyof typeof routes | undefined {
  const section = path.split('/')[1];
  if (path === '/admin/content') return 'content';
  if (section === 'admin') return 'admin';
  if (section === 'student') return 'student';
  if (path === '/signin' || path.startsWith('/signin-with-chatgpt')) return 'signin';
  if (teacherSections.has(section)) return 'teacher';
  if (path === '/' || ['teachers', 'blog', 'contact'].includes(section)) return 'public';
}

export const PublicSite = lazy(routes.public);
export const TeacherWorkspace = lazy(routes.teacher);
export const AdminPanel = lazy(routes.admin);
export const StudentPanel = lazy(routes.student);
export const LocalLogin = lazy(routes.signin);
export const ContentWorkbench = lazy(routes.content);

export async function prefetchRoute(path: string) {
  const key = routeKey(path);
  if (key) await routes[key]();
}
