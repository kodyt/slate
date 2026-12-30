import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  createMockProvider,
  gamesOn,
  selectWeek,
  upcomingForTeam,
  type DayGroup,
  type Game,
} from '../src/domain/index';

const local = (offset: number, hour = 0, minute = 0) =>
  new Date(2026, 11, 25 + offset, hour, minute);
const all = { favoritesOnly: false, inWindowOnly: false };
const defaults = { startMinutes: 1080, endMinutes: 1320, favoriteTeamIds: ['ATL', 'CHI'] };

function matchup(id: string, tip: Date, overrides: Partial<Game> = {}): Game {
  return {
    id,
    league: 'NBA',
    homeTeamId: 'NYK',
    awayTeamId: 'BOS',
    startsAt: tip.toISOString(),
    durationMinutes: 120,
    status: 'scheduled',
    ...overrides,
  };
}

function week(games: Game[], choices = defaults): DayGroup[] {
  return Array.from({ length: 7 }, (_, offset) => {
    const day = local(offset);
    return { day, items: gamesOn(day, games, choices) };
  });
}

function ids(groups: DayGroup[]) {
  return groups.flatMap(group => group.items.map(item => item.game.id));
}

test('weekly filters combine with AND and retain all seven days, even empty ones', () => {
  const days = week([
    matchup('both', local(0, 21), { homeTeamId: 'CHI', awayTeamId: 'ATL' }),
    matchup('outside', local(0, 13), { awayTeamId: 'ATL' }),
    matchup('ordinary', local(0, 18)),
    matchup('postponed', local(2, 19), { homeTeamId: 'CHI', status: 'postponed' }),
    matchup('last', local(6, 17)),
  ]);
  const cases = [
    [false, false, ['outside', 'both', 'ordinary', 'postponed', 'last']],
    [true, false, ['outside', 'both', 'postponed']],
    [false, true, ['both', 'ordinary', 'last']],
    [true, true, ['both']],
  ] as const;
  for (const [favoritesOnly, inWindowOnly, expected] of cases) {
    const groups = selectWeek(days, { favoritesOnly, inWindowOnly });
    assert.deepEqual(groups.map(group => group.day), days.map(group => group.day));
    assert.deepEqual(ids(groups), expected);
    assert.equal(groups[1].items.length, 0);
  }
});

test('no favorites yields seven empty groups without affecting the unfiltered schedule', () => {
  const days = week([matchup('ordinary', local(4, 19))]);
  const result = selectWeek(days, { favoritesOnly: true, inWindowOnly: false });
  assert.deepEqual(result.map(group => group.items.length), [0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(ids(selectWeek(days, all)), ['ordinary']);
  assert.deepEqual(upcomingForTeam(days, 'CHI', local(0).getTime()), []);
});

test('weekly counts use the longest span, breaking equal coverage in favor of tipoff day', () => {
  // Each 21:00 game is watchable until 22:00 in yesterday's window and again from 23:00.
  const days = week([
    matchup('prior-wins', local(1, 21), { durationMinutes: 160 }),
    matchup('tie', local(2, 21), { durationMinutes: 180 }),
    matchup('own-wins', local(3, 21), { durationMinutes: 190 }),
  ], { ...defaults, startMinutes: 1380, endMinutes: 1320 });
  assert.equal(ids(days).length, 6);
  for (const inWindowOnly of [false, true]) {
    const result = selectWeek(days, { ...all, inWindowOnly });
    assert.deepEqual(result.map(group => group.items.length), [1, 0, 1, 1, 0, 0, 0]);
    assert.deepEqual(ids(result), ['prior-wins', 'tie', 'own-wins']);
    assert.deepEqual(result.map(group => group.items[0]?.fit),
      ['start', undefined, 'ending', 'ending', undefined, undefined, undefined]);
  }
  const team = upcomingForTeam(days, 'NYK', local(0).getTime());
  assert.deepEqual(team.map(group => group.day), [local(1), local(2), local(3)]);
  assert.deepEqual(team[0].items[0].watchable, {
    startMs: local(1, 21).getTime(),
    endMs: local(1, 22).getTime(),
  });
});

test('ties away from the tipoff date use the earlier available day', () => {
  const days = week([matchup('carryover', local(-1, 23), { durationMinutes: 48 * 60 })]);
  const result = selectWeek(days, all);
  assert.deepEqual(result.map(group => group.items.length), [1, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(upcomingForTeam(days, 'BOS', local(0).getTime()), []);
});

test('team schedules include either side from now, in tipoff order regardless of favorites', () => {
  const now = local(0, 17).getTime();
  const days = week([
    matchup('already-started', new Date(now - 1)),
    matchup('now', new Date(now)),
    matchup('later-away', local(0, 21), { homeTeamId: 'ATL', awayTeamId: 'NYK' }),
    matchup('another-team', local(0, 18), { homeTeamId: 'CLE' }),
    matchup('moved', local(1, 20), { status: 'postponed' }),
    matchup('outside', local(2, 13)),
  ]);
  const result = upcomingForTeam(days, 'NYK', now);
  assert.deepEqual(result.map(group => group.day), [local(0), local(2)]);
  assert.deepEqual(ids(result), ['now', 'later-away', 'outside']);
  assert.deepEqual(upcomingForTeam(days, 'NYK', local(3).getTime()), []);
});

test('day seven can show a next-day match but team schedules stop at local midnight', () => {
  const days = week([
    matchup('last-ms', new Date(local(7).getTime() - 1)),
    matchup('next-year', local(7)),
    matchup('outside-window', local(7, 1)),
  ], { ...defaults, startMinutes: 1380, endMinutes: 60 });
  assert.deepEqual(ids(selectWeek(days, all)), ['last-ms', 'next-year']);
  const result = upcomingForTeam(days, 'BOS', local(0).getTime());
  assert.deepEqual(ids(result), ['last-ms']);
  assert.deepEqual(result[0].day, local(6));
});

test('selectors leave source groups and shared listings unchanged', () => {
  const days = week([
    matchup('favorite', local(1, 19), { awayTeamId: 'ATL' }),
    matchup('earlier', local(1, 13)),
  ]);
  const before = structuredClone(days);
  for (const group of days) {
    group.items.forEach(item => {
      Object.freeze(item.game);
      Object.freeze(item);
    });
    Object.freeze(group.items);
    Object.freeze(group);
  }
  Object.freeze(days);
  selectWeek(days, { favoritesOnly: true, inWindowOnly: true });
  upcomingForTeam(days, 'NYK', local(0).getTime());
  assert.deepEqual(days, before);
});

test('each mock team gets exactly its scheduled future tipoffs from raw provider data', async () => {
  const now = local(0, 19, 15);
  const provider = createMockProvider(now);
  const teams = await provider.listTeams();
  const games = await provider.listGames(local(0).getTime(), local(8).getTime());
  const days = week(games, { ...defaults, startMinutes: 1380, endMinutes: 1320 });
  const distinct = new Set(ids(days));
  assert.equal(ids(selectWeek(days, all)).length, distinct.size);
  for (const team of teams) {
    const expected = games.filter(game => {
      const tip = Date.parse(game.startsAt);
      return game.status === 'scheduled' && tip >= now.getTime() && tip < local(7).getTime()
        && (game.homeTeamId === team.id || game.awayTeamId === team.id);
    }).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
    const result = upcomingForTeam(days, team.id, now.getTime());
    assert.deepEqual(ids(result), expected.map(game => game.id), team.name);
    for (const group of result) {
      assert.ok(group.items.length);
      for (const item of group.items) {
        assert.equal(new Date(item.tip).toDateString(), group.day.toDateString());
      }
    }
  }
});
