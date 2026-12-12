import { DurableObject } from 'cloudflare:workers';

const chunkBytes = 1024 * 1024;
const maxBytes = 50 * chunkBytes;
const graceMs = 15 * 60 * 1000;

export class ClasserFiles extends DurableObject<unknown> {
 constructor(ctx: DurableObjectState, env: unknown) {
  super(ctx, env);
  this.sql.exec('CREATE TABLE IF NOT EXISTS versions (id TEXT PRIMARY KEY, size INTEGER, created INTEGER, expires INTEGER, content_type TEXT)');
  this.sql.exec('CREATE TABLE IF NOT EXISTS chunks (version TEXT, position INTEGER, data BLOB, PRIMARY KEY(version, position))');
 }

 private get sql() { return this.ctx.storage.sql; }

 async fetch(request: Request): Promise<Response> {
  if (request.method === 'PUT') return this.put(request);
  if (request.method === 'DELETE') {
   await this.scheduleCleanup();
   this.sql.exec('UPDATE versions SET expires = ? WHERE expires IS NULL', Date.now() + graceMs);
   return new Response(null, {status: 204});
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, {status: 405});

  const [file] = this.sql.exec<{id: string; size: number; created: number; content_type: string | null}>(
   'SELECT id, size, created, content_type FROM versions WHERE expires IS NULL LIMIT 1',
  ).toArray();
  if (!file) return new Response(null, {status: 404});

  const url = new URL(request.url);
  const offset = Number(url.searchParams.get('offset') ?? 0);
  const length = Number(url.searchParams.get('length') ?? file.size);
  if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || offset < 0 || length < 0 || offset + length > file.size) {
   return new Response(null, {status: 416});
  }
  const headers = new Headers({'Content-Length': String(length), 'X-Classer-Uploaded': String(file.created)});
  if (file.content_type) headers.set('Content-Type', file.content_type);
  if (request.method === 'HEAD') return new Response(null, {headers});

  let cursor = offset;
  const end = offset + length;
  const body = new ReadableStream<Uint8Array>({
   pull: controller => {
    if (cursor === end) { controller.close(); return; }
    const position = Math.floor(cursor / chunkBytes);
    const {data} = this.sql.exec<{data: ArrayBuffer}>(
     'SELECT data FROM chunks WHERE version = ? AND position = ?', file.id, position,
    ).one();
    const start = cursor % chunkBytes;
    const bytes = new Uint8Array(data, start, Math.min(data.byteLength - start, end - cursor));
    cursor += bytes.byteLength;
    controller.enqueue(bytes);
    if (cursor === end) controller.close();
   },
  });
  return new Response(body, {headers});
 }

 private async put(request: Request) {
  if (!request.body) return new Response(null, {status: 400});
  const version = crypto.randomUUID();
  const reader = request.body.getReader();
  let size = 0, position = 0, used = 0;
  let chunk = new Uint8Array(chunkBytes);
  await this.scheduleCleanup();
  this.sql.exec('INSERT INTO versions VALUES (?, 0, ?, ?, ?)', version, Date.now(), Date.now() + graceMs, request.headers.get('content-type'));
  try {
   for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
     await reader.cancel();
     return new Response(null, {status: 413});
    }
    for (let offset = 0; offset < value.byteLength;) {
     const count = Math.min(chunkBytes - used, value.byteLength - offset);
     chunk.set(value.subarray(offset, offset + count), used);
     offset += count;
     used += count;
     if (used === chunkBytes) {
      this.sql.exec('INSERT INTO chunks VALUES (?, ?, ?)', version, position++, chunk.buffer);
      chunk = new Uint8Array(chunkBytes);
      used = 0;
     }
    }
   }
   if (used) this.sql.exec('INSERT INTO chunks VALUES (?, ?, ?)', version, position, chunk.buffer.slice(0, used));
   this.ctx.storage.transactionSync(() => {
    this.sql.exec('UPDATE versions SET expires = ? WHERE expires IS NULL', Date.now() + graceMs);
    const saved = this.sql.exec('UPDATE versions SET size = ?, created = ?, expires = NULL WHERE id = ?', size, Date.now(), version);
    if (saved.rowsWritten !== 1) throw Error('The Classer upload expired before it finished.');
   });
   return new Response(null, {status: 204});
  } finally {
   reader.releaseLock();
  }
 }

 private async scheduleCleanup() {
  const alarm = await this.ctx.storage.getAlarm();
  // An existing alarm can run before a new expiry and will schedule the next pass.
  if (alarm === null) await this.ctx.storage.setAlarm(Date.now() + graceMs);
 }

 async alarm() {
  const now = Date.now();
  this.ctx.storage.transactionSync(() => {
   this.sql.exec('DELETE FROM chunks WHERE version IN (SELECT id FROM versions WHERE expires <= ?)', now);
   this.sql.exec('DELETE FROM versions WHERE expires <= ?', now);
  });
  const [{next}] = this.sql.exec<{next: number | null}>('SELECT min(expires) AS next FROM versions').toArray();
  if (next !== null) await this.ctx.storage.setAlarm(next);
 }
}
