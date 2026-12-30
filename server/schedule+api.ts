import { createHostingHandler } from './hosting';

type EdgeCache = Parameters<typeof createHostingHandler>[0]['cache'];
let handler: ReturnType<typeof createHostingHandler> | undefined;

export function GET(request: Request) {
  // Expo Hosting injects server environment variables at request time.
  handler ??= createHostingHandler({
    apiKey: process.env.BALLDONTLIE_API_KEY ?? '',
    // Older Workers compatibility dates lack redirect: 'error'. Never forward authorization.
    // The service treats all 3xx responses as failures.
    fetchImpl: (input, init) => fetch(input, { ...init, redirect: 'manual' }),
    cache: (globalThis as { caches?: { default?: EdgeCache } }).caches?.default,
  });
  return handler(request);
}

export { GET as POST, GET as HEAD, GET as PUT, GET as DELETE, GET as PATCH, GET as OPTIONS };
