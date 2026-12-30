# Slate hosting operations

The [Slate Expo project](https://expo.dev/accounts/kt-2102/projects/slate/hosting/deployments) hosts [the schedule](https://slate-kodytakada--api.expo.app/schedule) on the api alias and [the public pages](https://slate-kodytakada.expo.app) on the production alias. The account was on Free at deployment. No custom domain, paid service, CI workflow or separate account is needed.

## Deploying a change

1. Update the service or the four files in `hosting/public`. Run `npm test`, `npm run typecheck`, `npm run lint` and `npm run hosting:build`. Check the public assets and server route manifest in `dist/hosting`. No provider credential is needed for these steps.
2. Confirm `eas project:info` shows `@kt-2102/slate` and that the home-directory server file has owner-only permissions. After deployment approval run `npm run hosting:deploy`. This promotes the exported service to production and the api alias. Do not deploy the native bundle or the repository root as a website.
3. Verify the deployment-specific URL and the production alias after propagation. Open the privacy and support pages, follow links and check the stylesheet. Run `eas env:exec production "npm run validate:nba"` or call `GET /schedule` on the api alias and confirm 200 JSON with a games array, unique IDs and local date coverage using the app provider. A quiet week can be valid. Do not confuse a 503 with an empty week.
4. For a regression, promote a previously verified deployment in Expo Hosting, then verify the production alias again. If rotating a leaked credential, revoke it upstream and redeploy with a replacement. Older deployment URLs can remain reachable with their earlier environment, so retire obsolete deployments after checking rollback needs.

## Credential handling

Use only `~/.config/slate/server.env` for the local BALLDONTLIE credential. The hosted runtime receives the key through a private staging directory and server manifest. The key is absent from browser assets, mobile builds and project-wide public variables. Restrict Expo collaborator access. Treat server manifests, staging files and deploy tarballs as credentials. Never run a deployment dry run with a real key. Expo Hosting supports [runtime server variables](https://docs.expo.dev/eas/environment-variables/usage/) and cannot use the EAS secret visibility type.

## Operations and limits

- The [Free hosting allowance](https://expo.dev/pricing.md) includes 100,000 monthly requests, one million CPU milliseconds and 1 GB storage. Check account-wide usage before inviting more testers. Do not upgrade billing without approval.
- The shared endpoint has fixed dates and rejects custom queries. The service coalesces refreshes, caps upstream attempts at five per rolling minute per runtime instance and caches normalized results for 15 minutes. Successful responses use [Expo CDN caching](https://docs.expo.dev/eas/hosting/reference/caching/) with at most 900 seconds of freshness and an additional 300 seconds allowed on error. Browser caching is disabled. Independent locations and cold starts can still compete for the same free provider quota. Before broad distribution, review cache hit rates and 429s and move refreshes to a single shared producer if needed.
- A failed fetch returns 503 with a generic body. Check `X-Slate-Status` for the failure class. Honor `Retry-After` when present. No device headers or preferences are sent to the provider. Expo [request monitoring](https://docs.expo.dev/eas/hosting/api-routes/) includes request metadata. Check the current hosting terms and actual retention before completing App Privacy.
