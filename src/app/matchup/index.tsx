import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSchedule } from '../../data/useSchedule';
import { localDay } from '../../domain';
import { usePreferences } from '../../state/usePreferences';
import { Button, Empty, Page, calendar } from '../../ui/common';
import { ScoreCard } from '../../ui/Games';
import { favoriteFirst, recentResults } from '../../ui/scoreboard';
import { Back, Updated } from '../../ui/ScoreTools';
import { colors as c, styles as s } from '../../ui/theme';

export default function Results() {
  const schedule = useSchedule(true);
  const { data, days, nowMs, isPending, isError, refetch } = schedule;
  const { favoriteTeamIds, spoilerFree } = usePreferences();
  const [selected, setSelected] = useState<number>();
  const finals = recentResults(data?.games ?? [], nowMs);
  const groups = Array.from({ length: 8 }, (_, index) => {
    const date = localDay(days[0], -index);
    const games = finals.filter(game => localDay(new Date(game.startsAt)).getTime() === date.getTime());
    const label = index === 0 ? 'Today' : index === 1 ? 'Yesterday' : calendar(date);
    return { date, games, label };
  });
  const active = selected ?? (groups[0].games.length ? 0 : 1);
  const { date, games, label } = groups[active];
  return (
    <Page>
      <Back />
      <View style={{ gap: 5 }}>
        <Text accessibilityRole="header" style={s.title}>Results</Text>
        <Text style={s.small}>
          By local tipoff date{spoilerFree ? ' · Scores hidden' : ' · Favorites first'}
        </Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
        {groups.map((group, i) => (
          <Button
            key={group.date.getTime()}
            accessibilityState={{ selected: active === i }}
            accessibilityLabel={group.label + ', ' + group.games.length + ' final'}
            onPress={() => setSelected(i)}
            style={[s.row, {
              backgroundColor: active === i ? c.accent : c.card,
              paddingHorizontal: 14, borderRadius: 16, gap: 7,
            }]}
          >
            <Text style={[s.body, { fontSize: 15, color: active === i ? c.bg : c.text }]}>
              {group.label}
            </Text>
            <Text style={[s.small, { color: active === i ? c.bg : c.muted }]}>{group.games.length}</Text>
          </Button>
        ))}
      </ScrollView>
      {isPending ? <Text style={s.small}>Loading results…</Text> : !data?.hasScoreboard ? (
        <Button onPress={() => refetch()} style={s.panel}>
          <Text style={s.body}>Results unavailable. Tap to retry.</Text>
        </Button>
      ) : (
        <View style={{ gap: 12 }}>
          <Text accessibilityRole="header" style={s.heading}>{calendar(date)}</Text>
          {isError && <Updated {...schedule} asOf={data.asOf} />}
          {!games.length && (
            <Empty title={label === 'Today' ? 'No finals yet' : 'No results for this date'}
              hint="Choose another day to see completed games." />
          )}
          {favoriteFirst(games, favoriteTeamIds).map(game => (
            <ScoreCard key={game.id} game={game} />
          ))}
        </View>
      )}
    </Page>
  );
}
