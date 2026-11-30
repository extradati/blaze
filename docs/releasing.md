# Releasing

Everything runs in GitHub Actions (`.github/workflows/ci.yml`). Two environments: **dev** and **prod**.

| Trigger | Checks | Android | Web |
|---|---|---|---|
| Pull request to `next` | typecheck + e2e | "Blaze Dev" APK on pre-release `pr-<n>`, link posted on the PR | build only |
| Push / merge to `next` | typecheck + e2e | "Blaze Dev" APK on pre-release `dev` | deployed to dev |
| Tag `v1.2.3` on `next` | typecheck + e2e | "Blaze" APK on release `v1.2.3` | deployed to prod |

- **Dev and prod are separate apps** (`extradati.blaze.dev` "Blaze Dev" and `extradati.blaze` "Blaze"), so both fit on one phone. Set in `apps/mobile/app.config.js`; without `APP_VARIANT=production` you always get the dev app.
- **Versions:** PR `1.0.0-pr12+a1b2c3d`, next `1.0.0-next+a1b2c3d`, tag `1.2.3`. The Android build number is the CI run number.
- **APK files:** `blaze-pr-12-a1b2c3d.apk`, `blaze-next-a1b2c3d.apk`, `blaze-v1.2.3.apk`. `pr-<n>` and `dev` releases are replaced on each build; `pr-<n>` is removed when the PR closes.
- PRs from forks get no secrets, so they only run the checks.

## Release to prod

```sh
git switch next && git pull
git tag v1.2.3
git push origin v1.2.3
```
The tag must be on `next` and look like `v1.2.3`, or the build stops.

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

### Web server (DigitalOcean VM)
On the VM: `rsync` installed, a deploy user that owns one folder per environment, and the web server serving each folder on its domain with fallback to `index.html`. Don't cache `sw.js`.

In GitHub (Settings → Secrets and variables → Actions):
| Kind | Name | Value |
|---|---|---|
| Variable | `DEPLOY_HOST` | VM address. **Web deploys are skipped until this is set.** |
| Variable | `DEPLOY_USER` | deploy user on the VM |
| Secret | `DEPLOY_SSH_KEY` | private SSH key of the deploy user (make a new key just for this) |
| Secret | `DEPLOY_KNOWN_HOSTS` | output of `ssh-keyscan <VM address>` |

In Settings → Environments, create **dev** and **prod**, each with a variable `DEPLOY_PATH` (the folder on the VM). Optionally add yourself as required reviewer on **prod**.
