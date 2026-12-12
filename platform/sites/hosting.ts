import { env } from 'cloudflare:workers';

declare const __CLASSER_CLOUDFLARE_WORKER__: boolean;

const bindings = env as typeof env & {
 CLASSER_ORIGIN?: string;
 CLASSER_OWNER_ID?: string;
};

export const standaloneWorker = __CLASSER_CLOUDFLARE_WORKER__;

export function standaloneOrigin() {
 return bindings.CLASSER_ORIGIN;
}

export function standaloneOwnerId() {
 return bindings.CLASSER_OWNER_ID;
}
