#!/usr/bin/env bash
set -euo pipefail

if [[ ! "${APPROVED_COMMIT:-}" =~ ^[0-9a-f]{40}$ ]]; then
  echo 'Enter the full SHA of the commit approved on the demo Worker.' >&2
  exit 64
fi

if ! git merge-base --is-ancestor "$APPROVED_COMMIT" "$GITHUB_SHA"; then
  echo 'The approved commit must already be included in main.' >&2
  exit 65
fi

# Require a successful deployment of this exact commit in the staging environment.
deployments="$(gh api --method GET "repos/$GITHUB_REPOSITORY/deployments" \
  -f environment=classer-staging -f sha="$APPROVED_COMMIT" --jq '.[].id')"
while IFS= read -r id; do
  [[ -n "$id" ]] || continue
  state="$(gh api "repos/$GITHUB_REPOSITORY/deployments/$id/statuses" --jq '.[0].state // ""')"
  if [[ "$state" == 'success' ]]; then
    git checkout --detach "$APPROVED_COMMIT"
    exit 0
  fi
done <<< "$deployments"

echo 'The selected commit has no active successful deployment in classer-staging.' >&2
exit 66
