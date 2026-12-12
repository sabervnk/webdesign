export function cloudflareWorkerConfig(settings: NodeJS.ProcessEnv) {
 const target = settings.CLASSER_DEPLOY_TARGET;
 if (!target) return;
 if (target !== 'staging' && target !== 'production') {
  throw new Error('CLASSER_DEPLOY_TARGET must be staging or production.');
 }

 const name = `classer-${target}`;
 const origin = settings.CLASSER_ORIGIN;
 if (!origin) throw new Error('CLASSER_ORIGIN is required.');
 const url = new URL(origin);
 const stagingHost = /^classer-staging\.[a-z0-9-]+\.workers\.dev$/;
 if (url.protocol !== 'https:' || origin !== url.origin ||
     (target === 'production' ? url.hostname !== 'classer.sabervanaki.ir' || !!url.port : !stagingHost.test(url.hostname) || !!url.port)) {
  throw new Error(`Invalid origin for Classer ${target}.`);
 }

 const databaseId = settings.CLASSER_D1_ID;
 if (!databaseId || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(databaseId)) {
  throw new Error('CLASSER_D1_ID must be the Cloudflare database ID for this environment.');
 }

 const ownerId = settings.CLASSER_OWNER_ID?.trim();
 if (target === 'production' && !ownerId) {
  throw new Error('CLASSER_OWNER_ID must identify the verified local owner account.');
 }
 return {
  name,
  main: './worker/index.ts',
  compatibility_date: '2026-05-15',
  compatibility_flags: ['nodejs_compat'],
  workers_dev: target === 'staging',
  preview_urls: false,
  ...(target === 'production' ? { routes: [{ pattern: url.hostname, custom_domain: true }] } : {}),
  keep_vars: true,
  d1_databases: [{ binding: 'DB', database_name: name, database_id: databaseId }],
  durable_objects: { bindings: [{ name: 'CLASSER_FILES', class_name: 'ClasserFiles' }] },
  migrations: [{ tag: 'files-v1', new_sqlite_classes: ['ClasserFiles'] }],
  vars: { CLASSER_ORIGIN: origin, CLASSER_OWNER_ID: ownerId ?? '' },
 };
}
