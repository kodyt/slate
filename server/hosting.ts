import { createScheduleService, schedulePayload, InvalidScheduleResponse, ScheduleRequestError } from './schedule';

interface HostingOptions {
  apiKey: string;
  fetchImpl?: typeof fetch;
  now?: () => number;
  cache?: {
    match(request: Request): Promise<Response | undefined>;
    put(request: Request, response: Response): Promise<void>;
  };
}

const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function unavailable(error: unknown) {
  let status = 'unexpected';
  if (error === 'missing-config') status = 'missing-config';
  else if (error instanceof ScheduleRequestError) {
    const code = error.reason;
    if (code === 'local-limit') status = 'local-limit';
    else if (Number.isInteger(code) && code >= 100 && code <= 599) status = 'upstream-' + code;
  } else if (error instanceof InvalidScheduleResponse || error instanceof SyntaxError) {
    status = 'invalid-response';
  } else if (error instanceof Error && error.name === 'TimeoutError') status = 'timeout';
  const responseHeaders = new Headers(headers);
  responseHeaders.set('X-Slate-Status', status);
  if (status === 'local-limit' || status === 'upstream-429') responseHeaders.set('Retry-After', '60');
  return Response.json({ error: 'Schedule unavailable' }, { status: 503, headers: responseHeaders });
}

export function createHostingHandler({ apiKey, fetchImpl, now = Date.now, cache }: HostingOptions) {
  // A worker isolate can serve multiple requests. Reuse its service and rolling quota.
  const getGames = apiKey.trim() ? createScheduleService({ apiKey, fetchImpl, now }) : null;
  let lastSnapshot: Awaited<ReturnType<NonNullable<typeof getGames>>> | undefined;

  function success(body: Response['body'] | string, expiresAt: number) {
    const seconds = Math.max(0, Math.min(900, Math.floor((expiresAt - now()) / 1000)));
    return new Response(body, {
      headers: { ...headers, 'CDN-Cache-Control': `max-age=${seconds}, stale-if-error=300` },
    });
  }

  return async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    if (url.pathname !== '/schedule' || url.search)
      return Response.json({ error: 'Not found' }, { status: 404, headers });
    if (request.method !== 'GET')
      return Response.json({ error: 'Method not allowed' }, { status: 405, headers: { ...headers, Allow: 'GET' } });
    // Keep the public site's schedule on the same CDN cache key as the mobile app.
    if (url.hostname === 'slate-kodytakada.expo.app') {
      return new Response(null, {
        status: 307,
        headers: { ...headers, Location: 'https://slate-kodytakada--api.expo.app/schedule' },
      });
    }
    if (!getGames) return unavailable('missing-config');

    // Isolate cache entries by deployment host, never by client cookies or headers.
    const key = new Request(new URL('/schedule', url.origin));
    if (cache) {
      try {
        const hit = await cache.match(key);
        const expiry = Number(hit?.headers.get('X-Slate-Expires'));
        if (hit?.ok && Number.isFinite(expiry) && expiry > now()) return success(hit.body, expiry);
      } catch {
        // The runtime may not provide a functioning shared cache.
      }
    }
    try {
      const { games, asOfMs, expiresAt } = await getGames.snapshot();
      const body = JSON.stringify(schedulePayload(games, asOfMs));
      // Never restart the original TTL on a warm read.
      const fresh = games !== lastSnapshot;
      lastSnapshot = games;
      if (cache && fresh) {
        const snapshot = new Response(body, {
          headers: {
            ...headers,
            'Cache-Control': `public, max-age=${Math.max(0, Math.floor((expiresAt - now()) / 1000))}`,
            'X-Slate-Expires': String(expiresAt),
          },
        });
        try {
          await cache.put(key, snapshot);
        } catch {
          // Local request coalescing and caching still work without edge storage.
        }
      }
      return success(body, expiresAt);
    } catch (error) {
      return unavailable(error);
    }
  };
}
