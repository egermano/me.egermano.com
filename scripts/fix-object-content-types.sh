#!/usr/bin/env bash
#
# Re-uploads every object of the current deploy prefix with an explicit
# Content-Type header.
#
# Why: Azion Object Storage stores the Content-Type sent on the upload
# request. Uploads that carry none (as the Azion CLI deploy does) get a type
# inferred from the key extension, and only .txt, .json and .png are
# inferred — everything else is stored as application/octet-stream, which
# makes browsers download HTML pages instead of rendering them.
#
# A POST to an existing key replaces the object and answers 201, so this
# script is safe to re-run.
#
# Usage:
#   ./scripts/fix-object-content-types.sh "<personal-token>" [bucket] [prefix]
#
# The bucket and prefix default to the values in azion/azion.json.

set -euo pipefail

TOKEN=${1:?Usage: $0 "<personal-token>" [bucket] [prefix]}
BUCKET=${2:-}
PREFIX=${3:-}

if [[ -z "$BUCKET" || -z "$PREFIX" ]]; then
  meta=$(cat azion/azion.json)
  BUCKET=${BUCKET:-$(echo "$meta" | sed -n 's/.*"bucket": *"\([^"]*\)".*/\1/p')}
  PREFIX=${PREFIX:-$(echo "$meta" | sed -n 's/.*"prefix": *"\([^"]*\)".*/\1/p')}
fi

API="https://api.azion.com/v4/workspace/storage/buckets/$BUCKET/objects"

# Extensions without a mapping keep application/octet-stream.
content_type_for() {
  case "$key" in
    *.html|*.htm) echo text/html ;;
    *.js|*.mjs)   echo text/javascript ;;
    *.css)        echo text/css ;;
    *.json)       echo application/json ;;
    *.map)        echo application/json ;;
    *.svg)        echo image/svg+xml ;;
    *.xml)        echo application/xml ;;
    *.rss|*.rdf)  echo application/rss+xml ;;
    *.webmanifest) echo application/manifest+json ;;
    *.txt)        echo text/plain ;;
    *.png)        echo image/png ;;
    *.jpg|*.jpeg) echo image/jpeg ;;
    *.gif)        echo image/gif ;;
    *.webp)       echo image/webp ;;
    *.avif)       echo image/avif ;;
    *.ico)        echo image/x-icon ;;
    *.woff2)      echo font/woff2 ;;
    *.woff)       echo font/woff ;;
    *.ttf)        echo font/ttf ;;
    *.pdf)        echo application/pdf ;;
    *)            echo application/octet-stream ;;
  esac
}

list_objects() {
  local url="$API?page_size=100" next="$PREFIX/" all="" page
  while true; do
    page=""
    for attempt in 1 2 3 4 5; do
      if page=$(curl -sfS -H "Authorization: Token $TOKEN" "$url" 2>&1); then break; fi
      echo "List attempt $attempt failed: $page — retrying in 30s" >&2
      page=""
      sleep 30
    done
    [[ -z "$page" ]] && { echo "List failed after retries" >&2; exit 1; }
    all+="$page"
    next=$(echo "$page" | grep -oP '"next_page":\s*"\K[^"]+' || true)
    if [[ -z "$next" ]]; then break; fi
    url="$API?page_size=100&next_page=$next"
  done
  echo "$all" | grep -oP '"key":\s*"\K[^"]+' | grep "^$PREFIX"
}

echo "Bucket: $BUCKET  Prefix: $PREFIX"
keys=$(list_objects)
count=$(echo "$keys" | grep -c . || true)
echo "Found $count objects under prefix"

failed=0
while IFS= read -r key; do
  [[ -z "$key" ]] && continue
  type=$(content_type_for "$key")
  file=$(mktemp)
  curl -sfS -H "Authorization: Token $TOKEN" "$API/$key" -o "$file" || { echo "GET failed: $key" >&2; failed=1; rm -f "$file"; continue; }
  code=$(curl -s -o /dev/null -w "%{http_code}" -X POST \
    -H "Authorization: Token $TOKEN" \
    -H "Content-Type: $type" \
    --data-binary "@$file" \
    "$API/$key")
  rm -f "$file"
  if [[ "$code" == 201 || "$code" == 200 ]]; then
    echo "OK   $key -> $type"
  else
    echo "FAIL $key ($code)" >&2
    failed=1
  fi
done <<< "$keys"

exit $failed
