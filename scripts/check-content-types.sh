#!/usr/bin/env bash
# Purges the edge cache and checks that the live site is served with the right
# Content-Type, retrying while the deploy propagates.
#
# Usage: ./scripts/check-content-types.sh [base-url]
# Env:   PURGE=0 skips the purge; ATTEMPTS and INTERVAL (seconds) set the retries.
set -uo pipefail

BASE=${1:-https://me.egermano.com}
HOST=${BASE#*://}
ATTEMPTS=${ATTEMPTS:-10}
INTERVAL=${INTERVAL:-30}
BUILT_HTML=.edge/storage/index.html

check() { # $1 = path, $2 = expected type
  local got
  got=$(curl -s -m 20 -o /dev/null -w '%{http_code} %{content_type}' "$BASE$1")
  if [[ "$got" == "200 $2" || "$got" == "200 $2;"* ]]; then
    echo "OK   $1 -> $got"
  else
    echo "FAIL $1 -> $got (expected 200 $2)"
    return 1
  fi
}

# Without this, the check could pass on the previous release while the new one
# is still propagating. The ETag does not help: unchanged content keeps it.
check_release() {
  local built live
  built=$(stat -c %Y "$BUILT_HTML")
  live=$(curl -s -m 20 -o /dev/null -D - "$BASE/" | tr -d '\r' | sed -n 's/^last-modified: *//Ip')
  if [[ -n "$live" ]] && (($(date -d "$live" +%s) >= built)); then return 0; fi
  echo "FAIL / is not the release just built (last-modified: ${live:-none})"
  return 1
}

check_all() {
  local html css img failed=0
  html=$(curl -s -m 20 "$BASE/" | tr -d '\0')
  css=$(grep -oE '/_astro/[^" ]+\.css' <<<"$html" | head -1)
  img=$(grep -oE '/_astro/[^" ]+\.webp' <<<"$html" | head -1)
  if [[ "${CI:-}" == true ]]; then check_release || failed=1; fi
  check / text/html || failed=1
  check "${css:-/css-not-found-in-html}" text/css || failed=1
  check "${img:-/image-not-found-in-html}" image/webp || failed=1
  check /favicon.ico image/x-icon || failed=1
  check /favicon.svg image/svg+xml || failed=1
  return $failed
}

for ((i = 1; i <= ATTEMPTS; i++)); do
  echo "Attempt $i/$ATTEMPTS"
  if [[ "${PURGE:-1}" == 1 ]]; then
    azion purge --wildcard "$HOST/*" -y || echo "Purge failed, checking anyway"
    sleep 5
  fi
  check_all && exit 0
  ((i < ATTEMPTS)) && sleep "$INTERVAL"
done

echo "Content-Type still wrong after $ATTEMPTS attempts" >&2
exit 1
