import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { StateStorage } from 'zustand/middleware';

import { createPreferencesStore } from '../src/state/preferences';

function localStorage(): StateStorage {
  const values = new Map<string, string>();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: key => { values.delete(key); },
  };
}

test('favorites and overnight availability survive recreation and remain device-local', async () => {
  const device = localStorage();
  const original = createPreferencesStore(device);
  original.getState().toggleFavorite('BOS');
  original.getState().toggleFavorite('CHI');
  original.getState().setWindow(23 * 60, 60);
  original.getState().toggleFavorite('BOS');

  const reopened = createPreferencesStore(device);
  await reopened.persist.rehydrate();
  assert.deepEqual(reopened.getState().favoriteTeamIds, ['CHI']);
  assert.equal(reopened.getState().startMinutes, 23 * 60);
  assert.equal(reopened.getState().endMinutes, 60);

  const fresh = createPreferencesStore(localStorage());
  await fresh.persist.rehydrate();
  assert.deepEqual(fresh.getState().favoriteTeamIds, []);
  assert.equal(fresh.getState().startMinutes, 18 * 60);
  assert.equal(fresh.getState().endMinutes, 22 * 60);
});

test('invalid changes preserve the last valid viewing window', () => {
  const preferences = createPreferencesStore(localStorage());
  preferences.getState().setWindow(0, 30);
  for (const [start, end] of [[0, 0], [-1, 30], [0, 1440], [0, 1.5]]) {
    assert.throws(() => preferences.getState().setWindow(start, end), RangeError);
    assert.equal(preferences.getState().startMinutes, 0);
    assert.equal(preferences.getState().endMinutes, 30);
  }
});

const storageKey = 'slate.preferences.v1';
const legacy = { favoriteTeamIds: ['BOS', 'GSW'], startMinutes: 1380, endMinutes: 90 };

function stored(state: object) {
  return JSON.stringify({ state, version: 0 });
}

test('a fresh install can finish with no favorites and keep its default window', async () => {
  const device = localStorage();
  const fresh = createPreferencesStore(device);
  assert.equal(fresh.hydration.getState(), 'ready');
  assert.equal(fresh.getState().onboardingComplete, false);

  await fresh.getState().completeOnboarding();
  const reopened = createPreferencesStore(device);
  assert.equal(reopened.getState().onboardingComplete, true);
  assert.deepEqual(reopened.getState().favoriteTeamIds, []);
  assert.equal(reopened.getState().startMinutes, 1080);
  assert.equal(reopened.getState().endMinutes, 1320);
});

test('an interrupted setup keeps edits without treating them as a legacy install', async () => {
  const device = localStorage();
  const draft = createPreferencesStore(device);
  draft.getState().toggleFavorite('CHI');
  draft.getState().setWindow(1320, 60);
  assert.throws(() => draft.getState().setWindow(60, 60), RangeError);

  const resumed = createPreferencesStore(device);
  assert.equal(resumed.getState().onboardingComplete, false);
  assert.deepEqual(resumed.getState().favoriteTeamIds, ['CHI']);
  assert.equal(resumed.getState().startMinutes, 1320);
  assert.equal(resumed.getState().endMinutes, 60);

  await resumed.getState().completeOnboarding();
  const reopened = createPreferencesStore(device);
  assert.equal(reopened.getState().onboardingComplete, true);
  assert.deepEqual(reopened.getState().favoriteTeamIds, ['CHI']);
  assert.equal(reopened.getState().startMinutes, 1320);
  assert.equal(reopened.getState().endMinutes, 60);
});

test('valid Phase 1 records skip setup, including those with no favorites', async () => {
  for (const ids of [legacy.favoriteTeamIds, []]) {
    const device = localStorage();
    await device.setItem(storageKey, stored({ ...legacy, favoriteTeamIds: ids }));
    const upgraded = createPreferencesStore(device);
    assert.equal(upgraded.getState().onboardingComplete, true);
    assert.deepEqual(upgraded.getState().favoriteTeamIds, ids);
    assert.equal(upgraded.getState().startMinutes, 1380);
    assert.equal(upgraded.getState().endMinutes, 90);

    upgraded.getState().toggleFavorite('CHI');
    const reopened = createPreferencesStore(device);
    assert.equal(reopened.getState().onboardingComplete, true);
    assert.deepEqual(reopened.getState().favoriteTeamIds, [...ids, 'CHI']);
  }
});

test('an explicit false survives hydration even with a complete set of choices', async () => {
  const device = localStorage();
  await device.setItem(storageKey, stored({ ...legacy, onboardingComplete: false }));
  const resumed = createPreferencesStore(device);
  assert.equal(resumed.getState().onboardingComplete, false);
  assert.deepEqual(resumed.getState().favoriteTeamIds, legacy.favoriteTeamIds);
});

test('delayed reads keep the gate closed until restored preferences are visible', async () => {
  let release!: (value: string) => void;
  const pending = new Promise<string>(resolve => { release = resolve; });
  const preferences = createPreferencesStore({ ...localStorage(), getItem: () => pending });
  assert.equal(preferences.hydration.getState(), 'loading');
  const observed: boolean[] = [];
  const unsubscribe = preferences.hydration.subscribe(status => {
    if (status === 'ready') observed.push(preferences.getState().onboardingComplete);
  });
  release(stored({ ...legacy, onboardingComplete: true }));
  await new Promise<void>(resolve => setImmediate(resolve));
  unsubscribe();
  assert.deepEqual(observed, [true]);
});

test('a failed read allows retry without overwriting saved choices with defaults', async () => {
  const device = localStorage();
  await device.setItem(storageKey, stored(legacy));
  let failing = true;
  const preferences = createPreferencesStore({
    ...device,
    async getItem(key) {
      if (failing) throw new Error('Device storage unavailable');
      return device.getItem(key);
    },
  });
  await new Promise<void>(resolve => setImmediate(resolve));
  assert.equal(preferences.hydration.getState(), 'error');
  assert.equal(await device.getItem(storageKey), stored(legacy));

  failing = false;
  const retry = preferences.persist.rehydrate();
  assert.equal(preferences.hydration.getState(), 'loading');
  await retry;
  assert.equal(preferences.hydration.getState(), 'ready');
  assert.equal(preferences.getState().onboardingComplete, true);
  assert.deepEqual(preferences.getState().favoriteTeamIds, legacy.favoriteTeamIds);
});

test('incomplete or invalid legacy fields cannot bypass setup', async () => {
  for (const invalid of [
    {},
    { ...legacy, favoriteTeamIds: ['CHI', null] },
    { ...legacy, startMinutes: legacy.endMinutes },
    { ...legacy, endMinutes: 1440 },
    { ...legacy, startMinutes: '1380' },
  ]) {
    const device = localStorage();
    await device.setItem(storageKey, stored(invalid));
    const fresh = createPreferencesStore(device);
    assert.equal(fresh.hydration.getState(), 'ready');
    assert.equal(fresh.getState().onboardingComplete, false);
    assert.deepEqual(fresh.getState().favoriteTeamIds, []);
    assert.equal(fresh.getState().startMinutes, 1080);
    assert.equal(fresh.getState().endMinutes, 1320);
  }
});

test('malformed JSON remains untouched and retry can load a repaired record', async () => {
  const device = localStorage();
  await device.setItem(storageKey, '{');
  const preferences = createPreferencesStore(device);
  assert.equal(preferences.hydration.getState(), 'error');
  assert.equal(await device.getItem(storageKey), '{');
  await device.setItem(storageKey, stored(legacy));
  await preferences.persist.rehydrate();
  assert.equal(preferences.hydration.getState(), 'ready');
  assert.equal(preferences.getState().onboardingComplete, true);
});

test('a failed Finish write keeps setup incomplete until a successful retry', async () => {
  const device = localStorage();
  let failing = false;
  const preferences = createPreferencesStore({
    ...device,
    async setItem(key, value) {
      if (failing) throw new Error('Storage full');
      await device.setItem(key, value);
    },
  });
  preferences.getState().toggleFavorite('CLE');
  preferences.getState().setWindow(1320, 30);
  failing = true;
  await assert.rejects(async () => preferences.getState().completeOnboarding());
  assert.equal(preferences.getState().onboardingComplete, false);
  assert.equal(createPreferencesStore(device).getState().onboardingComplete, false);
  assert.deepEqual(preferences.getState().favoriteTeamIds, ['CLE']);

  failing = false;
  await preferences.getState().completeOnboarding();
  const reopened = createPreferencesStore(device);
  assert.equal(reopened.getState().onboardingComplete, true);
  assert.deepEqual(reopened.getState().favoriteTeamIds, ['CLE']);
  assert.equal(reopened.getState().startMinutes, 1320);
  assert.equal(reopened.getState().endMinutes, 30);
});

test('Finish stays in the saving state until storage confirms completion', async () => {
  const device = localStorage();
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const preferences = createPreferencesStore({
    ...device,
    async setItem(key, value) {
      await pending;
      await device.setItem(key, value);
    },
  });
  const completion = preferences.getState().completeOnboarding();
  assert.equal(preferences.saving.getState(), true);
  assert.equal(await device.getItem(storageKey), null);
  release();
  await completion;
  assert.equal(preferences.saving.getState(), false);
  assert.equal(createPreferencesStore(device).getState().onboardingComplete, true);
});

test('a failed draft write warns without losing choices and Finish persists the full state', async () => {
  const device = localStorage();
  let failing = true;
  const preferences = createPreferencesStore({
    ...device,
    async setItem(key, value) {
      if (failing) throw new Error('Storage full');
      await device.setItem(key, value);
    },
  });
  await preferences.getState().toggleFavorite('ATL');
  assert.equal(preferences.editFailed.getState(), true);
  assert.deepEqual(preferences.getState().favoriteTeamIds, ['ATL']);
  assert.equal(await device.getItem(storageKey), null);

  failing = false;
  await preferences.getState().setWindow(1140, 0);
  assert.equal(preferences.editFailed.getState(), false);
  assert.deepEqual(createPreferencesStore(device).getState().favoriteTeamIds, ['ATL']);

  failing = true;
  await preferences.getState().setWindow(1260, 30);
  assert.equal(preferences.editFailed.getState(), true);
  assert.equal(preferences.getState().onboardingComplete, false);
  failing = false;
  await preferences.getState().completeOnboarding();
  assert.equal(preferences.editFailed.getState(), false);
  const saved = createPreferencesStore(device).getState();
  assert.equal(saved.onboardingComplete, true);
  assert.equal(saved.startMinutes, 1260);
  assert.equal(saved.endMinutes, 30);
  assert.deepEqual(saved.favoriteTeamIds, ['ATL']);
});

test('spoiler mode upgrades legacy records and persists independently of favorites and alerts', async () => {
  const device = localStorage();
  const open = () => createPreferencesStore(device).getState();
  assert.equal(open().spoilerFree, false);
  for (const spoilerFree of [undefined, 1, 'true', null]) {
    await device.setItem(storageKey, stored({ ...legacy, spoilerFree }));
    assert.equal(open().spoilerFree, false);
  }
  await open().setReminder('favorites', true);
  await open().setSpoilerFree(true);
  assert.equal(open().spoilerFree, true);
  assert.equal(open().onboardingComplete, true);
  assert.deepEqual(open().reminders, { favorites: true, inWindow: false });
  assert.deepEqual(open().favoriteTeamIds, legacy.favoriteTeamIds);
  await open().toggleFavorite('ATL');
  assert.equal(open().spoilerFree, true);
  await open().setSpoilerFree(false);
  assert.equal(open().spoilerFree, false);
  assert.deepEqual(open().favoriteTeamIds, [...legacy.favoriteTeamIds, 'ATL']);
  assert.equal(open().endMinutes, legacy.endMinutes);
});
