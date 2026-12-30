# Slate iPhone release checklist

## First App Store submission

On December 28, 2026 Apple confirmed [one submitted item](https://appstoreconnect.apple.com/apps/6853177635/distribution/reviewsubmissions/details/fc767db4-1df5-46a7-878b-1aca33dca03e) for iOS 0.1.0 (1). Initial status was **Waiting for Review**. Release is manual, free and United States only. Check the linked submission for current status. No public release was performed.

The listing uses Sports, a global 4+ rating with regional exceptions, 2026 Kody Takada copyright and the publisher's confirmed third-party content rights. Five medium Dynamic Island iPhone screenshots came from the iPhone 17 Pro simulator using Expo Go with development mode disabled and live schedules. Physical iPhone testing is unverified.

## Project

This checkout is linked to [@kt-2102/slate](https://expo.dev/accounts/kt-2102/projects/slate). Project ID `a3babfaa-0348-4ccc-843a-c8a21a12e4c7` is public configuration. The Expo owner does not establish the Apple seller’s identity. See [first signed build checks](TESTING.md#signed-ios-010-1).

## Personal Apple setup

1. Sign in at [Apple Developer](https://developer.apple.com/account/). Verify an active **individual** Developer Program membership under Kody Takada. Apple uses the enrolled legal name for the seller. The public contact takadakod@gmail.com does not determine the Apple login. If only an organization or free personal team is available, stop before creating credentials.
2. Apple has registered `com.kodytakada.slate` under Kody Takada (team `LJ26R8H763`). Leave Push Notifications off for local reminders.
3. [Slate: Basketball Schedule](https://appstoreconnect.apple.com/apps/6853177635/distribution) is registered with limited access, English (US), SKU `SLATE-IOS-001` and Apple ID `6853177635`. The device name remains Slate.
4. Run the checks below. During EAS Build, enter Apple authentication and two-factor codes only in the trusted local prompt. Confirm the individual team. Let EAS manage a fresh Apple Distribution certificate and App Store provisioning profile for this identifier. Decline unrelated credentials. Stop if prompted to revoke a certificate. A local Apple Development certificate cannot sign a TestFlight upload.
5. After processing, resolve compliance for each new build and add the selected version to **TestFlight → Internal Testing → Slate Internal**. Automatic distribution is off. See [internal testing status](TESTING.md#internal-testflight--december-28-2026).

## Set up signing in your terminal

Run this from the project directory. The wrapper loads the four production settings before EAS evaluates the release guard. Apple website sessions and CLI authentication are separate.

```sh
eas env:exec production 'EXPO_NO_KEYCHAIN=1 EXPO_APPLE_TEAM_ID=LJ26R8H763 eas credentials:configure-build -p ios -e production' --non-interactive
```

The outer command selects the environment automatically. The signing command inside is interactive. Sign in locally, verify the team ID and choose new credentials for Slate. Never paste passwords, verification codes or signing keys into chat.

## Current checks

- EAS CLI 28.5.0 confirmed the project link. The simulator and production profiles select the [Expo SDK 58 image](https://docs.expo.dev/build-reference/infrastructure/). The production profile increments remote build numbers, disables demo mode and requires secure transport.
- EAS production has the three hosted URLs and registered ID `com.kodytakada.slate`. Apple accepted the explicit ID under Kody Takada. Use `eas env:exec production "npm run release:check"` to validate the project environment. A plain shell without exported values will still report missing inputs.
- The unsigned device build failed in ExpoModulesJSI on the installed Xcode 26.2. [Expo SDK 58 requires Xcode 26.4 or later](https://docs.expo.dev/versions/latest/). Use a supported toolchain to repeat the build. The EAS image produced a signed build. Physical device verification remains open. See [verification details](TESTING.md#phase-9--distribution).
- Do not finalize the privacy label before reviewing hosting logs and support handling. Resolve the six moderate production dependency audit findings or document the risk assessment before submission.

## Before the first TestFlight upload

1. **Confirm the seller and app identity.** Verify the team and current agreements. The first submitted version was 0.1.0. Match each subsequent marketing version to its App Store record.
2. **Check the hosted service.** Review [hosting operations](HOSTING.md). Run the production schedule validation and check the app on cellular without a local server. Confirm provider usage and hosting log practices.
3. **Check the public pages.** The [privacy policy](https://slate-kodytakada.expo.app/privacy) and [support FAQ](https://slate-kodytakada.expo.app/support) are live. Confirm mailbox monitoring and support retention practice, then recheck links from a phone. Enter the same URLs in App Store Connect.
4. **Confirm the following release values** in the EAS production environment and export matching values in the shell for local checks. These values are public configuration. Never use them for API keys. Use the [Expo environment guide](https://docs.expo.dev/eas/environment-variables/usage/) and verify project and account scopes.

| Name | Expected value |
| --- | --- |
| `IOS_BUNDLE_IDENTIFIER` | `com.kodytakada.slate` |
| `EXPO_PUBLIC_SCHEDULE_URL` | `https://slate-kodytakada--api.expo.app` |
| `EXPO_PUBLIC_PRIVACY_URL` | `https://slate-kodytakada.expo.app/privacy` |
| `EXPO_PUBLIC_SUPPORT_URL` | `https://slate-kodytakada.expo.app/support` |

5. **Review source and run checks.** The working tree had no commits at review time. Review all untracked files and capture a reproducible revision without credentials before shipping. The checks below use a clean dependency install. The release validator requires the exact personal project, bundle ID and endpoints. It cannot prove ownership, reachability or policy accuracy.

```sh
npm ci
npm test
npm run typecheck
npm run lint
npx expo install --check
eas project:info
eas env:exec production "npm run release:check"
eas env:exec production "SLATE_RELEASE=1 npx expo export --platform ios --output-dir dist/ios-beta"
eas build:inspect -p ios -e production -s archive -o "$(mktemp -d)/archive"
```

Review the archive for credentials, server code, private Git history and unexpected files. Check the [current Apple minimums](https://developer.apple.com/news/upcoming-requirements/) and the selected EAS image. Xcode 26 and iOS 26 SDK or newer meet the December 2026 minimum. [Apple announces iOS 27 SDK requirements starting April 2027](https://developer.apple.com/app-store/submitting/). Verify the actual build log. Slate targets iPhone and the generated project currently supports iOS 16.4 and later.

## Build and upload after approval

- Use the **production** profile for TestFlight and the App Store. The simulator profile is a separate Release build with mock games and cannot be submitted. [Remote numbering](https://docs.expo.dev/build-reference/app-versions/) increments the build number. If this bundle ID has previous uploads, first reconcile with the highest uploaded number using `eas build:version:set -p ios`.
- After confirming build quota and Apple signing authority, run `eas env:exec production "eas build --platform ios --profile production --non-interactive" --non-interactive` after configuring signing. Select the correct team, Apple Distribution certificate and App Store provisioning profile. Do not revoke existing credentials as a routine setup step. Local reminders need no APNs key.
- Inspect the signed archive, entitlements and Xcode privacy report. Resolve validation warnings. Verify the seller’s [export compliance determination](https://developer.apple.com/help/app-store-connect/manage-app-information/overview-of-export-compliance/) including OS HTTPS and all dependencies. No automatic encryption declaration is set.
- After upload approval use `eas submit --platform ios --profile production --id BUILD_UUID` with the exact successful **build** ID. The production submission profile targets Apple ID `6853177635` and team `LJ26R8H763`. [EAS Submit](https://docs.expo.dev/submit/ios/) uploads for processing. Public release requires a separate App Store Connect submission.
- Start with internal testers. Fill in beta description, feedback email, contact details, review notes and What to Test from [listing copy](STORE.md). External testers may require Beta App Review. [TestFlight builds expire after 90 days](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/).

## Before App Review

- Test the processed build on physical iPhones with Wi-Fi and cellular, large text, VoiceOver, dark mode and time zone changes. Check clean install, upgrade, empty schedule, retries and favorite persistence. Verify real games, no demo label, optional notification denial, background delivery, changed tipoffs, cancellation and support links. Use [the test matrix](TESTING.md). Resolve crashes and material accessibility issues before release.
- Complete the App Privacy questionnaire after verifying the [privacy inventory](PRIVACY-REVIEW.md). Finish updated age-rating questions, category, copyright, pricing, distribution territories, review contacts and [trader status](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/). Review any territory-specific requirements.
- Keep dated evidence of [BALLDONTLIE terms §6](https://www.balldontlie.io/terms) permitting app display and caching. Keep the endpoint limited to Slate's needs. Do not offer a substitute data feed. Separately confirm name, team references, icon, screenshots and content rights in each storefront. Avoid any suggestion of league endorsement. See [Apple guidelines 2.1, 2.3, 5.1 and 5.2](https://developer.apple.com/app-store/review/guidelines/).
- Select the exact tested build, add final screenshots and metadata, keep the backend online through review and choose a release method. Manual release is recommended for the first version. Obtain approval before submitting for review or releasing publicly.
