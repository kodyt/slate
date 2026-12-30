import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createScheduleService, normalizeGame } from '../server/schedule';
import { createScheduleServer } from '../server/http';
import { createRemoteProvider } from '../src/data/remote';
import { createMockProvider, gamesOn, scheduleContext, selectWeek } from '../src/domain';

const apiKey = 'test-only-upstream-token';
const today = Date.parse('2026-12-18T04:00:00Z');
const raw = {
  id: 123,
  date: '2026-12-17',
  datetime: '2026-12-18T05:30:00.000Z',
  status_state: 'scheduled',
  postponed: false,
  visitor_team: { abbreviation: 'CHI' },
  home_team: { abbreviation: 'BOS' },
};
const expected = {
  id: 'nba-bdl-123',
  league: 'NBA',
  homeTeamId: 'BOS',
  awayTeamId: 'CHI',
  startsAt: raw.datetime,
  status: 'scheduled',
  durationMinutes: 150,
} as const;
const page = (data: unknown[], next_cursor: number | null = null) =>
  Response.json({ data, meta: { per_page: 100, next_cursor } });

test('the server uses the absolute tipoff and only returns Slate fields', () => {
  assert.deepEqual(normalizeGame({ ...raw, privateMetadata: apiKey }), expected);
  assert.equal(normalizeGame({ ...raw, status_state: 'in_progress' })?.status, 'live');
  assert.deepEqual(normalizeGame({ ...raw, status_state: 'final' }), { ...expected, status: 'final' });
  for (const change of [{ postponed: true }, { status_state: 'postponed' }]) {
    assert.deepEqual(normalizeGame({ ...raw, ...change }), { ...expected, status: 'postponed' });
  }
  for (const status_state of ['canceled', 'delayed', 'suspended', 'abandoned', 'unknown', undefined]) {
    assert.equal(normalizeGame({ ...raw, status_state }), null, String(status_state));
  }
});

test('invalid games cannot create phantom matchups or silently change local dates', () => {
  for (const fields of [
    { datetime: null }, { datetime: '2026-12-18T05:30:00' },
    { datetime: '2026-02-30T00:00:00Z' }, { id: -1 }, { id: 1.5 }, { id: null },
    { visitor_team: null }, { home_team: raw.visitor_team },
    { visitor_team: { abbreviation: 'XYZ' } },
  ]) assert.equal(normalizeGame({ ...raw, ...fields }), null, JSON.stringify(fields));
  assert.equal(normalizeGame(null), null);
});

test('parallel readers share complete paginated results including preseason, then refresh after 15 min', async () => {
  let time = today;
  const calls: Request[] = [];
  const getGames = createScheduleService({
    apiKey, now: () => time,
    fetchImpl: async (input, init) => {
      const request = new Request(input, init);
      calls.push(request);
      const params = new URL(request.url).searchParams;
      if (params.get('season_type') === 'preseason') return page([{ ...raw, id: 345 }]);
      if (!params.has('cursor')) return page([raw], 987);
      return page([raw, { ...raw, id: 234 }]);
    },
  });
  const results = await Promise.all([getGames(), getGames(), getGames()]);
  for (const games of results) {
    assert.deepEqual(games.map(g => g.id).sort(), ['nba-bdl-123', 'nba-bdl-234', 'nba-bdl-345']);
  }
  assert.equal(calls.length, 3);
  for (const request of calls) {
    const url = new URL(request.url);
    assert.equal(url.origin + url.pathname, 'https://api.balldontlie.io/v1/games');
    assert.equal(request.headers.get('Authorization'), apiKey);
    assert.ok(!url.href.includes(apiKey));
    assert.equal(url.searchParams.get('start_date'), '2026-12-09');
    assert.equal(url.searchParams.get('end_date'), '2026-12-28');
    assert.equal(url.searchParams.get('per_page'), '100');
  }
  assert.ok(calls.some(call => new URL(call.url).searchParams.get('cursor') === '987'));
  time += 899_999;
  await getGames();
  assert.equal(calls.length, 3);
  time += 1;
  await getGames();
  assert.equal(calls.length, 6);
});

test('malformed pages, failed authentication and repeated cursors cannot become a successful empty or partial week', async () => {
  for (const response of [
    () => Response.json({ error: apiKey }, { status: 401 }),
    () => Response.json({ data: {}, meta: {} }),
    () => Response.json({ data: [raw] }),
    () => new Response('not json'), () => page([raw], 42),
  ]) {
    let count = 0;
    const getGames = createScheduleService({
      apiKey, now: () => today, fetchImpl: async () => { count++; return response(); },
    });
    await assert.rejects(getGames());
    assert.ok(count > 0 && count <= 5);
  }
});

test('at most five upstream requests are sent in a minute, including retries after failures', async () => {
  let count = 0;
  let time = today;
  const getGames = createScheduleService({
    apiKey, now: () => time,
    fetchImpl: async () => { count++; return new Response('', { status: 503 }); },
  });
  for (let i = 0; i < 8; i++) await assert.rejects(getGames());
  assert.ok(count > 0 && count <= 5);
  const before = count;
  time += 61_000;
  await assert.rejects(getGames());
  assert.ok(count > before);
});

test('only GET /schedule is exposed, and backend failure details never reach the client', async t => {
  let calls = 0;
  const server = createScheduleServer(async () => {
    calls++;
    if (calls === 1) throw new Error(apiKey);
    return { games: [expected], asOfMs: today, expiresAt: today + 900_000 };
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.close(); });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const origin = 'http://127.0.0.1:' + address.port;
  assert.equal((await fetch(origin + '/games')).status, 404);
  assert.equal((await fetch(origin + '/schedule?date=tomorrow')).status, 404);
  assert.equal((await fetch(origin + '/schedule', { method: 'POST' })).status, 405);
  assert.equal(calls, 0);
  const error = await fetch(origin + '/schedule');
  assert.equal(error.status, 503);
  assert.ok(!(await error.text()).includes(apiKey));
  const response = await fetch(origin + '/schedule');
  assert.deepEqual(await response.json(), {
    games: [expected], scoreboard: [expected], asOf: new Date(today).toISOString(),
  });
});

test('the remote provider uses the same team IDs without requesting BALLDONTLIE or forwarding credentials', async () => {
  const requests: Request[] = [];
  const remote = createRemoteProvider('https://slate.example', async (input, init) => {
    requests.push(new Request(input, init));
    return Response.json({ games: [] });
  });
  const teams = await remote.listTeams();
  assert.equal(teams.length, 30);
  assert.deepEqual(teams, await createMockProvider(new Date(today)).listTeams());
  assert.deepEqual(await remote.listGames(today, today + 86400000), []);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, 'https://slate.example/schedule');
  assert.equal(requests[0].headers.get('Authorization'), null);
});

test('a failed proxy or invalid response never substitutes mock games', async () => {
  for (const response of [
    new Response('', { status: 503 }), Response.json({}), Response.json({ games: [raw] }),
    Response.json({ games: [{ ...expected, status: 'canceled' }] }),
  ]) {
    const remote = createRemoteProvider('https://slate.example', async () => response);
    await assert.rejects(remote.listGames(today, today + 86400000));
  }
});

test('a full provider round trip keeps carryovers and day-seven favorites, with half-open boundaries', async t => {
  const original = process.env.TZ;
  t.after(() => {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  });
  process.env.TZ = 'America/Chicago';
  const context = scheduleContext(new Date('2026-12-18T18:00:00Z'));
  const getGames = createScheduleService({
    apiKey, now: () => today,
    fetchImpl: async () => page([
      raw,
      { ...raw, id: 124, datetime: '2026-12-18T03:30:00Z' }, // ends at midnight
      { ...raw, id: 125, datetime: '2026-12-26T06:00:00Z' }, // tips exactly at throughMs
      { ...raw, id: 126, datetime: '2026-12-25T06:30:00Z' }, // Dec 25 00:30
      { ...raw, id: 127, datetime: '2026-12-24T23:30:00-06:00', postponed: true },
      { ...raw, id: 128, datetime: '2026-12-24T23:45:00-06:00', status_state: 'canceled' },
    ]),
  });
  const remote = createRemoteProvider('https://slate.example', async () => Response.json({ games: await getGames() }));
  const games = await remote.listGames(context.anchorMs, context.throughMs);
  assert.deepEqual(games.map(g => g.id).sort(), ['nba-bdl-123', 'nba-bdl-126', 'nba-bdl-127']);
  const options = { favoriteTeamIds: ['CHI'], startMinutes: 0, endMinutes: 120 };
  const firstDay = new Date(context.anchorMs);
  const previous = gamesOn(firstDay, games, options);
  assert.equal(previous.length, 1);
  assert.equal(previous[0].fit, 'ending');
  assert.deepEqual(previous[0].watchable, {
    startMs: Date.parse('2026-12-18T06:00:00Z'), endMs: Date.parse('2026-12-18T08:00:00Z'),
  });
  assert.deepEqual(gamesOn(firstDay, games, { ...options, startMinutes: 120, endMinutes: 180 }), []);
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(2026, 11, 18 + i);
    return { day, items: gamesOn(day, games, { ...options, startMinutes: 1380 }) };
  });
  assert.deepEqual(week[6].items.map(g => g.fit), ['postponed', 'start']);
  const result = selectWeek(week, { favoritesOnly: true, inWindowOnly: true });
  assert.deepEqual(result.flatMap(group => group.items.map(item => item.game.id)), ['nba-bdl-126']);
  process.env.TZ = 'Asia/Kathmandu';
  const local = gamesOn(new Date(2026, 11, 18), games, { ...options, startMinutes: 675, endMinutes: 825 });
  assert.equal(local[0].fit, 'full'); // 05:30Z is 11:15 in Kathmandu
  assert.equal(local[0].favorite, true);
});

test('the service rejects missing credentials and does not cache half a refresh after a timeout', async () => {
  assert.throws(() => createScheduleService({ apiKey: '  ' }));
  let calls = 0;
  const getGames = createScheduleService({
    apiKey, now: () => today,
    fetchImpl: async (input, init) => {
      const request = new Request(input, init);
      assert.equal(request.redirect, 'error');
      assert.ok(init?.signal);
      calls++;
      if (calls === 1) return page([raw], 24);
      if (calls === 2) throw new DOMException('Timed out', 'TimeoutError');
      return page([]);
    },
  });
  await assert.rejects(getGames());
  assert.deepEqual(await getGames(), []);
  assert.equal(calls, 4);
});

test('a reschedule replaces the first tipoff, and a cancellation removes a previously scheduled ID', async () => {
  const getGames = createScheduleService({
    apiKey, now: () => today,
    fetchImpl: async input => {
      const url = new URL(String(input));
      if (url.searchParams.has('season_type')) return page([]);
      if (!url.searchParams.has('cursor')) return page([raw, { ...raw, id: 400 }], 55);
      return page([
        { ...raw, datetime: '2026-12-19T01:00:00-06:00' },
        { ...raw, id: 400, status_state: 'canceled' },
      ]);
    },
  });
  assert.deepEqual(await getGames(), [{ ...expected, startsAt: '2026-12-19T07:00:00.000Z' }]);
});

test('proxy configuration cannot carry credentials, arbitrary paths or query strings', () => {
  for (const origin of [
    'https://example.org?key=test', 'https://user:pass@example.org',
    'https://example.org/path', 'file:///tmp/schedule', '',
  ]) assert.throws(() => createRemoteProvider(origin));
});

test('schema drift is distinct from a week containing only completed or canceled events', async () => {
  const serviceFor = (rows: unknown[]) => createScheduleService({
    apiKey, now: () => today, fetchImpl: async () => page(rows),
  });
  await assert.rejects(serviceFor([{ ...raw, status_state: undefined }])());
  await assert.rejects(serviceFor([{ ...raw, datetime: 'not a date' }])());
  assert.deepEqual(await serviceFor([{ ...raw, status_state: 'canceled' }])(), []);
  assert.deepEqual(await serviceFor([{ ...raw, status_state: 'final' }])(), [{ ...expected, status: 'final' }]);
  assert.deepEqual(await serviceFor([null, raw])(), [expected]);
});
