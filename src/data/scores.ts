import { validTimestamp, type GameScore } from '../domain/watch';

export function points(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function validClock(value: unknown): value is string {
  return typeof value === 'string' && /^(?:Halftime|(?:[0-9]|0[0-9]|1[01]):[0-5]\d(?:\.\d)?|12:00)$/.test(value);
}

export function validScore(value: unknown): value is GameScore {
  if (!value || typeof value !== 'object') return false;
  const score = value as GameScore;
  return points(score.home) && points(score.away) && validTimestamp(score.asOf) &&
    (score.period === undefined || (points(score.period) && score.period <= 20)) &&
    (score.clock === undefined || validClock(score.clock)) &&
    Array.isArray(score.periods) && score.periods.length >= 4 && score.periods.length <= 20 &&
    score.periods.every(pair => pair && (points(pair.home) || pair.home === null) &&
      (points(pair.away) || pair.away === null));
}
