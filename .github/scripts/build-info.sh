#!/usr/bin/env bash
# Decides what a manual build is, from the ref it was started on. Used by android.yml and
# deploy-web.yml. Writes the results to $GITHUB_OUTPUT. See docs/releasing.md.
#
#   tag vX.Y.Z (on next) -> prod build, version X.Y.Z,              APK apk-vX.Y.Z.apk on release vX.Y.Z
#   branch next          -> dev build,  version <base>-next+<sha7>, APK apk-<sha7>.apk on pre-release dev
#   other branch         -> dev build,  version <base>-pr<n>+<sha7>, APK apk-<n>-<sha7>.apk on pre-release pr-<n>
#                           (the branch needs an open PR)
#
# It also stops the build unless "Typecheck and tests" passed on this exact commit.
#
# Needs: GH_TOKEN, GH_REPO, GITHUB_REF_TYPE, GITHUB_REF_NAME, GITHUB_SHA, GITHUB_OUTPUT.
set -euo pipefail

CHECK_NAME="Typecheck and tests"
sha=$GITHUB_SHA
sha7=${sha::7}
base=$(node -p "require('./apps/mobile/app.json').expo.version")

fail() { echo "::error::$1"; exit 1; }

if [ "$GITHUB_REF_TYPE" = tag ]; then
  [[ "$GITHUB_REF_NAME" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "Release tags look like v1.2.3 (got $GITHUB_REF_NAME)."
  # "behind" or "identical": the tagged commit is part of next.
  on_next=$(gh api "repos/$GH_REPO/compare/next...$sha" -q .status)
  [[ "$on_next" =~ ^(behind|identical)$ ]] || fail "Tag $GITHUB_REF_NAME is not on branch next."
  kind=tag; variant=production; version=${GITHUB_REF_NAME#v}; pr=""
  release_tag=$GITHUB_REF_NAME; apk="apk-$GITHUB_REF_NAME.apk"; title="Blaze $GITHUB_REF_NAME"
elif [ "$GITHUB_REF_NAME" = next ]; then
  kind=next; variant=development; version="$base-next+$sha7"; pr=""
  release_tag=dev; apk="apk-$sha7.apk"; title="Dev build ($sha7)"
else
  pr=$(gh pr list --head "$GITHUB_REF_NAME" --base next --state open --json number -q '.[0].number // empty')
  [ -n "$pr" ] || fail "Branch $GITHUB_REF_NAME has no open PR to next. Open one first."
  kind="pr"; variant=development; version="$base-pr$pr+$sha7"
  release_tag="pr-$pr"; apk="apk-$pr-$sha7.apk"; title="PR #$pr test build ($sha7)"
fi

# Only build commits whose checks passed. The same commit can have several runs (e.g. the push
# to next and release-please's branch made at that commit), so one success is enough;
# otherwise report the newest run.
read -r status conclusion < <(gh api "repos/$GH_REPO/commits/$sha/check-runs?filter=all&per_page=100" \
  -q "[.check_runs[] | select(.name == \"$CHECK_NAME\")]
      | if length == 0 then \"none none\"
        elif any(.conclusion == \"success\") then \"completed success\"
        else max_by(.started_at) | \"\\(.status) \\(.conclusion // \"none\")\" end" \
  || echo "none none")
case "$status/$conclusion" in
  completed/success) ;;
  none/*) fail "\"$CHECK_NAME\" never ran on $sha7. Push the commit and wait for CI." ;;
  completed/*) fail "\"$CHECK_NAME\" did not pass on $sha7 ($conclusion)." ;;
  *) fail "\"$CHECK_NAME\" is still running on $sha7 ($status). Try again when it has passed." ;;
esac

{
  echo "kind=$kind"; echo "variant=$variant"; echo "version=$version"; echo "pr=$pr"
  echo "sha=$sha"; echo "release_tag=$release_tag"; echo "apk_name=$apk"; echo "release_title=$title"
} >> "$GITHUB_OUTPUT"
{
  echo "### $title"
  echo "variant \`$variant\`, version \`$version\`, commit \`$sha7\`"
} >> "$GITHUB_STEP_SUMMARY"
