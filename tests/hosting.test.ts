import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

import { createHostingHandler } from '../server/hosting';
import { createRemoteProvider } from '../src/data/remote';

const origin = 'https://slate.example';
const apiKey = 'test-only-hosting-key';
const now = Date.parse('2026-12-22T18:00:00Z');
const game = {
  id: 12345, datetime: '2026-12-23T00:00:00Z', status_state: 'scheduled',
  home_team: { abbreviation: 'DAL' }, visitor_team: { abbreviation: 'BOS' },
  internalMetadata: apiKey,
};
const request = () => new Request(origin + '/schedule', {
  headers: { Authorization: 'client-token', Cookie: 'session=private', 'X-Forwarded-For': '192.0.2.1' },
});
const page = () => Response.json({ data: [game], meta: { next_cursor: null } });

function assertCdnLifetime(response: Response, seconds: number) {
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control') ?? '', /no-store/);
  assert.equal(response.headers.get('cdn-cache-control'), `max-age=${seconds}, stale-if-error=300`);
}

test('the public site redirects to the shared schedule without caching the redirect or spending quota', async () => {
  let calls = 0;
  const handle = createHostingHandler({
    apiKey, now: () => now, fetchImpl: async () => { calls++; return page(); },
  });
  const redirect = await handle(new Request('https://slate-kodytakada.expo.app/schedule'));
  assert.equal(redirect.status, 307);
  assert.equal(redirect.headers.get('cdn-cache-control'), null);
  assert.equal(calls, 0);
  const target = redirect.headers.get('location');
  assert.equal(target, 'https://slate-kodytakada--api.expo.app/schedule');
  assertCdnLifetime(await handle(new Request(target)), 900);
  assert.equal(calls, 2);
});

test('CDN freshness follows the original snapshot through warm reads and expiry', async () => {
  let clock = now;
  let calls = 0;
  const handle = createHostingHandler({
    apiKey, now: () => clock, fetchImpl: async () => { calls++; return page(); },
  });
  for (const [elapsed, remaining] of [
    [0, 900], [1000, 899], [480_000, 420], [898_001, 1], [899_999, 0], [900_000, 900],
  ]) {
    clock = now + elapsed;
    assertCdnLifetime(await handle(request()), remaining);
    assert.equal(calls, elapsed < 900_000 ? 2 : 4);
  }
});

test('hosting only serves the fixed schedule route and never spends quota on invalid requests', async () => {
  let calls = 0;
  const handle = createHostingHandler({ apiKey, fetchImpl: async () => { calls++; return page(); } });
  for (const method of ['POST', 'PUT', 'DELETE']) {
    const r = await handle(new Request(origin + '/schedule', { method }));
    assert.equal(r.status, 405);
    assert.equal(r.headers.get('cdn-cache-control'), null);
    assert.equal(r.headers.get('allow'), 'GET');
  }
  for (const path of ['/games', '/schedule/today', '/schedule?date=2026-12-23']) {
    const r = await handle(new Request(origin + path));
    assert.ok([400, 404].includes(r.status));
    assert.equal(r.headers.get('cdn-cache-control'), null);
  }
  assert.equal(calls, 0);
});

test('hosted output works with Slate and isolates device headers from provider credentials', async () => {
  const sent: Request[] = [];
  const handle = createHostingHandler({ apiKey, now: () => now, fetchImpl: async (input, init) => {
    sent.push(new Request(input, init));
    return page();
  } });
  const provider = createRemoteProvider(origin, async () => handle(request()));
  const games = await provider.listGames(now, now + 24 * 60 * 60_000);
  assert.deepEqual(games, [{
    id: 'nba-bdl-12345', league: 'NBA', homeTeamId: 'DAL', awayTeamId: 'BOS',
    status: 'scheduled', startsAt: '2026-12-23T00:00:00.000Z', durationMinutes: 150,
  }]);
  assert.equal(sent.length, 2);
  for (const upstream of sent) {
    assert.equal(new URL(upstream.url).origin, 'https://api.balldontlie.io');
    assert.equal(upstream.headers.get('authorization'), apiKey);
    assert.equal(upstream.redirect, 'error');
    assert.equal(upstream.headers.get('cookie'), null);
    assert.equal(upstream.headers.get('x-forwarded-for'), null);
    assert.ok(!upstream.url.includes(apiKey));
  }
});

test('rapid mobile reads collapse to one refresh and the 15-minute cache expires on time', async () => {
  let clock = now;
  let calls = 0;
  const handle = createHostingHandler({
    apiKey, now: () => clock, fetchImpl: async () => { calls++; return page(); },
  });
  const responses = await Promise.all(Array.from({ length: 20 }, () => handle(request())));
  for (const response of responses) {
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') ?? '', /application\/json/);
    assert.doesNotMatch(await response.text(), /test-only-hosting-key|client-token/);
  }
  assert.equal(calls, 2);
  clock += 899_999;
  assert.equal((await handle(request())).status, 200);
  assert.equal(calls, 2);
  clock++;
  assert.equal((await handle(request())).status, 200);
  assert.equal(calls, 4);
});

test('upstream failures are neither published nor cached as a successful empty week', async () => {
  let fail = true;
  const handle = createHostingHandler({
    apiKey, now: () => now,
    fetchImpl: async () => {
      if (fail) throw new Error('Private upstream error: ' + apiKey);
      return Response.json({ data: [], meta: {} });
    },
  });
  const error = await handle(request());
  assert.equal(error.status, 503);
  assert.equal(error.headers.get('cdn-cache-control'), null);
  assert.equal(error.headers.get('x-slate-status'), 'unexpected');
  assert.match(error.headers.get('cache-control') ?? '', /no-store/);
  assert.doesNotMatch(await error.text(), /test-only-hosting-key|Private upstream error/);
  fail = false;
  const success = await handle(request());
  assert.equal(success.status, 200);
  assert.deepEqual(await success.json(), { games: [], scoreboard: [], asOf: new Date(now).toISOString() });
});

test('an absent deployment key fails closed before reading cache or requesting games', async () => {
  let reads = 0;
  const handle = createHostingHandler({
    apiKey: '  ',
    fetchImpl: async () => { reads++; return page(); },
    cache: {
      async match() { reads++; return undefined; },
      async put() { reads++; },
    },
  });
  const response = await handle(request());
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('cdn-cache-control'), null);
  assert.equal(response.headers.get('x-slate-status'), 'missing-config');
  assert.deepEqual(await response.json(), { error: 'Schedule unavailable' });
  assert.equal(reads, 0);
});

test('hosting reports only bounded failure categories and advises waiting after quota exhaustion', async () => {
  const failures: [string, typeof fetch][] = [
    ['upstream-401', async () => new Response(apiKey, { status: 401 })],
    ['upstream-429', async () => new Response(apiKey, { status: 429 })],
    ['invalid-response', async () => Response.json({ error: apiKey })],
    ['invalid-response', async () => new Response(apiKey)],
    ['timeout', async () => { throw new DOMException(apiKey, 'TimeoutError'); }],
  ];
  for (const [status, fetchImpl] of failures) {
    const handle = createHostingHandler({ apiKey, fetchImpl, now: () => now });
    const r = await handle(request());
    assert.equal(r.status, 503);
    assert.equal(r.headers.get('cdn-cache-control'), null);
    assert.equal(r.headers.get('x-slate-status'), status);
    assert.equal(r.headers.get('retry-after'), status === 'upstream-429' ? '60' : null);
    assert.deepEqual(await r.json(), { error: 'Schedule unavailable' });
    assert.ok(!JSON.stringify([...r.headers]).includes(apiKey));
  }
  let calls = 0;
  const limited = createHostingHandler({
    apiKey, now: () => now, fetchImpl: async () => { calls++; return new Response('', { status: 502 }); },
  });
  for (let i = 0; i < 5; i++) await limited(request());
  const last = await limited(request());
  assert.equal(calls, 5);
  assert.equal(last.status, 503);
  assert.equal(last.headers.get('cdn-cache-control'), null);
  assert.equal(last.headers.get('x-slate-status'), 'local-limit');
  assert.equal(last.headers.get('retry-after'), '60');
});

test('distinct workers reuse the edge cache without forwarding client metadata or extending expiry', async () => {
  let clock = now;
  let calls = 0;
  const keys: Request[] = [];
  const snapshots: Response[] = [];
  const options = {
    apiKey, now: () => clock,
    fetchImpl: async () => { calls++; return page(); },
    cache: {
      async match(key: Request) {
        keys.push(key);
        return snapshots.at(-1)?.clone();
      },
      async put(key: Request, response: Response) {
        keys.push(key);
        snapshots.push(response);
      },
    },
  };
  const first = createHostingHandler(options);
  const second = createHostingHandler(options);
  const original = await first(request());
  assertCdnLifetime(original, 900);
  clock += 600_000;
  assertCdnLifetime(await second(request()), 300);
  clock += 299_999;
  const cached = await second(request());
  assertCdnLifetime(cached, 0);
  assert.deepEqual(await cached.json(), await original.json());
  assert.match(cached.headers.get('cache-control') ?? '', /no-store/);
  assert.equal(snapshots.length, 1);
  assert.match(snapshots[0].headers.get('cache-control') ?? '', /max-age=900\b/);
  assert.equal(calls, 2);
  clock++;
  assert.equal((await second(request())).status, 200);
  assert.equal(calls, 4);
  assert.equal(snapshots.length, 2);
  for (const key of keys) {
    assert.equal(key.url, origin + '/schedule');
    assert.equal(key.headers.get('authorization'), null);
    assert.equal(key.headers.get('cookie'), null);
    assert.equal(key.headers.get('x-forwarded-for'), null);
  }
});

test('edge storage failures preserve a healthy schedule and isolate-local caching', async () => {
  let calls = 0;
  const handle = createHostingHandler({
    apiKey, fetchImpl: async () => { calls++; return page(); },
    cache: {
      async match() { throw new Error('Cache offline'); },
      async put() { throw new Error('Cache offline'); },
    },
  });
  for (let i = 0; i < 3; i++) assert.equal((await handle(request())).status, 200);
  assert.equal(calls, 2);
});

test('deploy rejects unrelated Expo projects before building or reading private configuration', t => {
  const root = mkdtempSync(join(tmpdir(), 'slate-deploy-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync('scripts/deploy-hosting.js', join(root, 'scripts/deploy-hosting.js'));
  const app = JSON.parse(readFileSync('app.json', 'utf8')).expo;
  for (const overrides of [
    { owner: 'another-account' }, { slug: 'other-app' },
    { extra: { eas: { projectId: '47720895-4295-4188-9e2e-0c3b08ffadc1' } } },
  ]) {
    writeFileSync(join(root, 'app.json'), JSON.stringify({ expo: { ...app, ...overrides } }));
    const run = spawnSync(process.execPath, ['scripts/deploy-hosting.js'], {
      cwd: root, env: { NODE_ENV: 'test', HOME: root, PATH: root }, encoding: 'utf8',
    });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /Unexpected Expo project/);
  }
});

test('hosting build exposes only public assets and never embeds the server key', t => {
  // Keep the real deployment directory intact, even when tests and deployment overlap.
  const root = mkdtempSync(join(tmpdir(), 'slate-hosting-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ['node_modules', 'scripts', 'server', 'src']) {
    symlinkSync(resolve(dir), join(root, dir), 'junction');
  }
  cpSync('hosting/public', join(root, 'hosting/public'), { recursive: true });
  writeFileSync(join(root, 'hosting/public/.env'), 'BALLDONTLIE_API_KEY=' + apiKey);
  const run = spawnSync(process.execPath, ['scripts/build-hosting.js'], {
    cwd: root, env: { NODE_ENV: 'production', PATH: process.env.PATH, BALLDONTLIE_API_KEY: apiKey }, encoding: 'utf8',
  });
  assert.equal(run.status, 0, run.stderr);
  const dist = join(root, 'dist/hosting');
  assert.deepEqual(readdirSync(join(dist, 'client')).sort(), [
    'index.html', 'privacy.html', 'slate.css', 'support.html',
  ]);
  for (const file of readdirSync(dist, { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) continue;
    const content = readFileSync(join(file.parentPath, file.name), 'utf8');
    assert.ok(!content.includes(apiKey), file.name);
    if (file.parentPath === join(dist, 'client')) {
      assert.doesNotMatch(content, /BALLDONTLIE_API_KEY|api\.balldontlie\.io|EXPO_PUBLIC_|slate\.preferences/);
      if (file.name.endsWith('.html')) {
        if (file.name === 'privacy.html' || file.name === 'support.html') {
          assert.match(content, /Kody Takada/);
          assert.match(content, /href="mailto:takadakod@gmail\.com[?"]/);
        }
        assert.match(content, /href="\/slate\.css"/);
        assert.match(content, /href="\/privacy"/);
        assert.match(content, /href="\/support"/);
        assert.doesNotMatch(content, /REPLACE-WITH|Draft for publication|\[support email\]/);
      }
    }
  }
  const manifest = JSON.parse(readFileSync(join(dist, 'server/_expo/routes.json'), 'utf8'));
  assert.equal(manifest.apiRoutes.length, 1);
  assert.equal(manifest.apiRoutes[0].page, '/schedule');
  assert.match(readFileSync(join(dist, 'server', manifest.apiRoutes[0].file), 'utf8'), /BALLDONTLIE_API_KEY/);
});
