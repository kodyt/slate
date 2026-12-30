import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createHostingHandler } from '../server/hosting';
import { normalizeGame, schedulePayload } from '../server/schedule';
import { createRemoteProvider, validGame } from '../src/data/remote';
import { createMockProvider, gamesOn, scheduleRefreshMs, type Game } from '../src/domain';
import { planReminders } from '../src/domain/reminders';
import { activityProps, nextTimeline } from '../src/widgets/model';
import { favoriteFirst, periodLabel, recentResults, scoreStatus, visibleScore } from '../src/ui/scoreboard';

const tip = '2027-01-06T04:30:00.000Z';
const start = Date.parse(tip);
const now = Date.parse('2027-01-06T07:05:00Z');
const asOf = new Date(now).toISOString();
const raw = {
  id: 230, datetime: tip, status_state: 'in_progress', period: 5, time: '2:13',
  visitor_team: { abbreviation: 'ATL' }, home_team: { abbreviation: 'BOS' },
  home_team_score: 100, visitor_team_score: 102,
  home_q1: 24, home_q2: 27, home_q3: 29, home_q4: 20, home_ot1: 0,
  visitor_q1: 30, visitor_q2: 27, visitor_q3: 25, visitor_q4: 18, visitor_ot1: 2,
  home_ot2: null, visitor_ot2: null, home_ot3: null, visitor_ot3: null,
};

const live: Game = {
  id: 'nba-bdl-230', homeTeamId: 'BOS', awayTeamId: 'ATL', league: 'NBA',
  startsAt: tip, durationMinutes: 150, status: 'live',
  score: {
    home: 100, away: 102, period: 5, asOf, clock: '2:13',
    periods: [{ home: 24, away: 30 }, { home: 27, away: 27 }, { home: 29, away: 25 },
      { home: 20, away: 18 }, { home: 0, away: 2 }],
  },
};
const final: Game = { ...live, id: 'f', status: 'final' };
const scheduled: Game = { ...live, id: 's', status: 'scheduled', score: undefined };
const postponed: Game = { ...scheduled, id: 'p', status: 'postponed' };

test('score data preserves team orientation, zero, nullable period splits and multiple OT', () => {
  const game = normalizeGame(raw, now);
  assert.deepEqual(game, live);
  const overtime = normalizeGame({
    ...raw, status_state: 'final', period: 6, home_ot1: 2, home_ot2: 9, visitor_ot2: 8,
    home_team_score: 111, visitor_team_score: 110, home_q1: null,
  }, now);
  assert.equal(overtime?.status, 'final');
  assert.equal(overtime?.score?.periods[0].home, null);
  assert.deepEqual(overtime?.score?.periods.slice(4), [{ home: 2, away: 2 }, { home: 9, away: 8 }]);
  assert.deepEqual([1, 4, 5, 6, 7].map(periodLabel), ['Q1', 'Q4', 'OT', '2OT', '3OT']);
});

test('invalid totals suppress scores without dropping games or inventing results', () => {
  for (const home_team_score of [undefined, null, -1, 1.5, '101', Infinity, NaN]) {
    const row = normalizeGame({ ...raw, home_team_score }, now);
    assert.equal(row?.status, 'live');
    assert.equal(row?.score, undefined);
  }
  for (const status_state of ['scheduled', 'postponed']) {
    assert.equal(normalizeGame({ ...raw, status_state }, now)?.score, undefined);
  }
  const opening = normalizeGame({
    ...raw, home_team_score: 0, visitor_team_score: 0, period: 1,
    home_q1: 0, visitor_q1: 0, home_q2: 0, visitor_q2: 0,
  }, now);
  assert.ok(opening?.score);
  assert.deepEqual(opening.score.periods[0], { home: 0, away: 0 });
  assert.deepEqual(opening.score.periods[1], { home: null, away: null });
});

test('the legacy schedule cannot expose score fields, live statuses or completed games', () => {
  const payload = schedulePayload([scheduled, live, final, postponed], now);
  assert.deepEqual(payload.scoreboard, [scheduled, live, final, postponed]);
  assert.equal(payload.asOf, asOf);
  assert.deepEqual(payload.games.map(g => [g.id, g.status]), [
    ['s', 'scheduled'], [live.id, 'scheduled'], ['p', 'postponed'],
  ]);
  assert.ok(!JSON.stringify(payload.games).includes('score'));
});

test('mobile validation rejects corrupted score payloads and falls back only for old servers', async () => {
  assert.ok(validGame(live));
  for (const change of [
    { home: -1 }, { away: '5' }, { asOf: 'yesterday' }, { periods: {} },
    { periods: Array(4).fill({ home: 1, away: -1 }) }, { periods: Array(4).fill(null) },
    { clock: '4:99' }, { period: -1 }, { asOf: '2026-02-30T00:00:00Z' },
  ]) assert.equal(validGame({ ...live, score: { ...live.score, ...change } }), false, JSON.stringify(change));

  const provider = (result: object) =>
    createRemoteProvider('https://slate.example', async () => Response.json(result));
  const old = await provider({ games: [scheduled] }).listSnapshot(start, now);
  assert.equal(old.hasScoreboard, false);
  assert.equal(old.games[0].id, 's');
  const updated = await provider({ games: [scheduled], scoreboard: [live, final], asOf }).listSnapshot(start, now);
  assert.equal(updated.hasScoreboard, true);
  assert.equal(updated.asOf, asOf);
  assert.deepEqual(updated.games, [live, final]);
  await assert.rejects(provider({ games: [], scoreboard: [raw], asOf }).listSnapshot(start, now));
  await assert.rejects(provider({ games: [], scoreboard: [], asOf: 'unavailable' }).listSnapshot(start, now));
});

test('finals are grouped by exact tipoff but live overtime remains present after its estimate', async () => {
  const remote = createRemoteProvider('https://slate.example', async () =>
    Response.json(schedulePayload([live, final], now)));
  assert.deepEqual(await remote.listGames(start - 1, start), []);
  assert.deepEqual(await remote.listGames(start, start + 1), [live, final]);
  assert.deepEqual(await remote.listGames(start + 1, now), [live]);
  assert.deepEqual(await remote.listGames(now, now + 1), [live]);
  assert.deepEqual(await remote.listGames(now + 86_400_000, now + 2 * 86_400_000), []);
});

test('mock scores include head-to-head history and period sums agree with team totals', async () => {
  const noon = Date.parse('2027-01-06T17:00:00Z');
  const games = await createMockProvider(new Date(noon)).listGames(noon - 7 * 86_400_000, noon + 86_400_000);
  const active = games.find(game => game.status === 'live');
  assert.ok(active);
  assert.ok(recentResults(games, Date.parse(active.startsAt), active.awayTeamId, active.homeTeamId).length);
  assert.ok(games.some(game => game.status === 'final' && (game.score?.periods.length ?? 0) > 4));
  for (const game of games) {
    assert.ok(validGame(game));
    if (game.status === 'scheduled' || game.status === 'postponed') {
      assert.equal(game.score, undefined);
      continue;
    }
    const score = game.score;
    assert.ok(score);
    for (const side of ['home', 'away'] as const) {
      assert.equal(score[side], score.periods.reduce((total, row) => total + (row[side] ?? 0), 0));
    }
  }
});

test('halftime and OT labels never disclose the game stage when hidden', () => {
  const half = normalizeGame({ ...raw, period: 2, status: 'Halftime' }, now);
  assert.ok(half);
  assert.equal(scoreStatus(half, visibleScore(half, false)), 'Halftime');
  for (const game of [live, half]) assert.equal(scoreStatus(game, visibleScore(game, true)), 'Live');
  const other = { ...live, id: 'other', awayTeamId: 'NYK', homeTeamId: 'IND' };
  const games = [other, live];
  assert.deepEqual(favoriteFirst(games, ['ATL']), [live, other]);
  assert.deepEqual(games, [other, live]);
});

test('a live refresh is coalesced, shared with legacy clients and never restamps a stale snapshot', async () => {
  let clock = now;
  let calls = 0;
  const handle = createHostingHandler({
    apiKey: 'fixture', now: () => clock,
    fetchImpl: async input => {
      calls++;
      const url = new URL(String(input));
      assert.equal(url.pathname, '/v1/games');
      const row = clock < now + 60_000 ? raw : { ...raw, status_state: 'final' };
      return Response.json({ data: url.searchParams.has('season_type') ? [] : [row], meta: {} });
    },
  });
  const read = () => handle(new Request('https://slate.example/schedule'));
  const [first] = await Promise.all(Array.from({ length: 10 }, read));
  const body = await first.json();
  assert.equal(body.scoreboard[0].score.asOf, asOf);
  assert.equal(body.games[0].status, 'scheduled');
  assert.match(first.headers.get('cdn-cache-control') ?? '', /^max-age=60\b/);
  assert.equal(calls, 2);
  clock += 59_999;
  const warm = await read();
  assert.match(warm.headers.get('cdn-cache-control') ?? '', /^max-age=0\b/);
  assert.deepEqual(await warm.json(), body);
  assert.equal(calls, 2);
  clock++;
  const refreshed = await (await read()).json();
  assert.equal(calls, 4);
  assert.equal(refreshed.scoreboard[0].status, 'final');
  assert.deepEqual(refreshed.games, []);
  assert.equal(refreshed.scoreboard[0].score.asOf, new Date(clock).toISOString());
});

test('foreground cadence accelerates around tipoff and remains fast through overtime', () => {
  assert.equal(scheduleRefreshMs([scheduled], start - 60 * 60_000), 900_000);
  assert.equal(scheduleRefreshMs([scheduled], start - 60_000), 60_000);
  assert.equal(scheduleRefreshMs([live], now), 60_000);
  assert.equal(scheduleRefreshMs([final, postponed], start), 900_000);
});

test('across local midnight a final leaves watch windows, and no alerts are sent for live or final games', t => {
  const tz = process.env.TZ;
  t.after(() => { if (tz) process.env.TZ = tz; else delete process.env.TZ; });
  for (const zone of ['America/New_York', 'Asia/Kathmandu', 'Pacific/Kiritimati']) {
    process.env.TZ = zone;
    const day = new Date(tip);
    const choices = { startMinutes: 1380, endMinutes: 60, favoriteTeamIds: ['ATL'] };
    assert.deepEqual(gamesOn(day, [final], choices), []);
    const items = gamesOn(day, [scheduled], choices);
    assert.equal(items.length, 1);
    if (zone === 'America/New_York') {
      assert.equal(items[0].fit, 'start');
      assert.deepEqual(items[0].watchable, { startMs: start, endMs: start + 90 * 60_000 });
    }
    const alerts = (game: Game) => planReminders([{ day, items: [{ ...items[0], game }] }],
      { favorites: true, inWindow: true }, start - 60 * 60_000);
    assert.equal(alerts(scheduled).length, 1);
    assert.deepEqual(alerts(live), []);
    assert.deepEqual(alerts(final), []);
  }
});

test('reveal is scoped to a single matchup and pregame scores remain hidden', () => {
  for (const game of [live, final]) {
    assert.equal(visibleScore(game, false), game.score);
    assert.equal(visibleScore(game, true), undefined);
    assert.equal(visibleScore(game, true, 'other'), undefined);
    assert.equal(visibleScore(game, true, game.id), game.score);
    assert.equal(visibleScore(game, true), undefined);
  }
  for (const game of [scheduled, postponed])
    assert.equal(visibleScore({ ...game, score: live.score }, false), undefined);
});

test('head-to-head filters work in either orientation with a strict prior-game boundary', () => {
  const earlier = { ...final, id: 'reverse', awayTeamId: 'BOS', homeTeamId: 'ATL',
    startsAt: '2027-01-05T02:30:00Z' };
  const third = { ...final, id: 'other', homeTeamId: 'CHI' };
  const slate = [earlier, scheduled, postponed, final, live, third];
  assert.deepEqual(recentResults(slate, now, 'BOS', 'ATL'), [final, earlier]);
  assert.deepEqual(recentResults(slate, start, 'ATL', 'BOS'), [earlier]);
  assert.deepEqual(recentResults(slate, now, 'BOS'), [final, earlier]);
  assert.deepEqual(recentResults(slate, now, 'LAL'), []);
  assert.deepEqual(recentResults([], now), []);
});

test('the Live Activity boundary strips all result and game-progress details in spoiler mode', () => {
  const shown = activityProps(live, false);
  assert.equal(shown.awayPoints, '102');
  assert.equal(shown.homePoints, '100');
  assert.match(shown.stage, /OT/);
  const hidden = activityProps(live, true);
  assert.equal(hidden.stage, 'Scores hidden');
  assert.equal(hidden.awayPoints, '–');
  assert.equal(hidden.homePoints, '–');
  assert.equal(hidden.away, 'ATL');
  assert.equal(hidden.home, 'BOS');
  assert.doesNotMatch(JSON.stringify(hidden), /102|100|2:13|OT|period|clock/);
  assert.deepEqual(hidden, activityProps({ ...live, score: undefined }, true));
});

test('the Home widget rolls past favorite tipoffs, omits expired games and encodes matchup links', () => {
  const at = (minutes: number) => new Date(now + minutes * 60_000).toISOString();
  const next = { ...scheduled, id: 'id/#1', startsAt: at(30) };
  const earlier = { ...scheduled, awayTeamId: 'CHI', id: 'early', startsAt: at(10) };
  const later = { ...earlier, id: 'late', startsAt: at(90) };
  const games = [
    { ...final, startsAt: at(5) }, { ...postponed, startsAt: at(5) },
    { ...live, startsAt: at(5) }, { ...scheduled, startsAt: at(0) },
    later, earlier, next,
  ];
  const list = nextTimeline(games, ['ATL'], now);
  assert.deepEqual(list.map(row => row.date.toISOString()), [at(0), at(30), at(90)]);
  assert.deepEqual(list.map(row => row.props.url), [
    'slate:///matchup/id%2F%231', 'slate:///matchup/late', 'slate:///',
  ]);
  assert.equal(nextTimeline(games, [], now)[0].props.url, 'slate:///matchup/early');
  assert.deepEqual(nextTimeline([], [], now).map(row => row.props.url), ['slate:///']);
});
