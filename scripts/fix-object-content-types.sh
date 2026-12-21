#!/usr/bin/env bash
#
# Ensures every object of the current deploy prefix is stored with a correct
# Content-Type in Azion Object Storage.
#
# Why: the Azion CLI uploads objects without a Content-Type header, so Object
# Storage infers the type from the key extension — only .txt, .json and .png
# are inferred; everything else (including .html, .js, .css) is stored as
# application/octet-stream, which makes browsers download pages instead of
# rendering them.
#
# Preferred mode: the build output folder (azion build produces .edge/assets)
# exists, so every file is uploaded directly under the deploy prefix with an
# explicit Content-Type — no listing needed. A POST to an existing key
# replaces the object and answers 201, so this is safe to re-run.
#
# Fallback mode: lists the bucket, following pagination, and re-uploads the
# objects of the current prefix.
#
# Usage:
#   ./scripts/fix-object-content-types.sh "<personal-token>" [bucket] [prefix] [source-dir]

set -euo pipefail

TOKEN=${1:?Usage: $0 "<personal-token>" [bucket] [prefix] [source-dir]}
BUCKET=${2:-}
PREFIX=${3:-}
SOURCE=${4:-}

if [[ -z "$BUCKET" || -z "$PREFIX" ]]; then
  meta=$(cat azion/azion.json)
  BUCKET=${BUCKET:-$(echo "$meta" | sed -n 's/.*"bucket": *"\([^"]*\)".*/\1/p')}
  PREFIX=${PREFIX:-$(echo "$meta" | sed -n 's/.*"prefix": *"\([^"]*\)".*/\1/p')}
fi

API="https://api.azion.com/v4/workspace/storage/buckets/$BUCKET/objects"

# Extensions without a mapping keep application/octet-stream.
content_type_for() {
  case "$1" in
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

upload_file() { # $1 = key, $2 = local file
  local key=$1 file=$2 type code
  type=$(content_type_for "$key")
  code=$(curl -s -o /dev/null -w "%{http_code}" -X POST \
    -H "Authorization: Token $TOKEN" \
    -H "Content-Type: $type" \
    --data-binary "@$file" \
    "$API/$key")
  if [[ "$code" == 201 || "$code" == 200 ]]; then
    echo "OK   $key -> $type"
  else
    echo "FAIL $key ($code)" >&2
    return 1
  fi
}

# ---- Upload mode: push the freshly built files under the deploy prefix ----
run_upload_mode() {
  echo "Source dir: $SOURCE — uploading every file under prefix $PREFIX"
  local failed=0 file key
  while IFS= read -r file; do
    key="$PREFIX/$(realpath --relative-to="$SOURCE" "$file")"
    upload_file "$key" "$file" || failed=1
  done < <(cd "$SOURCE" && find . -type f | sort | sed 's|^\./||' | while IFS= read -r rel; do printf '%s/%s\n' "$SOURCE" "$rel"; done)
  return $failed
}

# ---- Listing mode: fetch the bucket listing and rewrite current objects ----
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
    all+="$page"
    # Follow pagination: the token may sit under different field names and may
    # be a bare token or a full URL.
    next=$(echo "$page" | grep -oP '"(next_page|next_page_token|next)":\s*"\K[^"]+' | grep -v '^null$' | head -1 || true)
    if [[ -z "$next" ]]; then break; fi
    if [[ "$next" == http* ]]; then url="$next"; else url="$API?page_size=100&next_page=$next"; fi
    echo "Fetching next listing page..." >&2
  done
  printf '%s' "$all"
}

extract_keys() {
  echo "$1" | grep -oP '"(key|object_key)":\s*"\K[^"]+'
}

run_listing_mode() {
  echo "No build output folder found — using bucket listing"
  local raw keys prefixed failed=0 key type file code
  raw=$(list_objects)
  keys=$(extract_keys "$raw")
  if [[ -z "$keys" ]]; then
    echo "WARNING: no object keys parsed from the listing response:" >&2
    echo "$raw" | head -c 2000 >&2
    keys=$(echo "$raw" | grep -oP '"[a-z_]*key[a-z_]*":\s*"\K[^"]+' || true)
    [[ -z "$keys" ]] && { echo "ERROR: could not extract any object keys; aborting." >&2; exit 1; }
  fi

  prefixed=$(echo "$keys" | grep "^$PREFIX" || true)
  if [[ -z "$prefixed" ]]; then
    echo "ERROR: no key starts with prefix '$PREFIX' in the full listing." >&2
    echo "Refusing to rewrite objects of other deploys. Raw keys:" >&2
    echo "$keys" | head -30 >&2
    exit 1
  fi

  echo "Found $(echo "$prefixed" | grep -c . || true) objects under prefix $PREFIX"
  while IFS= read -r key; do
    [[ -z "$key" ]] && continue
    file=$(mktemp)
    curl -sfS -H "Authorization: Token $TOKEN" "$API/$key" -o "$file" 2>/dev/null \
      || { echo "GET failed: $key" >&2; failed=1; rm -f "$file"; continue; }
    upload_file "$key" "$file" || failed=1
    rm -f "$file"
  done <<< "$prefixed"
  return $failed
}

echo "Bucket: $BUCKET  Prefix: $PREFIX"

# Prefer the freshly built output; fall back to the bucket listing.
for candidate in "$SOURCE" .edge/assets dist www; do
  if [[ -n "$candidate" && -d "$candidate" ]]; then SOURCE=$candidate; break; fi
  SOURCE=""
done

if [[ -n "$SOURCE" ]]; then
  run_upload_mode
else
  run_listing_mode
fi
