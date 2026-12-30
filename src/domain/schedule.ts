import { evaluateFixture, localDay, makeWindow, type Game } from './watch';

export function scheduleContext(now: Date) {
  if (!Number.isFinite(now.getTime())) throw new RangeError('Invalid schedule date.');
  return {
    anchorMs: localDay(now).getTime(),
    // Include the next morning for day seven's overnight viewing window.
    throughMs: localDay(now, 8).getTime(),
    timeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
    offsetMinutes: now.getTimezoneOffset(),
  };
}

/** Poll the shared schedule at most once per minute while games may be active. */
export function scheduleRefreshMs(games: readonly Game[], nowMs: number) {
  const active = games.some(game => {
    if (game.status === 'live') return true;
    if (game.status !== 'scheduled') return false;
    const minutesToTip = (Date.parse(game.startsAt) - nowMs) / 60_000;
    return minutesToTip <= 15 && minutesToTip >= -300;
  });
  return active ? 60_000 : 900_000;
}

interface Choices {
  startMinutes: number;
  endMinutes: number;
  favoriteTeamIds: string[];
}

export function gamesOn(day: Date, games: Game[], choices: Choices) {
  const window = makeWindow(day, choices.startMinutes, choices.endMinutes);
  const midnight = localDay(day).getTime();
  const tomorrow = localDay(day, 1).getTime();
  return games
    .flatMap((game) => {
      const fixture = evaluateFixture(game, window);
      if (!fixture) return [];
      const {
        tip,
        evaluation: { fit, watchable },
      } = fixture;
      const matches = watchable !== null;
      // Keep the calendar day's full slate plus adjacent games the viewer can catch.
      if (!matches && (tip < midnight || tip >= tomorrow)) return [];
      const favorite = [game.homeTeamId, game.awayTeamId].some((id) =>
        choices.favoriteTeamIds.includes(id),
      );
      return [{ game, fit, matches, favorite, tip, watchable }];
    })
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.tip - b.tip);
}

export type Listing = ReturnType<typeof gamesOn>[number];

export function summarizeDay(items: readonly Listing[], inWindowOnly: boolean) {
  const favorites: Listing[] = [];
  const others: Listing[] = [];
  let full = 0;
  let partial = 0;
  for (const item of items) {
    if (item.fit === 'full') full++;
    else if (item.matches) partial++;
    if (inWindowOnly && !item.matches) continue;
    (item.favorite ? favorites : others).push(item);
  }
  return { full, partial, favorites, others };
}
