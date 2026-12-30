import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { gamesOn, localDay, type Game } from '../src/domain';
import {
  ensurePermission, planReminders, syncReminders, type Reminder, type ReminderAdapter,
} from '../src/domain/reminders';
import { createPreferencesStore } from '../src/state/preferences';

const zone = process.env.TZ;
beforeEach(() => { process.env.TZ = 'America/Chicago'; });
afterEach(() => {
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});

const now = Date.parse('2026-12-18T18:00:00Z');
const favorite = { favorites: true, inWindow: false };
const windowOnly = { favorites: false, inWindow: true };
const both = { favorites: true, inWindow: true };
const off = { favorites: false, inWindow: false };
const game: Game = {
  id: '42', league: 'NBA', homeTeamId: 'BOS', awayTeamId: 'ATL',
  startsAt: '2026-12-19T01:00:00Z', durationMinutes: 150, status: 'scheduled',
};
function week(
  games: Game[] = [game], startMinutes = 1200, endMinutes = 1320,
  favoriteTeamIds = ['ATL', 'BOS'], anchor = now,
) {
  return Array.from({ length: 7 }, (_, i) => {
    const day = localDay(new Date(anchor), i);
    return { day, items: gamesOn(day, games, { startMinutes, endMinutes, favoriteTeamIds }) };
  });
}

test('fresh, legacy and malformed settings default off, and opt-ins persist independently', async () => {
  const legacy = { favoriteTeamIds: ['ATL'], startMinutes: 1080, endMinutes: 1320 };
  let value: string | null = null;
  const open = () => createPreferencesStore({
    getItem: () => value, setItem: (_, data) => { value = data; }, removeItem: () => { value = null; },
  }).getState();
  assert.deepEqual(open().reminders, off);
  for (const reminders of [undefined, null, { favorites: 1, inWindow: 'true' }]) {
    value = JSON.stringify({ state: { ...legacy, reminders }, version: 0 });
    assert.deepEqual(open().reminders, off);
    assert.equal(open().onboardingComplete, true);
  }
  await open().setReminder('favorites', true);
  assert.deepEqual(open().reminders, favorite);
  await open().setReminder('inWindow', true);
  assert.deepEqual(open().reminders, both);
  await open().setReminder('favorites', false);
  assert.deepEqual(open().reminders, windowOnly);
  assert.deepEqual(open().favoriteTeamIds, ['ATL']);
});

test('request permission only if needed and allowed, and propagate denial or OS errors', async () => {
  for (const [granted, canAskAgain, result, allowed, calls] of [
    [true, true, false, true, 0], [false, false, true, false, 0],
    [false, true, true, true, 1], [false, true, false, false, 1],
  ] as const) {
    let count = 0;
    assert.equal(await ensurePermission(
      async () => ({ granted, canAskAgain }),
      async () => { count++; return { granted: result }; },
    ), allowed);
    assert.equal(count, calls);
  }
  await assert.rejects(ensurePermission(
    async () => ({ granted: false, canAskAgain: true }),
    async () => { throw new Error('OS unavailable'); },
  ));
});

test('each opted-in group can qualify alone and dual matches alert once before viewing', () => {
  const days = week();
  assert.deepEqual(planReminders(days, off, now), []);
  assert.deepEqual(planReminders(week([game], 1200, 1320, []), favorite, now), []);
  const tip = Date.parse('2026-12-19T00:50:00Z');
  const watch = Date.parse('2026-12-19T01:50:00Z');
  assert.deepEqual(planReminders(days, favorite, now).map(r => r.fireMs), [tip]);
  assert.deepEqual(planReminders(week([game], 1200, 1320, []), windowOnly, now).map(r => r.fireMs), [watch]);
  const desired = planReminders(days, both, now);
  assert.deepEqual(desired.map(r => [r.id, r.fireMs]), [['slate-game-42', watch]]);
  assert.match(desired[0].title, /ATL.*BOS/);
  assert.ok(desired[0].body);
  assert.deepEqual(planReminders(days, both, watch), []);
  assert.deepEqual(planReminders(days, both, watch - 1), desired);
  assert.deepEqual(planReminders(days, both, watch + 1), []);
});

test('window eligibility includes full and partial overlap and excludes zero overlap or postponements', () => {
  for (const [from, to, fire] of [
    [1080, 1320, '00:50'], [1080, 1200, '00:50'], [1200, 1260, '01:50'], [1260, 1320, '02:50'],
  ] as const) {
    assert.deepEqual(planReminders(week([game], from, to), windowOnly, now).map(r => r.fireMs),
      [Date.parse('2026-12-19T' + fire + ':00Z')]);
  }
  for (const days of [week([game], 1080, 1140), week([game], 1290, 1380)]) {
    assert.deepEqual(planReminders(days, windowOnly, now), []);
    assert.equal(planReminders(days, both, now).length, 1);
  }
  assert.deepEqual(planReminders(week([{ ...game, status: 'postponed' }]), both, now), []);
});

test('overnight games only alert once and the last window can reach into day eight', () => {
  const days = week([
    { ...game, startsAt: '2026-12-19T06:30:00Z' },
    { ...game, id: '43', startsAt: '2026-12-25T06:30:00Z' },
  ], 1380, 120);
  assert.deepEqual(planReminders(days, both, now).map(r => r.fireMs),
    [Date.parse('2026-12-19T06:20:00Z'), Date.parse('2026-12-25T06:20:00Z')]);
});

test('DST skips the missing 2:30 AM and the ten-minute lead measures elapsed time', () => {
  const anchor = Date.parse('2027-03-13T18:00:00Z');
  const days = week([{ ...game, startsAt: '2027-03-14T07:30:00Z' }], 150, 240, [], anchor);
  assert.deepEqual(planReminders(days, windowOnly, anchor).map(r => r.fireMs),
    [Date.parse('2027-03-14T07:50:00Z')]);
});

test('travel re-evaluates saved local hours while the favorite tipoff stays absolute', () => {
  const chicago = planReminders(week(), favorite, now)[0];
  process.env.TZ = 'America/Los_Angeles';
  assert.deepEqual(planReminders(week(), windowOnly, now), []);
  const california = planReminders(week(), favorite, now)[0];
  assert.equal(chicago.fireMs, california.fireMs);
  assert.notEqual(chicago.body, california.body);
});

test('keep the earliest 60 alarms even with a late favorite sorted first on Home', () => {
  const games = Array.from({ length: 65 }, (_, i) => ({
    ...game, id: String(i), homeTeamId: i === 64 ? 'BOS' : 'GSW',
    startsAt: new Date(now + (60 + i) * 60_000).toISOString(),
  }));
  const reminders = planReminders(week(games.reverse(), 720, 1320, ['BOS']), both, now);
  assert.deepEqual(reminders.map(r => r.id), Array.from({ length: 60 }, (_, i) => 'slate-game-' + i));
});

test('day eight only qualifies through the last overnight window, never a favorite alone', () => {
  const days = week([{ ...game, startsAt: '2026-12-25T06:30:00Z' }], 1380, 120);
  assert.deepEqual(planReminders(days, favorite, now), []);
  assert.equal(planReminders(days, windowOnly, now).length, 1);
});

function device() {
  const other = { id: 'another-app-alarm', fireMs: now, title: 'Other', body: 'Unrelated' };
  const pending = new Map<string, Reminder>([[other.id, other]]);
  const writes: string[] = [];
  const adapter: ReminderAdapter = {
    async list() { return [...pending.values()]; },
    async schedule(reminder) {
      writes.push('schedule ' + reminder.id);
      pending.set(reminder.id, reminder);
    },
    async cancel(id) {
      writes.push('cancel ' + id);
      pending.delete(id);
    },
  };
  return { adapter, pending, writes, other };
}

test('sync updates availability and tipoffs, avoids duplicate writes and preserves unrelated requests', async () => {
  const { adapter, pending, writes, other } = device();
  const original = planReminders(week(), both, now);
  await syncReminders(original, adapter);
  await syncReminders(original, adapter);
  await syncReminders(null, adapter);
  assert.deepEqual(writes, ['schedule slate-game-42']);
  const changed = planReminders(week([game], 1260, 1320), both, now);
  await syncReminders(changed, adapter);
  assert.equal(pending.get('slate-game-42')?.fireMs, Date.parse('2026-12-19T02:50:00Z'));
  const moved = { ...game, startsAt: '2026-12-19T03:30:00Z' };
  await syncReminders(planReminders(week([moved]), both, now), adapter);
  assert.equal(pending.get('slate-game-42')?.fireMs, Date.parse('2026-12-19T03:20:00Z'));
  await syncReminders(planReminders(week([{ ...moved, status: 'postponed' }]), both, now), adapter);
  assert.deepEqual([...pending.values()], [other]);
  assert.ok(writes.every(write => write.endsWith('slate-game-42')));
});

test('disabling, unfollowing and a successful empty refresh each clear stale alerts', async () => {
  for (const desired of [
    planReminders(week(), off, now), planReminders(week([game], 1200, 1320, []), favorite, now),
    planReminders(week([]), both, now),
  ]) {
    const { adapter, pending, other } = device();
    await syncReminders(planReminders(week(), favorite, now), adapter);
    await syncReminders(desired, adapter);
    assert.deepEqual([...pending.values()], [other]);
  }
});

test('a delayed native write cannot supersede a rapid opt-out', async () => {
  const { adapter, pending, other } = device();
  const schedule = adapter.schedule;
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  adapter.schedule = async r => { await gate; await schedule(r); };
  const enable = syncReminders(planReminders(week(), both, now), adapter);
  const disable = syncReminders([], adapter);
  release();
  await Promise.all([enable, disable]);
  assert.deepEqual([...pending.values()], [other]);
});

test('a failed native request does not block later syncs and content changes refresh the alert', async () => {
  const { adapter, pending } = device();
  const schedule = adapter.schedule;
  const desired = planReminders(week(), both, now);
  adapter.schedule = async () => { throw new Error('Native failure'); };
  await assert.rejects(syncReminders(desired, adapter));
  adapter.schedule = schedule;
  await syncReminders(desired, adapter);
  const replaced = { ...desired[0], body: 'Updated local time' };
  await syncReminders([replaced], adapter);
  assert.deepEqual(pending.get(replaced.id), replaced);
});

test('an unchanged mid-game alert retains a rescheduled tip for an offline switch to favorites', async () => {
  const { adapter, pending } = device();
  const moved = { ...game, startsAt: '2026-12-19T01:30:00Z' };
  for (const fixture of [game, moved]) {
    const [alarm] = planReminders(week([fixture]), both, now);
    assert.equal(alarm.fireMs, Date.parse('2026-12-19T01:50:00Z'));
    await syncReminders([{ ...alarm, game: fixture }], adapter);
  }
  const saved = pending.get('slate-game-42')?.game;
  assert.ok(saved);
  assert.equal(saved.startsAt, moved.startsAt);
  assert.equal(planReminders(week([saved]), favorite, now)[0].fireMs, Date.parse('2026-12-19T01:20:00Z'));
});

test('a late-night tip remains eligible when the next local day opens during play', () => {
  const anchor = Date.parse('2026-12-18T06:01:00Z');
  const prior = { ...game, startsAt: '2026-12-18T05:30:00Z' };
  const days = week([prior], 60, 120, ['BOS'], anchor);
  assert.deepEqual(planReminders(days, favorite, anchor), []);
  assert.deepEqual(planReminders(days, both, anchor).map(r => r.fireMs), [Date.parse('2026-12-18T06:50:00Z')]);
});
