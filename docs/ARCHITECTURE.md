# Architecture

Slate is a strict TypeScript Expo Router application. Files in `src/app` define navigation. UI consumes a schedule and local preferences. It does not need to know how a provider assembles games.

## Boundaries

| Location | Responsibility |
| --- | --- |
| `src/app/` | Routes and the application shell |
| `src/ui/` | Shared typography, colors, controls and presentation |
| `src/data/useSchedule.ts` | Query cache, date rollover and provider wiring |
| `src/domain/schedule.ts` | Calendar-day listings, adjacent matches and favorite ordering |
| `src/domain/watch.ts` | Team, Game, SportsProvider, local calendar operations and pure interval classification |
| `src/data/teams.ts` | Shared local roster, IDs and colors |
| `src/data/mock.ts` | Rotating matchups, tipoffs, postponements and duration estimates |
| `src/data/remote.ts` | Fetch the Slate schedule and filter by exact interval |
| `server/` | Node HTTP endpoint, BALLDONTLIE authorization, paging, normalization and cache |
| `src/state/preferences.ts` | Zustand store factory with injectable storage |
| `src/state/usePreferences.ts` | Native AsyncStorage binding |
| `tests/` | Node tests independent of the native runtime |

## Schedule data

TanStack Query identifies a schedule by its source, local calendar range, device timezone and current UTC offset. The app checks this context on app state changes and every 30 seconds. Two zones can share a midnight and current offset while having different clock changes later in the week. It fetches through the end of day eight to cover overnight availability on day seven. For each selected date, keep that calendar day’s games plus adjacent games with positive viewing overlap. Sort favorites first and then by tipoff. A provider implements `listTeams()` and `listGames(fromMs, toMs)`. The latter returns all fixtures with positive overlap, including games that started before the requested range. Postponements retain their placeholder times for display. Fit calculations always exclude them.

The sample provider accepts a clock value and generates a padded range around it. The weekly rotation uses Eastern time, with weekend matinees and late western games. Each start is stored as a UTC ISO string. Team IDs link both sides of a game to the roster. New providers should use unique, stable identifiers across leagues, map statuses and supply duration estimates in minutes. Keep feed credentials on a server.

## NBA schedule service

The app only knows the server origin. `GET /schedule` returns `{games: Game[]}`. The server chooses a fixed range from three UTC dates before today through ten after today. This covers date-line differences, previous-night tips and the last overnight window. Arbitrary client date ranges cannot multiply upstream requests.

Use [Games](https://nba.balldontlie.io/) with inclusive date bounds, 100 records per page and cursor pagination. Request preseason separately because the default query excludes it. Map each provider ID to `nba-bdl-<id>`, use the visitor as the away team, and validate absolute tipoffs against the existing watch logic. Scheduled and in-progress games use the scheduled interval. Postponements retain a valid placeholder time. Omit final, canceled, delayed, suspended, abandoned and unclassified games. No scores are sent.

Concurrent callers share a refresh. Cache a successful result for 15 minutes in memory. Upstream calls time out after eight seconds each. A failed refresh returns a generic 503. The five-request rolling minute budget applies to a single running server. Use one process per key or coordinate cache and quota before scaling. The local server has no end-user authentication. Public deployment needs HTTPS, traffic controls and a review of redistribution terms.

## Watch windows

Preferences store minute offsets from local midnight and favorite team IDs under `slate.preferences.v1`. The default is 18:00–22:00 with no favorites. For each chosen local date, construct both endpoints independently. A skipped spring-forward minute maps to the first valid minute after the gap. A repeated fall-back time uses its earlier occurrence. An interval collapsed by a clock change has zero overlap.

The domain evaluates the fit and watchable interval together. A non-null interval makes a game eligible for the availability filter. The classifier, list, summaries and coverage bars share this result. Postponed games never have a watchable interval. Invalid game times and durations are omitted from listings, so an unparseable date cannot appear on every day.

For a scheduled game, overlap requires `max(tipoff, windowStart) < min(estimatedFinish, windowEnd)`. Compare the two starts and the two ends to classify positive overlap. Use local formatting only at the display boundary.

For example, December 17, 2026 in Chicago from 11 PM to 1 AM is December 18 from 05:00 to 07:00 UTC. A 04:30–06:45 UTC game offers 105 minutes of viewing and qualifies as “Catch the ending”. A game finishing at 05:00 UTC is outside.

## First launch

The root layout waits for the preferences store to finish reading local data before choosing onboarding or the tab navigator. Loading and save progress live outside the persisted record. A failed read exposes a retry action and does not write defaults over the stored value.

The existing preference key also stores `onboardingComplete`. A fresh store starts incomplete. With no flag, a legacy record must contain a valid team ID array and valid viewing hours to qualify as complete. An explicit false keeps setup active, including after a restart. The app waits for the completion write before opening the dashboard. A rejected write leaves setup available for retry.

Onboarding and the Teams directory use the same local roster as both providers. The availability picker uses the same local minute offsets and validity rules as the dashboard editor.

## Home and game cards

Each listing includes a nullable `watchable` interval. For a matching game it runs from the later of tipoff and availability start to the earlier of estimated finish and availability end. Outside and postponed games have no interval. Calculate the relative position of each endpoint using elapsed milliseconds so a midnight or timezone change cannot distort the bar.

`summarizeDay` counts full and partial matches across the selected day, applies the optional availability filter and separates favorites from the other games. It preserves the order from `gamesOn`. These values are derived from the schedule and preferences without storing another copy of the games or changing the provider.

## Schedule and team pages

The weekly selectors in `src/domain/week.ts` operate on the seven local day groups produced by `gamesOn`. Each group contains the date and that day’s listings. Grouping by game ID eliminates duplicate appearances caused by overnight windows. The longest overlap wins, with ties resolved in favor of the local tipoff date and then the earlier date.

- `selectWeek` applies both active filters to the chosen listings and retains empty dates for the date picker. Each group keeps favorites first, then tipoff order.
- `upcomingForTeam` uses either home or away membership, excludes postponed games and keeps tipoffs from the current instant through the end of day seven, exclusive of the following midnight. It regroups the selected listings by actual local tipoff date and sorts chronologically. Schedule filters do not change this result.
- Team pages track the current instant on the schedule refresh timer and app state changes. The query key still uses the date range and timezone, so advancing the clock within a day does not fetch the same games again.

The Teams tab owns its own navigation stack. Its directory and detail pages use the same team IDs, local favorites and watch window as Home. No team-specific preferences or second provider are needed.

## iOS game reminders

The two consent flags live in the existing local preference record. Each defaults to false unless the stored value is exactly true. The Settings action requests iOS permission on enable. The coordinator checks authorization without prompting during startup and foreground refreshes.

After onboarding, one reminder coordinator reads the same TanStack Query schedule as the screens. It rebuilds seven local days using the current favorites and viewing hours. The pure planner in `src/domain/reminders.ts` uses the weekly selector to choose one occurrence per game. A qualifying viewing interval takes precedence over a favorite tipoff. Subtract ten elapsed minutes from the chosen instant, discard past triggers and keep the earliest 60. The schedule screen’s temporary filters never control delivery.

Each pending request carries a stable `slate-game-` identifier. Synchronization serializes device changes and compares the time, title and body before replacing requests. Unrelated identifiers are left alone. A successful empty schedule clears obsolete requests. If the feed is unavailable and there is no cached schedule, previously queued game metadata lets the app reevaluate those games against edited preferences. This cannot discover new games offline.

The iOS adapter uses one-time date triggers. The app can update pending requests on preference edits, schedule refreshes, return to foreground and local date or timezone changes. While the app is suspended or closed, the OS can deliver existing reminders but cannot learn about newly postponed or rescheduled games through this local mechanism.

## Distribution

The app identity and verified Expo project UUID live in `app.json`. Dynamic `app.config.js` reads the production bundle ID, enables transport restrictions and rejects incomplete store configurations via `scripts/release-config.js`. Only the simulator profile enables Release-mode demo games. EAS compiles public schedule, policy and support URLs into the app. Changing them requires a new build. The upload archive omits the server, credentials and repository history. See [distribution](DISTRIBUTION.md).

## Production hosting

The iPhone reads the [hosted schedule](https://slate-kodytakada--api.expo.app/schedule). Expo Hosting runs a bundled server route that adapts the same schedule service as local Node. The edge adapter uses manual redirects so credentials cannot follow an upstream redirect. It only accepts a fixed GET without custom query parameters. The response has browser no-store and an Expo CDN freshness limit of 15 minutes, with up to five additional minutes allowed on error. A local cache hit cannot prolong the original lifetime. Requests bypassing shared caches and cold starts in different regions can still exhaust the free provider quota. See [hosting operations](HOSTING.md).

Expo Hosting serves simple HTML and CSS separately from the mobile app. Each production release points Settings at the public support and privacy pages. Expo receives the provider key in the server deployment manifest only. The four public files, the iOS artifact and the project-wide environment do not need the provider key.
