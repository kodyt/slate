import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createMockProvider, gamesOn, scheduleContext } from '../src/domain/index';

const now = new Date(2026, 11, 29, 11);
const day = (offset: number) => new Date(2026, 11, 29 + offset).valueOf();

test('mock fixtures repeat for an injected clock and span seven local days across New Year', async () => {
  const provider = createMockProvider(now);
  const teams = await provider.listTeams();
  const ids = new Set(teams.map(team => team.id));
  assert.equal(ids.size, 30);
  assert.equal(ids.size, teams.length);

  const games = await provider.listGames(day(0), day(7));
  const replay = await createMockProvider(new Date(now)).listGames(day(0), day(7));
  assert.deepEqual(games, replay);
  assert.equal(new Set(games.map(game => game.id)).size, games.length);

  for (const game of games) {
    assert.ok(ids.has(game.homeTeamId));
    assert.ok(ids.has(game.awayTeamId));
    assert.notEqual(game.homeTeamId, game.awayTeamId);
    assert.ok(Number.isFinite(Date.parse(game.startsAt)));
    assert.ok(game.durationMinutes > 0);
  }
  for (let i = 0; i < 7; i++) {
    assert.ok(games.some(game => {
      const start = Date.parse(game.startsAt);
      return start >= day(i) && start < day(i + 1);
    }), `Missing tipoffs on day ${i}`);
  }
});

test('a provider returns in-progress games and excludes games touching either edge', async () => {
  const provider = createMockProvider(now);
  const games = await provider.listGames(day(0), day(7));
  const game = games.find(candidate => candidate.status === 'scheduled');
  assert.ok(game);
  const start = Date.parse(game.startsAt);
  const end = start + game.durationMinutes * 60_000;
  async function contains(from: number, to: number) {
    return (await provider.listGames(from, to)).some(candidate => candidate.id === game?.id);
  }
  assert.equal(await contains(start - 1, start), false);
  assert.equal(await contains(start, start + 1), true);
  assert.equal(await contains(end - 1, end), true);
  assert.equal(await contains(end, end + 1), false);
});

test('an early morning query includes a previous-evening game across a year boundary', async () => {
  // New York, January 1 at 12:00–12:30 AM. The previous night's late game is underway.
  const midnight = Date.parse('2027-01-01T00:00:00-05:00');
  const halfPast = midnight + 30 * 60_000;
  const games = await createMockProvider(new Date(midnight)).listGames(midnight, halfPast);
  assert.ok(games.some(game =>
    (game.status === 'scheduled' || game.status === 'live') &&
    Date.parse(game.startsAt) < midnight &&
    Date.parse(game.startsAt) + game.durationMinutes * 60_000 > midnight
  ));
});

test('the eight-day fetch preserves all seven daily listings including overnight edges', async () => {
  const now = new Date(2026, 11, 25, 12);
  const { anchorMs, throughMs } = scheduleContext(now);
  assert.equal(throughMs, new Date(2027, 0, 2).getTime());
  const provider = createMockProvider(now);
  const schedule = await provider.listGames(anchorMs, throughMs);
  const padded = await provider.listGames(new Date(2026, 11, 24).getTime(), new Date(2027, 0, 3).getTime());
  for (let i = 0; i < 7; i++) {
    const day = new Date(2026, 11, 25 + i);
    for (const [startMinutes, endMinutes] of [[0, 60], [1380, 60], [1439, 1438]]) {
      const choices = { favoriteTeamIds: [], startMinutes, endMinutes };
      assert.deepEqual(gamesOn(day, schedule, choices), gamesOn(day, padded, choices));
    }
  }
});
