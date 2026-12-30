import { isTeamId } from '../src/data/teams';
import { points, validClock } from '../src/data/scores';
import { scheduleRefreshMs } from '../src/domain/schedule';
import { finishMs, type Game, type GameScore } from '../src/domain/watch';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// These are expected exclusions, unlike a broken or missing schedule schema.
const unavailable = new Set(['canceled', 'delayed', 'suspended', 'abandoned', 'unknown']);

function readScore(row: Record<string, unknown>, live: boolean, asOfMs: number): GameScore | undefined {
  const home = row.home_team_score;
  const away = row.visitor_team_score;
  if (!points(home) || !points(away)) return;
  const period = points(row.period) && row.period <= 20 ? row.period : undefined;
  const time = typeof row.time === 'string' ? row.time.trim() : '';
  const clock = row.status === 'Halftime' ? 'Halftime' : time;
  const periods: GameScore['periods'] = [];
  for (let i = 1; i <= Math.max(7, period ?? 0); i++) {
    const key = i <= 4 ? 'q' + i : 'ot' + (i - 4);
    const unplayed = live && period !== undefined && i > period;
    const homePoints = unplayed ? null : row['home_' + key];
    const awayPoints = unplayed ? null : row['visitor_' + key];
    periods.push({
      home: points(homePoints) ? homePoints : null,
      away: points(awayPoints) ? awayPoints : null,
    });
  }
  // Some historical OT finals report period 4. Retain reported overtime points.
  while (periods.length > Math.max(4, period ?? 0)) {
    const last = periods[periods.length - 1];
    if (last.home !== null || last.away !== null) break;
    periods.pop();
  }
  return {
    home, away, periods,
    ...(period !== undefined && { period }),
    ...(live && validClock(clock) && { clock }),
    asOf: new Date(asOfMs).toISOString(),
  };
}

export function normalizeGame(raw: unknown, asOfMs = Date.now()): Game | null {
  if (!record(raw) || !record(raw.home_team) || !record(raw.visitor_team)) return null;
  const homeTeamId = raw.home_team.abbreviation;
  const awayTeamId = raw.visitor_team.abbreviation;
  if (
    !isTeamId(homeTeamId) || !isTeamId(awayTeamId) || homeTeamId === awayTeamId ||
    typeof raw.id !== 'number' || !Number.isSafeInteger(raw.id) || raw.id <= 0 ||
    typeof raw.datetime !== 'string' ||
    (raw.postponed !== undefined && typeof raw.postponed !== 'boolean')
  ) return null;
  const state = raw.status_state;
  const postponed = raw.postponed === true || state === 'postponed';
  if (!postponed && state !== 'scheduled' && state !== 'in_progress' && state !== 'final') return null;
  const game: Game = {
    id: `nba-bdl-${raw.id}`,
    league: 'NBA',
    homeTeamId,
    awayTeamId,
    startsAt: raw.datetime,
    durationMinutes: 150,
    status: postponed ? 'postponed' : state === 'in_progress' ? 'live' : state === 'final' ? 'final' : 'scheduled',
  };
  if (!Number.isFinite(finishMs(game))) return null;
  game.startsAt = new Date(game.startsAt).toISOString();
  if (game.status === 'live' || game.status === 'final') {
    const score = readScore(raw, game.status === 'live', asOfMs);
    if (score) game.score = score;
  }
  return game;
}

export interface ScheduleSnapshot {
  games: Game[];
  asOfMs: number;
  expiresAt: number;
}

// The released 0.1 app rejects an entire payload if it encounters an unknown status.
export function schedulePayload(scoreboard: Game[], asOfMs: number) {
  const games: Game[] = [];
  for (const game of scoreboard) {
    if (game.status === 'final') continue;
    if (game.status === 'live') {
      const legacy: Game = { ...game, status: 'scheduled' };
      delete legacy.score;
      games.push(legacy);
    } else {
      games.push(game);
    }
  }
  return { games, scoreboard, asOf: new Date(asOfMs).toISOString() };
}

interface ServiceOptions {
  apiKey: string;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

export class InvalidScheduleResponse extends Error {}

export class ScheduleRequestError extends Error {
  constructor(readonly reason: 'local-limit' | number) {
    super('Schedule request failed.');
  }
}

export function createScheduleService({ apiKey, fetchImpl = fetch, now = Date.now }: ServiceOptions) {
  if (!apiKey.trim()) throw new Error('Missing server API key.');
  let cached: ScheduleSnapshot | undefined;
  let pending: Promise<ScheduleSnapshot> | undefined;
  let requests: number[] = [];
  let retryAfter = 0;

  async function refresh() {
    const anchor = now();
    // Another region may have consumed the provider's shared quota.
    if (anchor < retryAfter) throw new ScheduleRequestError(429);
    const date = (offset: number) => new Date(anchor + offset * 86_400_000).toISOString().slice(0, 10);
    const games = new Map<number, Game>();
    let invalidRows = false;
    // The default query covers all season types except preseason.
    for (const preseason of [false, true]) {
      const url = new URL('https://api.balldontlie.io/v1/games');
      url.searchParams.set('start_date', date(-9));
      url.searchParams.set('end_date', date(10));
      url.searchParams.set('per_page', '100');
      if (preseason) url.searchParams.set('season_type', 'preseason');
      const seen = new Set<number>();
      for (;;) {
        const time = now();
        requests = requests.filter((at) => time - at < 60_000);
        if (requests.length >= 5) throw new ScheduleRequestError('local-limit');
        requests.push(time);
        // AbortController works in server runtimes without AbortSignal.timeout.
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8_000);
        let page: unknown;
        try {
          const response = await fetchImpl(url.href, {
            headers: { Authorization: apiKey },
            redirect: 'error',
            signal: controller.signal,
          });
          if (response.status === 429) retryAfter = now() + 60_000;
          if (!response.ok) throw new ScheduleRequestError(response.status);
          page = await response.json();
        } catch (error) {
          if (controller.signal.aborted) throw new DOMException('Schedule timed out.', 'TimeoutError');
          throw error;
        } finally {
          clearTimeout(timer);
        }
        if (!record(page) || !Array.isArray(page.data) || !record(page.meta))
          throw new InvalidScheduleResponse('Invalid schedule page.');
        for (const raw of page.data) {
          const game = normalizeGame(raw, anchor);
          if (game) {
            games.set(raw.id, game);
          } else {
            if (record(raw) && typeof raw.id === 'number') games.delete(raw.id);
            if (!record(raw) || typeof raw.status_state !== 'string' || !unavailable.has(raw.status_state))
              invalidRows = true;
          }
        }
        const cursor = page.meta.next_cursor;
        if (cursor == null) break;
        if (typeof cursor !== 'number' || !Number.isSafeInteger(cursor) || cursor < 0 || seen.has(cursor))
          throw new InvalidScheduleResponse('Invalid schedule cursor.');
        seen.add(cursor);
        url.searchParams.set('cursor', String(cursor));
      }
    }
    if (invalidRows && !games.size) throw new InvalidScheduleResponse('No usable schedule rows.');
    const result = [...games.values()];
    cached = { games: result, asOfMs: anchor, expiresAt: now() + scheduleRefreshMs(result, anchor) };
    return cached;
  }

  async function snapshot() {
    if (cached && cached.expiresAt > now()) return cached;
    pending ??= refresh().finally(() => { pending = undefined; });
    return pending;
  }

  return Object.assign(async () => (await snapshot()).games, { snapshot });
}
