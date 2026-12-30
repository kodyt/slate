# Slate

Find NBA games that fit your free time. On first launch, choose favorite NBA teams and set your daily viewing hours. Returning users go straight to the seven-day schedule. Development defaults to fictional matchups. Live NBA schedules come from BALLDONTLIE through the hosted Slate service or a local development server. Times are local and finishes are estimates.

## Run locally

Use Node 22.13+ on the 22.x line or Node 24.3+ on the 24.x line and npm. This project uses Expo SDK 58. From the repository root, install the locked dependencies once with `npm ci`.

### iPhone

1. Install [Expo Go](https://expo.dev/go) for SDK 58 on the phone. Connect the phone and Mac to the same Wi-Fi.
2. Run `npm start` and leave the terminal open.
3. Scan the terminal QR code with the iPhone Camera, open in Expo Go and allow local network access if prompted.

If the phone cannot connect, check that the network allows device-to-device traffic and the Mac firewall permits Node. If the App Store version of Expo Go no longer supports this SDK, use the simulator with a matching client.

### iOS Simulator

Install Xcode, open it once and install an iOS runtime in Xcode Settings → Components. Run `npm run ios`. With Metro already running, press **i** in its terminal instead. **Shift+i** selects a simulator. Stop Metro with **Control+C**.

See Expo’s [development guide](https://docs.expo.dev/get-started/start-developing/) and [simulator setup](https://docs.expo.dev/workflow/ios-simulator/).

## Use the hosted NBA schedule

Run `eas env:exec production "npm run validate:nba"` to check the public service with production settings. To test it in Expo Go, run `eas env:exec production "npm start"`. Both use public URLs only. For the schedule alone, `EXPO_PUBLIC_SCHEDULE_URL=https://slate-kodytakada--api.expo.app npm start` works without EAS access. Neither requires your Mac to run the backend.

See [hosting operations](docs/HOSTING.md), [privacy](https://slate-kodytakada.expo.app/privacy) and [support](https://slate-kodytakada.expo.app/support). Use `npm start` without a schedule URL for fictional games.

## Run a separate local NBA server

1. Obtain a [free BALLDONTLIE key](https://app.balldontlie.io/). Games are included on Free. No paid trial is needed.
2. Keep the key outside the Expo project. In a private terminal on the Mac, create the server file and open it in an editor.

   ```sh
   mkdir -p ~/.config/slate
   touch ~/.config/slate/server.env
   chmod 600 ~/.config/slate/server.env
   nano ~/.config/slate/server.env
   ```

   Save one line with `BALLDONTLIE_API_KEY=your_key_here`, replacing the placeholder. Never put the key in Expo configuration, an app URL, source control or an `EXPO_PUBLIC_` variable. A server process can also receive it directly from its environment.

3. From the project root run `npm run server`. In a second terminal launch the simulator with `EXPO_PUBLIC_SCHEDULE_URL=http://127.0.0.1:8787 npm run ios`. Only the server origin goes into Expo. Run `npm run validate:nba` while the server is running to check unique IDs and list seven local dates for comparison with the [NBA schedule](https://www.nba.com/schedule). An empty week exits with code 2 because coverage is inconclusive. A connection or data error exits with code 1.
4. For a physical iPhone on trusted Wi-Fi, bind the server to the Mac’s private LAN address with `HOST=192.168.1.20 npm run server` and run `EXPO_PUBLIC_SCHEDULE_URL=http://192.168.1.20:8787 npm start`. Substitute your Mac’s address in both commands. Anyone who can reach this port can read the schedule. Stop the server after testing.
5. To return to mock games, restart Expo without the URL and reload. A configured server failure shows a retry option. Release builds require a configured HTTPS origin.

The server shares a 15-minute cache across clients. Use a single running process per free key. Restarting clears its cache and local request counter. If you hit the five-request limit, allow a full minute before retrying.

## Try it

On a fresh device, start at Welcome. Choose as many teams as you like or continue without favorites. Keep the default 6–10 PM local window or set your own hours. Finish setup to open Home. Devices with saved Phase 1 preferences skip setup. To see the welcome flow again without changing your preferences, use a fresh simulator.

Pick a day on Home and compare the full and partial game counts. Select **In window** to see only games you can catch. On each card the highlighted part of the bar shows how much of the game falls within your hours. Tap a matchup to follow either team. Its game moves to the top, with a star beside each team you follow. Preferences stay on this device.

In **Schedule**, compare daily counts, select a date or browse all seven days. Combine **Favorites** and **In window** to find watchable games featuring a team you follow. Clear the filters to restore the full list.

In **Teams**, search by city, team name or abbreviation. Tap a team name to see its upcoming home and away games. Use the star to follow or unfollow without opening the team. The same favorites apply across Home, Schedule and Teams.

## Game reminders

Open **Settings** to turn on reminders for favorite teams, games in your viewing window, or both. Approve notifications when iOS asks. Both options start off. Demo notifications identify simulated games.

Favorite reminders arrive 10 minutes before tipoff. Viewing reminders arrive 10 minutes before the part you can watch, including when you can only catch the ending. When both apply, the viewing time wins and you get a single reminder. Slate skips reminders whose delivery time has passed.

Slate schedules the next 60 reminders at most from the seven-day schedule. iOS can deliver queued reminders while Slate is closed. Reopen Slate to pick up schedule changes and replenish the queue. Turning both switches off removes pending Slate game reminders. No push account or server-side notification credentials are needed.

## How viewing hours work

Viewing hours follow the local clock when you travel. An 11 PM–1 AM window ends tomorrow and can include games that tip off after midnight. A game ending exactly at 11 PM or starting exactly at 1 AM is outside that window. Postponed games remain on their original day and never count as watchable.

## TestFlight and App Store

Slate is linked to [@kt-2102/slate](https://expo.dev/accounts/kt-2102/projects/slate). Run `eas env:exec production "npm run release:check"` for `com.kodytakada.slate`. The [release checklist](docs/DISTRIBUTION.md) covers setup, the Xcode requirement, signing and approval steps. Review the [privacy inventory](docs/PRIVACY-REVIEW.md) and [store copy](docs/STORE.md) before upload.

## Project guide

- [Product](docs/PRODUCT.md) and [roadmap](docs/ROADMAP.md)
- [Architecture](docs/ARCHITECTURE.md) and [decisions](docs/DECISIONS.md)
- [Checks and manual test cases](docs/TESTING.md)

Run `npm test`, `npm run typecheck` and `npm run lint` before handing off changes. Mock development requires no sports API key, account, push setup or EAS build.
