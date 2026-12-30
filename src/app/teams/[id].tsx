import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSchedule } from '../../data/useSchedule';
import { upcomingForTeam } from '../../domain';
import { usePreferences } from '../../state/usePreferences';
import { Button, Empty, Page, calendar } from '../../ui/common';
import { recentResults } from '../../ui/scoreboard';
import { Games, ScoreCard } from '../../ui/Games';
import { colors as c, styles as s } from '../../ui/theme';

export default function TeamDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, teams, days, forDay, nowMs, isPending, isError, refetch } = useSchedule(true);
  const { favoriteTeamIds, toggleFavorite } = usePreferences();
  const team = teams.find((candidate) => candidate.id === id);
  const followed = favoriteTeamIds.includes(id);
  const matches = (data?.games ?? []).filter(game => game.homeTeamId === id || game.awayTeamId === id);
  const live = matches.filter(game => game.status === 'live');
  const results = recentResults(matches, nowMs);
  const sections = upcomingForTeam(
    days.map((day) => ({ day, items: forDay(day) })),
    id,
    nowMs,
  ).map((group) => ({ ...group, title: calendar(group.day) }));
  return (
    <Page loading={isPending} error={isError} retry={refetch}>
      <Button
        accessibilityLabel="Back to Teams"
        onPress={() => router.dismissTo('/teams')}
        style={[s.row, { gap: 4, alignSelf: 'flex-start' }]}
      >
        <Ionicons name="chevron-back" size={22} color={c.accent} />
        <Text style={[s.body, { color: c.accent }]}>Teams</Text>
      </Button>
      {!team ? (
        <Empty title="Team not found" hint="Return to Teams to choose an NBA team." />
      ) : (
        <>
          <View
            style={[
              s.panel,
              {
                backgroundColor: team.color + '35',
                borderWidth: 1,
                borderColor: team.color + '96',
                gap: 18,
                padding: 20,
              },
            ]}
          >
            <View style={s.row}>
              <View
                style={{
                  backgroundColor: team.color,
                  width: 68,
                  height: 68,
                  borderRadius: 34,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 1,
                  borderColor: '#FFFFFF40',
                }}
              >
                <Text
                  maxFontSizeMultiplier={1.15}
                  style={{ fontSize: 21, fontWeight: '900', fontStyle: 'italic', color: c.text }}
                >
                  {team.abbreviation}
                </Text>
              </View>
              <Text accessibilityRole="header" style={[s.title, { fontSize: 27, flex: 1 }]}>
                {team.name}
              </Text>
            </View>
            <Button
              accessibilityLabel={`${followed ? 'Unfollow' : 'Follow'} ${team.name}`}
              accessibilityState={{ selected: followed }}
              onPress={() => toggleFavorite(team.id)}
              style={[
                s.row,
                {
                  backgroundColor: followed ? c.card : c.accent,
                  borderRadius: 16,
                  paddingVertical: 10,
                },
              ]}
            >
              <Ionicons
                name={followed ? 'star' : 'star-outline'}
                size={18}
                color={followed ? c.accent : c.bg}
              />
              <Text style={[s.body, { color: followed ? c.text : c.bg }]}>
                {followed ? 'Following' : 'Follow'}
              </Text>
            </Button>
          </View>
          {live.map(game => <ScoreCard key={game.id} game={game} nowMs={nowMs} />)}
          <View style={[s.between, { flexWrap: 'wrap' }]}>
            <Text accessibilityRole="header" style={s.heading}>
              Upcoming games
            </Text>
            <Text style={s.small}>Next 7 days</Text>
          </View>
          {!sections.length && (
            <Empty
              title="No upcoming games"
              hint="There are no remaining tipoffs for this team in the seven-day schedule."
            />
          )}
          <Games sections={sections} teams={teams} />
          {results.length > 0 && (
            <View style={{ gap: 12 }}>
              <Text accessibilityRole="header" style={s.heading}>Recent results</Text>
              {results.map(game => <ScoreCard key={game.id} game={game} dated />)}
            </View>
          )}
        </>
      )}
    </Page>
  );
}
