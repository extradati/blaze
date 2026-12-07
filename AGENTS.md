# Blaze

Trekking map app: Expo (web + Android) in `apps/mobile` (its own rules: `apps/mobile/AGENTS.md`).
Architecture: `docs/architecture.md`. CI/CD: `docs/releasing.md`.

## Git and PRs

- Branch from `next`; never push to `next`. One PR = one change: it is squash-merged into one
  commit and one changelog line.
- PR title = conventional commit, written for the changelog reader:
  `feat` / `fix` / `perf` only for changes users notice (they make a release);
  `refactor`, `test`, `docs`, `chore`, `ci` (pipeline) otherwise. `!` only for breaking changes.
  Branch commits are free-form (the squash drops them).
- Never edit `CHANGELOG.md`, `.release-please-manifest.json` or the `version` fields in
  `apps/mobile/app.json` / `apps/mobile/package.json`: release-please owns them.

## Builds and deploys

- Never build an APK or deploy the web from a laptop for others to use. Never use EAS.
- APK or dev web for a PR: `gh workflow run android.yml --ref <branch>` (or `deploy-web.yml`),
  only when asked, after CI passed on the branch. Never run them on a `v*` tag: prod is the
  maintainers' call.

## Validation

Run in `apps/mobile`; all must pass before opening or updating a PR:

- `npm run typecheck`
- `npm run test:e2e`
- `npm run build:web`
