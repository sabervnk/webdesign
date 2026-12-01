import { pageSourceNote } from "../../lib/page-source-note.mjs";

export default async function addPageSourceNote(request, context) {
  if (request.headers.has("Range")) return;

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("Accept-Encoding", "identity");
  const response = await context.next(new Request(request, { headers: requestHeaders }));
  const contentType = response.headers.get("Content-Type") ?? "";
  if (!response.body || response.status === 206 || !/^text\/html(?:;|$)/i.test(contentType)) {
    return response;
  }

  const headers = new Headers(response.headers);
  const encoding = headers.get("Content-Encoding");
  if (encoding && encoding.toLowerCase() !== "identity") return response;

  for (const name of ["Content-Length", "ETag", "Accept-Ranges"]) headers.delete(name);
  const internal = new URL(request.url).pathname !== "/";
  const prefix = new TextEncoder().encode(pageSourceNote(internal) + "\n");
  const body = response.body.pipeThrough(new TransformStream({
    start(controller) {
      controller.enqueue(prefix);
    },
  }));
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
}

export const config = {
  path: "/*",
  method: "GET",
  excludedPath: ["/api/*", "/_next/*", "/_vinext/*", "/fonts/*", "/images/*", "/favicon.svg"],
  onError: "bypass",
};
