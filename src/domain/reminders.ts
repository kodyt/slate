import { localDay, type Game } from './watch';
import { selectWeek, type DayGroup } from './week';

export type ReminderOptions = { favorites: boolean; inWindow: boolean };
export type Reminder = { id: string; fireMs: number; title: string; body: string; game?: Game };
export interface ReminderAdapter {
  list(): Promise<Reminder[]>;
  cancel(id: string): Promise<void>;
  schedule(reminder: Reminder): Promise<void>;
}

export const reminderPrefix = 'slate-game-';

export function planReminders(days: DayGroup[], options: ReminderOptions, nowMs: number): Reminder[] {
  if (!options.favorites && !options.inWindow) return [];
  const week = selectWeek(days, { favoritesOnly: false, inWindowOnly: false });
  const tipDates = new Set(days.map(({ day }) => localDay(day).getTime()));
  const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  const reminders: Reminder[] = [];
  for (const { items } of week) {
    for (const { game, tip, favorite, watchable } of items) {
      if (game.status !== 'scheduled') continue;
      const watch = options.inWindow && watchable;
      const followed = options.favorites && favorite && tipDates.has(localDay(new Date(tip)).getTime());
      if (!watch && !followed) continue;
      const target = watch ? watch.startMs : tip;
      const fireMs = target - 10 * 60_000;
      if (!(fireMs > nowMs)) continue;
      reminders.push({
        id: reminderPrefix + game.id,
        fireMs,
        title: `${game.awayTeamId} at ${game.homeTeamId}`,
        body: target === tip
          ? `Tipoff at ${clock.format(tip)}.`
          : `Tune in at ${clock.format(target)} to catch the game in progress.`,
      });
    }
  }
  return reminders.sort((a, b) => a.fireMs - b.fireMs || a.id.localeCompare(b.id)).slice(0, 60);
}

export async function ensurePermission(
  check: () => Promise<{ granted: boolean; canAskAgain: boolean }>,
  request: () => Promise<{ granted: boolean }>,
) {
  const status = await check();
  return status.granted || (status.canAskAgain && (await request()).granted);
}

async function reconcile(desired: Reminder[], adapter: ReminderAdapter) {
  const remaining = new Map(desired.filter(r => r.id.startsWith(reminderPrefix)).map(r => [r.id, r]));
  for (const current of await adapter.list()) {
    if (!current.id.startsWith(reminderPrefix)) continue;
    const next = remaining.get(current.id);
    // A moved tipoff can leave a mid-game alert unchanged. Update the offline
    // game metadata too so switching to favorite-only uses the new tipoff.
    if (next && next.fireMs === current.fireMs && next.title === current.title &&
      next.body === current.body && next.game?.startsAt === current.game?.startsAt &&
      next.game?.durationMinutes === current.game?.durationMinutes) {
      remaining.delete(current.id);
    } else {
      await adapter.cancel(current.id);
    }
  }
  for (const reminder of remaining.values()) await adapter.schedule(reminder);
}

// Device operations are asynchronous. Apply snapshots in order, even after a failed attempt.
const pending = new WeakMap<ReminderAdapter, Promise<void>>();

export function syncReminders(desired: Reminder[] | null, adapter: ReminderAdapter): Promise<void> {
  const previous = pending.get(adapter) ?? Promise.resolve();
  if (desired === null) return previous;
  const job = previous.then(() => reconcile(desired, adapter));
  pending.set(adapter, job.catch(() => {}));
  return job;
}
