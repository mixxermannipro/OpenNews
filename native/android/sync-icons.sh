#!/usr/bin/env bash
set -euo pipefail

root_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
source_res="$root_dir/native/android/icon-res"
target_res="$root_dir/android/app/src/main/res"

if [ ! -d "$source_res/mipmap-anydpi-v26" ]; then
  node "$root_dir/scripts/generate-icons.mjs"
fi

mkdir -p "$target_res"
cp -R "$source_res"/. "$target_res"/
echo "Synced pre-generated adaptive and monochrome Android icons to $target_res"
