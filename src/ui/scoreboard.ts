import { evaluateGame, finishMs, localDay, makeWindow, type Game } from '../domain/watch';

// Redact before formatting so the visual and accessibility labels agree.
export function visibleScore(game: Game, spoilerFree: boolean, revealedId?: string) {
  if (game.status !== 'live' && game.status !== 'final') return undefined;
  if (spoilerFree && revealedId !== game.id) return undefined;
  return game.score;
}

export function recentResults(games: Game[], beforeMs: number, teamId?: string, opponentId?: string) {
  return games.filter(game => {
    const teams = [game.awayTeamId, game.homeTeamId];
    return game.status === 'final' && Date.parse(game.startsAt) < beforeMs &&
      (!teamId || teams.includes(teamId)) && (!opponentId || teams.includes(opponentId));
  }).sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
}

export function periodLabel(period: number) {
  return period <= 4 ? 'Q' + period : period === 5 ? 'OT' : (period - 4) + 'OT';
}

export function scoreStatus(game: Game, score: Game['score']) {
  if (game.status === 'final') return 'Final';
  if (!score || score.clock === 'Halftime') return score?.clock ?? 'Live';
  return [score.period ? periodLabel(score.period) : 'Live', score.clock].filter(Boolean).join(' · ');
}

export function favoriteFirst(games: Game[], favorites: string[]) {
  const follows = (game: Game) =>
    favorites.includes(game.awayTeamId) || favorites.includes(game.homeTeamId);
  return [...games].sort((a, b) => Number(follows(b)) - Number(follows(a)));
}

// Live games can outlast projections. Keep current availability separate from
// the estimated finish so overtime never generates a fictitious end time.
export function liveAvailability(game: Game, nowMs: number, start: number, end: number) {
  const day = new Date(nowMs);
  const finish = finishMs(game);
  for (const offset of [-1, 0, 1]) {
    const window = makeWindow(localDay(day, offset), start, end);
    if (window.endMs <= nowMs) continue;
    if (window.startMs <= nowMs && finish <= nowMs) return { startMs: nowMs, endMs: null };
    const { watchable } = evaluateGame(game, window);
    if (watchable && watchable.endMs > nowMs) {
      return { startMs: Math.max(watchable.startMs, nowMs), endMs: watchable.endMs };
    }
  }
  return null;
}
