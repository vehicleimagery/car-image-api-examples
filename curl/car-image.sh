#!/usr/bin/env bash
# Prints the link to an image of one car. Needs curl and jq.
# Usage: ./car-image.sh Volkswagen Golf 2024 [view] [color]
set -euo pipefail

BASE_URL="${VI_BASE_URL:-https://api.vehicleimagery.com}"
: "${VI_API_KEY:?Set VI_API_KEY to your API key}"

enc() { jq -rn --arg v "$1" '$v|@uri'; }

get() {
  local body status
  body=$(curl -sS -w '\n%{http_code}' -H "x-api-key: $VI_API_KEY" "$BASE_URL/api/$1")
  status=${body##*$'\n'}
  body=${body%$'\n'*}
  if [ "$status" != 200 ]; then
    # A 404 names the part that does not exist and what you can use instead.
    jq -r '"\(.error) \([.alternatives // {} | .[]] | add // [] | .[:10] | join(", "))"' <<<"$body" >&2
    exit 1
  fi
  jq 'if type == "array" then .[0] else . end' <<<"$body"
}

car="$(enc "$1")/$(enc "$2")"
view="${4:-front_left}"

# 1. The body variants of this year, for example "Hatchback"
step=$(get "$car/$3")
year=$(jq -r .year <<<"$step") # the first year of the generation can differ from yours
variant=$(jq -r '.variants[0]' <<<"$step")

# 2. The trims of that variant, for example "Life"
step=$(get "$car/$year/$(enc "$variant")")
trim=$(jq -r '.trims[0]' <<<"$step")

# 3. The image
query="format=webp&width=1200&shadow=true"
if [ -n "${5:-}" ]; then query="$query&color=$(enc "$5")"; fi
image=$(get "$car/$year/$(enc "$variant")/$(enc "$trim")/$(enc "$view")?$query")

jq -r '"\(.brand) \(.model) \(.year) \(.variant) \(.trim), \(.view), \(.settings.color)"' <<<"$image" >&2
jq -r '(.errornotes // [])[] | "note: \(.)"' <<<"$image" >&2
jq -r .image_url <<<"$image"
