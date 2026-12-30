import { router } from 'expo-router';
import { LiveWindow } from './ScoreTools';
import { scoreStatus, visibleScore } from './scoreboard';
import { Text, View, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { finishMs, localDay, type Listing, type Team, type Game } from '../domain';
import { teams } from '../data/teams';
import { usePreferences } from '../state/usePreferences';
import { Button, calendar, time } from './common';
import { colors as c, styles as s } from './theme';

export const labels = {
  full: 'Full game fits',
  start: 'Catch the start',
  ending: 'Catch the ending',
  middle: 'Mid-game only',
  outside: 'Outside your window',
  postponed: 'Postponed',
};

export function Mark({ team }: { team: Team }) {
  return (
    <View
      style={{
        backgroundColor: team.color,
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#FFFFFF35',
      }}
    >
      <Text
        maxFontSizeMultiplier={1.1}
        style={{
          color: c.text,
          fontSize: 12,
          fontWeight: '900',
          fontStyle: 'italic',
          letterSpacing: -0.5,
        }}
      >
        {team.abbreviation}
      </Text>
    </View>
  );
}

export function TeamButton({ team }: { team: Team }) {
  const { favoriteTeamIds, toggleFavorite } = usePreferences();
  const active = favoriteTeamIds.includes(team.id);
  return (
    <Button
      onPress={() => toggleFavorite(team.id)}
      accessibilityLabel={team.name}
      accessibilityHint={active ? 'Remove from favorites' : 'Add to favorites'}
      accessibilityState={{ selected: active }}
      style={[s.row, { paddingVertical: 6 }]}
    >
      <Mark team={team} />
      <Text style={[s.body, { flex: 1 }]}>{team.name}</Text>
      <Ionicons
        name={active ? 'star' : 'star-outline'}
        size={22}
        color={active ? c.accent : c.muted}
      />
    </Button>
  );
}

interface GameSection {
  day: Date;
  title?: string;
  items: Listing[];
}

function dateOf(ms: number) {
  return localDay(new Date(ms)).getTime();
}

export function watchSpan({ watchable, fit, game }: Listing, day: Date) {
  if (!watchable || fit === 'full') return null;
  const { startMs, endMs } = watchable;
  const startDate = dateOf(startMs);
  const tomorrow = startDate > day.getTime();
  const overnight = dateOf(endMs) > startDate;
  const estimate = endMs === finishMs(game);
  return `${time(startMs)} – ${time(endMs)}${tomorrow || overnight ? ' next day' : ''}${estimate ? ' (est.)' : ''}`;
}

function Coverage({ item, color }: { item: Listing; color: string }) {
  if (!item.watchable) return null;
  const duration = finishMs(item.game) - item.tip;
  const { startMs, endMs } = item.watchable;
  return (
    <View style={{ height: 3, borderRadius: 2, backgroundColor: '#393F49', overflow: 'hidden' }}>
      <View
        style={{
          height: 3,
          borderRadius: 2,
          backgroundColor: color,
          left: `${(100 * (startMs - item.tip)) / duration}%`,
          width: `${(100 * (endMs - startMs)) / duration}%`,
        }}
      />
    </View>
  );
}

function GameCard({
  item,
  day,
  away,
  home,
}: {
  item: Listing;
  day: Date;
  away: Team;
  home: Team;
}) {
  const { favoriteTeamIds } = usePreferences();
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < 350;
  const { game, tip, fit } = item;
  const finish = finishMs(game);
  const color = fit === 'full' ? c.accent : item.matches ? c.blue : c.muted;
  const sameDay = dateOf(tip) === day.getTime();
  const overnight = dateOf(finish) > dateOf(tip);
  const span = watchSpan(item, day);
  const spokenTeam = (team: Team) =>
    team.name + (favoriteTeamIds.includes(team.id) ? ', favorite' : '');
  const spokenTime =
    fit === 'postponed'
      ? ''
      : `${calendar(new Date(tip))}, ${time(tip)}, estimated finish ${time(finish)}${overnight ? ' next day' : ''}.`;
  return (
    <Button
      onPress={() => openMatchup(game, day)}
      accessibilityHint="View matchup and manage favorites"
      accessibilityLabel={`${spokenTeam(away)} at ${spokenTeam(home)}. ${labels[fit]}. ${spokenTime}${span ? ' Watch ' + span : ''}`}
      style={[s.panel, { alignItems: 'stretch', gap: 10, paddingVertical: 14 }]}
    >
      <View style={stacked ? { gap: 10 } : s.between}>
        <View style={{ gap: 7, ...(!stacked && { flex: 1 }) }}>
          {[away, home].map((team) => (
            <View key={team.id} style={[s.row, { gap: 8 }]}>
              <Mark team={team} />
              <Text style={[s.body, { flexShrink: 1, color: item.matches ? c.text : '#CDD2DB' }]}>
                {team.name
                  .split(' ')
                  .slice(team.id === 'POR' ? -2 : -1)
                  .join(' ')}
              </Text>
              {favoriteTeamIds.includes(team.id) && (
                <Ionicons name="star" size={14} color={c.accent} />
              )}
            </View>
          ))}
        </View>
        {fit !== 'postponed' && (
          <View
            style={
              stacked
                ? [s.row, { flexWrap: 'wrap' }]
                : { alignItems: 'flex-end', gap: 4, maxWidth: '42%' }
            }
          >
            {!sameDay && <Text style={s.small}>{calendar(new Date(tip))}</Text>}
            <Text style={[s.body, { fontVariant: ['tabular-nums'] }]}>{time(tip)}</Text>
            <Text style={[s.small, { fontSize: 13 }]}>
              Est. {time(finish)}
              {overnight && ' +1'}
            </Text>
          </View>
        )}
      </View>
      {item.matches ? <Coverage item={item} color={color} /> : <View style={s.divider} />}
      <View style={s.between}>
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            columnGap: 6,
            rowGap: 4,
          }}
        >
          <View style={[s.row, { gap: 5, maxWidth: '100%' }]}>
            <Ionicons
              name={
                fit === 'full'
                  ? 'checkmark-circle'
                  : item.matches
                    ? 'contrast'
                    : 'remove-circle-outline'
              }
              size={17}
              color={color}
            />
            <Text style={{ fontSize: 14, fontWeight: '600', color, flexShrink: 1 }}>
              {labels[fit]}
            </Text>
          </View>
          {span && <Text style={{ fontSize: 13, color: '#C8D0DC' }}>{span}</Text>}
        </View>
        <Ionicons name="chevron-forward" size={15} color={c.muted} />
      </View>
    </Button>
  );
}

export function openMatchup(game: Game, day?: Date) {
  router.push({
    pathname: '/matchup/[id]',
    params: { id: game.id, ...(day && { day: String(day.getTime()) }) },
  });
}

export function ScoreCard({ game, day, dated = false, nowMs }: { game: Game; day?: Date; dated?: boolean; nowMs?: number }) {
  const { spoilerFree, favoriteTeamIds } = usePreferences();
  const score = visibleScore(game, spoilerFree);
  const live = game.status === 'live';
  const status = scoreStatus(game, score);
  const state = spoilerFree ? 'Scores hidden' : score ? status : 'Score pending';
  const away = teams.find(team => team.id === game.awayTeamId)!;
  const home = teams.find(team => team.id === game.homeTeamId)!;
  const date = calendar(new Date(game.startsAt));
  return (
    <Button
      onPress={() => openMatchup(game, day)}
      accessibilityHint="View matchup"
      accessibilityLabel={`${away.name} ${score?.away ?? ''} at ${home.name} ${score?.home ?? ''}. ${date}. ${live ? 'Live' : 'Final'}. ${state}`}
      style={[s.panel, { alignItems: 'stretch', gap: 8, paddingVertical: 14 }]}
    >
      <View style={[s.between, { flexWrap: 'wrap' }]}>
        <Text style={[s.label, { color: live ? c.accent : c.muted }]}>
          {live ? '● LIVE' : 'FINAL'}{dated ? ' · ' + date : ''}
        </Text>
        <View style={[s.row, { gap: 5 }]}>
          {spoilerFree && <Ionicons name="eye-off-outline" size={15} color={c.muted} />}
          {(live || !score) && <Text style={s.small}>{state}</Text>}
          <Ionicons name="chevron-forward" size={15} color={c.muted} />
        </View>
      </View>
      {[away, home].map((team, index) => (
        <View key={team.id} style={s.row}>
          <Mark team={team} />
          <Text style={[s.body, { flex: 1 }]}>{team.name}</Text>
          {favoriteTeamIds.includes(team.id) && <Ionicons name="star" color={c.accent} size={14} />}
          {score && (
            <Text style={[s.heading, { fontVariant: ['tabular-nums'] }]}>
              {index === 0 ? score.away : score.home}
            </Text>
          )}
        </View>
      ))}
      {live && nowMs !== undefined && <LiveWindow game={game} nowMs={nowMs} />}
    </Button>
  );
}

export function Games({ sections, teams, nowMs }: { sections: GameSection[]; teams: Team[]; nowMs?: number }) {
  const getTeam = (id: string) => teams.find((team) => team.id === id)!;
  return (
    <View style={{ gap: 18 }}>
      {sections.map(({ day, title, items }) => (
        <View key={`${day.getTime()}-${title}`} style={{ gap: 12 }}>
          {title && (
            <Text accessibilityRole="header" style={s.body}>
              {title}
            </Text>
          )}
          {items.map((item) => item.game.status === 'live' ? (
            <ScoreCard key={item.game.id} game={item.game} day={day} nowMs={nowMs} />
          ) : (
            <GameCard
              key={item.game.id}
              item={item}
              day={day}
              away={getTeam(item.game.awayTeamId)}
              home={getTeam(item.game.homeTeamId)}
            />
          ))}
        </View>
      ))}
    </View>
  );
}
