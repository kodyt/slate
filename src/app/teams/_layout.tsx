import { Stack } from 'expo-router';
import { colors } from '../../ui/theme';

export const unstable_settings = { initialRouteName: 'index' };

export default function TeamsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="[id]" />
    </Stack>
  );
}
