# Releasing (CI/CD)

Reference for people and agents. Everything builds and deploys in GitHub Actions; nothing is built or deployed from a laptop. Checks run on their own; builds and deploys are started by hand (one click). No EAS.

## Facts at a glance

- Repo `extradati/blaze` (public). Only long-lived branch: `next` (protected). Release = tag `vX.Y.Z` on `next`, made by release-please.
- App code: `apps/mobile` (Expo, web + Android). All build commands run there.
- Android: APK built with Gradle on `ubuntu-latest` (`expo prebuild` + `gradlew assembleRelease`, arm64-v8a only, ~12 min), signed with `apksigner`, published as a GitHub release.
- Web: `npm run build:web` (`expo export -p web`) → `apps/mobile/dist` → Azure Static Web Apps (one site per environment).
- Two variants, two apps on one phone (`apps/mobile/app.config.js`): `APP_VARIANT=production` → `extradati.blaze` "Blaze"; anything else → `extradati.blaze.dev` "Blaze Dev".
- PRs are squash-merged. The PR title becomes the commit on `next`, so it must be a conventional commit (`feat(map): ...`, `fix: ...`, `chore: ...`).

## Workflows

| File | Trigger | Does |
|---|---|---|
| `ci.yml` (CI) | every push, every branch | job `Typecheck and tests`: typecheck + e2e. Builds and deploys nothing. |
| `pr-title.yml` (PR title) | PR to `next` opened / edited / pushed | job `Conventional PR title` |
| `android.yml` (Android) | **manual** (`workflow_dispatch`) | APK + GitHub release, see below |
| `deploy-web.yml` (Web deploy) | **manual** (`workflow_dispatch`) | web build + deploy to `dev` or `prod` |
| `release-please.yml` (Release please) | push to `next` | keeps the release PR open; merging it tags `vX.Y.Z` |
| `pr-cleanup.yml` (PR cleanup) | PR closed or merged | deletes release + tag `pr-<n>` |

Start a manual workflow: **Actions** → workflow → **Run workflow** → pick the branch or tag. Or `gh workflow run android.yml --ref <branch-or-tag> -R extradati/blaze` (same for `deploy-web.yml`). Android and web are separate workflows: start either one, or both.

The ref you start on decides everything (`.github/scripts/build-info.sh`, job `Build info`):

| Ref | Variant | Version | APK (release) | Web environment |
|---|---|---|---|---|
| PR branch (needs an open PR to `next`) | Blaze Dev | `<base>-pr<n>+<sha7>` | `apk-<n>-<sha7>.apk` (pre-release `pr-<n>`, link commented on the PR) | `dev` |
| `next` | Blaze Dev | `<base>-next+<sha7>` | `apk-<sha7>.apk` (pre-release `dev`) | `dev` |
| tag `vX.Y.Z` | Blaze | `X.Y.Z` | `apk-vX.Y.Z.apk` (release `vX.Y.Z`) | `prod`, after approval |

- `Build info` stops the run unless `Typecheck and tests` passed on that exact commit (if it is still running, try again later). It also refuses tags that are not `vX.Y.Z` or not on `next`, and branches without an open PR.
- `<base>` = `expo.version` in `apps/mobile/app.json`, kept by release-please (= last released version).
- Android `versionCode` = `android.yml` run number + 100 (the old `ci.yml` used 1–99). Every APK is built by this one workflow, so it always goes up.
- `pr-<n>` and `dev` are rolling pre-releases: each build replaces the APK and the notes; the tag stays where it was made (the commit is in the APK name). Pre-release keeps `/releases/latest` on prod.
- `dev` is one shared site: the last deploy wins, from a PR branch or from `next`.
- `deploy-web.yml` builds and deploys in one job, inside the environment (so `prod` waits for approval before building). No token in the environment → the job fails.
- Concurrency: CI keeps one run per branch (a new push cancels the old run, except on `next`). Android: one run per ref, queued. Web deploy: one run per environment, queued.

## Day to day

1. Push a branch → CI runs. Open a PR to `next` with a conventional title.
2. Test it: run **Android** and/or **Web deploy** on the branch.
3. Merge needs: `Typecheck and tests` and `Conventional PR title` green + 1 approval.
4. After the merge CI runs on `next`. When it passes: run **Android** and/or **Web deploy** on `next`.
5. release-please updates the release PR (`chore: release X.Y.Z`): new version from the commits since the last release (`feat` → minor, `fix` → patch, `!` / `BREAKING CHANGE` → major), `CHANGELOG.md`, `apps/mobile/app.json` and `apps/mobile/package.json`.

## Hosting (Azure Static Web Apps)

| GitHub environment | Static Web App | Address | Deploys from |
|---|---|---|---|
| `dev` | `blaze-web-dev` | https://agreeable-mushroom-0e6f73a03.4.azurestaticapps.net | manual **Web deploy** on a PR branch or `next` |
| `prod` | `blaze-web-prod` | https://purple-forest-0d2481503.8.azurestaticapps.net | manual **Web deploy** on a `v*` tag, after approval |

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
| Repo | `RELEASE_APP_ID` | variable | App ID of the GitHub App `blaze-release` |
| Repo | `RELEASE_APP_PRIVATE_KEY` | secret | private key (`.pem`) of that App |
| Env `dev` | `AZURE_STATIC_WEB_APPS_API_TOKEN` | secret | deploy token of `blaze-web-dev` |
| Env `prod` | `AZURE_STATIC_WEB_APPS_API_TOKEN` | secret | deploy token of `blaze-web-prod` |

- Without the Android secrets, dev APKs are signed with the shared debug key (with a warning) and prod builds fail. Never commit a `.jks` file (`.gitignore` covers it).
- Env `prod` rules: required reviewers `albarp` and `davidemazzocchi` (either one; self-approval allowed); deployments only from tags matching `v*`. Env `dev`: no rules.
- Branch `next`: PRs only, 1 approving review required, and the PR author's own approval doesn't count. Required status checks: `Typecheck and tests`, `Conventional PR title`. Admins can bypass.
- Merges: squash only, commit title = PR title.
- GitHub App `blaze-release` (owner `extradati`, installed on this repo only; permissions Contents, Pull requests, Issues: read and write). release-please uses its token because GitHub starts no workflows for pushes and PRs made with `GITHUB_TOKEN`: the release PR would never get its checks.
- Set or replace a deploy token without seeing it (Azure CLI logged in):
  ```sh
  az staticwebapp secrets list -n blaze-web-<env> -g blaze --query properties.apiKey -o tsv \
    | gh secret set AZURE_STATIC_WEB_APPS_API_TOKEN --env <env> -R extradati/blaze
  ```

## Release to prod

1. Review the open release PR `chore: release X.Y.Z` (version + `CHANGELOG.md`). Approve and squash-merge it.
2. release-please tags `vX.Y.Z` on `next` and creates the GitHub release with the changelog.
3. Wait for CI on `next` to pass (`gh run list -R extradati/blaze -w CI -b next -L 1`).
4. Run **Android** on tag `vX.Y.Z` → "Blaze" `apk-vX.Y.Z.apk` added to release `vX.Y.Z` (no approval).
5. Run **Web deploy** on tag `vX.Y.Z` → waits ("Waiting for review"). A `prod` reviewer approves: **Review deployments** → `prod` → **Approve**. Then prod is live.

Released so far: `v1.0.0` (commit `9af7373`, before release-please; APK named `blaze-v1.0.0.apk`).

## Rolling back

- Web: run **Web deploy** on the older tag (needs approval again). Any `vX.Y.Z` tag can be deployed again at any time.
- Android: phones only install a higher `versionCode`, so an old APK can't replace a newer one. Run **Android** on the older tag again (new run = higher `versionCode`), or release a fix.

## Known quirks

- `git fetch` / `git pull` fails with `would clobber existing tag` for `dev` or `pr-<n>` (only tags moved by the old `ci.yml`): run `git fetch --tags --force` once.
- An **Android** run still going when its PR is merged republishes `pr-<n>` after `pr-cleanup.yml` has removed it. Delete it afterwards: `gh release delete pr-<n> --cleanup-tag --yes`.
- A commit that never ran CI (e.g. pushed with `[skip ci]`) can't be built or deployed: push again.
