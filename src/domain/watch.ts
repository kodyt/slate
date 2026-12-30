export interface Team {
  id: string;
  league: string;
  name: string;
  abbreviation: string;
  color: string;
}

export interface GameScore {
  home: number;
  away: number;
  period?: number;
  clock?: string;
  /** Regulation quarters, then any overtimes. Missing points are distinct from zero. */
  periods: { home: number | null; away: number | null }[];
  /** UTC timestamp of the upstream snapshot, not the time the device received it. */
  asOf: string;
}

export interface Game {
  id: string;
  league: string;
  homeTeamId: string;
  awayTeamId: string;
  startsAt: string;
  durationMinutes: number;
  status: 'scheduled' | 'postponed' | 'live' | 'final';
  score?: GameScore;
}

export interface SportsProvider {
  listTeams(): Promise<Team[]>;
  /** Completed games use the tip date. Active games include prior-day carryovers. */
  listGames(fromMs: number, toMs: number): Promise<Game[]>;
}

export type GameFit = 'full' | 'start' | 'ending' | 'middle' | 'outside' | 'postponed';
export type WatchWindow = { startMs: number; endMs: number };

export function localDay(day: Date, offset = 0) {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + offset);
}

export function validWindow(start: number, end: number) {
  return start !== end && [start, end].every((n) => Number.isInteger(n) && n >= 0 && n < 1440);
}

// Encode the local calendar fields on a common scale, including the date
// because a clock jump can skip the last hour before midnight.
function wallStamp(date: Date, minutes = date.getHours() * 60 + date.getMinutes()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 0, minutes);
}

function wallTime(day: Date, minutes: number) {
  const date = new Date(day);
  date.setHours(0, minutes);
  const target = wallStamp(day, minutes);
  // Date advances missing times by the entire gap. Walk back only in this
  // case, stopping at the first valid minute after the skipped interval.
  if (wallStamp(date) > target) {
    let previous = new Date(date.getTime() - 60_000);
    while (wallStamp(previous) >= target) {
      date.setTime(previous.getTime());
      previous = new Date(date.getTime() - 60_000);
    }
  }
  return date.getTime();
}

export function makeWindow(day: Date, startMinutes: number, endMinutes: number): WatchWindow {
  if (!validWindow(startMinutes, endMinutes) || !Number.isFinite(day.getTime())) {
    throw new RangeError('Choose two different times on a valid day.');
  }
  // Construct both wall times independently so daylight saving changes are respected.
  const startMs = wallTime(localDay(day), startMinutes);
  const endMs = wallTime(localDay(day, endMinutes < startMinutes ? 1 : 0), endMinutes);
  return { startMs, endMs };
}

// Require an explicit offset. Date.parse alone accepts local times and can
// silently turn February 30 into a valid date in March.
const timestamp =
  /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

export function validTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const date = timestamp.exec(value)?.[1];
  if (!date || !Number.isFinite(Date.parse(value))) return false;
  return new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) === date;
}

function gameInterval(game: Game): WatchWindow | null {
  const { startsAt, durationMinutes } = game;
  if (!validTimestamp(startsAt) || !Number.isFinite(durationMinutes) || durationMinutes <= 0)
    return null;
  const startMs = Date.parse(startsAt);
  const endMs = new Date(startMs + durationMinutes * 60_000).getTime();
  return startMs < endMs ? { startMs, endMs } : null;
}

export function finishMs(game: Game) {
  return gameInterval(game)?.endMs ?? NaN;
}

export function gameInRange(game: Game, fromMs: number, toMs: number, snapshotMs?: number) {
  const interval = gameInterval(game);
  if (!interval || !(fromMs < toMs) || interval.startMs >= toMs) return false;
  // Results belong to their local tipoff date, never an estimated finish date.
  if (game.status === 'final') return interval.startMs >= fromMs;
  // A live snapshot is stronger evidence than an expired projection in overtime.
  if (game.status === 'live') {
    const observed = snapshotMs ?? Date.parse(game.score?.asOf ?? '');
    if (observed >= fromMs) return true;
  }
  return interval.endMs > fromMs;
}

type Evaluation = { fit: GameFit; watchable: WatchWindow | null };

function intersect(game: WatchWindow, window: WatchWindow): Evaluation {
  const startMs = Math.max(game.startMs, window.startMs);
  const endMs = Math.min(game.endMs, window.endMs);
  if (!Number.isFinite(window.startMs) || !Number.isFinite(window.endMs) || startMs >= endMs)
    return { fit: 'outside', watchable: null };

  const starts = startMs === game.startMs;
  const ends = endMs === game.endMs;
  const fit = starts ? (ends ? 'full' : 'start') : ends ? 'ending' : 'middle';
  return { fit, watchable: { startMs, endMs } };
}

// Listings need the parsed tipoff too, and must omit malformed fixtures entirely.
export function evaluateFixture(game: Game, window: WatchWindow) {
  const interval = gameInterval(game);
  if (!interval) return null;
  if (game.status === 'final') return null;
  const evaluation: Evaluation =
    game.status === 'postponed'
      ? { fit: 'postponed', watchable: null }
      : intersect(interval, window);
  return { tip: interval.startMs, evaluation };
}

export function evaluateGame(game: Game, window: WatchWindow): Evaluation {
  return (
    evaluateFixture(game, window)?.evaluation ?? {
      fit: game.status === 'postponed' ? 'postponed' : 'outside',
      watchable: null,
    }
  );
}

export function classifyGame(game: Game, window: WatchWindow): GameFit {
  return evaluateGame(game, window).fit;
}
