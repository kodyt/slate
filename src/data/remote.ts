import { finishMs, gameInRange, validTimestamp, type Game } from '../domain/watch';
import { validScore } from './scores';
import { isTeamId, teams } from './teams';

export function validGame(value: unknown): value is Game {
  if (!value || typeof value !== 'object') return false;
  const game = value as Game;
  const scored = game.status === 'live' || game.status === 'final';
  return (
    typeof game.id === 'string' && game.id.length > 0 &&
    game.league === 'NBA' &&
    isTeamId(game.homeTeamId) && isTeamId(game.awayTeamId) &&
    game.homeTeamId !== game.awayTeamId &&
    (game.status === 'scheduled' || game.status === 'postponed' || scored) &&
    (game.score === undefined || (scored && validScore(game.score))) &&
    Number.isFinite(finishMs(game))
  );
}

export function createRemoteProvider(baseUrl: string, fetchImpl = fetch) {
  // Only an origin belongs in the public Expo config. No path, credentials or query string.
  const origin = baseUrl.trim().replace(/\/$/, '');
  if (!/^https?:\/\/[a-z0-9.-]+(?::\d{1,5})?$/i.test(origin))
    throw new Error('Invalid schedule server.');

  async function listSnapshot(fromMs: number, toMs: number) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25_000);
    try {
      const response = await fetchImpl(`${origin}/schedule`, { signal: controller.signal });
      if (!response.ok) throw new Error('Schedule unavailable.');
      const result: unknown = await response.json();
      if (!result || typeof result !== 'object' || !('games' in result))
        throw new Error('Invalid schedule.');
      const hasScoreboard = 'scoreboard' in result;
      const rows = hasScoreboard ? result.scoreboard : result.games;
      const asOf = 'asOf' in result ? result.asOf : undefined;
      if (!Array.isArray(rows) || !rows.every(validGame) ||
        (asOf !== undefined && !validTimestamp(asOf)))
        throw new Error('Invalid schedule.');
      const snapshotMs = asOf === undefined ? undefined : Date.parse(asOf);
      const games = rows.filter(game => gameInRange(game, fromMs, toMs, snapshotMs));
      return { games, hasScoreboard, asOf };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async listTeams() {
      return teams.slice();
    },
    async listGames(fromMs: number, toMs: number) {
      return (await listSnapshot(fromMs, toMs)).games;
    },
    listSnapshot,
  };
}
