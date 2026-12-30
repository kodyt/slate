import { gameInRange, type Game, type GameScore, type SportsProvider } from '../domain/watch';
import { teams } from './teams';

// Rotate opponents by calendar date. Each row lists visiting teams then hosts,
// with eastern games earlier and west-coast games in the late slots.
const rotations = [
  ['BOS NYK MIA MIL DEN', 'PHI CHI DAL PHX LAL'],
  ['CLE DET ATL OKC MIN', 'TOR IND HOU SAC GSW'],
  ['ORL BKN WAS MEM UTA', 'CHA NOP SAS POR LAC'],
  ['CHI PHI DAL BOS PHX', 'MIA MIL DEN GSW SAC'],
  ['NYK TOR IND HOU OKC', 'CLE ATL MEM UTA LAL'],
  ['CHA WAS NOP MIN SAS', 'BKN DET ORL LAC POR'],
  ['MIL MIA DAL DEN GSW', 'BOS NYK CHI PHX LAL'],
];
const easternHour = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  hourCycle: 'h23',
  timeZone: 'America/New_York',
});

function withDemoScore(game: Game, now: Date, seed: number): Game {
  const elapsed = (now.getTime() - Date.parse(game.startsAt)) / 60_000;
  if (game.status === 'postponed' || elapsed < 0) return game;
  const final = elapsed >= game.durationMinutes;
  const overtime = final && seed === 0;
  const progress = final ? 4 : 4 * elapsed / game.durationMinutes;
  const period = overtime ? 5 : Math.min(4, Math.floor(progress) + 1);
  let home = 0;
  let away = 0;
  const periods: GameScore['periods'] = [];
  for (let i = 0; i < 4; i++) {
    const fraction = Math.min(1, progress - i);
    if (fraction < 0) {
      periods.push({ home: null, away: null });
      continue;
    }
    const h = Math.floor((25 + ((seed + i * 3) % 7)) * fraction);
    const a = Math.floor((23 + ((seed * 3 + i) % 10)) * fraction);
    periods.push({ home: h, away: a });
    home += h;
    away += a;
  }
  if (overtime && home !== away) {
    const difference = home - away;
    periods[3].away = (periods[3].away ?? 0) + difference;
    away = home;
  }
  if (final && home === away) {
    periods.push({ home: 12, away: 9 });
    home += 12;
    away += 9;
  }
  const remaining = Math.ceil((period - progress) * 720);
  const clock = Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0');
  return {
    ...game,
    status: final ? 'final' : 'live',
    score: { home, away, periods, period: final ? periods.length : period,
      ...(!final && { clock }), asOf: now.toISOString() },
  };
}

export function createMockProvider(now: Date): SportsProvider {
  const anchor = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const fixtures: Game[] = [];
  for (let day = -10; day <= 9; day++) {
    const date = anchor + day * 86_400_000;
    const weekday = new Date(date).getUTCDay();
    const [away, home] = rotations[weekday].map((row) => row.split(' '));
    const offset = 12 - Number(easternHour.format(new Date(date + 12 * 3_600_000)));
    const tips = weekday === 0 || weekday === 6 ? [15, 17, 19, 20.5, 22] : [19, 19.5, 20, 21, 22.5];
    tips.forEach((hour, i) => {
      const startsAt = new Date(date + (hour + offset) * 3_600_000).toISOString();
      fixtures.push(withDemoScore({
        id: `nba-${startsAt}-${home[i]}`,
        league: 'NBA',
        startsAt,
        homeTeamId: home[i],
        awayTeamId: away[i],
        durationMinutes: [135, 145, 140, 135, weekday === 3 || weekday === 4 ? 165 : 150][i],
        status: weekday === 2 && i === 1 ? 'postponed' : 'scheduled',
      }, now, i));
    });
  }
  // Keep a live matchup and its previous meeting discoverable outside NBA hours.
  if (!fixtures.some(game => game.status === 'live')) {
    const tip = Math.floor(now.getTime() / 3_600_000) * 3_600_000 - 30 * 60_000;
    for (const daysAgo of [0, 3]) {
      const startsAt = new Date(tip - daysAgo * 86_400_000).toISOString();
      fixtures.push(withDemoScore({
        id: 'nba-demo-' + startsAt,
        league: 'NBA', startsAt, durationMinutes: 150, status: 'scheduled',
        homeTeamId: 'GSW', awayTeamId: 'MIL',
      }, now, daysAgo));
    }
  }
  return {
    async listTeams() {
      return teams.slice();
    },
    async listGames(fromMs, toMs) {
      return fixtures.filter(game => gameInRange(game, fromMs, toMs, now.getTime()));
    },
  };
}
