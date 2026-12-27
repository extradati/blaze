# Releasing (CI/CD)

Reference for people and agents. Everything builds and deploys in GitHub Actions; nothing is built or deployed from a laptop. Checks run on their own; builds and deploys are started by hand (one click). No EAS.

## Facts at a glance

- Repo `extradati/blaze` (public). Only long-lived branch: `next` (protected). Release = tag `vX.Y.Z` on `next`, made by release-please.
- App code: `apps/mobile` (Expo, web + Android). All build commands run there.
- Android: APK built with Gradle on `ubuntu-latest` (`expo prebuild` + `gradlew assembleRelease`, arm64-v8a only, ~12 min), signed with `apksigner`, published as a GitHub release. On `v*` tags also an AAB (`gradlew bundleRelease`) for the Play Store, signed with the same key.
- Web: `npm run build:web` (`expo export -p web`) → `apps/mobile/dist` → Azure Static Web Apps (one site per environment).
- Two variants, two apps on one phone (`apps/mobile/app.config.js`): `APP_VARIANT=production` → `extradati.blaze` "Blaze"; anything else → `extradati.blaze.dev` "Blaze Dev".
- PRs are squash-merged. The PR title becomes the commit on `next`, so it must be a conventional commit (`feat(map): ...`, `fix: ...`, `chore: ...`).

## Workflows

| File | Trigger | Does |
|---|---|---|
| `ci.yml` (CI) | every push, every branch | job `Typecheck and tests`: typecheck + e2e. Builds and deploys nothing. |
| `pr-title.yml` (PR title) | PR to `next` opened / edited / pushed | job `Conventional PR title` |
| `android.yml` (Android) | **manual** (`workflow_dispatch`) | APK (+ AAB on tags) + GitHub release, see below |
| `deploy-web.yml` (Web deploy) | **manual** (`workflow_dispatch`) | web build + deploy to `dev` or `prod` |
| `release-please.yml` (Release please) | push to `next` | keeps the release PR open; merging it tags `vX.Y.Z` |
| `pr-cleanup.yml` (PR cleanup) | PR closed or merged | deletes release + tag `pr-<n>` |

Start a manual workflow: **Actions** → workflow → **Run workflow** → pick the branch or tag. Or `gh workflow run android.yml --ref <branch-or-tag> -R extradati/blaze` (same for `deploy-web.yml`). Android and web are separate workflows: start either one, or both.

The ref you start on decides everything (`.github/scripts/build-info.sh`, job `Build info`):

| Ref | Variant | Version | APK (release) | Web environment |
|---|---|---|---|---|
| PR branch (needs an open PR to `next`) | Blaze Dev | `<base>-pr<n>+<sha7>` | `apk-<n>-<sha7>.apk` (pre-release `pr-<n>`, link commented on the PR) | `dev` |
| `next` | Blaze Dev | `<base>-next+<sha7>` | `apk-<sha7>.apk` (pre-release `dev`) | `dev` |
| tag `vX.Y.Z` | Blaze | `X.Y.Z` | `apk-vX.Y.Z.apk` (release `vX.Y.Z`) | `prod` |

- `Build info` stops the run unless `Typecheck and tests` passed on that exact commit (if it is still running, try again later). It also refuses tags that are not `vX.Y.Z` or not on `next`, and branches without an open PR.
- `<base>` = `expo.version` in `apps/mobile/app.json`, kept by release-please (= last released version).
- Android `versionCode` = `android.yml` run number + 100 (the old `ci.yml` used 1–99). Every APK is built by this one workflow, so it always goes up.
- PR runs: on GitHub's **Run workflow** you pick the PR's **branch** (there is no PR picker).
- `pr-<n>` and `dev` are rolling pre-releases: each build replaces the APK and the notes; the tag stays where it was made (the commit is in the APK name). Pre-release keeps `/releases/latest` on prod.
- `dev` is one shared site: the last deploy wins, from a PR branch or from `next`.
- `deploy-web.yml` builds and deploys in one job, inside the environment. No approval step: the release PR merge is the prod decision. No token in the environment → the job fails.
- Concurrency: CI keeps one run per branch (a new push cancels the old run, except on `next`). Android: one run per ref, queued. Web deploy: one run per environment, queued.

## Day to day

1. **Branch:** create a branch, commit, push. CI (`Typecheck and tests`) runs on every push, with or without a PR.
2. **PR:** open a PR to `next`. Its title must be a conventional commit (`Conventional PR title`); commits on the branch can be anything (squash drops them).
3. **Test the PR (optional):** once CI passed on the latest commit, run **Android** and/or **Web deploy** on the PR's branch → `apk-<n>-<sha7>.apk` (link on the PR) / `dev` site.
4. **Merge:** needs `Typecheck and tests` + `Conventional PR title` green and 1 approval (not the author's). Squash merge only: the PR title becomes the commit on `next`.
5. **After the merge:** CI runs on `next`. release-please opens or updates the release PR `chore: release X.Y.Z`, but only for commits that change the version (see below).
6. **Test next (optional):** once CI passed on `next`, run **Android** and/or **Web deploy** on `next` → `apk-<sha7>.apk` / `dev` site.
7. **Prod:** see [Release to prod](#release-to-prod).

### Conventional PR titles

Format `type(scope): summary`, scope optional. The title is the line that appears in `CHANGELOG.md`.

| Type | Version | In changelog |
|---|---|---|
| `feat` | minor (1.0.0 → 1.1.0) | yes |
| `fix`, `perf` | patch (1.0.0 → 1.0.1) | yes |
| `feat!`, `fix!` (any `!`) | major (1.0.0 → 2.0.0) | yes |
| `ci`, `docs`, `chore`, `refactor`, `test`, `build`, `style` | none | no |

CI/CD changes are `ci: ...`, never `fix(ci): ...` (that would make a patch release with nothing in the app).

## Hosting (Azure Static Web Apps)

| GitHub environment | Static Web App | Address | Deploys from |
|---|---|---|---|
| `dev` | `blaze-web-dev` | https://dev.blaze.extradati.eu (also https://agreeable-mushroom-0e6f73a03.4.azurestaticapps.net) | manual **Web deploy** on a PR branch or `next` |
| `prod` | `blaze-web-prod` | https://blaze.extradati.eu (also https://purple-forest-0d2481503.8.azurestaticapps.net) | manual **Web deploy** on a `v*` tag |

- Both: plan **Free**, resource group `blaze`, region West Europe, created with the Azure CLI. Not linked to the repo in Azure: GitHub pushes the build with the deploy token.
- Site settings: `apps/mobile/public/staticwebapp.config.json`, copied into `dist/` by the build. Every unknown path → `/index.html`, except `/_expo/*`, `/assets/*` and files with an extension (those 404). `no-cache` on `/sw.js` and `/index.html`; one year `immutable` on `/_expo/*` (hashed names). Azure gives fallback pages `max-age=30` (route headers don't apply after a rewrite); harmless.
- The service worker (`apps/mobile/public/sw.js`) gives offline support in the web build, so `sw.js` must never be cached.
- Custom domain (set up 2026-12-08):
  - Domain `extradati.eu` is registered at Aruba; its nameservers point to Cloudflare (free plan), so **all DNS records are edited in Cloudflare**, not at Aruba.
  - Records: CNAME `blaze` → `purple-forest-0d2481503.8.azurestaticapps.net`, CNAME `dev.blaze` → `agreeable-mushroom-0e6f73a03.4.azurestaticapps.net`. Both **DNS only (grey cloud)**: with the Cloudflare proxy on, Azure can't check the domain or renew the certificate.
  - HTTPS certificates are issued and renewed by Azure for free; nothing to do.
  - The MX and TXT records in Cloudflare belong to Cloudflare Email Routing (mail to `@extradati.eu` is forwarded to a mailbox). Don't change them.
  - Add another subdomain: in Cloudflare add a CNAME (DNS only) to the site's `*.azurestaticapps.net` address, then `az staticwebapp hostname set -n blaze-web-<env> -g blaze --hostname <name>.extradati.eu`; it checks the CNAME and waits until Ready. The certificate follows within a few minutes. The bare domain `extradati.eu` would need `--validation-method dns-txt-token` and a TXT record `_dnsauth` with the token instead.
  - Remove one: `az staticwebapp hostname delete -n blaze-web-<env> -g blaze --hostname <name>.extradati.eu`, then delete the CNAME.

## GitHub settings

| Where | Name | Kind | Value / purpose |
|---|---|---|---|
| Repo | `ANDROID_KEYSTORE_BASE64` | secret | `base64 -i blaze-release.jks` (keystore is kept outside the repo) |
| Repo | `ANDROID_KEYSTORE_PASSWORD` | secret | keystore password |
| Repo | `ANDROID_KEY_PASSWORD` | secret | only if different from the keystore password |
| Repo | `ANDROID_KEY_ALIAS` | **variable** | `blaze`. Not a secret on purpose: secret values are masked as `***` in logs, which would mask every "blaze". |
| Repo | `RELEASE_APP_ID` | variable | App ID of the GitHub App `blaze-release` |
| Repo | `RELEASE_APP_PRIVATE_KEY` | secret | private key (`.pem`) of that App |
| Repo | `PLAY_SERVICE_ACCOUNT_JSON` | secret | JSON key of service account `github-play-upload@blaze-play-519016.iam.gserviceaccount.com` (Google Cloud project `blaze-play`, Play Developer API on). In Play Console it may view Blaze and release to testing tracks. |
| Repo | `PLAY_TRACK` | variable, optional | Play track for tag builds. Default `blaze initial track`. |
| Repo | `PLAY_LANGUAGE` | variable, optional | language of the release notes, the listing's default language. Default `en-US`. |
| Env `dev` | `AZURE_STATIC_WEB_APPS_API_TOKEN` | secret | deploy token of `blaze-web-dev` |
| Env `prod` | `AZURE_STATIC_WEB_APPS_API_TOKEN` | secret | deploy token of `blaze-web-prod` |

- Without the Android secrets, dev APKs are signed with the shared debug key (with a warning) and prod builds fail. Never commit a `.jks` file (`.gitignore` covers it).
- Env `prod` rules: deployments only from tags matching `v*`; no reviewers. Env `dev`: no rules.
- Branch `next`: PRs only, 1 approving review required, and the PR author's own approval doesn't count. Required status checks: `Typecheck and tests`, `Conventional PR title`. Admins can bypass.
- Merges: squash only, commit title = PR title, body = PR body. Merged branches are deleted automatically (`delete_branch_on_merge`).
- GitHub App `blaze-release` (owner `extradati`, installed on this repo only; permissions Contents, Pull requests, Issues: read and write). release-please uses its token because GitHub starts no workflows for pushes and PRs made with `GITHUB_TOKEN`: the release PR would never get its checks.
- Set or replace a deploy token without seeing it (Azure CLI logged in):
  ```sh
  az staticwebapp secrets list -n blaze-web-<env> -g blaze --query properties.apiKey -o tsv \
    | gh secret set AZURE_STATIC_WEB_APPS_API_TOKEN --env <env> -R extradati/blaze
  ```

## Release to prod

1. Review the open release PR `chore: release X.Y.Z` (version + `CHANGELOG.md`). It collects every version-changing merge since the last release. Approve and **squash-merge** it (approving alone does nothing).
2. release-please tags `vX.Y.Z` on `next` and creates the GitHub release with the changelog.
3. Wait for CI on `next` to pass (`gh run list -R extradati/blaze -w CI -b next -L 1`).
4. Run **Android** and/or **Web deploy** on the **tag `vX.Y.Z`** (not on `next`: that gives a dev build).
   - Android → "Blaze" `apk-vX.Y.Z.apk` and `aab-vX.Y.Z.aab` added to release `vX.Y.Z`. The `.aab` is for the Play Store: upload it in Play Console (signed with the same key, Play's upload key).
   - Web deploy → `prod` site, live when the run ends.

Releases: `gh release list -R extradati/blaze`. `v1.0.0` (commit `9af7373`) was tagged by hand before release-please; its APK is named `blaze-v1.0.0.apk`. `v1.0.1` is the first made by release-please.

## Play Store

- App `extradati.blaze` "Blaze" in Play Console, **personal** developer account. Play App Signing is on: Google holds the app signing key; our keystore (`ANDROID_*` secrets) is only the **upload key** (if lost, it can be reset in Play Console).
- Only prod builds go to Play: the `aab-vX.Y.Z.aab` of a `v*` tag. Its `versionCode` (run number + 100) must be higher than any build already uploaded.
- Track: closed testing **"blaze initial track"** (the empty "Alpha" track is unused). Testers: email list "Testers"; only accounts on the list can join, through the opt-in link in the track's Testers tab.
- Production access (personal accounts): at least 12 testers opted in for the last 14 days in a row, then apply in Play Console.
- Privacy policy: https://blaze.extradati.eu/privacy.html (`apps/mobile/public/privacy.html`). Update it when the app starts using new data or services.
- Store listing: `store/listing.md`, `store/feature-graphic.png`, `store/icon-512.png`. `node store/render.cjs` (from the repo root) redraws them and the app icons in `apps/mobile/assets`; the feature graphic's source is `store/feature.html`.

Ship a version to Play:

1. Release to prod as below; run **Android** on the tag. Its last step uploads the AAB to the closed track (`PLAY_TRACK`), with this version's `CHANGELOG.md` entries as release notes, and sends it for review.
2. Once Google approves (Publishing overview), press **Publish**: managed publishing is on, so nothing reaches testers before that.
3. If **Upload to Play** failed, the GitHub release still has the AAB: rerun the failed job, or upload it by hand (Closed testing → blaze initial track → **Create new release** → **Next** → **Save**, then **Send changes for review**).

## Rolling back

- Web: run **Web deploy** on the older tag. Any `vX.Y.Z` tag can be deployed again at any time.
- Android: phones only install a higher `versionCode`, so an old APK can't replace a newer one. Run **Android** on the older tag again (new run = higher `versionCode`), or release a fix. Same on Play: upload that new AAB.

## Known quirks

- `git fetch` / `git pull` fails with `would clobber existing tag` for `dev` or `pr-<n>` (only tags moved by the old `ci.yml`): run `git fetch --tags --force` once.
- An **Android** run still going when its PR is merged republishes `pr-<n>` after `pr-cleanup.yml` has removed it. Delete it afterwards: `gh release delete pr-<n> --cleanup-tag --yes`.
- **Android** and **Web deploy** at first show only `Build info` (~15 s). The second job (`Android build` / `Web deploy`) appears on the run page only after `Build info` has finished: nothing is waiting.
- Each time release-please updates its PR, one **CI** run on its branch shows as **cancelled** (grey). release-please first pushes the branch at the merge commit, then the release commit a few seconds later; CI keeps one run per branch, so the first run is cancelled. Nothing to do: the run on the release commit is the one that counts, and the merge commit already passed CI on `next`.
- A commit that never ran CI (e.g. pushed with `[skip ci]`) can't be built or deployed: push again.
