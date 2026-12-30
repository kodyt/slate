import { useQuery } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { createMockProvider, gamesOn, localDay, scheduleContext, scheduleRefreshMs } from '../domain';
import { usePreferences } from '../state/usePreferences';
import { createRemoteProvider } from './remote';

const origin = process.env.EXPO_PUBLIC_SCHEDULE_URL?.trim();
export const isDemo = (__DEV__ && !origin) || Constants.expoConfig?.extra?.simulatorDemo === true;

async function loadSchedule(today: Date, throughMs: number) {
  // Include seven prior local tipoff dates, even across offset changes.
  const fromMs = localDay(today, -7).getTime();
  if (isDemo) {
    const now = new Date();
    const mock = createMockProvider(now);
    const games = await mock.listGames(fromMs, throughMs);
    return { games, teams: await mock.listTeams(), hasScoreboard: true, asOf: now.toISOString() };
  }
  if (!origin || (!__DEV__ && !origin.startsWith('https://')))
    throw new Error('Configure a secure schedule server.');
  const provider = createRemoteProvider(origin);
  return { ...await provider.listSnapshot(fromMs, throughMs), teams: await provider.listTeams() };
}

function currentContext() {
  return scheduleContext(new Date());
}

export function useSchedule(trackNow = false) {
  const [nowMs, setNowMs] = useState(Date.now);
  const [context, setContext] = useState(currentContext);
  useEffect(() => {
    const refresh = () => {
      const now = new Date();
      if (trackNow) setNowMs(now.getTime());
      const next = scheduleContext(now);
      setContext((previous) =>
        previous.anchorMs === next.anchorMs &&
        previous.throughMs === next.throughMs &&
        previous.timeZone === next.timeZone &&
        previous.offsetMinutes === next.offsetMinutes
          ? previous
          : next,
      );
    };
    const subscription = AppState.addEventListener('change', refresh);
    const timer = setInterval(refresh, 30_000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [trackNow]);
  const preferences = usePreferences();
  const today = new Date(context.anchorMs);
  const query = useQuery({
    queryKey: ['schedule', isDemo ? 'mock' : origin, context],
    // React Query pauses the shared refresh while the device is backgrounded.
    staleTime: isDemo ? Infinity : q => scheduleRefreshMs(q.state.data?.games ?? [], q.state.dataUpdatedAt),
    refetchInterval: isDemo ? false : q =>
      q.state.error ? 60_000 : scheduleRefreshMs(q.state.data?.games ?? [], q.state.dataUpdatedAt),
    retry: false,
    queryFn: () => loadSchedule(today, context.throughMs),
  });
  return {
    ...query,
    context,
    nowMs,
    teams: query.data?.teams ?? [],
    days: Array.from({ length: 7 }, (_, i) => localDay(today, i)),
    forDay: (day: Date) => gamesOn(day, query.data?.games ?? [], preferences),
  };
}
