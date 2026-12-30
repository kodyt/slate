# Privacy review for the first release

**Published December 28, 2026 for build 0.1.0 (1).** App Store Connect lists Coarse Location, Performance Data and Other Diagnostic Data for App Functionality under Data Not Linked to You, with no tracking. These cover regional request metadata, request duration, response status and diagnostic information from hosting. The app does not request device location. This assessment relies on the current schedule request and hosting metadata, without an independent audit of infrastructure providers. Revisit it if logging, identification, retention or partner practices change. Apple requires accurate responses and prompt updates when data practices change.

 The code review found no advertising, analytics integration, account system or push-token registration in Slate. Apple’s [App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/) include partner practices and define collection in terms of data accessible beyond what is needed to serve the request in real time. An empty SDK manifest does not by itself establish eligibility for “Data Not Collected.”

| Data flow | Evidence | Decision before publication |
| --- | --- | --- |
| Preferences and onboarding | Zustand persists to AsyncStorage under `slate.preferences.v1`. Match and timezone calculations run locally. | Verify the signed app sends no preferences, identifiers or time zone to the server. |
| Optional alerts | Expo schedules one-time local alerts with game metadata. The iOS project has no remote push entitlement. | Test denial, cancellation and visible lock-screen content on a phone. No tracking consent prompt is indicated by current features. |
| Schedule | The app fetches the same `GET /schedule` route for all fans. The server makes independent authenticated NBA queries and caches game data for 15 minutes. Error logging uses restricted categories. | Inventory proxy, CDN, hosting and monitoring-provider access logs, IP handling, device headers, retention and deletion. Confirm no onward transfer of client headers or identifiers. The fixture cache lifetime says nothing about log retention. |
| Privacy and support links | Settings opens the public pages in the system browser. | Check destination cookies, analytics, contact forms, mailbox retention, access controls and deletion requests. Assess any support data against Apple’s optional disclosure criteria. |
| Platform and SDK behavior | The unsigned prebuild aggregates native API reasons. No third-party crash reporter is configured in app source. | Inspect final signed build and Xcode privacy report. Compare with actual network traffic and partner policies, including optional diagnostics. |

## Native review

The local CocoaPods install generated an app manifest with tracking false and no declared collected data types. The aggregated accessed API reasons were UserDefaults CA92.1, FileTimestamp C617.1 and SystemBootTime 35F9.1. The installed Expo FileSystem manifest separately declares file timestamps (0A2A.1, 3B52.1) and disk space (E174.1, 85F4.1). Verify dependency resource bundles and the merged report in the actual archive. Do not add blanket reason codes. Follow [Expo’s manifest guide](https://docs.expo.dev/guides/apple-privacy/) and [Apple’s SDK requirements](https://developer.apple.com/support/third-party-SDK-requirements/).

## Final sign-off

1. Record processor names, data categories, purposes, retention and whether any data is linked to a person or used for tracking. If any qualifying data is retained, answer for each category. Choose “Data Not Collected” only after confirming that every flow qualifies.
2. Confirm the operator, support contact, user controls, equivalent protection by service providers and deletion process. Review the published [policy](PRIVACY.md) and [support page](SUPPORT.md). Confirm the in-app and listing links work without authentication under [App Review guideline 5.1.1](https://developer.apple.com/app-store/review/guidelines/#privacy) and [support URL rules](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/).
3. Keep the BALLDONTLIE credential on the service. No mobile build, client environment variable, archive or support attachment should include it. Revisit the questionnaire and policy when the binary or provider changes.

## Hosted service review

The public [privacy policy](https://slate-kodytakada.expo.app/privacy) and [support FAQ](https://slate-kodytakada.expo.app/support) run on Expo Hosting. The pages use local CSS without analytics scripts, ads or embedded forms. Expo [documents request metadata](https://docs.expo.dev/eas/hosting/api-routes/) and [seven-day hosting log retention for Free](https://expo.dev/pricing.md). Confirm the scope of log retention and any separate processing by infrastructure providers, including Cloudflare. Do not infer universal deletion after seven days. Kody Takada publishes Slate. Verify mailbox monitoring at takadakod@gmail.com and document Gmail retention and deletion practices before review.
