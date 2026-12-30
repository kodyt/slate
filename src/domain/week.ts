import type { Listing } from './schedule';
import { localDay } from './watch';

export type DayGroup = { day: Date; items: Listing[] };
export type WeekFilters = { favoritesOnly: boolean; inWindowOnly: boolean };

interface Occurrence {
  dayMs: number;
  item: Listing;
}

function coverage({ watchable }: Listing) {
  return watchable ? watchable.endMs - watchable.startMs : 0;
}

// A late game may appear on both its tipoff day and a neighboring watch day.
// Prefer the longer viewing opportunity, then the tipoff day, then the earlier day.
function preferred(candidate: Occurrence, previous: Occurrence) {
  const difference = coverage(candidate.item) - coverage(previous.item);
  if (difference !== 0) return difference > 0;
  const tipDay = localDay(new Date(candidate.item.tip)).getTime();
  if (candidate.dayMs === tipDay || previous.dayMs === tipDay)
    return candidate.dayMs === tipDay && previous.dayMs !== tipDay;
  return candidate.dayMs < previous.dayMs;
}

function bestOccurrences(days: readonly DayGroup[]) {
  const best = new Map<string, Occurrence>();
  for (const { day, items } of days) {
    const dayMs = localDay(day).getTime();
    for (const item of items) {
      const previous = best.get(item.game.id);
      const candidate = { dayMs, item };
      if (!previous || preferred(candidate, previous)) best.set(item.game.id, candidate);
    }
  }
  return best.values();
}

export function selectWeek(days: readonly DayGroup[], filters: WeekFilters): DayGroup[] {
  const result = days.map(({ day }): DayGroup => ({ day, items: [] }));
  const groups = new Map(result.map((group) => [localDay(group.day).getTime(), group]));
  for (const { dayMs, item } of bestOccurrences(days)) {
    if (filters.favoritesOnly && !item.favorite) continue;
    if (filters.inWindowOnly && !item.matches) continue;
    groups.get(dayMs)?.items.push(item);
  }
  for (const group of result) {
    group.items.sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.tip - b.tip);
  }
  return result;
}

export function upcomingForTeam(
  days: readonly DayGroup[],
  teamId: string,
  nowMs: number,
): DayGroup[] {
  const groups = new Map<number, DayGroup>();
  const dates = new Set(days.map(({ day }) => localDay(day).getTime()));
  for (const { item } of bestOccurrences(days)) {
    const { game, tip } = item;
    if (game.status !== 'scheduled' || !(tip >= nowMs)) continue;
    if (teamId !== game.homeTeamId && teamId !== game.awayTeamId) continue;
    // Team schedules use actual tipoff dates, even for an overnight watch window.
    const day = localDay(new Date(tip));
    if (!dates.has(day.getTime())) continue;
    const group = groups.get(day.getTime()) ?? { day, items: [] as Listing[] };
    group.items.push(item);
    groups.set(day.getTime(), group);
  }
  const result = [...groups.values()].sort((a, b) => a.day.getTime() - b.day.getTime());
  for (const group of result) group.items.sort((a, b) => a.tip - b.tip);
  return result;
}
