import { useCallback, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AppState, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useSchedule } from '../../data/useSchedule';
import { finishMs, localDay, type Game, type GameScore } from '../../domain';
import { usePreferences } from '../../state/usePreferences';
import { Button, Empty, Page, calendar, time } from '../../ui/common';
import { labels, Mark, ScoreCard, TeamButton, watchSpan } from '../../ui/Games';
import { periodLabel, recentResults, scoreStatus, visibleScore } from '../../ui/scoreboard';
import { Back, LiveWindow, Updated } from '../../ui/ScoreTools';
import { colors as c, styles as s } from '../../ui/theme';
import { ActivityButton } from '../../widgets';

function Breakdown({ game, score }: { game: Game; score: GameScore }) {
  const { fontScale } = useWindowDimensions();
  const teams = [game.awayTeamId, game.homeTeamId];
  if (!score.periods.some(p => p.away != null || p.home != null)) {
    return <Text style={s.small}>Quarter scores unavailable.</Text>;
  }
  const columns = [
    { name: 'Team', values: teams },
    ...score.periods.map((period, i) => ({
      name: periodLabel(i + 1),
      values: [period.away, period.home],
    })),
    { name: 'Total', values: [score.away, score.home] },
  ];
  return (
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={s.heading}>Scoring by period</Text>
      <ScrollView horizontal contentContainerStyle={{ flexGrow: 1, paddingBottom: 8 }}>
        {columns.map(({ name, values }, i) => (
          <View key={name} style={{
            flexGrow: 1, minWidth: (i === 0 || name === 'Total' ? 52 : 38) * fontScale,
            backgroundColor: name === 'Total' ? c.raised : c.card,
            alignItems: 'center', gap: 14, paddingVertical: 14,
            borderTopLeftRadius: i === 0 ? 16 : 0,
            borderBottomLeftRadius: i === 0 ? 16 : 0,
            borderTopRightRadius: name === 'Total' ? 16 : 0,
            borderBottomRightRadius: name === 'Total' ? 16 : 0,
          }}>
            <Text style={s.small}>{name}</Text>
            {values.map((points, j) => (
              <Text key={teams[j]}
                accessibilityLabel={i === 0 ? teams[j] : teams[j] + ', ' + name + ', ' + (points ?? 'unavailable')}
                style={[s.body, {
                  fontSize: 16, fontVariant: ['tabular-nums'],
                  color: name === 'Total' ? c.accent : points == null ? c.muted : c.text,
                }]}
              >{points ?? '–'}</Text>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

export default function Matchup() {
  const { id, day } = useLocalSearchParams<{ id: string; day?: string }>();
  const schedule = useSchedule(true);
  const { teams, data, forDay, isPending, isError, refetch } = schedule;
  const { spoilerFree } = usePreferences();
  const [revealed, setRevealed] = useState<string>();
  useFocusEffect(useCallback(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') setRevealed(undefined);
    });
    return () => {
      subscription.remove();
      setRevealed(undefined);
    };
  }, []));
  const game = data?.games.find(item => item.id === id);
  if (!game) {
    return (
      <Page>
        <Back />
        {isPending ? <Text style={s.small}>Loading matchup…</Text> : isError ? (
          <Button onPress={() => refetch()}><Text style={s.body}>Couldn’t load matchup. Tap to retry.</Text></Button>
        ) : (
          <Empty title="Matchup unavailable" hint="This game may have moved outside the schedule." />
        )}
      </Page>
    );
  }
  const away = teams.find(team => team.id === game.awayTeamId)!;
  const home = teams.find(team => team.id === game.homeTeamId)!;
  const tip = new Date(game.startsAt);
  const finish = finishMs(game);
  const selected = schedule.days.find(date => date.getTime() === Number(day)) ?? localDay(tip);
  const item = forDay(selected).find(row => row.game.id === id);
  const span = item && watchSpan(item, selected);
  const live = game.status === 'live';
  const result = live || game.status === 'final';
  const score = visibleScore(game, spoilerFree, revealed);
  const history = recentResults(data?.games ?? [], tip.getTime(), away.id, home.id);
  const stamp = score?.asOf ?? data?.asOf;
  const status = result ? scoreStatus(game, score) : game.status === 'postponed' ? 'Postponed' : time(tip.getTime());
  return (
    <Page>
      <View style={s.between}>
        <Back />
        <Text style={s.label}>MATCHUP</Text>
        <Text style={s.small}>{calendar(tip)}</Text>
      </View>
      <View style={[s.panel, { gap: 18, paddingVertical: 20 }]}>
        <Text style={[s.label, { textAlign: 'center', color: live ? c.accent : c.text }]}>
          {live && status !== 'Live' ? '● LIVE · ' : ''}{status.toUpperCase()}
        </Text>
        {([away, home]).map((team, i) => (
          <View key={team.id} style={s.row}>
            <Mark team={team} />
            <View style={{ gap: 4, flex: 1 }}>
              <Text style={s.label}>{i === 0 ? 'AWAY' : 'HOME'}</Text>
              <Text accessibilityRole="header" style={s.heading}>{team.name}</Text>
            </View>
            {score && (
              <Text style={[s.title, { fontVariant: ['tabular-nums'] }]}>
                {i === 0 ? score.away : score.home}
              </Text>
            )}
          </View>
        ))}
        {result && spoilerFree && game.score && (
          <Button
            onPress={() => setRevealed(score ? undefined : id)}
            style={[s.row, { backgroundColor: c.raised, borderRadius: 14 }]}
          >
            <Ionicons name={score ? 'eye-off-outline' : 'eye-outline'} size={18} color={c.accent} />
            <Text style={[s.body, { color: c.accent }]}>{score ? 'Hide score' : 'Reveal score'}</Text>
          </Button>
        )}
        {result && !game.score && <Text style={s.small}>Score pending</Text>}
        {game.status === 'scheduled' && item && (
          <View style={{ gap: 6 }}>
            <View style={s.divider} />
            <Text style={[s.body, { color: item.matches ? c.accent : c.muted }]}>{labels[item.fit]}</Text>
            {span && <Text style={s.body}>Watch {span}</Text>}
            <Text style={s.small}>
              Estimated finish {time(finish)}{localDay(new Date(finish)) > localDay(tip) ? ' next day' : ''}
            </Text>
          </View>
        )}
      </View>
      {live && <LiveWindow game={game} nowMs={schedule.nowMs} />}
      {(result || isError) && <Updated {...schedule} asOf={stamp} live={live} />}
      {live && <ActivityButton game={game} />}
      {score && <Breakdown game={game} score={score} />}
      <View style={s.panel}>
        <Text accessibilityRole="header" style={s.body}>Favorite teams</Text>
        <TeamButton team={away} />
        <View style={s.divider} />
        <TeamButton team={home} />
      </View>
      <View style={{ gap: 10 }}>
        <Text accessibilityRole="header" style={s.heading}>Recent head-to-head</Text>
        {history.length === 0 ? (
          <Text style={s.small}>No earlier meetings in the available schedule.</Text>
        ) : history.map(prior => <ScoreCard key={prior.id} game={prior} dated />)}
      </View>
    </Page>
  );
}
