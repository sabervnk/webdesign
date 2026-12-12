type Range = {offset: number; length: number};
type Input = ArrayBuffer | ArrayBufferView | ReadableStream<Uint8Array>;
type PutOptions = {httpMetadata?: {contentType?: string}};

export function durableFileStore(namespace: DurableObjectNamespace) {
 function request(key: string, method: string, body?: Input, range?: Range, contentType?: string) {
  const url = new URL('https://classer-files.internal/');
  if (range) {
   url.searchParams.set('offset', String(range.offset));
   url.searchParams.set('length', String(range.length));
  }
  const requestBody = ArrayBuffer.isView(body)
   ? new Uint8Array(new Uint8Array(body.buffer, body.byteOffset, body.byteLength))
   : body;
  return namespace.get(namespace.idFromName(key)).fetch(url.toString(), {method, body:requestBody, headers: contentType ? {'Content-Type':contentType} : undefined});
 }

 async function read(key: string, method: 'GET' | 'HEAD', range?: Range) {
  const result = await request(key, method, undefined, range);
  if (result.status === 404) return null;
  if (!result.ok) throw Error('Unable to read the Classer file.');
  return {
   body: result.body as ReadableStream<Uint8Array>,
   arrayBuffer: () => result.arrayBuffer(),
   uploaded: new Date(Number(result.headers.get('X-Classer-Uploaded'))),
  };
 }

 return {
  get: (key: string, range?: {range?: Range}) => read(key, 'GET', range?.range),
  head: (key: string) => read(key, 'HEAD'),
  async put(key: string, body: Input, options?: PutOptions) {
   if (!(await request(key, 'PUT', body, undefined, options?.httpMetadata?.contentType)).ok) throw Error('Unable to save the Classer file.');
  },
  async delete(key: string) {
   if (!(await request(key, 'DELETE')).ok) throw Error('Unable to delete the Classer file.');
  },
 };
}
