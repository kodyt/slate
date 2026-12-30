import { useState } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { usePreferences } from '../state/usePreferences';
import { favoriteFirst } from '../ui/scoreboard';
import { ResultsLink, Updated } from '../ui/ScoreTools';
import { summarizeDay } from '../domain';
import { isDemo, useSchedule } from '../data/useSchedule';
import { Button, Empty, Page, calendar } from '../ui/common';
import { Games, ScoreCard } from '../ui/Games';
import { Wordmark } from '../ui/Wordmark';
import { Window } from '../ui/Window';
import { colors as c, styles as s } from '../ui/theme';

export default function Home() {
  const schedule = useSchedule(true);
  const { days, forDay, teams, isPending, isError, refetch, data } = schedule;
  const { favoriteTeamIds } = usePreferences();
  const [index, select] = useState(0);
  const { width, fontScale } = useWindowDimensions();
  const day = days[index];
  const items = forDay(day);
  const [inWindowOnly, setInWindowOnly] = useState(false);
  const { full, partial, favorites, others } = summarizeDay(items, inWindowOnly);
  const matches = full + partial;
  const onAir = index === 0 ? (data?.games ?? []).filter(game => game.status === 'live') : [];
  const allCount = new Set([...items.map(item => item.game.id), ...onAir.map(game => game.id)]).size;
  const live = favoriteFirst(
    onAir.filter(game => !inWindowOnly || items.some(item => item.game.id === game.id && item.matches)),
    favoriteTeamIds,
  );
  const upcoming = (item: (typeof items)[number]) => index !== 0 || item.game.status !== 'live';
  const featured = favorites.filter(upcoming);
  const otherGames = others.filter(upcoming);
  const split = featured.length > 0 && otherGames.length > 0;
  const sections = [
    { day, title: split ? 'Favorites' : undefined, items: featured },
    { day, title: split ? 'Other games' : undefined, items: otherGames },
  ].filter((section) => section.items.length > 0);
  return (
    <Page loading={isPending} error={isError && !data} retry={refetch}>
      <View style={s.between}>
        <Wordmark />
        <View style={[s.row, { gap: 6 }]}>
          {isDemo && <Text style={s.label}>DEMO</Text>}
          <ResultsLink />
        </View>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 4 }}
      >
        {days.map((date, i) => {
          const active = i === index;
          return (
            <Button
              key={date.getTime()}
              onPress={() => select(i)}
              accessibilityLabel={calendar(date)}
              accessibilityState={{ selected: active }}
              style={{
                width: Math.max(44 * fontScale, (width - 60) / 7),
                gap: 5,
                paddingVertical: 11,
                borderRadius: 16,
                backgroundColor: active ? c.accent : c.card,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '600', color: active ? c.bg : c.muted }}>
                {date.toLocaleDateString(undefined, { weekday: 'short' })}
              </Text>
              <Text style={{ fontSize: 20, fontWeight: '700', color: active ? c.bg : c.text }}>
                {date.getDate()}
              </Text>
            </Button>
          );
        })}
      </ScrollView>
      <Window summary={{ full, partial }} />
      <View style={{ gap: 12 }}>
        <View style={[s.between, { flexWrap: 'wrap' }]}>
          <Text accessibilityRole="header" style={s.heading}>
            {index === 0 ? 'Today' : index === 1 ? 'Tomorrow' : calendar(day)}
          </Text>
          <View
            style={{
              flexDirection: 'row',
              backgroundColor: c.card,
              borderRadius: 15,
              maxWidth: '100%',
            }}
          >
            {(['All', 'In window'] as const).map((title, i) => {
              const selected = inWindowOnly === (i === 1);
              const count = i === 0 ? allCount : matches;
              return (
                <Button
                  key={title}
                  onPress={() => setInWindowOnly(i === 1)}
                  accessibilityLabel={`${title}, ${count} ${count === 1 ? 'game' : 'games'}`}
                  accessibilityState={{ selected }}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    flexShrink: 1,
                    backgroundColor: selected ? c.raised : 'transparent',
                    borderRadius: 15,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: '600',
                      color: selected ? c.text : c.muted,
                      textAlign: 'center',
                    }}
                  >
                    {title} <Text style={{ color: selected ? c.accent : c.muted }}>{count}</Text>
                  </Text>
                </Button>
              );
            })}
          </View>
        </View>
        {live.length > 0 && (
          <View style={{ gap: 10 }}>
            <View style={s.between}>
              <Text accessibilityRole="header" style={s.body}>Live now</Text>
              <Text style={s.label}>{live.length} ON COURT</Text>
            </View>
            {live.map(game => <ScoreCard key={game.id} game={game} day={day} nowMs={schedule.nowMs} />)}
            <Updated {...schedule} asOf={data?.asOf} live />
          </View>
        )}
        {isError && !live.length && <Updated {...schedule} asOf={data?.asOf} />}
        {!allCount ? (
          <Empty title="No games scheduled" hint="Try another date to see more games." />
        ) : inWindowOnly && !matches ? (
          <View style={s.panel}>
            <Text style={s.body}>No games in your window</Text>
            <Text style={s.small}>Try another date or adjust your watch window.</Text>
            <Button
              onPress={() => setInWindowOnly(false)}
              style={{ backgroundColor: c.raised, borderRadius: 14 }}
            >
              <Text style={[s.body, { color: c.accent }]}>Show all games</Text>
            </Button>
          </View>
        ) : null}
        <Games key={day.getTime()} sections={sections} teams={teams} />
      </View>
    </Page>
  );
}
