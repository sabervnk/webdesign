/** Cloudflare Worker entry point for the vinext-starter template. */
import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";
import { classerProductionUrl } from "../lib/classer-origins";
import { pageSourceNote } from "../lib/page-source-note.mjs";

interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  IMAGES?: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

// Image security config. SVG sources with .svg extension auto-skip the
// optimization endpoint on the client side (served directly, no proxy).
// To route SVGs through the optimizer (with security headers), set
// dangerouslyAllowSVG: true in next.config.js and uncomment below:
// const imageConfig: ImageConfig = { dangerouslyAllowSVG: true };

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.origin === classerProductionUrl && request.method === "GET") {
      if (url.pathname === "/demo-worker.js") {
        // The former demo worker controlled this hostname. Replace it with
        // a pass-through worker and retire its registration at activation.
        return new Response(
          'self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));\n' +
          'self.addEventListener("activate", event => event.waitUntil((async () => { await self.clients.claim(); await self.registration.unregister(); })()));\n',
          { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" } },
        );
      }
      if (/^\/classer-internal\/?$/.test(url.pathname)) {
        return new Response(null, { status: 302, headers: { Location: "/" + url.search, "Cache-Control": "no-store" } });
      }
    }


    if (url.pathname === "/_vinext/image") {
      const images = env.IMAGES;
      if (!images) return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(request, {
        fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
        transformImage: async (body, { width, format, quality }) => {
          const result = await images.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
          return result.response();
        },
      }, allowedWidths);
    }

    const response = await handler.fetch(request, env, ctx);
    const contentType = response.headers.get("Content-Type") ?? "";
    if (request.method !== "GET" || !response.body || !/^text\/html(?:;|$)/i.test(contentType)) {
      return response;
    }

    return new HTMLRewriter().on("html", {
      element(element) {
        element.before("\n" + pageSourceNote(url.pathname !== "/") + "\n", { html: true });
      },
    }).transform(response);
  },
};

export default worker;

export { ClasserFiles } from './classer-files';
