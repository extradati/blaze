# Releasing (CI/CD)

Reference for people and agents. Everything builds and deploys in GitHub Actions; nothing is built or deployed by hand. No EAS.

## Facts at a glance

- Repo `extradati/blaze` (public). Only long-lived branch: `next` (protected). Release = tag `vX.Y.Z` on `next`.
- Workflows: `.github/workflows/ci.yml` (build, test, release, deploy) and `.github/workflows/pr-cleanup.yml` (removes PR test releases).
- App code: `apps/mobile` (Expo, web + Android). All CI commands run there.
- Android: APK built with Gradle on `ubuntu-latest` (`expo prebuild` + `gradlew assembleRelease`, arm64-v8a only, ~12 min), signed with `apksigner`, published as a GitHub release.
- Web: `npm run build:web` (`expo export -p web`) → `apps/mobile/dist` → Azure Static Web Apps (one site per environment).
- Two variants, two apps on one phone (`apps/mobile/app.config.js`): `APP_VARIANT=production` → `extradati.blaze` "Blaze"; anything else → `extradati.blaze.dev` "Blaze Dev".

## What runs when

| Trigger | Checks | Android | Web |
|---|---|---|---|
| Pull request to `next` | typecheck + e2e | "Blaze Dev" APK on pre-release `pr-<n>`, link commented on the PR | build only (deploy job skipped) |
| Push / merge to `next` | typecheck + e2e | "Blaze Dev" APK on pre-release `dev` | deploy to environment `dev` |
| Tag `vX.Y.Z` on `next` | typecheck + e2e | "Blaze" APK on release `vX.Y.Z` (release notes generated) | deploy to environment `prod` after approval |
| PR closed or merged | – | `pr-cleanup.yml` deletes release + tag `pr-<n>` | – |

Jobs in `ci.yml`: `meta` (Build info) → `check` (Typecheck and tests) → `web` (Web build) and `android` (Android build) in parallel → `deploy-web` (Web deploy, after `web`).

- `meta` decides variant, version, release tag, APK name and web environment. A tag that is not `vX.Y.Z`, or not on `next`, fails here.
- Versions: PR `<base>-pr<n>+<sha7>`, next `<base>-next+<sha7>`, tag `X.Y.Z`. `<base>` = `expo.version` in `apps/mobile/app.json`. Android `versionCode` = `github.run_number` (always goes up).
- APK names: `blaze-pr-<n>-<sha7>.apk`, `blaze-next-<sha7>.apk`, `blaze-vX.Y.Z.apk`. `pr-<n>` and `dev` are rolling pre-releases: deleted and recreated on each build.
- Concurrency: one run per ref. A new push to a PR cancels its running run. On `next`, a new push waits for the running one; GitHub keeps only the newest waiting run.
- PRs from forks get no secrets: checks only, no APK.
- Before the Gradle build, `android` installs the Android NDK and CMake with retries, because Gradle's own download of them sometimes fails.
- `web` keeps the build as artifact `web-<release tag>` for 14 days; `deploy-web` downloads it.
- `deploy-web` runs only for `next` and tags. It uses GitHub environment `dev` or `prod`; if that environment has no `AZURE_STATIC_WEB_APPS_API_TOKEN` it skips with a notice. Deploy step: `Azure/static-web-apps-deploy@v1`, `action: upload`, `app_location: dist`, `skip_app_build: true`.

## Hosting (Azure Static Web Apps)

| GitHub environment | Static Web App | Address | Deploys from |
|---|---|---|---|
| `dev` | `blaze-web-dev` | https://agreeable-mushroom-0e6f73a03.4.azurestaticapps.net | every push to `next` |
| `prod` | `blaze-web-prod` | https://purple-forest-0d2481503.8.azurestaticapps.net | `v*` tags, after approval |

- Both: plan **Free**, resource group `blaze`, region West Europe, created with the Azure CLI. Not linked to the repo in Azure: GitHub pushes the build with the deploy token.
- Site settings: `apps/mobile/public/staticwebapp.config.json`, copied into `dist/` by the build. Every unknown path → `/index.html`, except `/_expo/*`, `/assets/*` and files with an extension (those 404). `no-cache` on `/sw.js` and `/index.html`; one year `immutable` on `/_expo/*` (hashed names). Azure gives fallback pages `max-age=30` (route headers don't apply after a rewrite); harmless.
- The service worker (`apps/mobile/public/sw.js`) gives offline support in the web build, so `sw.js` must never be cached.
- Custom domain: **not set up yet.** Planned: `map.rustydonkey.dev` → prod, `map-dev.rustydonkey.dev` → dev. DNS is at GoDaddy. Today `map` is a CNAME to `rustydonkey.dev`, a DigitalOcean VM that still serves the old hand-deployed web. `.dev` is HTTPS-only, so a missing certificate is a hard browser error. Switch without downtime:
  1. `az staticwebapp hostname set -n blaze-web-prod -g blaze --hostname map.rustydonkey.dev --validation-method dns-txt-token`
  2. Add the TXT record `_dnsauth.map` with the token it returns (`az staticwebapp hostname show ... --query validationToken`); wait until the hostname status is Ready.
  3. Change the `map` CNAME to `purple-forest-0d2481503.8.azurestaticapps.net`.
  4. `map-dev`: add CNAME → `agreeable-mushroom-0e6f73a03.4.azurestaticapps.net`, then `hostname set` on `blaze-web-dev` (plain CNAME check is fine, nothing uses it yet).

## GitHub settings

| Where | Name | Kind | Value / purpose |
|---|---|---|---|
| Repo | `ANDROID_KEYSTORE_BASE64` | secret | `base64 -i blaze-release.jks` (keystore is kept outside the repo) |
| Repo | `ANDROID_KEYSTORE_PASSWORD` | secret | keystore password |
| Repo | `ANDROID_KEY_PASSWORD` | secret | only if different from the keystore password |
| Repo | `ANDROID_KEY_ALIAS` | **variable** | `blaze`. Not a secret on purpose: secret values are masked as `***` in logs, which would mask every "blaze". |
| Env `dev` | `AZURE_STATIC_WEB_APPS_API_TOKEN` | secret | deploy token of `blaze-web-dev` |
| Env `prod` | `AZURE_STATIC_WEB_APPS_API_TOKEN` | secret | deploy token of `blaze-web-prod` |

- Without the Android secrets, dev APKs are signed with the shared debug key (with a warning) and prod builds fail. Never commit a `.jks` file (`.gitignore` covers it).
- Env `prod` rules: required reviewers `albarp` and `davidemazzocchi` (either one; self-approval allowed); deployments only from tags matching `v*`. Env `dev`: no rules.
- Branch `next`: PRs only, 1 approving review required, and the PR author's own approval doesn't count. Admins can bypass. No required status checks (a red PR can be merged).
- Set or replace a deploy token without seeing it (Azure CLI logged in):
  ```sh
  az staticwebapp secrets list -n blaze-web-<env> -g blaze --query properties.apiKey -o tsv \
    | gh secret set AZURE_STATIC_WEB_APPS_API_TOKEN --env <env> -R extradati/blaze
  ```

## Release to prod

1. Check that the last "CI" run on `next` passed: `gh run list -R extradati/blaze -b next -L 1`.
2. `git switch next && git pull && git tag vX.Y.Z && git push origin vX.Y.Z`
3. CI publishes the "Blaze" APK on release `vX.Y.Z` right away (no approval).
4. The Web deploy job waits ("Waiting for review"). A `prod` reviewer approves in the run: **Review deployments** → `prod` → **Approve**. Then prod is live.
5. Raise `expo.version` in `apps/mobile/app.json` (by PR) to the next planned version, so dev builds read `<next>-next+<sha7>`. Prod ignores this field.

Released so far: `v1.0.0` (commit `9af7373`).

## Rolling back

- Web: within 14 days, re-run the **Web deploy** job of the older tag's CI run (needs approval again). Later: tag a new version from the wanted commit (`git tag vX.Y.Z <commit>`; any commit on `next` is allowed).
- Android: phones only install a higher `versionCode`, so an old APK can't replace a newer one. Release a new tag instead.

## Known quirks

- `git fetch` / `git pull` fails with `would clobber existing tag` for `dev` or `pr-<n>`: CI recreates these tags. Run `git fetch --tags --force`.
- A PR run still building when the PR is merged republishes `pr-<n>` after `pr-cleanup.yml` has removed it. Cancel that run, or delete the release afterwards: `gh release delete pr-<n> --cleanup-tag --yes`.
- Web deploy shown as "skipped" on PR runs is expected. GitHub only lists the Web deploy job once Web build has finished.
