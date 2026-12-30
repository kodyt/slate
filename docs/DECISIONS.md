# Architecture decisions

## 2026-12-17 · First preview

- **Home first.** Launch directly into a populated schedule. Defer onboarding until the initial design has been tested on a phone.
- **Expo Go for iteration.** Use Expo Router and strict TypeScript. Delay native distribution credentials, EAS builds and notification permission requests until their respective milestones.
- **Separate fixture data from preferences.** TanStack Query owns asynchronous sports data. Zustand and AsyncStorage keep the fan’s selections on the device. No account or backend is needed. Clearing app data can remove preferences.
- **One provider boundary.** Use team identifiers, league identifiers, ISO timestamps and per-game duration estimates. Keep league-specific fixture generation behind the provider. A future integration must keep private credentials off the device.
- **Local wall time for preferences, instants for comparisons.** Build each day’s interval from calendar fields, including the next date for overnight windows. Compare half-open ranges in milliseconds. Reject equal endpoints to avoid confusing zero hours with all day.
- **Test the domain outside React Native.** Use Node’s test runner with TypeScript support and fixed inputs. Check visual behavior separately on iOS.

## 2026-12-17 · First launch

- **Welcome precedes Home for new fans.** This supersedes the Phase 1 launch choice. Keep favorites optional so fans can browse the full league. Use the existing daily hours, local timezone and overnight rules.
- **Remember completion independently of favorites.** Clearing teams or reverting to the default hours does not restart setup. Preserve valid Phase 1 preferences as completed setups. Phase 1 recorded no visit marker, so a device without a saved record starts at Welcome.
- **Read preferences before showing either flow.** A pending read cannot tell a first launch from a returning fan. On failure, offer a retry rather than replacing saved choices.

## 2026-12-17 · Home dashboard

- **Keep favorites visible.** The full list puts followed teams first even when a game falls outside the window. The In window filter lets fans prioritize availability while retaining favorite ordering.
- **Separate full games from partial matches.** A brief overlap qualifies as partial. Count each game once, even when both teams are favorites. Neither postponed nor outside games contribute to these counts.
- **Show the portion of each game that fits.** The bar represents the scheduled game from tipoff through estimated finish. It does not represent live progress. Text and local times convey the same information without requiring color recognition.

## 2026-12-17 · Watch windows

- **One overlap calculation.** The same operation determines the fit and clips the visible interval. Touching intervals are disjoint. Even one millisecond of positive overlap qualifies, without rounding to display minutes.
- **Keep game times absolute.** Require an explicit UTC or numeric offset on provider timestamps. Reject impossible calendar dates and invalid durations before building listings. Keep the fan’s daily availability in local clock minutes.
- **Track timezone identity.** On March 8, 2026 at 07:30 UTC, Denver and Phoenix share midnight and a UTC−7 offset. Denver advances its clock later that morning. Local 6 PM corresponds to March 9 at 00:00 UTC in Denver and 01:00 UTC in Phoenix. Recheck the timezone and calendar bounds even when today’s midnight has not changed.

## 2026-12-17 · Seven-day schedule and teams

- **Count games once per week.** A late matchup can appear in more than one daily list. Choose the date with the longest watchable interval. If tied, prefer the tipoff date, then the earlier date. This keeps the weekly count consistent when combining filters.
- **Distinguish the viewing date from the tipoff date.** Schedule helps fans choose when to watch. Team pages use the actual local tipoff date and include scheduled games from now through the end of the seventh calendar day.
- **Keep filters local to Schedule.** Favorites and viewing hours are shared preferences. A filter changes what appears on Schedule without hiding other games from a team page.

## Phase 7 · NBA schedules

- Choose [BALLDONTLIE Free](https://nba.balldontlie.io/) for Games. The [provider terms](https://www.balldontlie.io/terms) permit commercial apps and server caching. Review [Apple’s content rights requirements](https://developer.apple.com/app-store/review/guidelines/#intellectual-property) before distribution. Retain Slate’s original team styling.
- Keep the key on the server and share one schedule across viewers. The server needs no device preferences, timezone or favorite IDs. Use the local roster so existing favorites survive a source change.
- Treat 150 minutes as an estimate for NBA games. Live scores and actual finishes are outside this phase. A server error must never silently substitute fictional matchups.

## Phase 8 · Game reminders

- **Schedule locally.** Use [Expo Notifications](https://docs.expo.dev/versions/latest/sdk/notifications/) for one-time alerts. Keep favorites and viewing hours on the device. No push token, remote notification entitlement or background polling is required. A schedule change learned after an alert fires cannot retract that alert.
- **Keep consent separate.** Both switches start off on new and upgraded installs. iOS authorization alone does not opt anyone in. Only an explicit enable action can ask for permission.
- **Send one reminder per game.** Give fans ten minutes to tune in. When both categories apply, prioritize the time they can actually watch. Keep the closest 60 future reminders from the rolling week to bound the number of pending requests.

## Phase 9 · Distribution preparation

- Use one production store binary for TestFlight and App Review. Keep the simulator profile separate, with its own identifier and simulated games.
- Select the SDK 58 EAS image. Local Xcode 26.2 failed compiling ExpoModulesJSI and is below Expo’s supported minimum. Keep native compiler safety checks intact.
- Gate production configuration on the registered Apple identifier and three HTTPS URLs. Keep the public Expo project UUID in app.json. Leave seller, export compliance and privacy declarations open until verified.

## Phase 10 · Free hosting

- Use the existing Expo Free account and separate API and website aliases for the same deployment. Avoid exposing the development server or depending on the developer Mac.
- Publish the real support FAQ and current data practices without inventing an operator, contact address or support mailbox policy. Obtain those details before App Review.
- Give only successful schedules a shared CDN cache lifetime. Use a short stale-on-error allowance so a transient provider failure need not interrupt an existing schedule. A public cache does not enforce a globally shared upstream quota.
