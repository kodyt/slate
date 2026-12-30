import assert from 'node:assert/strict';
import { test } from 'node:test';

import { gamesOn, summarizeDay, type Game } from '../src/domain/index';

const day = new Date(2026, 11, 31);
const choices = { startMinutes: 18 * 60, endMinutes: 22 * 60, favoriteTeamIds: ['CHI'] };

function game(id: string, hour: number, overrides: Partial<Game> = {}): Game {
  return {
    id,
    league: 'NBA',
    homeTeamId: 'NYK',
    awayTeamId: 'BOS',
    startsAt: new Date(2026, 11, 31, hour).toISOString(),
    durationMinutes: 120,
    status: 'scheduled',
    ...overrides,
  };
}

test('favorites on either side come first, with each group in tipoff order', () => {
  const games = [
    game('late', 21),
    game('away', 20, { awayTeamId: 'CHI' }),
    game('early', 17),
    game('home', 18, { homeTeamId: 'CHI' }),
  ];
  const rows = gamesOn(day, games, choices);
  assert.deepEqual(rows.map(row => row.game.id), ['home', 'away', 'early', 'late']);
  assert.deepEqual(rows.map(row => row.favorite), [true, true, false, false]);
  assert.deepEqual(games.map(item => item.id), ['late', 'away', 'early', 'home']);
});

test('the calendar keeps postponed and outside games but neither counts as watchable', () => {
  const rows = gamesOn(day, [game('early', 16), game('moved', 19, { status: 'postponed' })], choices);
  assert.deepEqual(rows.map(row => row.fit), ['outside', 'postponed']);
  assert.deepEqual(rows.filter(row => row.matches), []);
  assert.deepEqual(gamesOn(day, [], choices), []);
});

test('an early window shows only overlapping prior-day starts', () => {
  const rows = gamesOn(day, [
    game('ends-at-midnight', -2),
    game('carryover', -1),
    game('moved', -1, { status: 'postponed' }),
    game('today', 19),
  ], { ...choices, startMinutes: 0, endMinutes: 90 });
  assert.deepEqual(rows.map(row => [row.game.id, row.fit]), [
    ['carryover', 'ending'],
    ['today', 'outside'],
  ]);
});

test('an overnight window includes next-day starts strictly before the window end', () => {
  const rows = gamesOn(day, [
    game('countdown', 23),
    game('new-year', 24),
    game('moved', 24, { status: 'postponed' }),
    game('boundary', 25),
  ], { ...choices, startMinutes: 23 * 60, endMinutes: 60 });
  assert.deepEqual(rows.map(row => [row.game.id, row.fit]), [
    ['countdown', 'full'],
    ['new-year', 'start'],
  ]);
  assert.ok(rows.every(row => row.matches));
});

function localTime(hour: number, minute = 0) {
  return new Date(2026, 11, 31, hour, minute).getTime();
}

test('watchable spans clip both ends, preserving the exact game when it fits', () => {
  const rows = gamesOn(day, [
    game('ending', 16, { durationMinutes: 145 }),
    game('middle', 17, { durationMinutes: 310 }),
    game('full', 19, { durationMinutes: 135 }),
    game('start', 21),
  ], choices);
  assert.deepEqual(rows.map(row => [row.fit, row.watchable]), [
    ['ending', { startMs: localTime(18), endMs: localTime(18, 25) }],
    ['middle', { startMs: localTime(18), endMs: localTime(22) }],
    ['full', { startMs: localTime(19), endMs: localTime(21, 15) }],
    ['start', { startMs: localTime(21), endMs: localTime(22) }],
  ]);
  const summary = summarizeDay(rows, false);
  assert.equal(summary.full, 1);
  assert.equal(summary.partial, 3);
  assert.deepEqual(summary.favorites, []);
  assert.deepEqual(summary.others, rows);
});

test('touching, disjoint and postponed games have no watchable span or matches', () => {
  const rows = gamesOn(day, [
    game('before', 12),
    game('ends-at-start', 16),
    game('postponed', 19, { status: 'postponed', homeTeamId: 'CHI' }),
    game('starts-at-end', 22),
  ], choices);
  assert.deepEqual(rows.map(row => row.watchable), [null, null, null, null]);
  assert.deepEqual(summarizeDay(rows, true), { full: 0, partial: 0, favorites: [], others: [] });
  const all = summarizeDay(rows, false);
  assert.equal(all.full + all.partial, 0);
  assert.deepEqual(all.favorites.map(row => row.game.id), ['postponed']);
  assert.deepEqual(all.others.map(row => row.game.id), ['before', 'ends-at-start', 'starts-at-end']);
});

test('a watchable span of just one millisecond remains a partial match', () => {
  const lastInstant = localTime(22) - 1;
  const rows = gamesOn(day, [
    game('late', 21, { startsAt: new Date(lastInstant).toISOString() }),
  ], choices);
  assert.deepEqual(rows[0].watchable, { startMs: lastInstant, endMs: localTime(22) });
  assert.equal(summarizeDay(rows, true).partial, 1);
});

test('watchable spans use absolute times through New Year and prior-day carryover', () => {
  const games = [game('late', 23, { durationMinutes: 135 }), game('next-day', 24)];
  const overnight = gamesOn(day, games, { ...choices, startMinutes: 23 * 60 + 30, endMinutes: 60 });
  assert.deepEqual(overnight.map(row => row.watchable), [
    { startMs: localTime(23, 30), endMs: localTime(25) },
    { startMs: localTime(24), endMs: localTime(25) },
  ]);
  const morning = gamesOn(new Date(2027, 0, 1), games, { ...choices, startMinutes: 0, endMinutes: 90 });
  assert.deepEqual(morning.map(row => row.watchable), [
    { startMs: localTime(24), endMs: localTime(25, 15) },
    { startMs: localTime(24), endMs: localTime(25, 30) },
  ]);
});

test('both favorite teams yield one card, and filtering preserves order and totals', () => {
  const rows = Object.freeze(gamesOn(day, [
    game('other-late', 21),
    game('both', 20, { homeTeamId: 'CHI', awayTeamId: 'ATL' }),
    game('other-early', 18),
    game('outside', 14, { awayTeamId: 'CHI' }),
    game('moved', 19, { status: 'postponed' }),
    game('away', 17, { awayTeamId: 'ATL' }),
  ], { ...choices, favoriteTeamIds: ['CHI', 'ATL'] }));
  for (const filtered of [true, false]) {
    const summary = summarizeDay(rows, filtered);
    assert.equal(summary.full, 2);
    assert.equal(summary.partial, 2);
    assert.deepEqual(summary.favorites.map(row => row.game.id),
      filtered ? ['away', 'both'] : ['outside', 'away', 'both']);
    assert.deepEqual(summary.others.map(row => row.game.id),
      filtered ? ['other-early', 'other-late'] : ['other-early', 'moved', 'other-late']);
  }
});

test('an empty day has zero counts and no sections in either filter mode', () => {
  for (const filtered of [false, true]) {
    assert.deepEqual(summarizeDay([], filtered), { full: 0, partial: 0, favorites: [], others: [] });
  }
});

test('postponed favorites remain on their calendar day only, even across midnight', () => {
  const postponed = game('postponed', 23, { status: 'postponed', awayTeamId: 'CHI' });
  const overnight = { ...choices, startMinutes: 22 * 60, endMinutes: 90 };
  const sameDay = gamesOn(day, [postponed], overnight);
  assert.deepEqual(sameDay.map(({ fit, favorite, matches, watchable }) =>
    ({ fit, favorite, matches, watchable })), [
    { fit: 'postponed', favorite: true, matches: false, watchable: null },
  ]);
  assert.deepEqual(summarizeDay(sameDay, true), { full: 0, partial: 0, favorites: [], others: [] });
  const morning = { ...choices, startMinutes: 0, endMinutes: 90 };
  assert.deepEqual(gamesOn(new Date(2027, 0, 1), [postponed], morning), []);
  const following = game('next', 24, { status: 'postponed', homeTeamId: 'CHI' });
  assert.deepEqual(gamesOn(day, [following], overnight), []);
});
