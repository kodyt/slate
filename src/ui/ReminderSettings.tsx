import { Alert, Linking, Switch, Text, View } from 'react-native';
import { isDemo } from '../data/useSchedule';
import { useReminders } from '../notifications/ReminderProvider';
import { useEditFailed, usePreferences } from '../state/usePreferences';
import { Button } from './common';
import { colors as c, styles as s } from './theme';

const choices = [
  ['favorites', 'Favorite teams', '10 minutes before tipoff, even outside your hours.'],
  ['inWindow', 'In my window', '10 minutes before you can start watching, including partial games.'],
] as const;

export function ReminderSettings() {
  const { reminders, favoriteTeamIds } = usePreferences();
  const { toggle, busy, blocked, failed, retry, offline, count } = useReminders();
  const unsaved = useEditFailed();

  return (
    <View style={s.panel}>
      <Text accessibilityRole="header" style={s.heading}>Game reminders</Text>
      {choices.map(([key, label, hint]) => (
        <View key={key} style={{ gap: 12 }}>
          <View style={s.divider} />
          <View style={s.between}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={s.body}>{label}</Text>
              <Text style={s.small}>{hint}</Text>
            </View>
            <Switch
              accessibilityLabel={label + ' reminders'}
              accessibilityHint={hint}
              trackColor={{ true: c.accent, false: c.raised }}
              value={reminders[key]}
              disabled={busy}
              onValueChange={value => void toggle(key, value)}
            />
          </View>
        </View>
      ))}
      {reminders.favorites && !favoriteTeamIds.length && (
        <Text style={s.small}>Star a team to receive its reminders.</Text>
      )}
      {reminders.favorites && reminders.inWindow && (
        <Text style={s.small}>One alert per game. Your watch window takes priority.</Text>
      )}
      {isDemo && <Text style={s.small}>Demo reminders use simulated games.</Text>}
      {blocked && (
        <Button
          onPress={() => void Linking.openSettings().catch(() =>
            Alert.alert('Open Settings', 'Allow notifications for this app in iOS Settings.'),
          )}
        >
          <Text style={[s.body, { color: c.accent }]}>Allow notifications in Settings</Text>
        </Button>
      )}
      {unsaved && <Text accessibilityRole="alert" style={s.small}>Changes couldn’t be saved on this device.</Text>}
      {failed || offline ? (
        <Button onPress={retry}>
          <Text style={[s.small, { color: c.accent }]}>
            {failed ? 'Couldn’t update reminders.' : 'Schedule unavailable. Reminders may be out of date.'} Tap to retry.
          </Text>
        </Button>
      ) : !blocked && (reminders.favorites || reminders.inWindow) && (
        <Text style={s.small}>{count} {count === 1 ? 'reminder' : 'reminders'} scheduled. Open Slate to refresh game times.</Text>
      )}
    </View>
  );
}
