# Releasing

Everything runs in GitHub Actions (`.github/workflows/ci.yml`). Two environments: **dev** and **prod**.

| Trigger | Checks | Android | Web |
|---|---|---|---|
| Pull request to `next` | typecheck + e2e | "Blaze Dev" APK on pre-release `pr-<n>`, link posted on the PR | build only |
| Push / merge to `next` | typecheck + e2e | "Blaze Dev" APK on pre-release `dev` | deployed to Azure dev |
| Tag `v1.2.3` on `next` | typecheck + e2e | "Blaze" APK on release `v1.2.3` | deployed to Azure prod |

- **Dev and prod are separate apps** (`extradati.blaze.dev` "Blaze Dev" and `extradati.blaze` "Blaze"), so both fit on one phone. Set in `apps/mobile/app.config.js`; without `APP_VARIANT=production` you always get the dev app.
- **Versions:** PR `1.0.0-pr12+a1b2c3d`, next `1.0.0-next+a1b2c3d`, tag `1.2.3`. The Android build number is the CI run number.
- **APK files:** `blaze-pr-12-a1b2c3d.apk`, `blaze-next-a1b2c3d.apk`, `blaze-v1.2.3.apk`. `pr-<n>` and `dev` releases are replaced on each build; `pr-<n>` is removed when the PR closes.
- PRs from forks get no secrets, so they only run the checks.

## Release to prod

1. Make sure `next` is green: the last "CI" run on `next` passed and the dev web and "Blaze Dev" APK look right.
2. Tag and push:
   ```sh
   git switch next && git pull
   git tag v1.2.3
   git push origin v1.2.3
   ```
   The tag must be on `next` and look like `v1.2.3`, or the build stops. The version shown in the app comes from the tag.
3. CI runs the checks, then publishes the "Blaze" APK on GitHub release `v1.2.3` (with notes made from the merged PRs). The APK does not wait for approval.
4. The **Web deploy** job stops at "Waiting for review". One of the `prod` reviewers opens the run, clicks **Review deployments**, ticks `prod` and approves. Then it goes live on prod.
5. After the release, raise `expo.version` in `apps/mobile/app.json` (by PR) to the next planned version, e.g. `1.2.4` or `1.3.0`. Dev and PR builds use it as the start of their version (`1.3.0-next+a1b2c3d`); prod ignores it.

### Rolling back
- **Web:** within 14 days (how long web builds are kept), open the CI run of the older tag and re-run its **Web deploy** job; it needs approval again. After that, tag a new version from the commit you want (any commit on `next` works, e.g. `git tag v1.2.5 <commit>`).
- **Android:** phones only install a higher build number, so an older APK can't replace a newer one. Release a new tag with the fix (or from the older commit, as above).

### Rolling tags on your machine
CI deletes and recreates the `dev` and `pr-<n>` tags on every build, so `git fetch` may print `would clobber existing tag`. It is harmless; to update them run `git fetch --tags --force`.

## One-time setup

### Android signing (repository secrets, and one variable)
| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | `base64 -i ~/blaze-signing/blaze-release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | `blaze` (a **variable**, not a secret: secret values are hidden as `***` in logs, which would hide every "blaze") |
| `ANDROID_KEY_PASSWORD` | only if different from the keystore password |

Until these exist, dev APKs are signed with the shared Expo debug key (installable, but they can't update into properly signed builds later: uninstall "Blaze Dev" once). Prod builds fail without them.
Never commit the `.jks` file (it's in `.gitignore`). Backups: password manager + one other place, not next to the password.

### Web hosting (Azure Static Web Apps)
Two free Static Web Apps in resource group `blaze` (West Europe):

| Environment | Static Web App | Address |
|---|---|---|
| dev | `blaze-web-dev` | https://agreeable-mushroom-0e6f73a03.4.azurestaticapps.net |
| prod | `blaze-web-prod` | https://purple-forest-0d2481503.8.azurestaticapps.net |

The site settings (fallback to `index.html`, no cache on `sw.js` and `index.html`) are in `apps/mobile/public/staticwebapp.config.json`, which ships inside the build.

In GitHub, Settings → Environments, **dev** and **prod** each have a secret `AZURE_STATIC_WEB_APPS_API_TOKEN`: the deploy token of that environment's Static Web App. **Web deploys are skipped until the token exists.** To set or replace it (needs the Azure CLI, logged in):
```sh
az staticwebapp secrets list -n blaze-web-<env> -g blaze --query properties.apiKey -o tsv \
  | gh secret set AZURE_STATIC_WEB_APPS_API_TOKEN --env <env> -R extradati/blaze
```

Rules on **prod** (Settings → Environments → prod):
- **Required reviewers:** `albarp` and `davidemazzocchi`. Either one approves; you may approve your own tag.
- **Deployment branches and tags:** only tags matching `v*`. Nothing else can use the prod token, even a changed workflow in a PR.

**dev** has no rules: every merge to `next` deploys on its own.
