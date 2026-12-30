import { router } from 'expo-router';
import { Alert, Linking, Platform, Switch, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { isDemo } from '../data/useSchedule';
import { usePreferences } from '../state/usePreferences';
import { Button, Page } from '../ui/common';
import { widgetsAvailable } from '../widgets';
import { ReminderSettings } from '../ui/ReminderSettings';
import { Window } from '../ui/Window';
import { colors as c, styles as s } from '../ui/theme';

const resources = [
  ['Privacy policy', process.env.EXPO_PUBLIC_PRIVACY_URL],
  ['Support', process.env.EXPO_PUBLIC_SUPPORT_URL],
] as const;

export default function Settings() {
  const { favoriteTeamIds, spoilerFree, setSpoilerFree } = usePreferences();
  return (
    <Page>
      <Text accessibilityRole="header" style={s.title}>
        Settings
      </Text>
      <Window />
      <Button
        accessibilityLabel={`Favorite teams, ${favoriteTeamIds.length} selected`}
        style={[s.panel, s.between]}
        onPress={() => router.navigate('/teams')}
      >
        <Text style={[s.body, { flex: 1 }]}>Favorite teams</Text>
        <Text style={s.small}>{favoriteTeamIds.length}</Text>
        <Ionicons name="chevron-forward" size={18} color={c.muted} />
      </Button>
      <View style={[s.panel, s.between]}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={s.body}>Spoiler-free mode</Text>
          <Text style={s.small}>
            Hide scores and quarter details. Reveal one game at a time on its matchup page.
          </Text>
        </View>
        <Switch
          accessibilityLabel="Spoiler-free mode"
          accessibilityHint="Hide live and final scores"
          trackColor={{ true: c.accent, false: c.raised }}
          value={spoilerFree}
          onValueChange={value => void setSpoilerFree(value)}
        />
      </View>
      {Platform.OS === 'ios' && <ReminderSettings />}
      <View style={s.panel}>
        <Text style={s.body}>About Slate</Text>
        {widgetsAvailable && (
          <Text style={s.small}>
            Add Slate’s Next Game widget from your Home Screen. Open a live matchup to start a
            Live Activity. Lock Screen scores refresh while Slate is open.
          </Text>
        )}
        <Text style={s.small}>
          {isDemo ? 'This preview uses simulated NBA games.' : 'NBA schedules and scores from BALLDONTLIE.'}{' '}
          All times are local and game finishes are
          estimates. +1 means the next day. Live scores update periodically and may be delayed.
        </Text>
        <Text style={s.small}>Your watch window and favorite teams are saved on this device.</Text>
        {resources.map(([label, url]) => url?.startsWith('https://') && (
          <Button
            key={label}
            accessibilityRole="link"
            accessibilityLabel={label}
            style={s.between}
            onPress={() => void Linking.openURL(url).catch(() =>
              Alert.alert('Couldn’t open ' + label.toLowerCase(), 'Please try again later.'),
            )}
          >
            <Text style={[s.body, { color: c.accent }]}>{label}</Text>
            <Ionicons name="open-outline" size={18} color={c.accent} />
          </Button>
        ))}
      </View>
    </Page>
  );
}
