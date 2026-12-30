import { router } from 'expo-router';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { isDemo } from '../data/useSchedule';
import { finishMs, localDay, type Game } from '../domain';
import { usePreferences } from '../state/usePreferences';
import { liveAvailability } from './scoreboard';
import { Button, calendar, time } from './common';
import { colors as c, styles as s } from './theme';

export function ResultsLink() {
  return (
    <Button onPress={() => router.push('/matchup')} style={[s.row, { gap: 6 }]}>
      <Ionicons name="time-outline" size={18} color={c.accent} />
      <Text style={[s.body, { fontSize: 15, color: c.accent }]}>Results</Text>
    </Button>
  );
}

export function Back() {
  return (
    <Button
      onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
      style={[s.row, { alignSelf: 'flex-start', gap: 3 }]}
    >
      <Ionicons name="chevron-back" size={20} color={c.accent} />
      <Text style={[s.body, { color: c.accent }]}>Back</Text>
    </Button>
  );
}

interface Freshness {
  live?: boolean;
  nowMs: number;
  asOf?: string;
  isError: boolean;
  isFetching: boolean;
  refetch: () => void;
}

export function Updated({ live = false, nowMs, asOf, isError, isFetching, refetch }: Freshness) {
  const stamp = Date.parse(asOf ?? '');
  const stale = isError || !Number.isFinite(stamp) || nowMs - stamp > (live ? 180_000 : 960_000);
  const sameDay = localDay(new Date(stamp)).getTime() === localDay(new Date(nowMs)).getTime();
  const date = sameDay ? '' : calendar(new Date(stamp)) + ' ';
  const updated = Number.isFinite(stamp) ? date + time(stamp) : '';
  return (
    <View style={s.between}>
      <Text style={[s.small, { flex: 1 }]}>
        {isDemo ? 'Demo · Simulated scores' : isError ? 'Refresh failed' : stale ? 'Updates delayed' : 'Updates periodically'}
        {updated ? ' · As of ' + updated : ''}
      </Text>
      <Button
        onPress={() => refetch()}
        disabled={isFetching}
        accessibilityLabel={isDemo ? 'Refresh simulated scores' : 'Refresh scores'}
        accessibilityState={{ busy: isFetching }}
        style={{ minWidth: 44 }}
      >
        <Ionicons name="refresh" size={20} color={isFetching ? c.muted : c.accent} />
      </Button>
    </View>
  );
}

export function LiveWindow({ game, nowMs }: { game: Game; nowMs: number }) {
  const { startMinutes, endMinutes } = usePreferences();
  const span = liveAvailability(game, nowMs, startMinutes, endMinutes);
  let message = 'Outside your window';
  if (span) {
    const start = span.startMs === nowMs ? 'now' : time(span.startMs);
    const nextDay = span.endMs && localDay(new Date(span.endMs)) > localDay(new Date(nowMs));
    const estimate = span.endMs === finishMs(game);
    message = span.endMs === null ? 'In your window now · Past estimated finish'
      : 'Watch ' + start + ' – ' + time(span.endMs) + (nextDay ? ' next day' : '') + (estimate ? ' (est.)' : '');
  }
  return <Text style={[s.small, { color: span ? c.blue : c.muted }]}>{message}</Text>;
}
