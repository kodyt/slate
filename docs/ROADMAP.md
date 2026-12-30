# Roadmap

| Phase | Outcome | Acceptance |
| --- | --- | --- |
| 0 · Planning | Define the first playable preview and data boundary | Shared contracts, test cases and ownership agreed |
| 1 · Foundation | Launch a dark, interactive iOS dashboard with sample NBA games | Seven dates, editable hours, readable fit labels, working tabs, local favorites and reproducible checks |
| 2 · Onboarding | Welcome new fans, offer optional NBA favorites and set daily local viewing hours | Returning users retain choices and skip setup |
| 3 · Home | Show favorite matchups first, split full and partial counts and highlight watchable times | Fans can filter by window and identify the watchable part of a game without opening it |
| 4 · Watch window | Compute fit and watchable times together and refresh the schedule when timezones change | Boundary, overnight, timezone and postponement regressions pass |
| 5 · Schedule and teams | Browse seven dates with combined filters and open upcoming games for any team | Fans can narrow by favorites and fit, then inspect one team |
| 6 · Provider evaluation | Compare coverage, pricing and publication terms | Select BALLDONTLIE Free for schedule validation |
| 7 · NBA integration | Connect a server-side provider while retaining mock development | Verify secret isolation, schedule changes, failure handling, watch windows and authenticated coverage |
| 8 · Game reminders | Schedule local notifications for favorites and viewing windows | Verify opt-in, timing, deduplication, schedule changes and cancellation |
| 9 · Distribution preparation | Link Expo, configure builds, verify privacy and prepare the listing | [Release checklist](DISTRIBUTION.md) records production inputs, toolchain requirements and sign-off tasks |
| 10 · Hosting | Deploy the schedule, privacy and support pages on Expo Hosting Free | Verify the [hosted service](HOSTING.md) and three production URLs. Confirm the support contact and Apple ID configuration before release |
| 11 · Personal signing setup | Isolate the Expo project and configure com.kodytakada.slate | Verify individual Apple membership, register the ID and sign the first build |
| Next · TestFlight | Build and test the signed production candidate after approval | Confirm the live service, physical-device behavior, privacy and support pages |
| Later · App Review | Submit the tested build and final metadata after approval | Confirm rights, privacy disclosures, screenshots and release plan |

The first authenticated week matched all 54 ESPN fixtures. Before release, recheck schedule coverage and publication rights. Paid services and deployment require separate approval.

Future candidates include MLB, Premier League, college basketball and football, live scores, player statistics, Live Activities, widgets and calendar integration.
