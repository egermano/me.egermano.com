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
  local url="$API?page_size=100" next="" all="" page
  while true; do
    page=""
    for attempt in 1 2 3 4 5; do
      if page=$(curl -sfS -H "Authorization: Token $TOKEN" "$url" 2>&1); then break; fi
      echo "List attempt $attempt failed: $page — retrying in 30s" >&2
      page=""
      sleep 30
    done
    [[ -z "$page" ]] && { echo "List failed after retries" >&2; exit 1; }
    all+="$page"$'\n'
    # Follow pagination: the token may appear under different field names, and
    # may be a bare token or a full URL.
    next=$(echo "$page" | grep -oP '"(next_page|next_page_token|next)":
?\s*"?\K[a-zA-Z0-9?=&:/%._-]+' | grep -v '^null$\|^$' | head -1 || true)
    if [[ -z "$next" ]]; then break; fi
    if [[ "$next" == http* ]]; then
      url="$next"
    else
      url="$API?page_size=100&next_page=$next"
    fi
    echo "Fetching next listing page..." >&2
  done
  printf '%s' "$all"
}

# Extract object keys from a listing response. The API may name the field
# "key" or "object_key", and keys may or may not carry the deploy prefix.
extract_keys() {
  echo "$1" | grep -oP '"(key|object_key)":\s*"\K[^"]+'
}

echo "Bucket: $BUCKET  Prefix: $PREFIX"
raw=$(list_objects)
keys=$(extract_keys "$raw")
if [[ -z "$keys" ]]; then
  # Parsing failed: show the raw response so the shape can be diagnosed, and
  # try every key-like field in it.
  echo "WARNING: no object keys parsed from the listing response:" >&2
  echo "$raw" | head -c 2000 >&2
  echo >&2
  keys=$(echo "$raw" | grep -oP '"[a-z_]*key[a-z_]*":\s*"\K[^"]+' || true)
  if [[ -z "$keys" ]]; then
    echo "ERROR: could not extract any object keys; aborting." >&2
    exit 1
  fi
  echo "Recovered keys with a generic key-field pattern." >&2
fi

# Only objects of the current deploy prefix are relevant; abort if the full
# listing contains none (better a loud failure than silently rewriting
# objects of old deploys).
prefixed=$(echo "$keys" | grep "^$PREFIX" || true)
if [[ -z "$prefixed" ]]; then
  echo "ERROR: no key starts with prefix '$PREFIX' in the full listing." >&2
  echo "Refusing to rewrite objects of other deploys. Raw keys:" >&2
  echo "$keys" | head -30 >&2
  exit 1
fi
keys="$prefixed"

count=$(echo "$keys" | grep -c . || true)
echo "Found $count objects to fix"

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
