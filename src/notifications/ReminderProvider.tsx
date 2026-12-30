import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { isDemo, useSchedule } from '../data/useSchedule';
import { gamesOn, localDay } from '../domain';
import { planReminders, reminderPrefix, syncReminders, type ReminderOptions } from '../domain/reminders';
import { usePreferences } from '../state/usePreferences';
import { device, enableNotifications, hasPermission, onReminderReceived, pendingGames } from './device';

function useCoordinator() {
  const preferences = usePreferences();
  const { reminders, setReminder } = preferences;
  const { context, data, dataUpdatedAt, isError, refetch } = useSchedule();
  const [revision, update] = useState(0);
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [count, setCount] = useState(0);
  const enabled = reminders.favorites || reminders.inWindow;

  useEffect(() => {
    if (Platform.OS !== 'ios' || !enabled) return;
    return onReminderReceived(() => update(n => n + 1));
  }, [enabled]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') return;
      update(n => n + 1);
      if (blocked && !enabled) {
        void hasPermission().then(granted => setBlocked(!granted)).catch(() => setFailed(true));
      }
    });
    return () => subscription.remove();
  }, [blocked, enabled]);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    if (enabled) return;
    // Clear even if the permission API fails. No schedule dependency while off.
    let stale = false;
    syncReminders([], device).then(
      () => {
        if (!stale) {
          setCount(0);
          setFailed(false);
        }
      },
      () => { if (!stale) setFailed(true); },
    );
    return () => { stale = true; };
  }, [enabled, revision]);

  useEffect(() => {
    if (Platform.OS !== 'ios' || !enabled) return;
    let stale = false;
    async function refresh() {
      const allowed = await hasPermission();
      if (stale) return;
      setBlocked(!allowed);
      if (!allowed) {
        await syncReminders([], device);
        if (!stale) setCount(0);
        return;
      }
      // Finish earlier writes before reconstructing a cold offline schedule.
      if (!data) await syncReminders(null, device);
      const games = data?.games ?? await pendingGames();
      if (stale) return;
      const today = new Date(context.anchorMs);
      const days = Array.from({ length: 7 }, (_, i) => {
        const day = localDay(today, i);
        return { day, items: gamesOn(day, games, preferences) };
      });
      const byId = new Map(games.map(game => [reminderPrefix + game.id, game]));
      const desired = planReminders(days, reminders, Date.now()).map(reminder => ({
        ...reminder,
        title: isDemo ? 'Demo · ' + reminder.title : reminder.title,
        game: byId.get(reminder.id),
      }));
      await syncReminders(desired, device);
      if (!stale) setCount(desired.length);
    }
    refresh().then(
      () => { if (!stale) setFailed(false); },
      () => { if (!stale) setFailed(true); },
    );
    return () => { stale = true; };
  }, [context, data, dataUpdatedAt, enabled, preferences, reminders, revision]);

  async function toggle(key: keyof ReminderOptions, value: boolean) {
    setBusy(true);
    try {
      if (value) {
        const granted = await enableNotifications();
        setBlocked(!granted);
        if (!granted) return;
      }
      await setReminder(key, value);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  function retry() {
    update(n => n + 1);
    if (isError) void refetch();
  }

  return { toggle, busy, blocked, failed, count, retry, offline: enabled && isError };
}

const ReminderContext = createContext<ReturnType<typeof useCoordinator> | null>(null);

export function ReminderProvider({ children }: { children: ReactNode }) {
  const value = useCoordinator();
  return <ReminderContext.Provider value={value}>{children}</ReminderContext.Provider>;
}

export function useReminders() {
  const value = useContext(ReminderContext);
  if (!value) throw new Error('Missing reminder provider.');
  return value;
}
