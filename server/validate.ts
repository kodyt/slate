import { createRemoteProvider } from '../src/data/remote';
import { localDay } from '../src/domain/watch';

async function validate() {
  const origin = process.env.EXPO_PUBLIC_SCHEDULE_URL?.trim() || `http://127.0.0.1:${process.env.PORT ?? 8787}`;
  const provider = createRemoteProvider(origin);
  const today = localDay(new Date());
  const games = await provider.listGames(today.getTime(), localDay(today, 7).getTime());
  const seen = new Set<string>();
  for (const game of games) {
    if (!/^nba-bdl-[1-9]\d*$/.test(game.id) || seen.has(game.id)) {
      console.error('Invalid or duplicate BALLDONTLIE game ID.');
      process.exitCode = 1;
      return;
    }
    seen.add(game.id);
  }

  // Count by local tip date, excluding previous-day games that only overlap today.
  const fixtures = games
    .filter((game) => Date.parse(game.startsAt) >= today.getTime())
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const clock = new Intl.DateTimeFormat('en-US', { timeStyle: 'short' });
  console.log(`Seven local tipoff dates in ${clock.resolvedOptions().timeZone}`);
  for (let i = 0; i < 7; i++) {
    const day = localDay(today, i);
    const items = fixtures.filter(
      (game) => localDay(new Date(game.startsAt)).getTime() === day.getTime(),
    );
    console.log(`${day.toDateString()} · ${items.length}`);
    for (const game of items) {
      const time = clock.format(new Date(game.startsAt));
      const note = game.status === 'postponed' ? ' (postponed)' : '';
      console.log(`  ${time}  ${game.awayTeamId} at ${game.homeTeamId}${note}`);
    }
  }
  const postponed = fixtures.filter((game) => game.status === 'postponed').length;
  console.log(`Total: ${fixtures.length} games, ${postponed} postponed.`);
  if (!fixtures.length) {
    console.warn('Inconclusive. No games returned for these seven dates.');
    process.exitCode = 2;
  }
}

validate().catch(() => {
  console.error('Schedule check failed. Check the schedule origin and provider configuration.');
  process.exitCode = 1;
});
