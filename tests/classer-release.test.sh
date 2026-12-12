#!/usr/bin/env bash
set -euo pipefail

selector="$(cd "$(dirname "$0")/.." && pwd)/scripts/select-classer-release.sh"
fixture="$(mktemp -d)"
trap 'rm -rf -- "$fixture"' EXIT
cd "$fixture"
git init --quiet
git -c user.name=Fixture -c user.email=fixture@example.com commit --quiet --allow-empty -m demo
export APPROVED_COMMIT
APPROVED_COMMIT="$(git rev-parse HEAD)"
git -c user.name=Fixture -c user.email=fixture@example.com commit --quiet --allow-empty -m main
export GITHUB_SHA GITHUB_REPOSITORY=fixture/classer
GITHUB_SHA="$(git rev-parse HEAD)"

mkdir bin
cat > bin/gh <<'GH'
#!/usr/bin/env bash
set -euo pipefail
case "$*" in
  *'deployments -f environment=classer-staging -f sha='*) printf '31\n' ;;
  *'/deployments/31/statuses '*) printf '%s\n' "$STAGING_STATE" ;;
  *) exit 1 ;;
esac
GH
chmod +x bin/gh
export PATH="$fixture/bin:$PATH"

if APPROVED_COMMIT=invalid bash "$selector"; then exit 1; fi
if STAGING_STATE=failure bash "$selector"; then exit 1; fi
if STAGING_STATE=inactive bash "$selector"; then exit 1; fi
test "$(git rev-parse HEAD)" = "$GITHUB_SHA"
STAGING_STATE=success bash "$selector"
test "$(git rev-parse HEAD)" = "$APPROVED_COMMIT"
