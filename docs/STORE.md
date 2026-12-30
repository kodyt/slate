# App Store and TestFlight copy

Working copy for the English (US) listing. See the [submitted version](DISTRIBUTION.md#first-app-store-submission) for release details.

| Field | Draft |
| --- | --- |
| Name | Slate: Basketball Schedule |
| Subtitle | Find games that fit your day |
| Primary category | Sports |
| Keywords | hoops,tipoff,watch,planner,teams,reminders,fixtures,calendar,availability |
| Promotional text | Have an hour free tonight? See which basketball games you can catch, from tipoff to the final minutes. |

## Description

Tell Slate when you’re free and see which NBA games fit your day. Compare a full game with a late start or a chance to catch the ending.

- Browse seven days of games in local time.
- Star teams to see their matchups first.
- Adjust your viewing hours, even across midnight.
- Get optional reminders ten minutes before tipoff or when you can tune in.

Your favorites and viewing hours stay on your device. No account is required.

Slate helps you plan when to watch. It does not stream games or list broadcast availability. Finishes are estimates. Open Slate to refresh schedules and reminders. Schedule data comes from BALLDONTLIE. Slate is independent of the NBA and its teams.

## TestFlight beta description

Plan a week of basketball around your free time. Try different viewing hours, follow a team and check whether the reminders help you catch games you care about.

## What to Test

Choose a favorite and set your usual viewing hours. Compare Home with Schedule, then try an overnight window. Check that team pages show upcoming games in local time. Enable either reminder in Settings, change your hours and check the pending count. Tell us about missing games, duplicate alerts or incorrect times. Include your timezone, matchup, iPhone model and iOS version in TestFlight feedback.

## App Review notes

No login, subscription, location access or notification permission is required. Complete the introduction with any favorite teams or skip team selection. Set viewing hours and finish to reach Home. In Schedule, select Full week and clear filters if a date is empty. Some dates have no games. Times use the device timezone. Each finish is an estimate, 150 minutes after the listed tipoff.

In Settings, Game reminders uses local iOS notifications. Permission is requested only when enabling a category. A reminder is eligible only if its ten-minute lead time is still in the future. Both categories together produce one reminder per game. Open the app to refresh schedule changes. Privacy policy and Support are under About Slate.

## Assets and contacts to supply

Capture the actual release interface with live schedules, without an Expo Go overlay, test alerts or mock games. Lead with Home showing a partial overlap, then Schedule with filters, a team page and optional reminders. Use opaque PNGs. Check [Apple’s screenshot requirements](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) before upload. A 1206 × 2622 portrait capture fits the current medium Dynamic Island iPhone slot. Also prepare the large iPhone set. Recheck iPhone Duo requirements for SDK 27.1 and later starting April 2027.

Publisher Kody Takada uses [takadakod@gmail.com](mailto:takadakod@gmail.com) for support and beta feedback. Use the published [support](https://slate-kodytakada.expo.app/support) and [privacy](https://slate-kodytakada.expo.app/privacy) URLs. Confirm App Review contact details including phone, rights holder and copyright year. Verify the app name and listing against the build selected in App Store Connect.
