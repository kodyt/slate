import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  classifyGame,
  evaluateGame,
  gamesOn,
  makeWindow,
  scheduleContext,
  type Game,
} from '../src/domain/index';

function fixture(startsAt: string, durationMinutes: number): Game {
  return {
    id: 'fixture',
    league: 'NBA',
    homeTeamId: 'CHI',
    awayTeamId: 'BOS',
    startsAt,
    durationMinutes,
    status: 'scheduled',
  };
}

const windowUtc = {
  startMs: Date.parse('2026-12-18T05:00:00Z'),
  endMs: Date.parse('2026-12-18T07:00:00Z'),
};

for (const [time, minutes, expected] of [
  ['02:00:00', 120, 'outside'],
  ['03:00:00', 120, 'outside'],
  ['03:00:00.001', 120, 'ending'],
  ['04:30:00', 135, 'ending'],
  ['04:30:00', 150, 'ending'],
  ['04:30:00', 151, 'middle'],
  ['05:00:00', 120, 'full'],
  ['05:00:00', 121, 'start'],
  ['05:15:00', 90, 'full'],
  ['05:15:00', 105, 'full'],
  ['06:59:59.999', 120, 'start'],
  ['07:00:00', 120, 'outside'],
  ['08:00:00', 120, 'outside'],
] as const) {
  test(`${time} UTC for ${minutes} min against [05:00, 07:00) → ${expected}`, () => {
    const game = fixture(`2026-12-18T${time}Z`, minutes);
    assert.equal(classifyGame(game, windowUtc), expected);
  });
}

test('a previous-day tipoff with an explicit offset matches by instant', () => {
  const game = fixture('2026-12-17T22:30:00-06:00', 135);
  assert.equal(classifyGame(game, windowUtc), 'ending');
});

test('a postponed game cannot be a full or partial match', () => {
  for (const minutes of [120, 150]) {
    const game = fixture('2026-12-18T05:00:00Z', minutes);
    assert.equal(classifyGame({ ...game, status: 'postponed' }, windowUtc), 'postponed');
  }
});

test('equal endpoints are rejected', () => {
  assert.throws(() => makeWindow(new Date(2026, 11, 17), 0, 0));
});

// TZ is scoped to this test file's Node process. Use local constructors after each change.
function inTimezone(zone: string, check: () => void) {
  const original = process.env.TZ;
  try {
    process.env.TZ = zone;
    check();
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
}

test('overnight windows follow local midnight and device timezone changes', () => {
  inTimezone('America/Chicago', () => {
    const day = new Date(2026, 11, 17, 14, 45, 37, 920);
    const before = day.valueOf();
    assert.deepEqual(makeWindow(day, 23 * 60, 60), windowUtc);
    assert.equal(day.valueOf(), before);
  });
  inTimezone('Asia/Kathmandu', () => {
    assert.deepEqual(makeWindow(new Date(2026, 11, 17), 23 * 60, 60), {
      startMs: Date.parse('2026-12-17T17:15:00Z'),
      endMs: Date.parse('2026-12-17T19:15:00Z'),
    });
  });
});

test('overnight windows cross daylight saving changes in local calendar time', () => {
  inTimezone('America/Chicago', () => {
    const spring = makeWindow(new Date(2026, 2, 7), 23 * 60, 4 * 60);
    const fall = makeWindow(new Date(2026, 9, 31), 23 * 60, 4 * 60);
    assert.equal(spring.endMs - spring.startMs, 4 * 3_600_000);
    assert.equal(fall.endMs - fall.startMs, 6 * 3_600_000);
  });
});

test('a nonexistent wall time advances to the first valid minute after the DST gap', () => {
  inTimezone('America/Chicago', () => {
    const march14 = new Date(2027, 2, 14);
    const firstValid = Date.parse('2027-03-14T08:00:00Z');
    assert.equal(makeWindow(march14, 150, 210).startMs, firstValid);
    assert.equal(makeWindow(march14, 90, 150).endMs, firstValid);
    const collapsed = makeWindow(march14, 150, 180);
    assert.deepEqual(collapsed, { startMs: firstValid, endMs: firstValid });
    assert.equal(classifyGame(fixture('2027-03-14T07:30:00Z', 135), collapsed), 'outside');
  });
});

test('all pairs of minute-aligned intervals agree with counting shared minutes', () => {
  const minutes = [0, 1, 2, 3, 4, 5, 6, 7];
  const instant = (minute: number) => Date.UTC(2028, 1, 29, 23, 56 + minute);
  const intervals = minutes.flatMap((start) =>
    minutes.filter((end) => end > start).map((end) => minutes.slice(start, end)),
  );

  for (const playing of intervals) {
    const game = fixture(new Date(instant(playing[0])).toISOString(), playing.length);
    for (const free of intervals) {
      const window = { startMs: instant(free[0]), endMs: instant(free.at(-1)! + 1) };
      const shared = playing.filter((minute) => free.includes(minute));
      const span = shared.length
        ? { startMs: instant(shared[0]), endMs: instant(shared.at(-1)! + 1) }
        : null;
      let fit = 'outside';
      if (shared.length === playing.length) fit = 'full';
      else if (shared.includes(playing[0])) fit = 'start';
      else if (shared.includes(playing.at(-1)!)) fit = 'ending';
      else if (shared.length) fit = 'middle';
      const message = JSON.stringify({ playing, free });
      assert.deepEqual(evaluateGame(game, window), { fit, watchable: span }, message);
      assert.equal(classifyGame(game, window), fit, message);
      assert.deepEqual(
        evaluateGame({ ...game, status: 'postponed' }, window),
        { fit: 'postponed', watchable: null },
        message,
      );
    }
  }
});

test('explicit offsets, fractional seconds and fractional durations retain precise overlap', () => {
  for (const tip of ['2026-12-18T10:44:59.999+05:45', '2026-12-17T22:59:59.999-06:00']) {
    assert.deepEqual(evaluateGame(fixture(tip, 1.5), windowUtc), {
      fit: 'ending',
      watchable: { startMs: windowUtc.startMs, endMs: windowUtc.startMs + 89_999 },
    });
  }
});

test('nonfinite, reversed and collapsed intervals never award a watchable span', () => {
  const game = fixture('2026-12-18T04:30:00Z', 180);
  const { startMs, endMs } = windowUtc;
  for (const window of [
    { startMs, endMs: startMs },
    { startMs: endMs, endMs: startMs },
    { startMs: -Infinity, endMs },
    { startMs, endMs: Infinity },
    { startMs: NaN, endMs },
    { startMs, endMs: NaN },
  ]) {
    assert.deepEqual(evaluateGame(game, window), { fit: 'outside', watchable: null });
    assert.deepEqual(evaluateGame({ ...game, status: 'postponed' }, window), {
      fit: 'postponed',
      watchable: null,
    });
  }
});

test('malformed records cannot appear as watchable or as calendar listings', () => {
  inTimezone('UTC', () => {
    const badTips = [
      'not a date',
      '2026-12-18',
      '2026-12-18T05:00:00',
      '2026-12-18 05:00:00Z',
      '2026-12-18T05:00:00+0000',
      '2026-12-18T05:00:00+24:00',
      '2026-12-18T05:00:00+01:60',
      '2026-12-17T24:00:00Z',
      '2026-12-18T05:60:00Z',
      '2026-12-18T05:00:60Z',
      '2026-02-29T05:00:00Z',
      '2028-02-30T05:00:00Z',
      '2026-04-31T05:00:00Z',
    ];
    const invalid = [
      ...badTips.map((tip) => fixture(tip, 120)),
      ...[0, -1, NaN, Infinity, Number.MAX_VALUE, 1e12].map((n) =>
        fixture('2026-12-18T05:00:00Z', n),
      ),
    ];
    const choices = { startMinutes: 300, endMinutes: 420, favoriteTeamIds: ['CHI'] };
    for (const game of invalid) {
      const date = Date.parse(game.startsAt);
      const day = new Date(Number.isFinite(date) ? date : windowUtc.startMs);
      const context = game.startsAt + ' ' + game.durationMinutes;
      const window = { startMs: day.getTime(), endMs: day.getTime() + 7_200_000 };
      assert.deepEqual(evaluateGame(game, window), { fit: 'outside', watchable: null }, context);
      assert.deepEqual(
        gamesOn(day, [game, { ...game, status: 'postponed' }], choices),
        [],
        context,
      );
    }
  });
});

test('a repeated hour uses the first occurrence and a later end includes both occurrences', () => {
  inTimezone('America/Chicago', () => {
    const fall = new Date(2026, 10, 1);
    const first = makeWindow(fall, 75, 105);
    assert.deepEqual(first, {
      startMs: Date.parse('2026-11-01T06:15:00Z'),
      endMs: Date.parse('2026-11-01T06:45:00Z'),
    });
    const secondTip = fixture('2026-11-01T01:15:00-06:00', 30);
    assert.equal(evaluateGame(secondTip, first).fit, 'outside');
    assert.equal(evaluateGame(secondTip, makeWindow(fall, 75, 150)).fit, 'full');
  });
});

test('Lord Howe’s 30-minute gap and fold preserve the first valid instant', () => {
  inTimezone('Australia/Lord_Howe', () => {
    assert.deepEqual(makeWindow(new Date(2026, 9, 4), 135, 180), {
      startMs: Date.parse('2026-10-03T15:30:00Z'),
      endMs: Date.parse('2026-10-03T16:00:00Z'),
    });
    assert.deepEqual(makeWindow(new Date(2026, 3, 5), 105, 135), {
      startMs: Date.parse('2026-04-04T14:45:00Z'),
      endMs: Date.parse('2026-04-04T15:45:00Z'),
    });
  });
});

test('same midnight and current offset can still require different schedules after travel', () => {
  const now = new Date('2026-03-08T07:30:00Z');
  const game = fixture('2026-03-09T00:00Z', 60);
  const choices = { startMinutes: 1080, endMinutes: 1320, favoriteTeamIds: [] };
  for (const [zone, finish, fit] of [
    ['America/Denver', '2026-03-16T06:00Z', 'full'],
    ['America/Phoenix', '2026-03-16T07:00Z', 'outside'],
  ] as const) {
    inTimezone(zone, () => {
      assert.deepEqual(scheduleContext(now), {
        timeZone: zone,
        anchorMs: Date.parse('2026-03-08T07:00Z'),
        throughMs: Date.parse(finish),
        offsetMinutes: 420,
      });
      assert.equal(gamesOn(now, [game], choices)[0].fit, fit);
    });
  }
});

test('offset refreshes across a clock change even when both calendar bounds stay the same', () => {
  inTimezone('America/Chicago', () => {
    const before = scheduleContext(new Date('2026-11-01T06:59:59.999Z'));
    const after = scheduleContext(new Date('2026-11-01T07:00:00Z'));
    assert.equal(before.offsetMinutes, 300);
    assert.deepEqual(after, { ...before, offsetMinutes: 360 });
    assert.equal(after.throughMs - after.anchorMs, 193 * 3_600_000);
  });
});

test('crossing the date line changes local dates without changing the game instant', () => {
  const now = new Date('2026-12-31T10:30:00Z');
  const game = fixture(now.toISOString(), 60);
  const choices = { startMinutes: 23 * 60, endMinutes: 60, favoriteTeamIds: ['CHI'] };
  inTimezone('Pacific/Pago_Pago', () => {
    assert.equal(scheduleContext(now).anchorMs, Date.parse('2026-12-30T11:00:00Z'));
    assert.equal(gamesOn(now, [game], choices)[0].fit, 'full');
  });
  inTimezone('Pacific/Kiritimati', () => {
    assert.equal(scheduleContext(now).anchorMs, Date.parse('2026-12-31T10:00:00Z'));
    assert.equal(gamesOn(now, [game], choices)[0].fit, 'outside');
    const previous = gamesOn(new Date(2026, 11, 31), [game], choices);
    assert.deepEqual(previous[0].watchable, {
      startMs: now.getTime(),
      endMs: Date.parse('2026-12-31T11:00Z'),
    });
  });
});

test('invalid local dates and out-of-range preferences are rejected before scheduling', () => {
  assert.throws(() => scheduleContext(new Date(NaN)), RangeError);
  assert.throws(() => makeWindow(new Date(NaN), 0, 1), RangeError);
  for (const bad of [-1, 1440, 12.5, NaN, Infinity]) {
    assert.throws(() => makeWindow(new Date(2026, 0, 1), bad, 1), RangeError);
    assert.throws(() => makeWindow(new Date(2026, 0, 1), 1, bad), RangeError);
  }
});

// Walk actual instants in UTC order, independently of makeWindow's local constructors.
// A repeated minute keeps its first occurrence. Missing minutes advance to the next entry.
function referenceMinutes(date: string) {
  const origin = Date.parse(date + 'T00:00:00Z');
  const stamps = new Map<number, number>();
  for (let offset = -16 * 60; offset < 64 * 60; offset++) {
    const instant = origin + offset * 60_000;
    const local = new Date(instant);
    const minute = offset - local.getTimezoneOffset();
    if (!stamps.has(minute)) stamps.set(minute, instant);
  }
  return (minute: number) => {
    while (!stamps.has(minute) && minute < 2880) minute++;
    assert.ok(stamps.has(minute), 'Reference range must cover both local dates');
    return stamps.get(minute);
  };
}

const calendarCases = {
  'America/Chicago': ['2026-03-08', '2026-11-01', '2026-12-31', '2028-02-29'],
  'America/Nuuk': ['2026-03-28', '2026-10-24'],
  'America/Santiago': ['2026-09-06', '2026-04-04'],
  'Australia/Lord_Howe': ['2026-04-05', '2026-10-04'],
  'Asia/Kathmandu': ['2026-12-31'],
  'Pacific/Chatham': ['2026-09-27', '2026-04-05'],
  'Pacific/Kiritimati': ['2026-12-31'],
  'Europe/London': ['2026-03-29', '2026-10-25'],
  'America/St_Johns': ['2026-03-08', '2026-11-01'],
  'Africa/Casablanca': ['2026-02-15', '2026-03-22'],
};

for (const [zone, dates] of Object.entries(calendarCases)) {
  test(zone + ' matches a chronological reference for every possible start minute', () => {
    inTimezone(zone, () => {
      for (const date of dates) {
        const day = new Date(date + 'T12:30:15');
        const first = referenceMinutes(date);
        // A non-hour length exercises different start and end minutes and wraps midnight.
        for (let start = 0; start < 1440; start++) {
          const end = start + 137;
          const window = makeWindow(day, start, end % 1440);
          assert.equal(window.startMs, first(start), date + ' start ' + start);
          assert.equal(window.endMs, first(end), date + ' end ' + end);
          assert.ok(window.endMs >= window.startMs);
        }
      }
    });
  });
}

test('a skipped late hour that rolls into tomorrow cannot invert an overnight window', () => {
  inTimezone('America/Nuuk', () => {
    const day = new Date(2026, 2, 28);
    const window = makeWindow(day, 23 * 60 + 30, 15);
    assert.deepEqual(window, {
      startMs: Date.parse('2026-03-29T01:00Z'),
      endMs: Date.parse('2026-03-29T01:15Z'),
    });
    const carryover = fixture('2026-03-28T22:45:00-02:00', 30);
    assert.deepEqual(evaluateGame(carryover, window), { fit: 'ending', watchable: window });
    const skipped = makeWindow(day, 23 * 60 + 5, 23 * 60 + 55);
    assert.equal(skipped.startMs, skipped.endMs);
    assert.equal(evaluateGame(carryover, skipped).fit, 'outside');
  });
});
