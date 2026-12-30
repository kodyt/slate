# Testing Slate

Install with `npm ci` in the repository root. Run each check independently.

| Command | Coverage |
| --- | --- |
| `npm test` | Node test runner via tsx for classification, provider behavior and preference storage |
| `npm run typecheck` | Strict TypeScript across source and tests |
| `npm run lint` | Expo ESLint rules |
| `npx expo install --check` | Installed versions against the Expo SDK |
| `npx expo-doctor` | Expo project health and native compatibility checks |

Repeat tests with `TZ=Asia/Kathmandu npm test` for a fractional offset and `TZ=America/Chicago npm test` for daylight saving. The suite also sets timezones within isolated tests. Injected storage exercises serialization and recreation separately from native persistence.

## First launch and upgrades

1. Use a fresh simulator so the existing device keeps its data. Launch Slate and check that Welcome appears before any tabs.
2. Continue to the roster. Select and deselect teams, then pick two. Go forward and back. Verify the selections remain visible.
3. Set equal start and end times and check that completion is disabled. Try 11 PM–1 AM, confirm the next-day indication and finish. Verify Home reflects both preferences.
4. Terminate and reopen the app. Verify Home appears directly. Remove all favorites and repeat. Empty favorites must never send a returning user back to setup.
5. On another fresh installation, finish with no teams and the default hours. Relaunch and check for Home with 6–10 PM.
6. Open a Phase 1 installation with saved choices. Confirm that the existing window and teams remain and no setup screen flashes. Check delayed or failed storage reads with the automated suite.

## iOS walkthrough

1. Follow the [launch instructions](../README.md). After setup, check that Home opens, shows the current local date and displays readable tipoffs and estimated finishes.
2. Select a weekend day. Verify the date, games and fit labels change. Select today to return.
3. Edit the viewing hours. Check a short interval inside one game, a window that covers an entire game, and a quiet period with no matches. Equal endpoints should be unavailable.
4. Try 11 PM–1 AM. A late game may carry into the next date. Try 12 AM–1 AM the following day to verify prior-day matches. In Chicago, a sample Wednesday or Thursday 9:30 PM tipoff runs until 12:15 AM. The following morning should show “Catch the ending”. A Monday 9:30 PM game finishes exactly at midnight and drops out of Tuesday’s early window.
5. In Teams, star a team playing later today. Confirm its game moves up on Home. Reload and check the star and viewing hours. Remove the star.
6. In Schedule, check each filter, including favorites with no teams. A postponed game must never count toward watchable games.
7. Review Settings, dismiss any open editor without saving, and confirm the previous values remain.
8. On a physical phone, try VoiceOver, larger text, haptics and a timezone change. Check small-screen layout, screen-reader labels, readable contrast and touch targets.

For the regression at the spring transition in Chicago on March 14, 2027, 2:30–3 AM collapses to an empty window. A game in progress must still classify as outside.

## Phase 1 verification · December 17, 2026

A clean install on Node 22.13.0 with npm 10.9.2 passed 28 tests, lint, strict type checking and Expo dependency validation. Expo Doctor passed 20 checks. A local production bundle exported with `npx expo export --platform ios`. This export checks bundling only. It does not sign or upload an app.

`npm audit --omit=dev` flagged six moderate findings in the dependency trees of Expo fingerprinting and react-native-svg. The demo draws a fixed local court diagram and accepts no external SVG. Review compatible upgrades before distribution. Avoid the automated forced downgrade of Expo. ESLint 9 is deprecated and remains pinned by the lockfile for compatibility with Expo’s React lint plugin.

The iPhone 17 Pro simulator on iOS 26.3 showed all four tabs, date changes, schedule filters and an empty favorites result. After a full Expo Go restart, a saved 7 PM start and Atlanta favorite persisted. The Hawks matchup moved first and showed “Catch the ending”. A physical iPhone, haptics and a full VoiceOver walkthrough remain unverified.

## Phase 2 verification · December 17, 2026

All 39 tests passed, including Chicago and Kathmandu runs, delayed reads, legacy records, interrupted setup, failed edits and completion retries. Lint, strict type checking, Expo dependency validation and the iOS bundle export passed.

The iPhone 17 Pro simulator opened a Phase 1 record directly on Home. A separate iPhone 17 simulator showed Welcome and all 30 teams. Selecting Atlanta and Boston, advancing to availability and going back preserved both stars. Finishing with 6–10 PM opened Home with Atlanta first. The Expo Go developer gear can overlap the progress indicator. A physical phone and full VoiceOver walkthrough remain unverified.

## Phase 3 Home scenarios

Use the mock schedule in America/Chicago with a 6–10 PM window. The rotation repeats weekly. Restore the original hours and favorites after checking.

| Scenario | Expected result |
| --- | --- |
| Thursday with Atlanta followed | Three full and two partial games. Toronto at Atlanta is first with a star on Atlanta. |
| Saturday with Boston followed | Boston’s afternoon game is outside. The full list shows it first. In window keeps four of five games, including the last 25 minutes of Miami at New York. |
| Tuesday with the availability filter | The postponed matchup is absent. Two full and two partial games remain. |
| Thursday, 7–8 PM | Three partial games. Two middle segments and one start. An 8 PM tipoff falls outside. |
| Thursday, 11 PM–1 AM | The final 75 minutes of Oklahoma City at Los Angeles are watchable, ending at an estimated 12:15 AM Friday. |
| Friday, midnight–1 AM | The last 15 minutes of Thursday’s late game carry over. |
| Thursday, 4–5 AM | No matches. Switch back to All to see the five scheduled games. |

Open a card, follow both teams and confirm that it stays open while the list updates. Check for one card with two stars. Remove both favorites and check the section headings. In Schedule, combine the favorites and availability filters. Check the detail sheet, estimated finish labels, overnight dates, larger text and screen-reader descriptions.

### Phase 3 verification · December 17, 2026

All 45 tests passed in America/Chicago, Asia/Kathmandu and Pacific/Kiritimati. Strict TypeScript, lint and iOS export passed. On the iPhone 17 simulator the Hawks were starred and their matchup led the list. On the iPhone 17 Pro, Saturday’s filter reduced five games to four while keeping the 6–6:25 PM estimated ending. Following Miami and New York kept the detail sheet open and produced a single card with both stars. Removing both restored the ungrouped list. Physical-device, large text and full VoiceOver checks remain open.

## Phase 4 · Watch-window regression suite

Run `npm test` to reproduce the committed checks. The clock tests temporarily change the Node process timezone and restore it after each case. They do not change the Mac clock or device settings.

- **Overlap and postponement.** Enumerate 784 pairs of minute-aligned intervals across leap-day midnight. Independently count shared minutes, check the fit and exact watchable span, then repeat with postponed games. Separate cases exercise one-millisecond overlap, exact boundaries and invalid records.
- **Clock transitions.** Compare 28,800 local windows against a chronological reference across 20 dates in 10 zones. This includes fractional offsets, half-hour clock changes, repeated hours and a skipped hour before midnight. In Nuuk on March 28, 2026, 11:30 PM–12:15 AM maps to 01:00–01:15 UTC on March 29.
- **Travel and schedule coverage.** Compare Denver and Phoenix when they share a midnight and current offset but diverge later. Check date-line travel, a changing offset within one day, prior-day starts, postponed favorites and overnight coverage on day seven against a padded provider range.

The full 68-test suite passed separately with TZ set to America/Chicago, America/Denver, America/Phoenix, America/Nuuk, Australia/Lord_Howe, Asia/Kathmandu, Pacific/Kiritimati, Pacific/Pago_Pago, Europe/London and UTC. Strict type checking, lint and iOS bundle export passed. A separate one-off review compared 394,560 windows across 274 timezone transition dates in 2026 with a chronological reference.

The iPhone 17 simulator rendered Home with the existing favorite and 6–10 PM window. To check a physical phone, switch zones while Slate is in the background and return to Home. Verify the saved local hours remain unchanged while tipoffs and fit labels follow the new timezone. This physical-device check remains open.

## Phase 5 · Schedule and team walkthrough

1. In Chicago, with the default 6–10 PM hours, check that all seven dates total 35 mock games. Turn on In window. Saturday and Sunday each lose the early game and Tuesday loses its postponed game, leaving 32.
2. Follow Boston and Atlanta. With Favorites alone, expect five games in the weekly rotation. With both filters, expect three because Boston’s Saturday and Sunday matinees are both outside the window. Follow both sides of a matchup and confirm it appears once.
3. Select a date with zero results. Check the empty state, return to the week and clear filters. With no favorites, check for a useful route to team selection.
4. Open a team by its name. Confirm the team identity, favorite control and dated upcoming cards. Compare home and away matchups, local tipoffs, estimated finishes and fit labels. Back should return to the directory. Verify the separate star changes a favorite without navigating.
5. Open a game from a team page, change a favorite and dismiss the sheet. Confirm the change in Home, Schedule and Settings after relaunch.
6. Check that an overnight game contributes once to the weekly total. Its team page should use the tipoff date. Verify that outdated, postponed and eighth-day tipoffs stay out of Upcoming.

### Phase 5 verification · December 17, 2026

All 76 tests passed in Chicago, London, Kathmandu and Kiritimati. An additional fixture comparison checked 4,200 team schedules across seven timezones, four dates and five windows. Type checking, lint and the iOS production bundle export passed. The mock provider was byte-for-byte unchanged.

On the iPhone 17 simulator, the week showed 35 games, then five with Atlanta and Boston followed, then three with both filters. Selecting Saturday yielded no matches. Clearing filters restored its five games. The full-week control restored all seven dates. Search for GSW returned Golden State alone. Boston’s page showed three future tipoffs, and unfollowing, following again and going back restored the two saved favorites. Physical-device testing and a full VoiceOver pass remain open.

## Phase 7 · NBA feed

Run the automated checks without a key. For an authenticated check, follow the server instructions in the README. Keep the key out of logs, screenshots and test inputs.

1. Compare seven local dates with the [NBA schedule](https://www.nba.com/schedule). Check tipoffs in the same timezone, home and away teams, unique game IDs and the adjacent dates. Exclude completed games from this comparison. Verify that a quiet week and an unavailable service look different.
2. Compare the same game in Chicago and Tokyo. Check the local date and the 150-minute estimated finish. A Chicago 11:30 PM tipoff running to 2 AM must match midnight–2 AM for 120 minutes and 2–3 AM for zero.
3. Verify that a changed tipoff replaces its old value after refresh. A postponed game with a valid time should stay visible on its date and drop out of **In window** and **Upcoming**.
4. Stop the server and reload the app in remote mode. Check retry behavior, restart the server and retry. Switch back to mock development and verify the demo label and saved team stars.
5. Export iOS with a synthetic server credential and inspect the bundle for the synthetic value, upstream URL and server variable name. Only the public Slate server origin should be present.

### Phase 7 verification

All 89 tests passed in Chicago, London, Kathmandu and Kiritimati. Type checking, lint and the iOS export passed. The exported bundle included the configured public server origin and contained none of the synthetic credential, server variable name or upstream API host.

A local server with simulated upstream responses reproduced the NBA’s three December 17, 2026 tipoffs. A separate comparison checked 328,320 viewing intervals across six timezones. The iPhone 17 simulator showed the demo week, remote fixture cards with retained favorites, postponed exclusion, an empty response and retry on a failed connection. No mock games appeared on failure.

On December 18, 2026, `npm run validate:nba` returned 54 distinct matchups across all 30 teams in Chicago for December 18–24. Daily counts were 12, 4, 10, 10, 3, 15 and 0. All home teams, visitors and UTC tipoffs matched the [ESPN scoreboard](https://www.espn.com/nba/schedule/_/date/20261218) for the same dates. The [NBA schedule](https://www.nba.com/schedule) also confirmed the opening dates. Weekly availability filtering matched an independent interval comparison for all 2,256 distinct start/end pairs on a half-hour grid. The live sample had no postponed games, so those checks use fixtures.

After a transient 503 during a server restart, validation succeeded again and the relaunched iPhone 17 simulator showed 12 real Friday games, 12 full fits for 6–10 PM Central and Boston first. Physical-device testing, VoiceOver, direct retry interaction and background refresh timing remain open.

## Phase 8 · Local reminders

1. On an isolated iPhone or simulator, complete onboarding with a favorite. No permission prompt should appear. Check that both reminder switches start off. Confirm the same after upgrading a record that predates reminders.
2. Enable one category. Deny authorization, check that no reminders are scheduled and use the system Settings link to recover. Return to Slate and verify permission state. Repeat with authorization granted.
3. Use a favorite game tipping off 12 minutes from now. Enable favorite reminders and background Slate. Expect one alert about two minutes later. Verify that demo notifications are clearly labeled. Repeat while foregrounded.
4. Move a game to a different tipoff, refresh, then postpone it. Check replacement and cancellation. Repeat with both teams followed and both categories enabled. Change availability to a partial overlap and verify the single alert moves to ten minutes before the watchable start.
5. Test an overnight window, travel across timezones and return after midnight. Confirm the next week of pending dates matches Schedule. Unfollow a team and check that an independently eligible viewing reminder remains.
6. Disconnect the schedule server. Verify the app distinguishes unavailable data from a successful empty week. Disable both categories offline and check that pending Slate reminders disappear. Relaunch and confirm both switches stay off.

### Phase 8 verification

All 104 tests passed in Chicago, London, Kathmandu, Kiritimati and Lord Howe. An independent comparison of 1,728 weekly plans using one NBA schedule snapshot covered all four switch combinations, six timezones and 72 availability windows. It caught a day-eight tipoff that could generate an extra favorite-only alert. After the fix, only a qualifying overnight viewing window can include that tipoff.

Type checking, lint, Expo dependency checks and an iOS release bundle export passed. Expo config introspection showed no remote push entitlement.

On a disposable iOS 26.3 simulator, a fresh install reached Home without requesting authorization. Both switches started off. Enabling the first switch presented the OS prompt. With a controlled game, each category alone and both together produced one pending reminder. Disabling both cleared it. For a 4:02:42 PM Central tipoff, iOS delivered the foreground banner at 3:52:42 PM and the count dropped to zero. A physical iPhone, full VoiceOver pass and background delivery remain unverified.

The favorite and switch survived relaunch. Moving the same fixture to 4:37 PM created one pending request. Marking it postponed and reloading removed that request while keeping the switch enabled. The main iPhone 17 simulator reopened on the live schedule with its saved favorites and reminders off.

## Phase 9 · Distribution

December 20, 2026. The suite passed 112 tests in Chicago, Kathmandu and Kiritimati. Type checking, lint, Expo dependency checks and EAS profile validation passed. The real release check reported four absent inputs. Synthetic settings passed the validator, Expo config resolution and iOS bundle export. The release bundle contained the three public URLs and reminder code without the synthetic credential or server markers.

The actual local EAS archive inspection initially revealed Git metadata. After the literal `.git` exclusion, the inspected archive omitted Git history, private configuration, server sources, tests and docs. The icon was 1024 × 1024 RGB with no alpha. An isolated production prebuild targeted iPhone, iOS 16.4, with arbitrary loads and local networking disabled and no push entitlement. CocoaPods completed and generated the [privacy manifest](PRIVACY-REVIEW.md).

The unsigned generic iPhone Release build failed at JavaScriptObject.swift in ExpoModulesJSI with a Swift concurrency diagnostic on Xcode 26.2. Repeat under Xcode 26.4 or newer. No signed archive, cloud build, TestFlight installation or live policy/support link check was completed. Expo Go displayed Welcome after linking the project, so verify preference persistence on an actual signed upgrade. A simulator accessibility timeout prevented interacting with both resource links. Check them manually against the published pages on a phone.

## Phase 10 · Production hosting

All 123 tests passed in Chicago, Kathmandu and Kiritimati. Type checking and lint passed. The hosting suite exercises isolated deployment staging, a synthetic credential, method and path validation, simultaneous reads, CDN freshness, edge-cache failures, provider throttling, timeouts and error redaction. The support and privacy pages rendered in iPhone 17 simulator Safari using the local export.

On December 28, 2026 both Expo aliases pointed to deployment `8ku6deqsj3`. The three production URLs came from the project environment. Validation with the mobile provider found 52 games across the seven Chicago dates December 28–January 3. The padded feed contained 84 unique IDs and all 30 teams. Six sequential requests to the production API returned 200 and EAS cache hits. A nonempty query returned 404 and POST returned 405. The public pages and stylesheet matched the local export. The environment file, private manifest, API implementation and server source were inaccessible over the public routes checked.

During a forced cache bypass, an upstream 429 produced a temporary 503. Successful cached reads continued working. This is a single-location smoke test. Monitor quota and retries during multi-region testing. Before App Review confirm the contact information, support retention practices, physical device behavior and bundle ID. The release validator still flags the missing Apple bundle ID.

## Phase 11 · Personal release configuration

All 127 tests, lint and type checking passed. EAS production validation and iOS JavaScript export passed. The exported bundle included the personal schedule, support and privacy endpoints. Archive inspection found no server or hosting files. Both public HTML pages matched their sources. The live provider returned 52 games for December 28 through January 3 in America/Chicago. Apple registration, signing and the first native cloud build subsequently passed.

### Signed iOS 0.1.0 (1)

[Production build](https://expo.dev/accounts/kt-2102/projects/slate/builds/a49ce549-5f34-46ab-9258-32c4b93768ce) completed on December 28, 2026 with Xcode 27.1, iOS SDK 27.1 and minimum iOS 16.4. Deep strict code signature verification passed. The embedded distribution profile matches LJ26R8H763.com.kodytakada.slate and enables beta reports. Debugging and remote push are disabled. The packaged JavaScript contains the three production endpoints. All 15 bundled privacy manifests parsed. This check does not settle the App Privacy questionnaire.

IPA SHA-256 `d3a75bd3b3f1958748bd763f99aad4d26ce00e10de80ffa3935ebdecc7ab30cb`.

### Internal TestFlight · December 28, 2026

Transporter delivered 0.1.0 (1). The app uses iOS HTTPS for schedule requests. Review of the source, dependencies and signed package found no separate encryption implementation. For this build, the answer to Apple’s algorithm question was “None of the algorithms mentioned above.” Apple cleared Missing Compliance. Reassess if the app or its dependencies change. See [Apple’s guidance](https://developer.apple.com/help/app-store-connect/reference/app-information/export-compliance-documentation-for-encryption).

[Slate Internal](https://appstoreconnect.apple.com/teams/a977b094-aa87-449a-819b-be9a077e93ee/apps/6853177635/testflight/groups/1c27687c-5b26-4595-96d8-180588842c81) uses manual build selection. App Store Connect showed Testing for build 1 and Invited for the sole tester, Kody Takada. Beta information and What to Test were saved. No external testing or public submission was started.

Device verification remains open. Accept the invitation on iPhone, install the build and check onboarding, preference persistence, overnight windows, local times, live data over cellular, reminder changes and support links.
