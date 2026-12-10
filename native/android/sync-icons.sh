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

# Legacy Capacitor templates shipped drawable-v24/ic_launcher_foreground.xml.
# That file shadows the generated adaptive-icon foreground: during resource
# merging the v24 variant wins over drawable/, so the app would show the old
# Capacitor logo instead of the OpenNews icon. icon-res does not provide
# drawable-v24, so remove any stale copy left behind by an earlier setup.
if [ ! -d "$source_res/drawable-v24" ] && [ -d "$target_res/drawable-v24" ]; then
  rm -rf "$target_res/drawable-v24"
  echo "Removed stale drawable-v24/ that shadowed the adaptive-icon foreground"
fi

echo "Synced pre-generated adaptive and monochrome Android icons to $target_res"
