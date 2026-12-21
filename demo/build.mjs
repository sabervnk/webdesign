import {build} from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/postcss';
import {cp,readFile,writeFile,lstat,symlink} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {pageSourceNote} from '../lib/page-source-note.mjs';
const root=path.dirname(fileURLToPath(import.meta.url));
const repository=path.resolve(root,'..');
// Original components and CSS resolve dependencies from the repository root.
// When Pages installs only demo/, expose that same dependency tree to them.
try{await lstat(path.join(repository,'node_modules'))}catch(error){if(error.code!=='ENOENT')throw error;await symlink(path.join(root,'node_modules'),path.join(repository,'node_modules'),'junction')}
const pkg=JSON.parse(await readFile(path.join(root,'package.json'),'utf8'));
const aliases=[{find:/^next\/link$/,replacement:path.join(root,'src/next-link.tsx')},{find:/^next\/navigation$/,replacement:path.join(root,'src/navigation.ts')},{find:/^next\/dynamic$/,replacement:path.join(root,'src/next-dynamic.tsx')},{find:'@',replacement:repository}];
const serverSecretNames=/\b(?:RESEND_API_KEY|KAVENEGAR_API_KEY|RECOVERY_CODE_SECRET)\b/;
const guard={generateBundle(_options,bundle){for(const [name,entry] of Object.entries(bundle)){if(entry.type==='chunk'&&serverSecretNames.test(entry.code))throw Error('Server secret configuration reached browser bundle: '+name)}},name:'demo-browser-only',resolveId(id){if(id.startsWith('cloudflare:')||id.startsWith('@platform')||/[/\\](lib[/\\]server|db)[/\\]/.test(id))throw Error('Server module reached the static demo: '+id)}};
const common={configFile:false,root,publicDir:false,resolve:{alias:aliases,dedupe:Object.keys(pkg.dependencies)},plugins:[guard],define:{'process.env.NEXT_PUBLIC_HOSTING_TARGET':JSON.stringify('demo')},css:{postcss:{plugins:[tailwind({base:repository})]}},build:{outDir:path.join(root,'dist'),emptyOutDir:true}};
await build({...common,plugins:[guard,react()],build:{...common.build,rollupOptions:{input:path.join(root,'index.html')}}});
const demoHtmlPath=path.join(root,'dist','index.html');
const demoHtml=await readFile(demoHtmlPath,'utf8');
const doctype=/^<!doctype html>/i.exec(demoHtml)?.[0];
if(!doctype)throw Error('Classer demo HTML is missing its doctype');
const addSourceNote=internal=>doctype+'\n'+pageSourceNote(internal)+'\n'+demoHtml.slice(doctype.length);
const homeHtml = addSourceNote(false);
await writeFile(demoHtmlPath, homeHtml);
// Recover visitors following the old permanent redirect using a normal static response.
await writeFile(path.join(root, 'dist', 'classer-internal.html'), homeHtml);
// Serve fixed routes as Pages static assets. Dynamic routes use the native SPA fallback.
for (const route of ['teachers', 'blog', 'contact', 'signin', 'dashboard', 'students', 'schedule', 'class-materials', 'finance', 'messages', 'reviews', 'studio', 'journal', 'admin', 'student']) {
  await writeFile(path.join(root, 'dist', route + '.html'), addSourceNote(true));
}
await build({...common,plugins:[guard],build:{...common.build,emptyOutDir:false,lib:{entry:path.join(root,'src/worker.ts'),formats:['es'],fileName:()=> 'demo-worker.js'},rollupOptions:{output:{codeSplitting:false}}}});
await cp(path.join(repository,'public'),path.join(root,'dist'),{recursive:true,filter:p=>!p.endsWith('.base64')});
await cp(path.join(root,'_headers'),path.join(root,'dist','_headers'));
const originals=['components/published-times.tsx','components/lesson-work.tsx','components/lesson-work.css','demo/src/lessons.ts','demo/src/ui.css','lib/learner-dashboard.ts','package.json','package-lock.json','demo/package.json','demo/package-lock.json','demo/build.mjs','components/number-input.tsx','components/class-session-form.tsx','lib/finance.ts','components/online-class.css','components/online-class.tsx','lib/online-class.ts','app/reviews.css','components/teacher-reviews.tsx','demo/src/reviews.ts','lib/teacher-reviews.ts','demo/src/profile-fixtures.ts','demo/src/worker.ts','lib/model.ts','components/form-validation.tsx','components/site-confirmation.tsx','components/profile-avatar.tsx','components/site-copy-provider.tsx','lib/site-copy-catalogue.json','app/public-site.tsx','app/workspace.tsx','app/studio.tsx','lib/catalogue.ts','components/extra-class-settings.tsx','components/amount-input.tsx','app/admin/panel.tsx','app/admin/directory.tsx','components/account-contact-fields.tsx','components/account-contact-fields.css','components/ui/popover.tsx','components/account-links.tsx','components/dashboard-clock.tsx','lib/country-contact.ts','lib/admin-learner.ts','app/admin-design.css','app/action-colors.css','app/interface-motion.css','demo/src/runtime.ts','app/student/student-panel.tsx','app/student/dashboard.css','app/student/learner-schedule.tsx','app/student/student-profile.tsx','app/profile-layout.css','components/payment-request.tsx','components/student-cancel-class.tsx','components/admin-overview.tsx','components/admin-inbox.tsx','lib/student-contact-change.ts','demo/src/student-material-fixtures.ts','components/public-header.tsx','components/local-login.tsx','components/learner-booking-requests.tsx','components/teacher-referrals.tsx','components/inquiry-detail.tsx','lib/booking-request.ts','lib/class-form.ts','components/booking-weekdays.tsx','components/booking-slot-description.tsx','lib/student-signup.ts','app/globals.css','app/public.css','app/workspace-responsive.css','app/private-panel.css','app/content-workbench.css','components/classroom-tools.tsx','components/direct-messenger.tsx','components/rich-text-editor.tsx','app/messaging-security.css','lib/message-actions.ts','lib/classroom.ts','components/teacher-class-requests.tsx','lib/classroom-conflicts.ts','components/classroom-proposal-fields.tsx','components/classroom-materials.tsx','components/teacher-class-materials.tsx','components/library-folders.tsx','components/dashboard-notice.tsx','components/request-updates.tsx','components/extra-class-settings.tsx','components/amount-input.tsx','components/pagination.tsx','components/ui/alert-dialog.tsx','components/view-density.tsx','hooks/use-classroom-updates.ts','lib/classroom-schemas.ts','components/classroom-file-card.tsx','lib/class-library.ts','components/teaching-language.tsx','components/search-input.tsx','components/back-to-top.tsx','components/admin-finance.tsx','demo/src/application.tsx','components/settlement-badge.tsx','lib/teaching-languages.ts'];
const sourceHashes=Object.fromEntries(await Promise.all(originals.map(async p=>[p,createHash('sha256').update(await readFile(path.join(repository,p))).digest('hex')])));
await writeFile(path.join(root,'dist/demo-version.json'),JSON.stringify({version:pkg.version,ui:'original-components',sourceHashes},null,2));
console.log('Classer demo built from original application components and CSS. No Worker hosting, D1 or R2 required.');
if(process.argv.includes('--test'))await build({...common,build:{...common.build,outDir:path.join(root,'.test'),lib:{entry:path.join(root,'src/runtime.ts'),formats:['es'],fileName:()=> 'runtime.mjs'},rollupOptions:{output:{codeSplitting:false}}}});
