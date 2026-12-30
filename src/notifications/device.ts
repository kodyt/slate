import * as Notifications from 'expo-notifications';
import { validGame } from '../data/remote';
import { isDemo } from '../data/useSchedule';
import { ensurePermission, reminderPrefix, type ReminderAdapter, type Reminder } from '../domain/reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export function onReminderReceived(refresh: () => void) {
  const subscription = Notifications.addNotificationReceivedListener(({ request }) => {
    if (request.identifier.startsWith(reminderPrefix)) refresh();
  });
  return () => subscription.remove();
}

export function enableNotifications() {
  return ensurePermission(Notifications.getPermissionsAsync, () =>
    Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } }),
  );
}

export async function hasPermission() {
  return (await Notifications.getPermissionsAsync()).granted;
}

// Keep each game's schedule with its pending request so an offline edit can still
// remove a favorite or move a reminder without trusting a different data source.
async function list(): Promise<Reminder[]> {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  return pending.filter(r => r.identifier.startsWith(reminderPrefix)).map(({ identifier, content }) => {
    const data = content.data;
    return {
      id: identifier,
      title: content.title ?? '',
      body: content.body ?? '',
      fireMs: Number(data?.fireMs),
      game: data?.demo === isDemo && validGame(data.game) ? data.game : undefined,
    };
  });
}

export async function pendingGames() {
  return (await list()).flatMap(({ game }) => game ? [game] : []);
}

export const device: ReminderAdapter = {
  list,
  cancel: Notifications.cancelScheduledNotificationAsync,
  async schedule({ id, fireMs, title, body, game }: Reminder) {
    if (fireMs <= Date.now()) return;
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body, sound: 'default', data: { fireMs, game, demo: isDemo } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(fireMs) },
    });
  },
};
