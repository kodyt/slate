import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { useEffect, useState } from 'react';
import { AppState, Platform, Text, View } from 'react-native';
import { create } from 'zustand';
import { useSchedule } from '../data/useSchedule';
import type { Game } from '../domain/watch';
import { usePreferences } from '../state/usePreferences';
import { Button } from '../ui/common';
import { colors as c, styles as s } from '../ui/theme';
import { activityProps, matchupURL, nextTimeline } from './model';

// Expo Go has no extension. Never evaluate the native package on unsupported hosts.
const native: typeof import('./layouts') | undefined =
  Platform.OS === 'ios' && requireOptionalNativeModule('ExpoWidgets')
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- optional native module
    ? require('./layouts') : undefined;
export const widgetsAvailable = !!native;
const storageKey = 'slate.activity.v1';
const useActive = create<{ gameId?: string }>(() => ({}));
let queue = Promise.resolve();
function serialize(task: () => Promise<void>) {
  const work = queue.then(task);
  queue = work.catch(() => {});
  return work;
}

function staleDate(game: Game) {
  return new Date((game.score ? Date.parse(game.score.asOf) : Date.now()) + 180_000);
}

// The OS can dismiss activities independently. Pair the two IDs before any update.
async function syncActivity(games: Game[] | undefined, hidden: boolean) {
  if (!native) return;
  const instances = native.activity.getInstances();
  if (!instances.length && !useActive.getState().gameId) return;
  const saved = await AsyncStorage.getItem(storageKey).catch(() => null);
  let activeId: string | undefined;
  for (const instance of instances) {
    const prefix = instance.getId() + ':';
    const id = saved?.startsWith(prefix) ? saved.slice(prefix.length) : undefined;
    const game = games?.find(g => g.id === id);
    if (!id || (games && game?.status !== 'live') || (!games && hidden)) {
      await instance.end('immediate');
      continue;
    }
    if (game) {
      try {
        await instance.update(activityProps(game, hidden), staleDate(game));
      } catch {
        // Fail closed rather than leave an old visible score after a privacy change.
        await instance.end('immediate');
        continue;
      }
    }
    activeId = id;
  }
  useActive.setState({ gameId: activeId });
  if (!activeId) await AsyncStorage.removeItem(storageKey);
}

function NativeSync() {
  const { data, dataUpdatedAt } = useSchedule();
  const { favoriteTeamIds, spoilerFree } = usePreferences();
  useEffect(() => {
    if (!data || !native) return;
    try {
      native.widget.updateTimeline(nextTimeline(data.games, favoriteTeamIds, Date.now()));
    } catch {
      // Extension storage may be unavailable on an unsigned development build.
    }
  }, [data, favoriteTeamIds]);
  useEffect(() => {
    const refresh = () => {
      void serialize(() => syncActivity(data?.games, spoilerFree)).catch(() => {});
    };
    refresh();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [data, dataUpdatedAt, spoilerFree]);
  return null;
}

export function WidgetSync() {
  return native ? <NativeSync /> : null;
}

export function ActivityButton({ game }: { game: Game }) {
  const { spoilerFree } = usePreferences();
  const active = useActive(state => state.gameId);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!native || game.status !== 'live') return null;
  const stop = active === game.id;
  const toggle = () => {
    setBusy(true);
    setFailed(false);
    void serialize(async () => {
      for (const instance of native.activity.getInstances()) await instance.end('immediate');
      useActive.setState({ gameId: undefined });
      await AsyncStorage.removeItem(storageKey);
      if (stop) return;
      const instance = native.activity.start(
        activityProps(game, spoilerFree), matchupURL(game.id), staleDate(game),
      );
      try {
        await AsyncStorage.setItem(storageKey, instance.getId() + ':' + game.id);
        useActive.setState({ gameId: game.id });
      } catch (error) {
        await instance.end('immediate');
        throw error;
      }
    }).catch(() => setFailed(true)).finally(() => setBusy(false));
  };
  return (
    <View style={{ gap: 6 }}>
      <Button disabled={busy} onPress={toggle} style={s.panel}>
        <Text style={[s.body, { color: c.accent }]}>
          {stop ? 'End Live Activity' : active ? 'Switch Live Activity to this game' : 'Start Live Activity'}
        </Text>
      </Button>
      <Text style={s.small} accessibilityRole={failed ? 'alert' : undefined}>
        {failed ? 'Couldn’t change the Live Activity. Check Live Activities in iOS Settings.'
          : 'Lock Screen updates while Slate is open. Reopen Slate to refresh.'}
      </Text>
    </View>
  );
}
