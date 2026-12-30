import type { Game } from '../domain/watch';

export const emptyGame = {
  matchup: 'Open Slate',
  label: 'NEXT GAME',
  tip: 'Refresh schedule',
  url: 'slate:///',
};

export function matchupURL(id: string) {
  return 'slate:///matchup/' + encodeURIComponent(id);
}

// A timeline rolls forward without waking the app or fetching per-device feeds.
export function nextTimeline(games: Game[], favorites: string[], now: number) {
  const favorite = (game: Game) =>
    favorites.includes(game.homeTeamId) || favorites.includes(game.awayTeamId);
  const upcoming = games.filter(g => g.status === 'scheduled' && Date.parse(g.startsAt) > now)
    .sort((a, b) => Number(favorite(b)) - Number(favorite(a)) ||
      Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const entries: { date: Date; props: typeof emptyGame }[] = [];
  let cursor = now;
  for (const game of upcoming) {
    const tip = new Date(game.startsAt);
    if (tip.getTime() <= cursor) continue;
    entries.push({
      date: new Date(cursor),
      props: {
        matchup: game.awayTeamId + ' @ ' + game.homeTeamId,
        label: favorite(game) ? 'FAVORITE' : 'NEXT GAME',
        tip: tip.toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }),
        url: matchupURL(game.id),
      },
    });
    cursor = tip.getTime();
    if (entries.length >= 40) break;
  }
  entries.push({ date: new Date(cursor), props: emptyGame });
  return entries;
}

// Never send a hidden score or period to the extension, including accessibility content.
export function activityProps(game: Game, spoilerFree: boolean) {
  const score = spoilerFree ? undefined : game.score;
  const period = score?.period;
  const stage = period ? (period > 4 ? 'OT' + (period - 4) : 'Q' + period) : 'Live';
  return {
    away: game.awayTeamId,
    home: game.homeTeamId,
    awayPoints: score ? String(score.away) : '–',
    homePoints: score ? String(score.home) : '–',
    stage: spoilerFree ? 'Scores hidden' : [stage, score?.clock].filter(Boolean).join(' · '),
    updated: score ? 'Updated ' + new Date(score.asOf).toLocaleTimeString('en-US', {
      hour: 'numeric', minute: '2-digit',
    }) : 'Open Slate for updates',
  };
}
