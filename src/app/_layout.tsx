import Ionicons from '@expo/vector-icons/Ionicons';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, AppState, Text, View } from 'react-native';
import { WidgetSync } from '../widgets';
import { ReminderProvider } from '../notifications/ReminderProvider';
import { retryHydration, useHydration, usePreferences, useSaving } from '../state/usePreferences';
import { Button } from '../ui/common';
import { Onboarding } from '../ui/Onboarding';
import { colors as c, styles as s } from '../ui/theme';

focusManager.setEventListener((setFocused) => {
  const subscription = AppState.addEventListener('change', (state) => setFocused(state === 'active'));
  return () => subscription.remove();
});

const client = new QueryClient();
const tabs = [
  ['index', 'Home', 'home', 'home-outline'],
  ['schedule', 'Schedule', 'calendar', 'calendar-outline'],
  ['teams', 'Teams', 'star', 'star-outline'],
  ['settings', 'Settings', 'settings', 'settings-outline'],
] as const;

export default function Layout() {
  return (
    <QueryClientProvider client={client}>
      <StatusBar style="light" />
      <LaunchGate />
    </QueryClientProvider>
  );
}

function LaunchGate() {
  const hydration = useHydration();
  const { onboardingComplete } = usePreferences();
  const saving = useSaving();
  if (hydration !== 'ready') {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: c.bg,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          padding: 24,
        }}
      >
        {hydration === 'loading' ? (
          <ActivityIndicator accessibilityLabel="Loading preferences" color={c.accent} />
        ) : (
          <>
            <Text accessibilityRole="alert" style={s.body}>
              Couldn’t load your preferences.
            </Text>
            <Button onPress={retryHydration} style={[s.panel, { paddingHorizontal: 28 }]}>
              <Text style={[s.body, { color: c.accent }]}>Retry</Text>
            </Button>
          </>
        )}
      </View>
    );
  }
  if (!onboardingComplete || saving) return <Onboarding />;
  return (
    <ReminderProvider>
      <WidgetSync />
      <Tabs
        backBehavior="history"
        screenOptions={{
          headerShown: false,
          tabBarStyle: { backgroundColor: '#101216', borderTopColor: c.line, paddingTop: 5 },
          tabBarActiveTintColor: c.accent,
          tabBarInactiveTintColor: c.muted,
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
          sceneStyle: { backgroundColor: c.bg },
        }}
      >
        {tabs.map(([name, title, active, inactive]) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarIcon: ({ focused }) => (
                <Ionicons
                  name={focused ? active : inactive}
                  color={focused ? c.accent : c.muted}
                  size={23}
                />
              ),
            }}
          />
        ))}
        <Tabs.Screen name="matchup" options={{ href: null, popToTopOnBlur: true }} />
      </Tabs>
    </ReminderProvider>
  );
}
