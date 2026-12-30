import { useState } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSchedule } from '../data/useSchedule';
import { selectWeek, type WeekFilters } from '../domain';
import { usePreferences } from '../state/usePreferences';
import { Button, Empty, Page, calendar } from '../ui/common';
import { ResultsLink } from '../ui/ScoreTools';
import { Games } from '../ui/Games';
import { Window } from '../ui/Window';
import { colors as c, styles as s } from '../ui/theme';

const allGames = { favoritesOnly: false, inWindowOnly: false };
const options = [
  ['favoritesOnly', 'Favorites', 'star'],
  ['inWindowOnly', 'In window', 'time'],
] as const;

function countLabel(count: number) {
  return `${count} ${count === 1 ? 'game' : 'games'}`;
}

export default function Schedule() {
  const { days, forDay, teams, nowMs, isPending, isError, refetch } = useSchedule(true);
  const { favoriteTeamIds } = usePreferences();
  const { width, fontScale } = useWindowDimensions();
  const [filters, setFilters] = useState<WeekFilters>(allGames);
  const [selected, setSelected] = useState<number | null>(null);
  const groups = selectWeek(
    days.map((day) => ({ day, items: forDay(day) })),
    filters,
  );
  const filtered = filters.favoritesOnly || filters.inWindowOnly;
  const noFavorites = filters.favoritesOnly && favoriteTeamIds.length === 0;
  const period = selected === null ? 'this week' : `on ${calendar(days[selected])}`;
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  const sections = groups
    .filter((group, i) => group.items.length > 0 && (selected === null || selected === i))
    .map((group) => ({ ...group, title: calendar(group.day) }));

  return (
    <Page loading={isPending} error={isError} retry={refetch}>
      <View style={[s.row, { flexWrap: 'wrap', gap: 14 }]}>
        <Text accessibilityRole="header" style={s.title}>
          Schedule
        </Text>
        <Button
          accessibilityLabel={`Full week, ${countLabel(total)}`}
          accessibilityState={{ selected: selected === null }}
          onPress={() => setSelected(null)}
          style={[
            s.row,
            {
              gap: 6,
              paddingHorizontal: 10,
              borderRadius: 16,
              backgroundColor: selected === null ? '#25311B' : c.card,
            },
          ]}
        >
          <Ionicons name="calendar-outline" size={17} color={c.accent} />
          <Text
            style={{
              fontWeight: '600',
              fontSize: 14,
              color: selected === null ? c.accent : c.text,
            }}
          >
            Full week · {total}
          </Text>
        </Button>
        <ResultsLink />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 4 }}
      >
        {groups.map(({ day, items }, i) => {
          const active = selected === i;
          const ink = active ? c.bg : c.muted;
          return (
            <Button
              key={day.getTime()}
              accessibilityLabel={`${calendar(day)}, ${countLabel(items.length)}`}
              accessibilityState={{ selected: active }}
              onPress={() => setSelected(active ? null : i)}
              style={{
                width: Math.max(44 * fontScale, (width - 60) / 7),
                backgroundColor: active ? c.accent : c.card,
                borderRadius: 15,
                gap: 5,
                paddingVertical: 10,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '600', color: ink }}>
                {day.toLocaleDateString(undefined, { weekday: 'short' })}
              </Text>
              <Text style={{ fontSize: 20, fontWeight: '700', color: active ? c.bg : c.text }}>
                {day.getDate()}
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '600',
                  color: active || !items.length ? ink : c.accent,
                }}
              >
                {items.length}
              </Text>
            </Button>
          );
        })}
      </ScrollView>
      <Window />
      <View style={[s.row, { flexWrap: 'wrap', gap: 8 }]}>
        {options.map(([key, name, icon]) => {
          const active = filters[key];
          return (
            <Button
              key={key}
              accessibilityLabel={name}
              accessibilityState={{ selected: active }}
              onPress={() => setFilters((previous) => ({ ...previous, [key]: !previous[key] }))}
              style={[
                s.row,
                {
                  gap: 6,
                  flexGrow: 1,
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  backgroundColor: active ? c.accent : c.raised,
                  borderRadius: 22,
                },
              ]}
            >
              <Ionicons name={icon} color={active ? c.bg : c.muted} size={16} />
              <Text
                style={[s.body, { fontSize: 15, color: active ? c.bg : c.text, flexShrink: 1 }]}
              >
                {name}
              </Text>
            </Button>
          );
        })}
        {filtered && (
          <Button
            accessibilityLabel="Clear filters"
            onPress={() => setFilters(allGames)}
            style={{ minWidth: 48 }}
          >
            <Text style={{ fontSize: 14, fontWeight: '600', color: c.accent }}>Clear</Text>
          </Button>
        )}
      </View>
      {sections.length === 0 &&
        (noFavorites ? (
          <View style={s.panel}>
            <Text style={s.body}>No favorite teams yet</Text>
            <Text style={s.small}>Follow a team to see its games here.</Text>
            <Button
              onPress={() => router.navigate('/teams')}
              style={{ backgroundColor: c.raised, borderRadius: 14 }}
            >
              <Text style={[s.body, { color: c.accent }]}>Browse teams</Text>
            </Button>
          </View>
        ) : (
          <Empty
            title={filtered ? `No matches ${period}` : `No games ${period}`}
            hint={
              filtered
                ? 'Clear the filters or adjust your watch window.'
                : 'Select another date or view the full week.'
            }
          />
        ))}
      <Games sections={sections} teams={teams} nowMs={nowMs} />
    </Page>
  );
}
